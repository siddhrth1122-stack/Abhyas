import { describe, expect, it } from "vitest";
import {
  type CallEffect,
  type CallEvent,
  type CallState,
  callMsAt,
  callReducer,
  canUndo,
  createCallState,
  TIMINGS,
  type TimerEvent,
} from "../src/lib/call/callMachine";
import { t as copy } from "../src/lib/copy";
import { countedTurns } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import type { Persona } from "../src/lib/types";

// AC-17, AC-22, AC-66 to AC-71, AC-27, AC-28, AC-29, AC-30 (engine restore): call machine with a fake clock.
// The harness plays the part of useCall: it runs timer effects on the fake clock, reports recogniser
// start and stop, and (when autoReply is on) answers requestReply at once with the scripted engine.

const situation = seedDb.situations[0];
const persona = (id: string): Persona => situation.personas.find((p) => p.id === id)!;

type Logged = { at: number; effect: CallEffect };

class Harness {
  now = 0;
  state: CallState;
  timers = new Map<TimerEvent, number>();
  effects: Logged[] = [];
  recOn = false;
  speaking: number | null = null; // speakId of the speech being played
  speechEnds: number[] = [];
  autoReply = true;
  private queue: CallEvent[] = [];
  private busy = false;

  constructor(p: Persona, headphones = false) {
    this.state = createCallState({ callId: "c1", persona: p, situation, headphones });
  }

  dispatch(ev: CallEvent) {
    this.queue.push(ev);
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      const step = callReducer(this.state, next);
      this.state = step.state;
      for (const e of step.effects) this.exec(e);
    }
    this.busy = false;
  }

  private exec(e: CallEffect) {
    this.effects.push({ at: this.now, effect: e });
    switch (e.type) {
      case "setTimer":
        this.timers.set(e.event, this.now + e.ms);
        break;
      case "clearTimer":
        this.timers.delete(e.event);
        break;
      case "startRecognizer":
        if (!this.recOn) {
          this.recOn = true;
          this.queue.push({ type: "REC_STARTED", now: this.now });
        }
        break;
      case "stopRecognizer":
        if (this.recOn) {
          this.recOn = false;
          this.queue.push({ type: "REC_STOPPED", now: this.now });
        }
        break;
      case "speak":
        this.speaking = e.speakId;
        this.queue.push({ type: "SPEECH_STARTED", now: this.now, speakId: e.speakId });
        break;
      case "cancelSpeech":
        this.speaking = null;
        break;
      case "requestReply":
        if (this.autoReply) this.queue.push({ type: "REPLY_READY", now: this.now, turnId: e.turnId });
        break;
      default:
        break;
    }
  }

  advance(ms: number) {
    const target = this.now + ms;
    for (;;) {
      let due: [TimerEvent, number] | null = null;
      for (const [ev, at] of this.timers) if (at <= target && (due === null || at < due[1])) due = [ev, at];
      if (due === null) break;
      this.timers.delete(due[0]);
      this.now = due[1];
      this.dispatch({ type: due[0], now: this.now } as CallEvent);
    }
    this.now = target;
  }

  // The current speech plays for `ms`, then ends.
  speechDone(ms = 1000) {
    this.advance(ms);
    const id = this.speaking;
    if (id === null) throw new Error("nothing is being spoken");
    this.speaking = null;
    this.speechEnds.push(this.now);
    this.dispatch({ type: "SPEECH_DONE", now: this.now, speakId: id });
  }

  result(text: string, confidence: number | null = 0.9) {
    this.dispatch({ type: "STT_RESULT", now: this.now, text, isFinal: true, confidence });
  }

  // Start the call and finish the opening; the recogniser starts TIMINGS.micGuardMs later.
  open() {
    this.dispatch({ type: "CALL_START", now: this.now });
    this.speechDone();
    this.advance(TIMINGS.micGuardMs);
  }

  // One clear staff turn and its reply (spoken to the end), back in listening with the recogniser on.
  staffTurn(text: string) {
    this.result(text);
    this.advance(1200);
    this.speechDone();
    this.advance(TIMINGS.micGuardMs);
  }

  logs(event: string) {
    return this.effects.filter((l) => l.effect.type === "log" && l.effect.event === event);
  }

  guestTurns() {
    return this.state.turns.filter((t) => t.speaker === "guest");
  }
}

describe("AC-17 turn end after 1200 ms", () => {
  it("is listening at t + 1199 ms and thinking at t + 1200 ms", () => {
    const h = new Harness(persona("p-gupta"));
    h.autoReply = false;
    h.open();
    h.advance(700);
    h.result("namaste ma'am");
    h.advance(500);
    h.result("namaste ma'am main abhi check karta hoon");
    h.advance(1199);
    expect(h.state.name).toBe("listening");
    h.advance(1);
    expect(h.state.name).toBe("thinking");
  });
});

describe("AC-22 hard interruption", () => {
  function talk20s(p: Persona) {
    const h = new Harness(p);
    h.open();
    const t0 = h.now;
    // results every 500 ms, up to 25 s, while still listening
    for (let k = 0; k <= 50 && h.state.name === "listening"; k++) {
      h.result(`sorry sir main abhi check kar raha hoon ${k}`);
      h.advance(500);
    }
    h.advance(1200);
    return { h, t0 };
  }

  it("Hard: the turn ends at 20,000 ms as interrupted, recogniser stopped first, caption starts with the interrupt", () => {
    const { h, t0 } = talk20s(persona("p-sharma"));
    const turnEnd = h.logs("turn_end");
    expect(turnEnd).toHaveLength(1);
    expect(turnEnd[0].at - t0).toBe(20000);
    const staff = h.state.turns.find((t) => t.speaker === "staff")!;
    expect(staff.status).toBe("interrupted");

    const speakIdx = h.effects.findIndex((l) => l.effect.type === "speak" && l.effect.why !== "opening");
    const before = h.effects.slice(0, speakIdx).filter((l) => l.effect.type === "startRecognizer" || l.effect.type === "stopRecognizer");
    expect(before[before.length - 1].effect.type).toBe("stopRecognizer");

    const reply = h.guestTurns()[1];
    expect(reply.text.startsWith("Ek minute, ek minute.")).toBe(true);
    expect(reply.textDeva!.startsWith("एक मिनट, एक मिनट।")).toBe(true);
  });

  for (const id of ["p-emma", "p-gupta"]) {
    it(`${id}: the same input does not end the turn early`, () => {
      const { h, t0 } = talk20s(persona(id));
      const turnEnd = h.logs("turn_end");
      // results continue to 25 s; the turn only ends 1200 ms after the last one
      expect(turnEnd).toHaveLength(1);
      expect(turnEnd[0].at - t0).toBe(25000 + 1200);
      expect(h.state.turns.find((t) => t.speaker === "staff")!.status).toBe("ok");
    });
  }
});

describe("AC-66 half duplex guard (headphones off, amends AC-24)", () => {
  it("stops the recogniser before every speech and starts it exactly TIMINGS.micGuardMs (2000) after speech ends", () => {
    expect(TIMINGS.micGuardMs).toBe(2000);
    const h = new Harness(persona("p-gupta"));
    // record whether the recogniser was on when each speech started
    const recAtSpeak: boolean[] = [];
    const exec = h["exec"].bind(h);
    h["exec"] = (e: CallEffect) => {
      if (e.type === "speak") recAtSpeak.push(h.recOn);
      exec(e);
    };
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    h.advance(1999);
    expect(h.recOn).toBe(false);
    h.advance(1);
    expect(h.recOn).toBe(true);
    h.staffTurn("namaste ma'am");
    h.staffTurn("main check karta hoon");
    h.advance(8000); // silence nudge
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
    h.result("main check karta hoon", 0.3); // unclear (low confidence)
    h.advance(1200);
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);

    expect(recAtSpeak.length).toBe(5); // opening, 2 replies, nudge, unclear line
    expect(recAtSpeak.every((on) => on === false)).toBe(true);

    const starts = h.effects.filter((l) => l.effect.type === "startRecognizer").map((l) => l.at);
    expect(starts).toHaveLength(5);
    for (const at of starts) {
      const end = Math.max(...h.speechEnds.filter((e) => e <= at));
      expect(at - end).toBe(2000);
      expect(h.effects.some((l) => l.effect.type === "speak" && l.at >= end && l.at <= at)).toBe(false);
    }
  });
});

const starts = (h: Harness, from = 0) => h.effects.filter((l) => l.effect.type === "startRecognizer" && l.at >= from).map((l) => l.at);

describe("AC-67 stray input in the guard", () => {
  it("ignores a result at S + 1000; a result at S + 2100 starts the turn", () => {
    const h = new Harness(persona("p-gupta"));
    h.autoReply = false;
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    const S = h.now;
    h.advance(1000);
    h.dispatch({ type: "REC_SPEECH_START", now: h.now });
    h.result("namaste ma'am");
    h.dispatch({ type: "REC_SPEECH_END", now: h.now });
    expect(h.state.currentTurn.firstResultAt).toBeNull();
    expect(h.state.currentTurn.speechStartAt).toBeNull();
    h.advance(S + 2100 - h.now);
    h.result("namaste ma'am main check karta hoon");
    expect(h.state.currentTurn.firstResultAt).toBe(S + 2100);
    h.advance(S + 3200 - h.now);
    expect(h.logs("turn_end").filter((l) => l.at <= S + 3200)).toHaveLength(0);
    h.advance(100);
    expect(h.logs("turn_end").map((l) => l.at)).toEqual([S + 3300]);
  });
});

describe("AC-68 silence counting starts after the guard", () => {
  it("nudges at S + 10,000 and pauses 14,000 ms after the nudge ends", () => {
    const h = new Harness(persona("p-gupta"));
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    const S = h.now;
    h.advance(9999);
    expect(h.logs("silence_nudge")).toHaveLength(0);
    h.advance(1);
    expect(h.logs("silence_nudge").map((l) => l.at)).toEqual([S + 10000]);
    h.speechDone();
    const S2 = h.now;
    h.advance(13999);
    expect(h.state.name).toBe("listening");
    h.advance(1);
    expect(h.state.name).toBe("paused");
    expect(h.now).toBe(S2 + 14000);
  });

  it("push-to-talk (button not held): the nudge is also at S + 10,000", () => {
    const h = new Harness(persona("p-gupta"));
    h.state = { ...h.state, pushToTalk: true };
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    const S = h.now;
    h.advance(9999);
    expect(h.logs("silence_nudge")).toHaveLength(0);
    h.advance(1);
    expect(h.logs("silence_nudge").map((l) => l.at)).toEqual([S + 10000]);
  });
});

describe("AC-69 push-to-talk in the guard", () => {
  function pttOpen() {
    const h = new Harness(persona("p-gupta"));
    h.state = { ...h.state, pushToTalk: true };
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    return { h, S: h.now };
  }

  it("PTT_DOWN at S + 500, held: the recogniser starts at S + 2000, not before", () => {
    const { h, S } = pttOpen();
    h.advance(500);
    h.dispatch({ type: "PTT_DOWN", now: h.now });
    expect(h.state.pttHeld).toBe(true);
    h.advance(1499);
    expect(starts(h, S)).toEqual([]);
    h.advance(1);
    expect(starts(h, S)).toEqual([S + 2000]);
  });

  it("PTT_DOWN at S + 500 and PTT_UP at S + 900: nothing happens", () => {
    const { h, S } = pttOpen();
    const streak = h.state.unclearStreak;
    h.advance(500);
    h.dispatch({ type: "PTT_DOWN", now: h.now });
    h.advance(400);
    h.dispatch({ type: "PTT_UP", now: h.now });
    expect(h.state.pttHeld).toBe(false);
    h.advance(3000);
    expect(h.logs("turn_end")).toHaveLength(0);
    expect(h.logs("unclear_turn")).toHaveLength(0);
    expect(h.state.unclearStreak).toBe(streak);
    expect(starts(h, S)).toEqual([]);
  });
});

describe("AC-70 cuts open the mic at once; undo in the guard waits for it", () => {
  it("TAP_GUEST_BUBBLE in speaking starts the recogniser at the same time", () => {
    const h = new Harness(persona("p-gupta"));
    h.dispatch({ type: "CALL_START", now: h.now });
    h.advance(400);
    h.dispatch({ type: "TAP_GUEST_BUBBLE", now: h.now });
    expect(starts(h)).toEqual([400]);
  });

  it("TAP_UNDO in speaking starts the recogniser at the same time", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.result("namaste ma'am");
    h.advance(1200);
    expect(h.state.name).toBe("speaking");
    const at = h.now;
    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(starts(h, at)).toEqual([at]);
  });

  it("TAP_UNDO at S + 500: no recogniser start before S + 2000, one at S + 2000", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.result("namaste ma'am");
    h.advance(1200);
    h.speechDone();
    const S = h.now;
    h.advance(500);
    expect(canUndo(h.state)).toBe(true);
    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(h.logs("undo_turn")).toHaveLength(1);
    h.advance(1499);
    expect(starts(h, S)).toEqual([]);
    h.advance(1);
    expect(starts(h, S)).toEqual([S + 2000]);
  });
});

describe("AC-71 call limit during the guard", () => {
  it("ends with timeout at 240,000 and the recogniser never starts after 239,000", () => {
    const h = new Harness(persona("p-gupta"));
    h.dispatch({ type: "CALL_START", now: 0 });
    h.speechDone(239000);
    h.advance(1000);
    expect(h.now).toBe(240000);
    expect(h.state.name).toBe("ended");
    expect(h.state.endReason).toBe("timeout");
    h.advance(5000);
    expect(starts(h, 239000)).toEqual([]);
  });
});

describe("AC-27 unclear turns", () => {
  const gupta = persona("p-gupta");
  const cases: { rule: string; run: (h: Harness) => void }[] = [
    {
      rule: "empty",
      run: (h) => {
        h.dispatch({ type: "REC_SPEECH_START", now: h.now });
        h.advance(1500);
        h.dispatch({ type: "REC_SPEECH_END", now: h.now });
        h.advance(1199);
        expect(h.state.name).toBe("listening");
        h.advance(1);
      },
    },
    {
      rule: "short",
      run: (h) => {
        h.dispatch({ type: "REC_SPEECH_START", now: h.now });
        h.advance(3500);
        h.result("haan");
        h.advance(1200);
      },
    },
    {
      rule: "low_confidence",
      run: (h) => {
        h.result("namaste ma'am main check karta hoon", 0.5);
        h.advance(1200);
      },
    },
  ];

  for (const c of cases) {
    it(`rule ${c.rule}: turn unclear, unclear line, banner shown, not scored`, () => {
      const h = new Harness(gupta);
      h.open();
      c.run(h);
      expect(h.logs("unclear_turn").map((l) => (l.effect as { data: Record<string, unknown> }).data.rule)).toEqual([c.rule]);
      const staff = h.state.turns.filter((t) => t.speaker === "staff");
      expect(staff).toHaveLength(1);
      expect(staff[0].status).toBe("unclear");
      expect(countedTurns(h.state.turns)).toHaveLength(0);
      // the engine was not called
      expect(h.state.engineHistory).toHaveLength(0);
      expect(h.state.pendingReply).toBeNull();
      // the guest replies with its unclear line
      const last = h.guestTurns().at(-1)!;
      expect(last.kind).toBe("unclear");
      expect(last.text).toBe(gupta.script!.unclear.roman);
      expect(h.state.bannerUnclear).toBe(true);
      expect(copy("call.bannerUnclear", "hinglish")).toBe("Phone mooh ke paas rakhiye.");
      // banner stays through the unclear line (PM-10), hides after the next clear turn ends
      h.speechDone();
      h.advance(TIMINGS.micGuardMs);
      expect(h.state.bannerUnclear).toBe(true);
      h.result("sorry ma'am");
      h.advance(1200);
      expect(h.state.bannerUnclear).toBe(false);
    });
  }
});

describe("AC-28 push-to-talk after 3 unclear turns in a row", () => {
  function unclearTurn(h: Harness) {
    h.result("kuch kuch", 0.4);
    h.advance(1200);
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
  }

  it("switches to push-to-talk on the third unclear turn", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    unclearTurn(h);
    unclearTurn(h);
    expect(h.state.pushToTalk).toBe(false);
    unclearTurn(h);
    expect(h.state.pushToTalk).toBe(true);
    expect(h.logs("push_to_talk_on")).toHaveLength(1);
    expect(copy("call.pttButton", "hinglish")).toBe("Dabaa kar boliye");
    // push-to-talk: the recogniser runs only while the button is held
    const starts = h.effects.filter((l) => l.effect.type === "startRecognizer").length;
    expect(h.recOn).toBe(false);
    h.dispatch({ type: "PTT_DOWN", now: h.now });
    expect(h.effects.filter((l) => l.effect.type === "startRecognizer").length).toBe(starts + 1);
  });

  it("a clear turn between unclear turns resets the count", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    unclearTurn(h);
    unclearTurn(h);
    h.staffTurn("namaste ma'am");
    expect(h.state.unclearStreak).toBe(0);
    unclearTurn(h);
    unclearTurn(h);
    expect(h.state.unclearStreak).toBe(2);
    expect(h.state.pushToTalk).toBe(false);
  });
});

describe("AC-29 silence nudge and pause", () => {
  it("nudges at 8,000 ms and pauses at 20,000 ms of silent listening; the call timer stops while paused", () => {
    const p = persona("p-gupta");
    const h = new Harness(p);
    h.open();
    const listen1 = h.now;
    h.advance(7999);
    expect(h.state.name).toBe("listening");
    h.advance(1);
    expect(h.state.name).toBe("speaking");
    expect(h.guestTurns().at(-1)!.text).toBe(p.script!.silenceNudge.roman);
    expect(h.logs("silence_nudge")[0].at - listen1).toBe(8000);

    h.speechDone(2000);
    h.advance(TIMINGS.micGuardMs);
    const listen2 = h.now;
    h.advance(11999);
    expect(h.state.name).toBe("listening");
    h.advance(1);
    expect(h.state.name).toBe("paused");
    expect(h.now - listen2 + 8000).toBe(20000);
    expect(h.state.silentListenMs).toBe(20000);

    const pausedAt = callMsAt(h.state, h.now);
    h.advance(60000);
    expect(callMsAt(h.state, h.now)).toBe(pausedAt);
    expect(h.state.name).toBe("paused");

    h.dispatch({ type: "TAP_RESUME", now: h.now });
    expect(h.state.name).toBe("listening");
    h.advance(1000);
    expect(callMsAt(h.state, h.now)).toBe(pausedAt + 1000);
  });
});

describe("AC-30 Yeh nahi bola", () => {
  it("removes the latest staff turn and its reply and restores the engine state", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.staffTurn("namaste ma'am");
    const engineBefore = structuredClone(h.state.engineState);
    const turnsBefore = h.state.turns.map((t) => t.id);
    h.result("main aapke liye chai bhejta hoon");
    h.advance(1200);
    expect(h.state.name).toBe("speaking");
    expect(h.state.engineState).not.toEqual(engineBefore);
    expect(canUndo(h.state)).toBe(true);

    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(h.state.name).toBe("listening");
    expect(h.state.turns.map((t) => t.id)).toEqual(turnsBefore);
    expect(h.state.engineState).toEqual(engineBefore);
    expect(h.logs("undo_turn")).toHaveLength(1);
    expect(h.effects.some((l) => l.effect.type === "cancelSpeech")).toBe(true);
    expect(h.recOn).toBe(true);

    // the undone turn is absent from the saved attempt
    h.dispatch({ type: "TAP_END", now: h.now });
    expect(h.state.name).toBe("ended");
    expect(h.effects.at(-1)!.effect.type).toBe("saveAttempt");
    expect(h.state.turns.some((t) => t.text === "main aapke liye chai bhejta hoon")).toBe(false);
  });

  it("is not available while the latest staff turn is unclear (clarification 0.3)", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.staffTurn("namaste ma'am");
    h.result("kuch kuch", 0.4);
    h.advance(1200);
    expect(canUndo(h.state)).toBe(false);
    const before = h.state;
    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(h.state).toBe(before);
  });
});

describe("PM-29 owner personas (script null) use the D-35 line", () => {
  const owner = (base: string, over: Partial<Persona> = {}): Persona => ({ ...persona(base), id: "p-owner", script: null, ...over });
  const cases: { name: string; p: Persona; roman: string; deva: string | null }[] = [
    { name: "Hinglish", p: owner("p-sharma", { interruptAfterSec: null }), roman: "Achha, aur bataiye.", deva: "अच्छा, और बताइए।" },
    { name: "Hindi", p: owner("p-gupta"), roman: "Achha, aur bataiye.", deva: "अच्छा, और बताइए।" },
    { name: "English", p: owner("p-emma"), roman: "Okay, please go on.", deva: null },
    { name: "englishOnly first", p: owner("p-gupta", { englishOnly: true }), roman: "Okay, please go on.", deva: null },
  ];

  for (const c of cases) {
    it(`${c.name}: keyless reply, nudge and unclear line are the owner line; engine unchanged; call continues`, () => {
      const h = new Harness(c.p);
      h.open();
      // keyless REPLY_READY (no reply)
      h.result("sorry sir, room 2 baje ready hoga");
      h.advance(1200);
      let g = h.guestTurns().at(-1)!;
      expect([g.text, g.textDeva, g.kind, g.replySource]).toEqual([c.roman, c.deva, "fallback", "fallback"]);
      expect(h.state.engineState).toEqual(h.state.engineHistory[0]);
      expect(h.state.engineHistory).toHaveLength(1);
      h.speechDone();
      h.advance(TIMINGS.micGuardMs);
      expect(h.state.name).toBe("listening");
      // 8 s silence nudge
      h.advance(8000);
      g = h.guestTurns().at(-1)!;
      expect([g.text, g.kind, g.replySource]).toEqual([c.roman, "nudge", "fallback"]);
      h.speechDone();
      h.advance(TIMINGS.micGuardMs);
      // unclear turn
      h.result("kuch kuch", 0.4);
      h.advance(1200);
      g = h.guestTurns().at(-1)!;
      expect([g.text, g.kind, g.replySource]).toEqual([c.roman, "unclear", "fallback"]);
      h.speechDone();
      h.advance(TIMINGS.micGuardMs);
      expect(h.state.name).toBe("listening");
      expect(h.state.endReason).toBeNull();
    });
  }

  it("Hard owner persona: interrupted turn gets the owner line with no prefix", () => {
    const h = new Harness(owner("p-sharma"));
    h.open();
    for (let ms = 0; ms <= 20000; ms += 500) {
      h.result("main abhi check kar raha hoon ".repeat(1 + ms / 500).trim());
      h.advance(500);
      if (h.state.name !== "listening") break;
    }
    const staff = h.state.turns.filter((t) => t.speaker === "staff");
    expect(staff.at(-1)!.status).toBe("interrupted");
    expect(h.guestTurns().at(-1)!.text).toBe("Achha, aur bataiye.");
  });
});

describe("PM-38 fatal recogniser error with an unknown code", () => {
  it("goes to error with kind generic (N4 error.generic)", () => {
    const h = new Harness(persona("p-emma"));
    h.open();
    h.dispatch({ type: "FATAL_ERROR", now: h.now, kind: "generic" });
    expect(h.state.name).toBe("error");
    expect(h.state.error).toBe("generic");
    expect(h.recOn).toBe(false);
  });
});

describe("PM-45 LLM reply kinds update the engine state", () => {
  // One staff turn answered by the LLM with `llmKind`, spoken to the end, back in listening.
  function llmTurn(h: Harness, text: string, llmKind: string) {
    h.autoReply = false;
    h.result(text);
    h.advance(1200);
    const req = h.effects.filter((l) => l.effect.type === "requestReply").at(-1)!.effect as Extract<CallEffect, { type: "requestReply" }>;
    h.dispatch({
      type: "REPLY_READY",
      now: h.now,
      turnId: req.turnId,
      reply: { line: { roman: "LLM line", deva: null }, kind: "llm", ends: false, endReason: null },
      replySource: "llm",
      llmKind,
    } as CallEvent);
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
    h.autoReply = true;
  }

  it("Medium: after an LLM pushback the scripted fallback gives pushback 2", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    llmTurn(h, "namaste ma'am", "pushback");
    h.staffTurn("ji ma'am");
    expect(h.guestTurns().at(-1)!.text).toBe(persona("p-gupta").script!.pushbacks[1].roman);
  });

  it("counts escalate and insist, adds the actions seen, and leaves other kinds alone", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    llmTurn(h, "main aapke liye chai bhejta hoon", "escalate");
    expect(h.state.engineState).toMatchObject({ pushbacksDone: 0, escalationsUsed: 1, insistsUsed: 0, actionsSeen: ["offer_tea"] });
    llmTurn(h, "ji ma'am", "insist");
    expect(h.state.engineState.insistsUsed).toBe(1);
    llmTurn(h, "ji ma'am", "other");
    expect(h.state.engineState).toMatchObject({ escalationsUsed: 1, insistsUsed: 1, pushbacksDone: 0 });
  });

  it("undo after an LLM pushback restores pushbacksDone", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.autoReply = false;
    h.result("namaste ma'am");
    h.advance(1200);
    const req = h.effects.filter((l) => l.effect.type === "requestReply").at(-1)!.effect as Extract<CallEffect, { type: "requestReply" }>;
    h.dispatch({
      type: "REPLY_READY",
      now: h.now,
      turnId: req.turnId,
      reply: { line: { roman: "LLM line", deva: null }, kind: "llm", ends: false, endReason: null },
      replySource: "llm",
      llmKind: "pushback",
    } as CallEvent);
    expect(h.state.engineState.pushbacksDone).toBe(1);
    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(h.state.engineState.pushbacksDone).toBe(0);
  });
});

describe("review B-1 push-to-talk after a Hard interruption while the button is held", () => {
  it("releases the hold, so the next PTT_DOWN starts the recogniser and the silence counter runs", () => {
    const h = new Harness(persona("p-sharma"));
    h.open();
    h.state = { ...h.state, pushToTalk: true };
    h.dispatch({ type: "PTT_DOWN", now: h.now });
    for (let k = 0; k <= 50 && h.state.name === "listening"; k++) {
      h.result(`sorry sir main abhi check kar raha hoon ${k}`);
      h.advance(500);
    }
    expect(h.state.turns.find((t) => t.speaker === "staff")!.status).toBe("interrupted");
    h.dispatch({ type: "PTT_UP", now: h.now }); // ignored outside listening
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
    expect(h.state.name).toBe("listening");
    expect(h.state.pttHeld).toBe(false);
    expect(h.state.silentSince).not.toBeNull();
    const n = h.effects.length;
    h.dispatch({ type: "PTT_DOWN", now: h.now });
    expect(h.effects.slice(n).some((l) => l.effect.type === "startRecognizer")).toBe(true);
  });
});

describe("PM-60 TAP_END before the call starts or after an error saves nothing", () => {
  it("idle: no save effect and no ended state", () => {
    const h = new Harness(persona("p-gupta"));
    h.dispatch({ type: "TAP_END", now: 0 });
    expect(h.effects.some((l) => l.effect.type === "saveAttempt")).toBe(false);
    expect(h.state.name).not.toBe("ended");
  });

  it("error: no save effect and no ended state", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.dispatch({ type: "FATAL_ERROR", now: h.now, kind: "network" });
    expect(h.state.name).toBe("error");
    h.dispatch({ type: "TAP_END", now: h.now });
    expect(h.effects.some((l) => l.effect.type === "saveAttempt")).toBe(false);
    expect(h.state.name).toBe("error");
  });

  it("listening: TAP_END still saves (PM-1)", () => {
    const h = new Harness(persona("p-gupta"));
    h.open();
    h.dispatch({ type: "TAP_END", now: h.now });
    expect(h.state.name).toBe("ended");
    expect(h.effects.at(-1)!.effect.type).toBe("saveAttempt");
  });
});

describe("PM-61 errors after the call ended", () => {
  for (const ev of [{ type: "FATAL_ERROR", kind: "network" }, { type: "MIC_DENIED" }] as const) {
    it(`${ev.type} leaves an ended call ended`, () => {
      const h = new Harness(persona("p-gupta"));
      h.open();
      h.dispatch({ type: "TAP_END", now: h.now });
      const n = h.effects.length;
      h.dispatch({ ...ev, now: h.now + 100 } as CallEvent);
      expect(h.state.name).toBe("ended");
      expect(h.state.error).toBeNull();
      expect(h.effects.length).toBe(n);
    });
  }
});

// spec-clarifications.md 15.8: push-to-talk from the call start (PM-79 to PM-83).
describe("AC-78 to AC-82 push-to-talk from the start", () => {
  const ptt = (p: Persona, headphones = false) => {
    const h = new Harness(p, headphones);
    h.state = createCallState({ callId: "c1", persona: p, situation, headphones, pushToTalk: true } as Parameters<typeof createCallState>[0]);
    return h;
  };
  const starts = (h: Harness) => h.effects.filter((l) => l.effect.type === "startRecognizer");
  const effectsOf = (h: Harness, type: CallEffect["type"]) => h.effects.filter((l) => l.effect.type === type);
  const down = (h: Harness) => h.dispatch({ type: "PTT_DOWN", now: h.now });
  const up = (h: Harness) => h.dispatch({ type: "PTT_UP", now: h.now });

  it("AC-78 the mic never opens by itself (headphones off)", () => {
    const h = ptt(persona("p-gupta"));
    h.open();
    expect(h.state.pushToTalk).toBe(true);
    // reply 1
    h.staffTurn("namaste ma'am main abhi check karta hoon");
    // reply 2, cut by a tap on the guest bubble
    h.result("sorry ma'am main abhi room change karta hoon");
    h.advance(1200);
    expect(h.state.name).toBe("speaking");
    h.dispatch({ type: "TAP_GUEST_BUBBLE", now: h.now });
    expect(h.state.name).toBe("listening");
    // undo the last turn
    h.dispatch({ type: "TAP_UNDO", now: h.now });
    expect(h.state.name).toBe("listening");
    // unclear line
    h.result("kuch kuch", 0.4);
    h.advance(1200);
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
    // silence nudge, then pause, then resume
    h.advance(TIMINGS.nudgeMs);
    expect(h.logs("silence_nudge")).toHaveLength(1);
    h.speechDone();
    h.advance(TIMINGS.micGuardMs);
    h.advance(TIMINGS.pauseMs);
    expect(h.state.name).toBe("paused");
    h.dispatch({ type: "TAP_RESUME", now: h.now });
    expect(h.state.name).toBe("listening");
    if (h.now < 60000) h.advance(60000 - h.now);
    expect(starts(h)).toHaveLength(0);
  });

  it("AC-78 headphones on: no startRecognizer during any speaking", () => {
    const h = ptt(persona("p-gupta"), true);
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    h.result("namaste ma'am main abhi check karta hoon");
    h.advance(1200);
    h.speechDone();
    h.result("sorry ma'am main abhi room change karta hoon");
    h.advance(1200);
    h.dispatch({ type: "TAP_GUEST_BUBBLE", now: h.now });
    h.advance(60000 - h.now);
    expect(starts(h)).toHaveLength(0);
  });

  it("AC-79 toggle: PTT_DOWN starts, PTT_UP stops, turn ends 1,200 ms after the last result", () => {
    const h = ptt(persona("p-gupta"));
    h.autoReply = false;
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    const S = h.now;
    h.advance(2000);
    down(h);
    expect(starts(h).map((l) => l.at)).toEqual([S + 2000]);
    h.advance(1000);
    h.result("namaste ma'am main abhi check karta hoon");
    h.advance(1000);
    up(h);
    expect(effectsOf(h, "stopRecognizer").at(-1)!.at).toBe(S + 4000);
    h.advance(199);
    expect(h.logs("turn_end")).toHaveLength(0);
    h.advance(1);
    expect(h.logs("turn_end").map((l) => l.at)).toEqual([S + 4200]);
    expect(effectsOf(h, "requestReply")).toHaveLength(1);
  });

  it("AC-80 empty recording is an unclear turn; three in a row keep push-to-talk and log nothing new", () => {
    const h = ptt(persona("p-gupta"));
    h.dispatch({ type: "CALL_START", now: h.now });
    h.speechDone();
    const S = h.now;
    h.advance(2000);
    down(h);
    h.advance(500);
    up(h);
    const u = h.logs("unclear_turn");
    expect(u.map((l) => l.at)).toEqual([S + 2500]);
    expect((u[0].effect as { data: Record<string, unknown> }).data.rule).toBe("empty");
    expect(effectsOf(h, "requestReply")).toHaveLength(0);
    for (let k = 0; k < 2; k++) {
      h.speechDone();
      h.advance(TIMINGS.micGuardMs);
      down(h);
      h.advance(500);
      up(h);
    }
    expect(h.logs("unclear_turn")).toHaveLength(3);
    expect(h.state.pushToTalk).toBe(true);
    expect(h.logs("push_to_talk_on")).toHaveLength(0);
    expect(effectsOf(h, "requestReply")).toHaveLength(0);
  });

  it("AC-81 recording limit: stop at T + 90,000 with results, turn ends 1,200 ms after the last result", () => {
    const h = ptt(persona("p-gupta"));
    h.autoReply = false;
    h.open();
    const T = h.now;
    down(h);
    let last = T;
    for (let k = 0; k < 90; k++) {
      h.advance(k === 0 ? 500 : 1000);
      h.result(`main abhi check kar raha hoon ${k}`);
      last = h.now;
    }
    expect(last).toBe(T + 89500);
    h.advance(T + 90000 - 1 - h.now);
    expect(effectsOf(h, "stopRecognizer").filter((l) => l.at > T)).toHaveLength(0);
    h.advance(1);
    expect(effectsOf(h, "stopRecognizer").filter((l) => l.at > T).map((l) => l.at)[0]).toBe(T + 90000);
    expect(h.state.pttHeld).toBe(false);
    h.advance(1000);
    expect(h.logs("turn_end").map((l) => l.at)).toEqual([last + 1200]);
  });

  it("AC-81 recording limit with no result: unclear turn at T + 90,000", () => {
    const h = ptt(persona("p-gupta"));
    h.open();
    const T = h.now;
    down(h);
    h.advance(89999);
    expect(h.logs("unclear_turn")).toHaveLength(0);
    h.advance(1);
    expect(h.logs("unclear_turn").map((l) => l.at)).toEqual([T + 90000]);
  });

  it("AC-81 Hard persona: interrupted at first result + 20,000 and no PTT_LIMIT after it", () => {
    const h = ptt(persona("p-sharma"));
    h.autoReply = false;
    h.open();
    const T = h.now;
    down(h);
    h.advance(500);
    const first = h.now;
    h.result("sorry sir main abhi check kar raha hoon");
    for (let k = 0; k < 50 && h.state.name === "listening"; k++) {
      h.advance(500);
      if (h.state.name === "listening") h.result(`sorry sir main abhi check kar raha hoon ${k}`);
    }
    const te = h.logs("turn_end");
    expect(te.map((l) => l.at)).toEqual([first + 20000]);
    expect(h.state.turns.filter((t) => t.speaker === "staff").at(-1)!.status).toBe("interrupted");
    const cut = te[0].at;
    h.advance(T + 100000 - h.now);
    expect(h.timers.has("PTT_LIMIT" as TimerEvent)).toBe(false);
    expect(h.effects.some((l) => l.at > cut && l.effect.type === "setTimer" && l.effect.event === ("PTT_LIMIT" as TimerEvent))).toBe(false);
    expect(h.effects.some((l) => l.effect.type === "setTimer" && l.effect.event === ("PTT_LIMIT" as TimerEvent))).toBe(true);
  });

  it("AC-82 PTT_DOWN and PTT_UP while speaking change nothing", () => {
    const h = ptt(persona("p-gupta"));
    h.dispatch({ type: "CALL_START", now: h.now });
    expect(h.state.name).toBe("speaking");
    const n = h.effects.length;
    down(h);
    up(h);
    expect(h.state.name).toBe("speaking");
    expect(h.state.pttHeld).toBe(false);
    const after = h.effects.slice(n);
    expect(after.some((l) => l.effect.type === "cancelSpeech" || l.effect.type === "startRecognizer")).toBe(false);
  });
});
