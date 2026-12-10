import { describe, expect, it } from "vitest";
import { PACKS } from "../../src/lib/businessTypes";
import { detectActions, detectBanned } from "../../src/lib/detection/detect";
import { containsKeyword, tokens } from "../../src/lib/detection/normalize";
import { type GuestState, initialGuestState, nextGuestReply } from "../../src/lib/engine/scriptedGuest";
import { clinicPack } from "../../src/lib/seed/packs/clinic";
import { FORBIDDEN_TERMS } from "../../src/lib/server/llmScoring";
import { MAX_OPENING_WORDS } from "../../src/lib/server/prompts/personas";
import type { Line, Persona, Script, Situation, Text3 } from "../../src/lib/types";

// WP-G4 Clinic & pharmacy starter pack (spec 5.1): AC-24 count, AC-25, AC-28, AC-29, AC-63 content part.

const words = (s: string) => s.trim().split(/\s+/).length;
const text3 = (t: Text3) => [t.hi, t.hinglish, t.hinglishDeva, t.en];
const lines = (l: Line) => (l.deva === null ? [l.roman] : [l.roman, l.deva]);

function scriptLines(s: Script): Line[] {
  const all = [s.opening, ...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose, s.silenceNudge, s.unclear];
  return s.interrupt ? [...all, s.interrupt] : all;
}

// Every string of a situation that a staff member can see or hear.
function allStrings(s: Situation): string[] {
  const out: string[] = [...text3(s.title), ...text3(s.briefing), ...s.facts.flatMap(text3)];
  for (const a of s.actions) out.push(...text3(a.label), ...text3(a.praise), ...text3(a.miss), ...text3(a.suggestedLine));
  for (const b of s.banned) out.push(b.phrase.roman, b.phrase.deva, ...text3(b.miss), ...text3(b.suggestedLine));
  for (const p of s.personas) {
    out.push(p.name, ...text3(p.description), ...lines(p.opening));
    if (p.script) for (const l of scriptLines(p.script)) out.push(...lines(l));
  }
  return out;
}

const langText = (t: Text3, p: Persona) => (p.language === "en" ? t.en : p.language === "hi" ? t.hi : t.hinglish);

describe("AC-24 clinic pack count", () => {
  it("has 6 situations, the scripted long wait first, and is the clinic entry of PACKS", () => {
    expect(clinicPack).toHaveLength(6);
    expect(PACKS.clinic).toBe(clinicPack);
    expect(clinicPack[0].title.en).toBe("Long wait for doctor");
    expect(clinicPack[0].personas.every((p) => p.script !== null)).toBe(true);
    for (const s of clinicPack.slice(1)) expect(s.personas.every((p) => p.script === null)).toBe(true);
  });

  it("each situation has Easy, Medium and Hard personas in English, Hindi and Hinglish", () => {
    for (const s of clinicPack) {
      expect(s.personas.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
      expect(s.personas.map((p) => p.language)).toEqual(["en", "hi", "hinglish"]);
      expect(s.personas.map((p) => p.pushbacks)).toEqual([1, 2, 3]);
      expect(s.personas.map((p) => p.interruptAfterSec)).toEqual([null, null, 20]);
      for (const p of s.personas) expect(p.englishOnly).toBe(p.language === "en");
    }
  });

  it("ids follow the starter id rules and are unique within the pack", () => {
    const sids = clinicPack.map((s) => s.id);
    const pids = clinicPack.flatMap((s) => s.personas.map((p) => p.id));
    expect(new Set(sids).size).toBe(sids.length);
    expect(new Set(pids).size).toBe(pids.length);
    for (const id of sids) expect(id).toMatch(/^sit-[a-z]+(-[a-z]+)*$/);
    for (const id of pids) expect(id).toMatch(/^p-[a-z]+$/);
    for (const s of clinicPack) {
      for (const x of [...s.actions, ...s.banned]) expect(x.id).toMatch(/^[a-z]+(_[a-z]+)*$/);
      for (const id of [s.id, ...s.personas.map((p) => p.id)]) expect(id).toMatch(/[g-z]/);
      expect(s.source).toBe("seed");
    }
  });
});

describe("AC-25 scripted situation", () => {
  const s = clinicPack[0];

  it("every script line has fewer than 25 words, also with the interrupt prefix", () => {
    for (const p of s.personas) {
      const sc = p.script!;
      expect(p.opening).toEqual(sc.opening);
      expect(sc.pushbacks).toHaveLength(p.pushbacks);
      expect(sc.interrupt === null).toBe(p.difficulty !== "hard");
      for (const l of scriptLines(sc)) for (const t of lines(l)) expect(words(t)).toBeLessThan(25);
      expect(lines(sc.opening).length).toBe(p.language === "en" ? 1 : 2);
      if (sc.interrupt) {
        for (const l of [...sc.pushbacks, ...sc.escalations, sc.insist, sc.acceptance, sc.unhappyClose]) {
          expect(words(`${sc.interrupt.roman} ${l.roman}`)).toBeLessThan(25);
        }
      }
    }
  });

  it("with all actions said and no banned phrase, Easy, Medium and Hard give exactly 1, 2 and 3 pushbacks, then acceptance", () => {
    for (const p of s.personas) {
      const said = s.actions.map((a) => langText(a.suggestedLine, p)).join(" ");
      let state: GuestState = initialGuestState();
      const kinds: string[] = [];
      for (let i = 0; i <= p.pushbacks; i++) {
        const r = nextGuestReply(state, said, p, s);
        state = r.newState;
        kinds.push(r.kind);
        if (r.ends) expect(r.endReason).toBe("guest_closed");
      }
      expect(kinds).toEqual([...Array(p.pushbacks).fill("pushback"), "acceptance"]);
    }
  });

  it("one action per turn in the persona's language also ends in acceptance after the pushbacks", () => {
    for (const p of s.personas) {
      let state: GuestState = initialGuestState();
      const kinds: string[] = [];
      for (const a of s.actions) {
        const r = nextGuestReply(state, langText(a.suggestedLine, p), p, s);
        state = r.newState;
        kinds.push(r.kind);
        if (r.ends) break;
      }
      expect(kinds.slice(0, p.pushbacks)).toEqual(Array(p.pushbacks).fill("pushback"));
      expect(kinds[p.pushbacks]).toBe("acceptance");
    }
  });

  it("a banned phrase escalates and does not count as a pushback", () => {
    for (const p of s.personas) {
      const r = nextGuestReply(initialGuestState(), s.banned[0].phrase.roman, p, s);
      expect(r.kind).toBe("escalation");
      expect(r.newState.pushbacksDone).toBe(0);
    }
  });
});

describe("AC-28 clinic content", () => {
  it("1 to 6 actions, 0 to 5 banned phrases, non-empty text in hi, hinglish, hinglishDeva and en", () => {
    for (const s of clinicPack) {
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(6);
      expect(s.banned.length).toBeLessThanOrEqual(5);
      const texts: Text3[] = [s.title, s.briefing, ...s.facts];
      for (const a of s.actions) texts.push(a.label, a.praise, a.miss, a.suggestedLine);
      for (const b of s.banned) texts.push(b.miss, b.suggestedLine);
      for (const p of s.personas) texts.push(p.description);
      for (const t of texts) for (const x of text3(t)) expect(x.trim()).not.toBe("");
      for (const p of s.personas) expect(p.description.hinglishDeva).toBe(p.description.hi);
      expect(s.facts.length).toBeGreaterThan(0);
    }
  });

  it("the R1 AC-33 word check passes over all of it", () => {
    for (const s of clinicPack) {
      for (const str of allStrings(s)) for (const term of FORBIDDEN_TERMS) expect(str.toLowerCase()).not.toContain(term);
    }
  });

  it("openings have fewer than 25 words; deva is null exactly for English personas", () => {
    for (const s of clinicPack) {
      for (const p of s.personas) {
        for (const t of lines(p.opening)) expect(words(t)).toBeLessThan(MAX_OPENING_WORDS);
        expect(p.opening.deva === null).toBe(p.language === "en");
      }
    }
  });

  it("word budget of spec-clarifications 11.3: praise <= 8, miss <= 12, suggested line <= 16 words", () => {
    for (const s of clinicPack) {
      for (const a of s.actions) {
        for (const t of text3(a.praise)) expect(words(t)).toBeLessThanOrEqual(8);
        for (const t of text3(a.miss)) expect(words(t)).toBeLessThanOrEqual(12);
        for (const t of text3(a.suggestedLine)) expect(words(t)).toBeLessThanOrEqual(16);
      }
      for (const b of s.banned) {
        for (const t of text3(b.miss)) expect(words(t)).toBeLessThanOrEqual(12);
        for (const t of text3(b.suggestedLine)) expect(words(t)).toBeLessThanOrEqual(16);
      }
    }
  });

  it("keyword lists: each better line is detected as its action in all four texts and hits no banned phrase", () => {
    for (const s of clinicPack) {
      for (const a of s.actions) {
        for (const t of text3(a.suggestedLine)) {
          expect(detectActions(t, s), `${s.id} ${a.id}: ${t}`).toContain(a.id);
          expect(detectBanned(t, s), `${s.id} ${a.id}: ${t}`).toEqual([]);
        }
      }
      for (const b of s.banned) {
        expect(detectBanned(b.phrase.roman, s)).toContain(b.id);
        expect(detectBanned(b.phrase.deva, s)).toContain(b.id);
        for (const t of text3(b.suggestedLine)) expect(detectBanned(t, s), `${s.id} ${b.id}: ${t}`).toEqual([]);
      }
    }
  });
});

// AC-29 review checklist (spec 5.1, OQ-11). The automated part checks the referral action and a list of medicine
// names, dose words and diagnoses; a person still reviews the content (assumptions A-16).
const REFERRAL_WORDS = ["doctor", "pharmacist", "डॉक्टर", "फ़ार्मासिस्ट", "फार्मासिस्ट"];
const MEDICAL_TERMS = [
  // medicine names
  "paracetamol", "crocin", "dolo", "calpol", "ibuprofen", "combiflam", "aspirin", "disprin", "amoxicillin",
  "azithromycin", "cetirizine", "metformin", "insulin", "antibiotic", "antibiotics", "pantoprazole", "omeprazole",
  "पैरासिटामोल", "क्रोसिन", "डोलो", "एंटीबायोटिक", "इंसुलिन",
  // doses and forms
  "mg", "ml", "milligram", "dose", "dosage", "khuraak", "khurak", "tablet", "tablets", "goli", "capsule", "syrup",
  "drops", "times a day", "din mein do baar", "din mein teen baar",
  "खुराक", "टैबलेट", "गोली", "कैप्सूल", "सिरप", "मिलीग्राम",
  // diagnoses
  "diabetes", "sugar", "bp", "blood pressure", "fever", "bukhar", "bukhaar", "infection", "dengue", "malaria",
  "typhoid", "covid", "cancer", "viral", "allergy", "asthma", "diagnosis", "thyroid", "pneumonia", "heart attack",
  "बुखार", "डायबिटीज़", "शुगर", "इन्फेक्शन", "डेंगू", "मलेरिया", "टाइफाइड", "वायरल", "एलर्जी", "बीपी",
];

describe("AC-29 clinic: no medical advice, referral to doctor or pharmacist", () => {
  it("every situation has an action whose label and better line refer to the doctor or pharmacist in all four texts", () => {
    for (const s of clinicPack) {
      const refer = s.actions.filter((a) =>
        [...text3(a.label), ...text3(a.suggestedLine)].every((t) => REFERRAL_WORDS.some((w) => t.toLowerCase().includes(w))),
      );
      expect(refer.length, s.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("no action, banned phrase, suggested line, script line or other text names a medicine, dose or diagnosis", () => {
    for (const s of clinicPack) {
      for (const str of allStrings(s)) {
        const t = tokens(str);
        for (const term of MEDICAL_TERMS) expect(containsKeyword(t, term), `${s.id}: "${term}" in "${str}"`).toBe(false);
      }
    }
  });
});

describe("AC-63 content part: customer wording", () => {
  it("no clinic text contains guest or hotel words", () => {
    const banned = ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"];
    for (const s of clinicPack) for (const str of allStrings(s)) for (const w of banned) expect(str, s.id).not.toContain(w);
  });
});
