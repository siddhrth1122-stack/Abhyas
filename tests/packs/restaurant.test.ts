import { describe, expect, it } from "vitest";
import { PACKS } from "../../src/lib/businessTypes";
import { type GuestReply, type GuestState, initialGuestState, nextGuestReply } from "../../src/lib/engine/scriptedGuest";
import { restaurantPack } from "../../src/lib/seed/packs/restaurant";
import type { Line, Persona, Script, Situation, Text3 } from "../../src/lib/types";

// WP-G1 Restaurant/cafe starter pack (spec 5.1): AC-24 count, AC-25, AC-28, AC-63 content part.

const words = (s: string) => s.trim().split(/\s+/).length;

function scriptLines(s: Script): Line[] {
  const lines = [s.opening, ...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose, s.silenceNudge, s.unclear];
  return s.interrupt ? [...lines, s.interrupt] : lines;
}

function lineTexts(l: Line): string[] {
  return l.deva === null ? [l.roman] : [l.roman, l.deva];
}

function text3s(s: Situation): Text3[] {
  const out: Text3[] = [s.title, s.briefing, ...s.facts];
  for (const a of s.actions) out.push(a.label, a.praise, a.miss, a.suggestedLine);
  for (const b of s.banned) out.push(b.miss, b.suggestedLine);
  for (const p of s.personas) out.push(p.description);
  return out;
}

// Every text of the pack, including persona names, openings and script lines (arch R2-23.5).
function allTexts(s: Situation): string[] {
  const out: string[] = [];
  for (const t of text3s(s)) out.push(t.hi, t.hinglish, t.hinglishDeva, t.en);
  for (const b of s.banned) out.push(b.phrase.roman, b.phrase.deva);
  for (const p of s.personas) {
    out.push(p.name, ...lineTexts(p.opening));
    if (p.script) for (const l of scriptLines(p.script)) out.push(...lineTexts(l));
  }
  return out;
}

const scripted = restaurantPack[0];
const byDifficulty = (d: Persona["difficulty"]) => scripted.personas.find((p) => p.difficulty === d)!;

function run(p: Persona, texts: string[]): GuestReply[] {
  let state: GuestState = initialGuestState();
  return texts.map((t) => {
    const r = nextGuestReply(state, t, p, scripted);
    state = r.newState;
    return r;
  });
}

describe("AC-24 restaurant starter pack count", () => {
  it("the restaurant type maps to this pack", () => {
    expect(PACKS.restaurant).toBe(restaurantPack);
  });

  it("has 6 situations, each with exactly one Easy, one Medium and one Hard persona", () => {
    expect(restaurantPack).toHaveLength(6);
    for (const s of restaurantPack) {
      expect(s.source).toBe("seed");
      expect(s.personas.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
      expect(s.personas.map((p) => p.pushbacks)).toEqual([1, 2, 3]);
      expect(s.personas.map((p) => p.interruptAfterSec)).toEqual([null, null, 20]);
    }
  });

  it("the scripted situation (Long wait) is first; the other five have no scripts", () => {
    expect(scripted.id).toBe("sit-long-wait");
    expect(scripted.personas.every((p) => p.script !== null)).toBe(true);
    for (const s of restaurantPack.slice(1)) expect(s.personas.every((p) => p.script === null)).toBe(true);
  });
});

describe("AC-25 scripted situation", () => {
  it("one persona each in English, Hindi and Hinglish", () => {
    expect(scripted.personas.map((p) => p.language)).toEqual(["en", "hi", "hinglish"]);
  });

  it("every script line has fewer than 25 words", () => {
    for (const p of scripted.personas) {
      for (const l of scriptLines(p.script!)) for (const t of lineTexts(l)) expect(words(t)).toBeLessThan(25);
    }
  });

  it("interrupt prefix plus any Hard reply line has fewer than 25 words", () => {
    const s = byDifficulty("hard").script!;
    expect(s.interrupt).not.toBeNull();
    for (const l of [...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose]) {
      expect(words(`${s.interrupt!.roman} ${l.roman}`)).toBeLessThan(25);
      expect(words(`${s.interrupt!.deva} ${l.deva}`)).toBeLessThan(25);
    }
  });

  it("script shape: opening equals persona opening, pushbacks length equals persona.pushbacks", () => {
    for (const p of scripted.personas) {
      const s = p.script!;
      expect(s.opening).toEqual(p.opening);
      expect(s.pushbacks).toHaveLength(p.pushbacks);
      expect(s.interrupt === null).toBe(p.difficulty !== "hard");
      for (const l of scriptLines(s)) expect(l.deva === null).toBe(p.language === "en");
    }
  });

  it("Easy: all actions said, no banned phrase: 1 pushback then acceptance", () => {
    const p = byDifficulty("easy");
    const r = run(p, ["Sorry, let me check with the kitchen", "Your food will be here in 10 minutes, and a free soup while you wait"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "acceptance"]);
    expect(r[0].line).toEqual(p.script!.pushbacks[0]);
    expect(r[1].line).toEqual(p.script!.acceptance);
    expect(r[1].endReason).toBe("guest_closed");
    expect(r[1].newState.actionsSeen.sort()).toEqual(["apologise", "check_kitchen", "give_wait_time", "offer_snack"]);
  });

  it("Medium: all actions said, no banned phrase: 2 pushbacks then acceptance", () => {
    const p = byDifficulty("medium");
    const r = run(p, ["माफ़ कीजिए, मैं अभी रसोई में देखकर आता हूँ", "खाना दस मिनट में आ जाएगा", "तब तक मुफ़्त सूप भेजता हूँ"]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "pushback", "acceptance"]);
    expect(r[1].line).toEqual(p.script!.pushbacks[1]);
    expect(r[2].line).toEqual(p.script!.acceptance);
    expect(r[2].endReason).toBe("guest_closed");
    expect(r[2].newState.actionsSeen.sort()).toEqual(["apologise", "check_kitchen", "give_wait_time", "offer_snack"]);
  });

  it("Hard: all actions said, no banned phrase: 3 pushbacks then acceptance", () => {
    const p = byDifficulty("hard");
    const r = run(p, [
      "Sorry sir, der ho gayi",
      "Main abhi kitchen mein check karta hoon",
      "Khaana 10 minute mein aa jayega",
      "Tab tak free soup bhejta hoon",
    ]);
    expect(r.map((x) => x.kind)).toEqual(["pushback", "pushback", "pushback", "acceptance"]);
    expect(r[2].line).toEqual(p.script!.pushbacks[2]);
    expect(r[3].line).toEqual(p.script!.acceptance);
    expect(r[3].endReason).toBe("guest_closed");
    expect(r.slice(0, 3).every((x) => !x.ends)).toBe(true);
    expect(r[3].newState.actionsSeen.sort()).toEqual(["apologise", "check_kitchen", "give_wait_time", "offer_snack"]);
  });
});

describe("AC-28 starter situation content", () => {
  it("1 to 6 actions and 0 to 5 banned phrases per situation", () => {
    for (const s of restaurantPack) {
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(6);
      expect(s.banned.length).toBeGreaterThanOrEqual(0);
      expect(s.banned.length).toBeLessThanOrEqual(5);
    }
  });

  it("every text is non-empty in hi, hinglish, hinglishDeva and en", () => {
    for (const s of restaurantPack) {
      for (const t of text3s(s)) {
        for (const v of [t.hi, t.hinglish, t.hinglishDeva, t.en]) {
          expect(typeof v).toBe("string");
          expect(v.trim()).not.toBe("");
        }
      }
    }
  });

  it("R1 AC-33: no accent, pronunciation, grammar or fluency words anywhere", () => {
    const forbidden = ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"];
    for (const s of restaurantPack) {
      for (const t of allTexts(s)) for (const f of forbidden) expect(t.toLowerCase()).not.toContain(f);
    }
  });
});

describe("AC-63 content part: customer wording", () => {
  it("no pack text contains guest or hotel words", () => {
    const words63 = ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"];
    for (const s of restaurantPack) for (const t of allTexts(s)) for (const w of words63) expect(t).not.toContain(w);
  });
});
