import { matchCommand } from "../detection/commands";
import { detectActions } from "../detection/detect";
import { type GuestState, initialGuestState, nextGuestReply } from "../engine/scriptedGuest";
import type { Attempt, Line, Persona, Situation, Turn } from "../types";
import { isUnclear, type UnclearRule } from "./unclear";

// Pure call state machine from spec 4.3, with the timings of 4.4 and the unclear rules of 4.5.
// `(state, event) => { state, effects }`. No timers and no I/O: every event carries `now` (ms, for
// example performance.now()), and timers are effects that the caller (useCall) runs with setTimeout.
// A fired timer is dispatched back as the event named in its `setTimer` effect.
// The TAP_UNDO guard includes the user decision in spec-clarifications.md 0.3: no undo while the
// latest staff turn is unclear.

export type CallStateName = "idle" | "listening" | "thinking" | "speaking" | "unclear" | "paused" | "ended" | "error";
export type EndReason = Attempt["endReason"];
export type SpeakWhy = "opening" | "reply" | "nudge" | "unclear" | "closing";
export type TimerEvent = "TURN_END_TIMER" | "SPEECH_END_EMPTY" | "HARD_INTERRUPT" | "SILENCE_TICK" | "CALL_TIMER" | "MIC_GUARD" | "PTT_LIMIT";

export const TIMINGS = {
  turnEndMs: 1200,
  micGuardMs: 2000, // spec-clarifications.md 14.3 U-6, PM-76
  nudgeMs: 8000,
  pauseMs: 20000,
  emptySpeechMinMs: 1000,
  pushToTalkAfter: 3,
  callLimitMs: 240000,
  pttMaxMs: 90000, // spec-clarifications.md 15.3 PM-83: push-to-talk recording limit
} as const;

export type CurrentTurn = {
  startedAt: number | null;
  firstResultAt: number | null;
  lastResultAt: number | null;
  speechStartAt: number | null;
  speechEndAt: number | null;
  text: string; // all final results of the turn plus the latest interim text (built by the recognizer)
  confidence: number | null; // average of the turn's final results above 0 (built by the recognizer)
};

export type SpeakingLine = { line: Line; why: SpeakWhy; turnId: string; speakId: number };

export type CallState = {
  name: CallStateName;
  callId: string;
  persona: Persona;
  situation: Situation;
  headphones: boolean;
  turns: Turn[];
  nextTurnNo: number;
  engineState: GuestState;
  engineHistory: GuestState[];
  callMs: number; // excludes paused time; up to date as of the last event
  callSince: number | null; // when the call timer last started running, null while stopped
  silentListenMs: number;
  silentSince: number | null; // when silent listening last started counting, null while not counting
  nudged: boolean;
  unclearStreak: number;
  pushToTalk: boolean;
  pttHeld: boolean;
  recRunning: boolean;
  micGuard: boolean; // PM-76: true from a normal SPEECH_DONE (headphones off) until MIC_GUARD fires
  currentTurn: CurrentTurn;
  speakingLine: SpeakingLine | null;
  nextSpeakId: number;
  pendingReply: { turnId: string; interrupted: boolean } | null;
  closingReason: "guest_closed" | "guest_unhappy" | null;
  bannerUnclear: boolean; // PM-10: shown from an unclear turn until the next clear staff turn ends or the call ends
  endReason: EndReason | null;
  error: "mic" | "network" | "generic" | null; // generic: recogniser error code not named in 4.1 (PM-38)
};

export type GuestReplyInput = {
  line: Line;
  kind: Turn["kind"];
  ends: boolean;
  endReason: "guest_closed" | "guest_unhappy" | null;
};

// Reply kind returned by POST /api/guest/reply (5.1).
export type LlmReplyKind = "pushback" | "escalate" | "insist" | "accept" | "unhappy_close" | "other";

// Premium transcript for the staff turn (D-27, T17): replaces the browser transcript before the reply.
export type PremiumTranscript = { text: string; confidence: number | null; source: Exclude<Turn["sttSource"], "browser" | null> };

export type CallEvent =
  | { type: "CALL_START"; now: number }
  | { type: "SPEECH_STARTED"; now: number; speakId: number; ttsSource?: Turn["ttsSource"] } // app speech of a `speak` effect started; premium TTS gives its provider (T16)
  | { type: "SPEECH_DONE"; now: number; speakId: number } // app speech of a `speak` effect ended
  | { type: "TAP_GUEST_BUBBLE"; now: number }
  | { type: "STT_RESULT"; now: number; text: string; isFinal: boolean; confidence: number | null }
  | { type: "REC_SPEECH_START"; now: number } // recognizer speechstart
  | { type: "REC_SPEECH_END"; now: number } // recognizer speechend
  | { type: "REC_STARTED"; now: number } // recognizer session running
  | { type: "REC_STOPPED"; now: number } // recognizer session ended (also during an auto restart)
  | { type: TimerEvent; now: number }
  | { type: "PTT_DOWN"; now: number }
  | { type: "PTT_UP"; now: number }
  // Without `reply` the scripted engine (4.6) gives the reply. With `reply` (keyed mode) that line is used and
  // `llmKind` updates the engine state counters (PM-45).
  | { type: "REPLY_READY"; now: number; turnId: string; reply?: GuestReplyInput; replySource?: Turn["replySource"]; llmKind?: LlmReplyKind; stt?: PremiumTranscript }
  | { type: "TAP_RESUME"; now: number }
  | { type: "TAP_END"; now: number }
  | { type: "TAP_UNDO"; now: number }
  | { type: "MIC_DENIED"; now: number }
  | { type: "FATAL_ERROR"; now: number; kind: "mic" | "network" | "generic" };

export type CallEffect =
  | { type: "startRecognizer" }
  | { type: "stopRecognizer" }
  | { type: "speak"; speakId: number; line: Line; why: SpeakWhy; turnId: string }
  | { type: "cancelSpeech" }
  | { type: "setTimer"; event: TimerEvent; ms: number }
  | { type: "clearTimer"; event: TimerEvent }
  | { type: "requestReply"; turnId: string; text: string; interrupted: boolean }
  | { type: "saveAttempt" }
  | { type: "log"; event: string; data: Record<string, unknown> };

export type Step = { state: CallState; effects: CallEffect[] };

const ALL_TIMERS: TimerEvent[] = ["TURN_END_TIMER", "SPEECH_END_EMPTY", "HARD_INTERRUPT", "SILENCE_TICK", "CALL_TIMER", "MIC_GUARD", "PTT_LIMIT"];

function emptyTurn(startedAt: number | null): CurrentTurn {
  return { startedAt, firstResultAt: null, lastResultAt: null, speechStartAt: null, speechEndAt: null, text: "", confidence: null };
}

export function createCallState(opts: { callId: string; persona: Persona; situation: Situation; headphones: boolean; pushToTalk?: boolean }): CallState {
  return {
    name: "idle",
    callId: opts.callId,
    persona: opts.persona,
    situation: opts.situation,
    headphones: opts.headphones,
    turns: [],
    nextTurnNo: 1,
    engineState: initialGuestState(),
    engineHistory: [],
    callMs: 0,
    callSince: null,
    silentListenMs: 0,
    silentSince: null,
    nudged: false,
    unclearStreak: 0,
    pushToTalk: opts.pushToTalk ?? false, // PM-79
    pttHeld: false,
    recRunning: false,
    micGuard: false,
    currentTurn: emptyTurn(null),
    speakingLine: null,
    nextSpeakId: 1,
    pendingReply: null,
    closingReason: null,
    bannerUnclear: false,
    endReason: null,
    error: null,
  };
}

// Call time in ms at `now`, paused time excluded (the "m:ss / 4:00" timer, D-18).
export function callMsAt(s: CallState, now: number): number {
  return s.callMs + (s.callSince !== null ? now - s.callSince : 0);
}

function latestStaffIndex(turns: Turn[]): number {
  for (let i = turns.length - 1; i >= 0; i--) if (turns[i].speaker === "staff") return i;
  return -1;
}

// "Yeh nahi bola" is available (4.3 TAP_UNDO guard plus spec-clarifications.md 0.3).
export function canUndo(s: CallState): boolean {
  if (s.name !== "speaking" && s.name !== "listening" && s.name !== "thinking") return false;
  const i = latestStaffIndex(s.turns);
  if (i < 0) return false;
  if (s.turns[i].status === "unclear") return false;
  return s.currentTurn.firstResultAt === null;
}

function interruptMs(p: Persona): number | null {
  return p.interruptAfterSec === null ? null : p.interruptAfterSec * 1000;
}

// PM-29: owner personas (script null) use the D-35 line for replies, the silence nudge and the unclear line.
// Language: persona.language, but English when englishOnly. Hindi and Hinglish share the same text (D-35, D-6).
export function ownerLine(p: Persona): Line {
  if (p.englishOnly || p.language === "en") return { roman: "Okay, please go on.", deva: null };
  return { roman: "Achha, aur bataiye.", deva: "अच्छा, और बताइए।" };
}

function scriptLine(p: Persona, key: "silenceNudge" | "unclear"): { line: Line; source: Turn["replySource"] } {
  if (p.script === null) return { line: ownerLine(p), source: "fallback" };
  return { line: p.script[key], source: "script" };
}

class Draft {
  s: CallState;
  fx: CallEffect[] = [];
  constructor(
    state: CallState,
    readonly now: number,
  ) {
    this.s = {
      ...state,
      turns: [...state.turns],
      engineHistory: [...state.engineHistory],
      currentTurn: { ...state.currentTurn },
    };
  }

  log(event: string, data: Record<string, unknown> = {}) {
    this.fx.push({ type: "log", event, data: { callId: this.s.callId, ...data } });
  }

  setTimer(event: TimerEvent, ms: number) {
    this.fx.push({ type: "setTimer", event, ms: Math.max(0, ms) });
  }

  clearTimer(event: TimerEvent) {
    this.fx.push({ type: "clearTimer", event });
  }

  startRec() {
    this.fx.push({ type: "startRecognizer" });
  }

  stopRec() {
    this.fx.push({ type: "stopRecognizer" });
    this.s.recRunning = false;
  }

  turnId(): string {
    return `t${this.s.nextTurnNo++}`;
  }

  resetTurn() {
    this.s.currentTurn = emptyTurn(this.now);
    this.clearTimer("TURN_END_TIMER");
    this.clearTimer("SPEECH_END_EMPTY");
    this.clearTimer("HARD_INTERRUPT");
  }

  callMs(): number {
    return callMsAt(this.s, this.now);
  }

  stopCallTimer() {
    this.s.callMs = this.callMs();
    this.s.callSince = null;
    this.clearTimer("CALL_TIMER");
  }

  resetSilence() {
    this.s.silentListenMs = 0;
    this.s.silentSince = null;
    this.s.nudged = false;
    this.clearTimer("SILENCE_TICK");
  }

  // Guest or app line. Half duplex (D-17): with headphones off the recogniser is stopped before speech;
  // with headphones on it runs during speech so staff can talk over the guest.
  speak(line: Line, why: SpeakWhy, kind: Turn["kind"], replySource: Turn["replySource"]) {
    const s = this.s;
    this.stopRec();
    s.micGuard = false; // PM-76: every speak clears the guard
    this.clearTimer("MIC_GUARD");
    this.clearTimer("PTT_LIMIT");
    if (s.headphones && !s.pushToTalk) {
      this.resetTurn();
      this.startRec();
    }
    const id = this.turnId();
    s.turns.push({
      id,
      speaker: "guest",
      text: line.roman,
      textDeva: line.deva,
      ...(line.en ? { textEn: line.en } : {}),
      status: "ok",
      kind,
      atMs: this.callMs(),
      durationMs: 0,
      confidence: null,
      sttSource: null,
      replySource,
      ttsSource: "browser",
    });
    const speakId = s.nextSpeakId++;
    s.speakingLine = { line, why, turnId: id, speakId };
    s.name = why === "unclear" ? "unclear" : "speaking";
    this.fx.push({ type: "speak", speakId, line, why, turnId: id });
  }

  setGuestDuration(status: Turn["status"]) {
    const sl = this.s.speakingLine;
    if (!sl) return;
    const i = this.s.turns.findIndex((t) => t.id === sl.turnId);
    if (i >= 0) {
      const t = this.s.turns[i];
      this.s.turns[i] = { ...t, status, durationMs: Math.max(0, this.callMs() - t.atMs) };
    }
  }

  end(reason: EndReason, cancel: boolean) {
    if (cancel) this.fx.push({ type: "cancelSpeech" });
    this.stopRec();
    this.stopCallTimer();
    this.s.silentListenMs += this.s.silentSince !== null ? this.now - this.s.silentSince : 0;
    this.s.silentSince = null;
    for (const t of ALL_TIMERS) this.clearTimer(t);
    this.s.name = "ended";
    this.s.endReason = reason;
    this.s.speakingLine = null;
    this.s.pendingReply = null;
    this.s.bannerUnclear = false;
    this.fx.push({ type: "saveAttempt" });
  }

  // Staff turn ends (TURN_END_TIMER, SPEECH_END_EMPTY, HARD_INTERRUPT or PTT_UP with no result).
  finaliseTurn(interrupted: boolean) {
    const s = this.s;
    const ct = s.currentTurn;
    this.stopRec();
    s.pttHeld = false; // review B-1: the hold ends with the turn (also on the Hard interrupt path)
    this.clearTimer("PTT_LIMIT");
    this.clearTimer("TURN_END_TIMER");
    this.clearTimer("SPEECH_END_EMPTY");
    this.clearTimer("HARD_INTERRUPT");

    const start = ct.firstResultAt ?? ct.speechStartAt ?? this.now;
    const atMs = Math.max(0, this.callMs() - (this.now - start));
    const durationMs = ct.lastResultAt !== null ? Math.max(0, ct.lastResultAt - start) : 0;
    const turnIndex = s.turns.length;
    this.log("turn_end", { turnIndex, ms: this.callMs() });
    s.currentTurn = emptyTurn(null); // the finished turn is no longer the current one

    const isEnd = matchCommand(ct.text, ["end"]) === "end";
    const rule: UnclearRule | null = isEnd || interrupted ? null : isUnclear(ct);
    const status: Turn["status"] = rule !== null ? "unclear" : interrupted ? "interrupted" : "ok";
    const id = this.turnId();
    s.turns.push({
      id,
      speaker: "staff",
      text: ct.text,
      textDeva: null,
      status,
      kind: "staff",
      atMs,
      durationMs,
      confidence: ct.confidence,
      sttSource: "browser",
      replySource: null,
      ttsSource: null,
    });

    if (isEnd) {
      this.end("staff_command", false);
      return;
    }

    if (rule !== null) {
      // unclear (entry): banner, streak, push-to-talk switch, unclear line, silence counter reset.
      s.bannerUnclear = true;
      s.unclearStreak += 1;
      this.log("unclear_turn", { rule });
      if (s.unclearStreak >= TIMINGS.pushToTalkAfter && !s.pushToTalk) {
        s.pushToTalk = true;
        this.log("push_to_talk_on");
      }
      this.resetSilence();
      const u = scriptLine(s.persona, "unclear");
      this.speak(u.line, "unclear", "unclear", u.source);
      return;
    }

    // Clear turn (4.3 notes).
    s.unclearStreak = 0;
    s.bannerUnclear = false;
    this.resetSilence();
    s.name = "thinking";
    s.pendingReply = { turnId: id, interrupted };
    this.fx.push({ type: "requestReply", turnId: id, text: ct.text, interrupted });
  }

  // Silent listening counter (D-14, 4.3 notes): counts only in `listening`, with no speech result yet in the
  // current turn, and with the recogniser running (in push-to-talk mode: with the button not held).
  // PM-77: the mic guard is not silent listening.
  updateSilence() {
    const s = this.s;
    const counting =
      s.name === "listening" &&
      !s.micGuard &&
      s.currentTurn.firstResultAt === null &&
      (s.pushToTalk ? !s.pttHeld : s.recRunning);
    if (counting && s.silentSince === null) {
      s.silentSince = this.now;
      const target = s.nudged ? TIMINGS.pauseMs : TIMINGS.nudgeMs;
      this.setTimer("SILENCE_TICK", target - s.silentListenMs);
    } else if (!counting && s.silentSince !== null) {
      s.silentListenMs += this.now - s.silentSince;
      s.silentSince = null;
      this.clearTimer("SILENCE_TICK");
    }
  }

  done(): Step {
    this.updateSilence();
    return { state: this.s, effects: this.fx };
  }
}

export function callReducer(state: CallState, ev: CallEvent): Step {
  const d = new Draft(state, ev.now);
  const s = d.s;
  const ct = s.currentTurn;
  const now = ev.now;

  // Transitions that apply in many states.
  if (s.name === "ended") return { state, effects: [] }; // PM-61: ended is final, also for late errors
  if (ev.type === "MIC_DENIED" || ev.type === "FATAL_ERROR") {
    d.fx.push({ type: "cancelSpeech" });
    d.stopRec();
    d.stopCallTimer();
    for (const t of ALL_TIMERS) d.clearTimer(t);
    s.silentSince = null;
    s.speakingLine = null;
    s.pendingReply = null;
    s.name = "error";
    s.error = ev.type === "MIC_DENIED" ? "mic" : ev.kind;
    return d.done();
  }
  if (ev.type === "TAP_END") {
    if (s.name === "idle" || s.name === "error") {
      // PM-60: before CALL_START or after an error nothing is saved; stop everything, the page goes to S4.
      d.fx.push({ type: "cancelSpeech" });
      d.stopRec();
      d.stopCallTimer();
      for (const t of ALL_TIMERS) d.clearTimer(t);
      return d.done();
    }
    d.end("end_button", true);
    return d.done();
  }
  if (ev.type === "CALL_TIMER") {
    if (s.callSince !== null && d.callMs() >= TIMINGS.callLimitMs) d.end("timeout", true);
    return d.done();
  }
  if (ev.type === "REC_STARTED") {
    s.recRunning = true;
    return d.done();
  }
  if (ev.type === "REC_STOPPED") {
    s.recRunning = false;
    return d.done();
  }
  if (ev.type === "TAP_UNDO") {
    if (!canUndo(s)) return { state, effects: [] };
    d.fx.push({ type: "cancelSpeech" });
    const i = latestStaffIndex(s.turns);
    const staffId = s.turns[i].id;
    const next = s.turns[i + 1];
    const removeGuest = next !== undefined && next.speaker === "guest";
    s.turns.splice(i, removeGuest ? 2 : 1);
    if (s.pendingReply && s.pendingReply.turnId === staffId) {
      s.pendingReply = null; // reply not ready yet: nothing was pushed to engineHistory
    } else if (removeGuest && s.engineHistory.length > 0) {
      s.engineState = s.engineHistory.pop()!;
    }
    s.speakingLine = null;
    s.closingReason = null;
    s.name = "listening";
    d.resetTurn();
    d.resetSilence();
    // PM-77: in the guard the guard keeps running and the mic opens at its end.
    if (!s.micGuard) {
      d.clearTimer("MIC_GUARD");
      if (!s.pushToTalk) d.startRec();
    }
    d.log("undo_turn");
    return d.done();
  }

  switch (s.name) {
    case "idle":
      if (ev.type === "CALL_START") {
        s.callSince = now;
        s.callMs = 0;
        d.setTimer("CALL_TIMER", TIMINGS.callLimitMs);
        d.speak(s.persona.opening, "opening", "opening", "script");
      }
      break;

    case "speaking":
    case "unclear":
      if (ev.type === "SPEECH_STARTED" && s.speakingLine?.speakId === ev.speakId) {
        if (s.name === "unclear") s.name = "speaking";
        const gi = s.turns.findIndex((t) => t.id === s.speakingLine!.turnId);
        if (ev.ttsSource && gi >= 0) s.turns[gi] = { ...s.turns[gi], ttsSource: ev.ttsSource };
        if (s.speakingLine.why === "reply" || s.speakingLine.why === "closing") {
          d.log("guest_audio_start", { turnIndex: s.turns.findIndex((t) => t.id === s.speakingLine!.turnId), ms: d.callMs() });
        }
      } else if (ev.type === "SPEECH_DONE" && s.speakingLine?.speakId === ev.speakId) {
        d.setGuestDuration("ok");
        if (s.speakingLine.why === "closing" && s.closingReason !== null) {
          d.end(s.closingReason, false);
          break;
        }
        s.speakingLine = null;
        s.name = "listening";
        if (!s.headphones) {
          d.resetTurn();
          s.micGuard = true; // PM-76, in push-to-talk mode too
          d.setTimer("MIC_GUARD", TIMINGS.micGuardMs);
        }
      } else if (ev.type === "TAP_GUEST_BUBBLE" && s.name === "speaking") {
        d.fx.push({ type: "cancelSpeech" });
        d.setGuestDuration("cut");
        s.speakingLine = null;
        s.closingReason = null;
        s.name = "listening";
        d.resetTurn();
        if (!s.pushToTalk) d.startRec();
      } else if (ev.type === "STT_RESULT" && s.name === "speaking" && s.headphones) {
        d.fx.push({ type: "cancelSpeech" });
        d.setGuestDuration("cut");
        s.speakingLine = null;
        s.closingReason = null;
        s.name = "listening";
        applyResult(d, ev);
      }
      break;

    case "listening":
      if (ev.type === "MIC_GUARD") {
        if (s.micGuard) {
          s.micGuard = false;
          s.currentTurn.startedAt = now;
          if (!s.pushToTalk || s.pttHeld) d.startRec();
          if (s.pushToTalk && s.pttHeld) d.setTimer("PTT_LIMIT", TIMINGS.pttMaxMs);
        }
      } else if (s.micGuard && (ev.type === "STT_RESULT" || ev.type === "REC_SPEECH_START" || ev.type === "REC_SPEECH_END")) {
        // PM-76: stray input in the guard is ignored.
      } else if (s.micGuard && ev.type === "PTT_DOWN") {
        // PM-77: the hold is kept; the recogniser starts when the guard ends.
        if (s.pushToTalk) s.pttHeld = true;
      } else if (s.micGuard && ev.type === "PTT_UP") {
        // PM-77: the recogniser never started for this press; nothing else happens.
        s.pttHeld = false;
      } else if (ev.type === "STT_RESULT") {
        applyResult(d, ev);
      } else if (ev.type === "REC_SPEECH_START") {
        if (ct.speechStartAt === null) s.currentTurn.speechStartAt = now;
      } else if (ev.type === "REC_SPEECH_END") {
        s.currentTurn.speechEndAt = now;
        if (ct.firstResultAt === null && ct.speechStartAt !== null && now - ct.speechStartAt >= TIMINGS.emptySpeechMinMs) {
          d.setTimer("SPEECH_END_EMPTY", TIMINGS.turnEndMs);
        }
      } else if (ev.type === "SPEECH_END_EMPTY") {
        if (ct.firstResultAt === null && ct.speechEndAt !== null && now - ct.speechEndAt >= TIMINGS.turnEndMs) {
          d.finaliseTurn(false);
        }
      } else if (ev.type === "TURN_END_TIMER") {
        if (ct.lastResultAt !== null && !s.pttHeld && now - ct.lastResultAt >= TIMINGS.turnEndMs) d.finaliseTurn(false);
      } else if (ev.type === "HARD_INTERRUPT") {
        const ms = interruptMs(s.persona);
        if (ms !== null && ct.firstResultAt !== null && now - ct.firstResultAt >= ms) d.finaliseTurn(true);
      } else if (ev.type === "SILENCE_TICK") {
        if (s.silentSince !== null) {
          s.silentListenMs += now - s.silentSince;
          s.silentSince = null;
        }
        if (s.silentListenMs >= TIMINGS.pauseMs) {
          d.stopRec();
          d.stopCallTimer();
          s.name = "paused";
          d.log("call_paused");
        } else if (s.silentListenMs >= TIMINGS.nudgeMs && !s.nudged) {
          s.nudged = true;
          d.log("silence_nudge");
          const n = scriptLine(s.persona, "silenceNudge");
          d.speak(n.line, "nudge", "nudge", n.source);
        }
      } else if (ev.type === "PTT_DOWN") {
        if (s.pushToTalk && !s.pttHeld) {
          s.pttHeld = true;
          d.clearTimer("TURN_END_TIMER");
          d.startRec();
          d.setTimer("PTT_LIMIT", TIMINGS.pttMaxMs);
        }
      } else if (ev.type === "PTT_UP" || ev.type === "PTT_LIMIT") {
        // PM-83: PTT_LIMIT runs the PTT_UP branch exactly (stop and send).
        if (s.pushToTalk && s.pttHeld) {
          s.pttHeld = false;
          d.clearTimer("PTT_LIMIT");
          d.stopRec();
          const wait = ct.lastResultAt === null ? 0 : ct.lastResultAt + TIMINGS.turnEndMs - now;
          if (wait <= 0) d.finaliseTurn(false);
          else d.setTimer("TURN_END_TIMER", wait);
        }
      }
      break;

    case "thinking":
      if (ev.type === "REPLY_READY" && s.pendingReply && s.pendingReply.turnId === ev.turnId) {
        const si = s.turns.findIndex((t) => t.id === ev.turnId);
        if (ev.stt && si >= 0) {
          s.turns[si] = { ...s.turns[si], text: ev.stt.text, confidence: ev.stt.confidence, sttSource: ev.stt.source };
        }
        const staff = s.turns[si];
        const interrupted = s.pendingReply.interrupted;
        let reply: GuestReplyInput;
        let newState: GuestState = s.engineState;
        let source: Turn["replySource"];
        if (ev.reply) {
          reply = ev.reply;
          source = ev.replySource ?? "llm";
          // PM-45 (5.1, D-7): count the LLM kind and add the actions said, so a later scripted fallback and the
          // next request see them; undo restores them by the engineHistory pop below.
          const found = detectActions(staff ? staff.text : "", s.situation);
          newState = {
            pushbacksDone: s.engineState.pushbacksDone + (ev.llmKind === "pushback" ? 1 : 0),
            escalationsUsed: s.engineState.escalationsUsed + (ev.llmKind === "escalate" ? 1 : 0),
            insistsUsed: s.engineState.insistsUsed + (ev.llmKind === "insist" ? 1 : 0),
            actionsSeen: [...s.engineState.actionsSeen, ...found.filter((id) => !s.engineState.actionsSeen.includes(id))],
          };
        } else if (s.persona.script === null) {
          // PM-29: keyless, failed or guarded reply for an owner persona. Engine state does not change (D-35).
          reply = { line: ownerLine(s.persona), kind: "fallback", ends: false, endReason: null };
          source = "fallback";
        } else {
          const r = nextGuestReply(s.engineState, staff ? staff.text : "", s.persona, s.situation, { interrupted });
          reply = { line: r.line, kind: r.kind, ends: r.ends, endReason: r.endReason };
          newState = r.newState;
          source = ev.replySource ?? "script";
        }
        s.engineHistory.push(s.engineState);
        s.engineState = newState;
        s.pendingReply = null;
        s.closingReason = reply.ends ? reply.endReason : null;
        d.speak(reply.line, reply.ends ? "closing" : "reply", reply.kind, source);
      }
      break;

    case "paused":
      if (ev.type === "TAP_RESUME") {
        s.callSince = now;
        d.setTimer("CALL_TIMER", TIMINGS.callLimitMs - s.callMs);
        s.name = "listening";
        d.resetSilence();
        d.resetTurn();
        if (!s.pushToTalk) d.startRec();
      }
      break;

    case "error":
      break;
  }
  return d.done();
}

function applyResult(d: Draft, ev: { now: number; text: string; confidence: number | null }) {
  const s = d.s;
  const ct = s.currentTurn;
  if (ct.firstResultAt === null) {
    ct.firstResultAt = ev.now;
    const ms = interruptMs(s.persona);
    if (ms !== null) d.setTimer("HARD_INTERRUPT", ms);
  }
  ct.lastResultAt = ev.now;
  ct.text = ev.text;
  ct.confidence = ev.confidence;
  d.clearTimer("SPEECH_END_EMPTY");
  if (!s.pttHeld) d.setTimer("TURN_END_TIMER", TIMINGS.turnEndMs);
}
