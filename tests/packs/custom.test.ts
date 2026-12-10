import { describe, expect, it } from "vitest";
import { PACKS } from "../../src/lib/businessTypes";
import { type GuestReply, type GuestState, initialGuestState, nextGuestReply } from "../../src/lib/engine/scriptedGuest";
import { customPack } from "../../src/lib/seed/packs/custom";
import type { Line, Persona, Script, Situation, Text3 } from "../../src/lib/types";

// WP-G6 Custom starter pack (spec 5.1): AC-24 count, AC-25, AC-28, AC-63 content part.

const words = (s: string) => s.trim().split(/\s+/).length;
const isText3 = (t: Text3) =>
  [t.hi, t.hinglish, t.hinglishDeva, t.en].every((s) => typeof s === "string" && s.trim() !== "");

function scriptLines(s: Script): Line[] {
  const lines = [s.opening, ...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose, s.silenceNudge, s.unclear];
  return s.interrupt ? [...lines, s.interrupt] : lines;
}

function texts(s: Situation): Text3[] {
  const out: Text3[] = [s.title, s.briefing, ...s.facts];
  for (const a of s.actions) out.push(a.label, a.praise, a.miss, a.suggestedLine);
  for (const b of s.banned) out.push(b.miss, b.suggestedLine);
  for (const p of s.personas) out.push(p.description);
  return out;
}

const scripted = customPack[0];

describe("AC-24 count", () => {
  it("the custom type's starter pack has 6 situations, each with Easy, Medium and Hard personas", () => {
    expect(PACKS.custom).toBe(customPack);
    expect(customPack).toHaveLength(6);
    for (const s of customPack) expect(s.personas.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
  });

  it("situation ids are unique; persona ids are unique within the pack", () => {
    const sids = customPack.map((s) => s.id);
    expect(new Set(sids).size).toBe(sids.length);
    const pids = customPack.flatMap((s) => s.personas.map((p) => p.id));
    expect(new Set(pids).size).toBe(pids.length);
  });

  it("the scripted situation is first and is the only one with scripts (spec 5.1)", () => {
    expect(scripted.personas.every((p) => p.script !== null)).toBe(true);
    for (const s of customPack.slice(1)) expect(s.personas.every((p) => p.script === null)).toBe(true);
    expect(scripted.personas.map((p) => p.language).sort()).toEqual(["en", "hi", "hinglish"]);
  });
});

describe("AC-25 scripted situation", () => {
  it("every script line has fewer than 25 words; opening equals the script opening", () => {
    for (const p of scripted.personas) {
      for (const l of scriptLines(p.script!)) {
        expect(words(l.roman)).toBeLessThan(25);
        if (l.deva !== null) expect(words(l.deva)).toBeLessThan(25);
      }
      expect(p.opening).toEqual(p.script!.opening);
      expect(p.script!.pushbacks).toHaveLength(p.pushbacks);
    }
  });

  it("interrupt prefix plus any reply line of the Hard persona has fewer than 25 words", () => {
    const hard = scripted.personas.find((p) => p.difficulty === "hard")!;
    const s = hard.script!;
    expect(s.interrupt).not.toBeNull();
    for (const l of [...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose])
      expect(words(`${s.interrupt!.roman} ${l.roman}`)).toBeLessThan(25);
  });

  // All actions said (each turn is one action's suggested line, in order, cycling) and no banned phrase.
  function run(p: Persona, lang: keyof Text3): GuestReply[] {
    let state: GuestState = initialGuestState();
    const out: GuestReply[] = [];
    for (let i = 0; i <= p.pushbacks; i++) {
      const text = scripted.actions[i % scripted.actions.length].suggestedLine[lang];
      const r = nextGuestReply(state, text, p, scripted);
      state = r.newState;
      out.push(r);
    }
    return out;
  }

  for (const lang of ["hi", "hinglish", "hinglishDeva", "en"] as const) {
    it(`Easy, Medium and Hard give exactly 1, 2 and 3 pushbacks before acceptance (${lang} lines)`, () => {
      const want = { easy: 1, medium: 2, hard: 3 };
      for (const p of scripted.personas) {
        const r = run(p, lang);
        expect(r.map((x) => x.kind)).toEqual([...Array(want[p.difficulty]).fill("pushback"), "acceptance"]);
        expect(r.at(-1)!.endReason).toBe("guest_closed");
        expect(r.at(-1)!.line).toEqual(p.script!.acceptance);
      }
    });
  }
});

describe("AC-28 starter content", () => {
  it("every situation has 1 to 6 actions and 0 to 5 banned phrases", () => {
    for (const s of customPack) {
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(6);
      expect(s.banned.length).toBeGreaterThanOrEqual(0);
      expect(s.banned.length).toBeLessThanOrEqual(5);
    }
  });

  it("every text has hi, hinglish, hinglishDeva and en; description.hinglishDeva equals description.hi", () => {
    for (const s of customPack) {
      for (const t of texts(s)) expect(isText3(t)).toBe(true);
      for (const p of s.personas) expect(p.description.hinglishDeva).toBe(p.description.hi);
    }
  });

  it("every opening has fewer than 25 words; opening.deva is null exactly when language is en", () => {
    for (const s of customPack)
      for (const p of s.personas) {
        expect(words(p.opening.roman)).toBeLessThan(25);
        if (p.opening.deva !== null) expect(words(p.opening.deva)).toBeLessThan(25);
        expect(p.opening.deva === null).toBe(p.language === "en");
      }
  });

  it("R1 AC-33 word check: no accent, pronunciation, grammar or fluency words anywhere in the pack", () => {
    const all = JSON.stringify(customPack).toLowerCase();
    for (const term of ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"])
      expect(all).not.toContain(term);
  });
});

describe("AC-63 content part", () => {
  it("no guest or hotel wording anywhere in the pack", () => {
    const all = JSON.stringify(customPack);
    for (const w of ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"]) expect(all).not.toContain(w);
  });
});
