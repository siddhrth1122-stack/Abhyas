import { describe, expect, it } from "vitest";
import { PACKS } from "../../src/lib/businessTypes";
import { detectActions, detectBanned } from "../../src/lib/detection/detect";
import { initialGuestState, nextGuestReply } from "../../src/lib/engine/scriptedGuest";
import { salonPack } from "../../src/lib/seed/packs/salon";
import type { Line, Persona, Situation, Text3 } from "../../src/lib/types";

// WP-G3 Salon & spa starter pack (spec 5.1): AC-24 count, AC-25, AC-28, AC-63 content part.

const words = (s: string) => s.trim().split(/\s+/).length;
const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];
const isText3 = (t: Text3) =>
  [t.hi, t.hinglish, t.hinglishDeva, t.en].every((s) => typeof s === "string" && s.trim() !== "");

// Every text of the pack (architecture R2-23.5): titles, facts, briefings, action and banned texts, suggested lines,
// praise, miss, persona descriptions, openings, script lines.
function packTexts(s: Situation): string[] {
  const out: unknown[] = [s.title, s.facts, s.briefing];
  for (const a of s.actions) out.push(a.label, a.praise, a.miss, a.suggestedLine);
  for (const b of s.banned) out.push(b.phrase, b.miss, b.suggestedLine);
  for (const p of s.personas) out.push(p.description, p.opening, p.script);
  return out.flatMap(strings);
}

function scriptLines(p: Persona): Line[] {
  const sc = p.script!;
  return [
    sc.opening,
    ...sc.pushbacks,
    ...sc.escalations,
    sc.insist,
    sc.acceptance,
    sc.unhappyClose,
    sc.silenceNudge,
    sc.unclear,
    ...(sc.interrupt ? [sc.interrupt] : []),
  ];
}

const langOf = (p: Persona) => p.language;

describe("AC-24 salon starter pack count", () => {
  it("the salon type's pack is this pack", () => {
    expect(PACKS.salon).toBe(salonPack);
  });

  it("has 6 situations in spec 5.1 order, scripted one first", () => {
    expect(salonPack.map((s) => s.title.en)).toEqual([
      "Late arrival lost slot",
      "Unhappy with haircut",
      "Price higher than quoted",
      "Double-booked appointment",
      "Allergic reaction worry",
      "Walk-in when fully booked",
    ]);
  });

  it("each situation has Easy, Medium and Hard personas and source seed; ids are unique", () => {
    for (const s of salonPack) {
      expect(s.personas.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
      expect(s.personas.map((p) => p.pushbacks)).toEqual([1, 2, 3]);
      expect(s.personas.map((p) => p.interruptAfterSec)).toEqual([null, null, 20]);
      expect(s.source).toBe("seed");
    }
    const sids = salonPack.map((s) => s.id);
    expect(new Set(sids).size).toBe(sids.length);
    const pids = salonPack.flatMap((s) => s.personas.map((p) => p.id));
    expect(new Set(pids).size).toBe(pids.length);
  });

  it("only the first situation is scripted; the others have script null", () => {
    expect(salonPack[0].personas.every((p) => p.script !== null)).toBe(true);
    for (const s of salonPack.slice(1)) expect(s.personas.every((p) => p.script === null)).toBe(true);
  });
});

describe("AC-25 scripted situation", () => {
  const scripted = salonPack[0];

  it("personas speak English, Hindi and Hinglish, one each (R1 D-3); script shape matches the persona", () => {
    expect(scripted.personas.map(langOf).sort()).toEqual(["en", "hi", "hinglish"]);
    for (const p of scripted.personas) {
      const sc = p.script!;
      expect(sc.pushbacks.length).toBe(p.pushbacks);
      expect(sc.interrupt !== null).toBe(p.difficulty === "hard");
      expect(p.opening).toEqual(sc.opening);
      for (const l of scriptLines(p)) expect(l.deva === null).toBe(p.language === "en");
    }
  });

  it("every script line has fewer than 25 words", () => {
    for (const p of scripted.personas)
      for (const l of scriptLines(p)) {
        expect(words(l.roman)).toBeLessThan(25);
        if (l.deva !== null) expect(words(l.deva)).toBeLessThan(25);
      }
  });

  for (const p of scripted.personas) {
    it(`all actions said, no banned phrase: ${p.difficulty} gives exactly ${p.pushbacks} pushbacks, then acceptance`, () => {
      const lang = p.language;
      const allActions = scripted.actions.map((a) => a.suggestedLine[lang]).join(" ");
      expect(detectActions(allActions, scripted)).toEqual(scripted.actions.map((a) => a.id));
      expect(detectBanned(allActions, scripted)).toEqual([]);

      let state = initialGuestState();
      const kinds: string[] = [];
      const turns = [allActions, "Ji", "Ji", "Ji", "Ji", "Ji"];
      for (const t of turns) {
        const r = nextGuestReply(state, t, p, scripted);
        kinds.push(r.kind);
        state = r.newState;
        if (r.ends) {
          expect(r.endReason).toBe("guest_closed");
          expect(r.line).toEqual(p.script!.acceptance);
          break;
        }
      }
      expect(kinds).toEqual([...Array(p.pushbacks).fill("pushback"), "acceptance"]);
    });
  }
});

describe("AC-28 salon situation content", () => {
  const forbidden = ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"];

  for (const s of salonPack) {
    it(`${s.id}: 1 to 6 actions, 0 to 5 banned phrases, text in hi, hinglish, hinglishDeva and en`, () => {
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(6);
      expect(s.banned.length).toBeGreaterThanOrEqual(0);
      expect(s.banned.length).toBeLessThanOrEqual(5);
      const texts: Text3[] = [s.title, s.briefing, ...s.facts];
      for (const a of s.actions) texts.push(a.label, a.praise, a.miss, a.suggestedLine);
      for (const b of s.banned) texts.push(b.miss, b.suggestedLine);
      for (const p of s.personas) texts.push(p.description);
      expect(s.facts.length).toBeGreaterThan(0);
      for (const t of texts) expect(isText3(t)).toBe(true);
    });

    it(`${s.id}: R1 AC-33 word check passes over all text`, () => {
      for (const str of packTexts(s)) for (const f of forbidden) expect(str.toLowerCase()).not.toContain(f);
    });
  }
});

describe("AC-63 salon pack content uses customer wording", () => {
  const hotelWords = ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"];
  for (const s of salonPack) {
    it(`${s.id}: no guest or hotel words`, () => {
      for (const str of packTexts(s)) for (const w of hotelWords) expect(str).not.toContain(w);
    });
  }
});
