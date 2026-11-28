import { describe, expect, it } from "vitest";
import { type GuestReply, type GuestState, initialGuestState, nextGuestReply } from "../src/lib/engine/scriptedGuest";
import { seedDb } from "../src/lib/seed/seed";
import type { Line, Persona, Script } from "../src/lib/types";

// AC-19, AC-20, AC-21 and the engine vectors in spec 4.14.

const situation = seedDb.situations[0];
const persona = (id: string): Persona => situation.personas.find((p) => p.id === id)!;
const emma = persona("p-emma");
const gupta = persona("p-gupta");
const sharma = persona("p-sharma");

function run(p: Persona, texts: string[]): GuestReply[] {
  let state: GuestState = initialGuestState();
  return texts.map((t) => {
    const r = nextGuestReply(state, t, p, situation);
    state = r.newState;
    return r;
  });
}

const words = (s: string) => s.trim().split(/\s+/).length;

function scriptLines(s: Script): Line[] {
  const lines = [s.opening, ...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose, s.silenceNudge, s.unclear];
  return s.interrupt ? [...lines, s.interrupt] : lines;
}

describe("AC-19 line length", () => {
  it("every scripted line has fewer than 25 words", () => {
    for (const p of situation.personas) for (const l of scriptLines(p.script!)) expect(words(l.roman)).toBeLessThan(25);
  });
  it("interrupt prefix plus any Mr. Sharma reply line has fewer than 25 words", () => {
    const s = sharma.script!;
    const replies = [...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose];
    for (const l of replies) expect(words(`${s.interrupt!.roman} ${l.roman}`)).toBeLessThan(25);
  });
});

describe("engine vectors: all actions said early, no banned (AC-20)", () => {
  it("Emma: 1 pushback then acceptance", () => {
    const r = run(emma, ["Sorry, the room will be ready at 2 pm", "Please have some tea, we can keep your bags"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "acceptance"]);
    expect(r[0].line).toEqual(emma.script!.pushbacks[0]);
    expect(r[1].line).toEqual(emma.script!.acceptance);
    expect(r[1].ends).toBe(true);
    expect(r[1].endReason).toBe("guest_closed");
  });

  it("Mrs. Gupta: 2 pushbacks then acceptance", () => {
    const r = run(gupta, ["माफ़ कीजिए, कमरा दो बजे तैयार होगा", "तब तक चाय लीजिए", "सामान हम रख लेते हैं"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "pushback", "acceptance"]);
    expect(r[1].line).toEqual(gupta.script!.pushbacks[1]);
    expect(r[2].endReason).toBe("guest_closed");
  });

  it("Mr. Sharma: 3 pushbacks then acceptance", () => {
    const r = run(sharma, ["Sorry sir, room ready nahi hai", "2 baje tak ready hoga", "Chai lijiye", "Saamaan hum rakh lete hain"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "pushback", "pushback", "acceptance"]);
    expect(r[2].line).toEqual(sharma.script!.pushbacks[2]);
    expect(r[3].endReason).toBe("guest_closed");
    expect(r[3].newState.actionsSeen.sort()).toEqual(["apologise", "exact_time", "keep_luggage", "offer_tea"]);
    expect(r.slice(0, 3).every((x) => !x.ends)).toBe(true);
  });
});

describe("engine vectors: banned (AC-21)", () => {
  it("Mr. Sharma escalates and the pushback count stays 0", () => {
    const r = run(sharma, ["Pata nahi sir", "pata nahi", "nahi pata"]);
    expect(r[0].line.roman).toBe("Pata nahi matlab? Main review likh dunga.");
    expect(r[0].kind).toBe("escalation");
    expect(r[0].newState.pushbacksDone).toBe(0);
    expect(r[1].line).toEqual(sharma.script!.escalations[1]);
    expect(r[2].line).toEqual(sharma.script!.escalations[1]);
    expect(r[2].newState.pushbacksDone).toBe(0);
    expect(r.every((x) => !x.ends)).toBe(true);
  });
});

describe("engine vectors: no actions", () => {
  it("Emma: pushback, insist, insist, unhappy close", () => {
    const r = run(emma, ["Hello", "Okay", "Hmm", "Yes"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "insist", "insist", "unhappy_close"]);
    expect(r[3].line).toEqual(emma.script!.unhappyClose);
    expect(r[3].ends).toBe(true);
    expect(r[3].endReason).toBe("guest_unhappy");
  });
});

describe("engine vectors: interrupt", () => {
  it("Mr. Sharma, interrupted first turn 'Sorry sir' gets the prefix in roman and deva", () => {
    const r = nextGuestReply(initialGuestState(), "Sorry sir", sharma, situation, { interrupted: true });
    expect(r.line.roman).toBe(
      "Ek minute, ek minute. Ready nahi hai matlab? Maine online booking ki thi. Koi bhi room de do, abhi.",
    );
    expect(r.line.deva).toBe(`${sharma.script!.interrupt!.deva} ${sharma.script!.pushbacks[0].deva}`);
    expect(r.kind).toBe("pushback");
  });

  it("without the interrupted flag there is no prefix", () => {
    const r = nextGuestReply(initialGuestState(), "Sorry sir", sharma, situation);
    expect(r.line).toEqual(sharma.script!.pushbacks[0]);
  });
});
