import { describe, expect, it } from "vitest";
import { needsLlm } from "../src/lib/needsLlm";
import { seedDb } from "../src/lib/seed/seed";
import type { Text3 } from "../src/lib/types";

// AC-55 (spec-clarifications 11.3 and 11.7): seed content of the six additional default situations.

const ids = {
  "sit-noise-complaint": {
    actions: ["apologise", "talk_to_room", "offer_room_change", "call_back"],
    banned: ["adjust_kar_lijiye"],
    personas: ["p-nair", "p-verma", "p-rohit"],
  },
  "sit-room-not-as-booked": {
    actions: ["apologise", "check_booking", "offer_booked_room", "give_wait_time"],
    banned: ["galti_nahi"],
    personas: ["p-david", "p-joshi", "p-malhotra"],
  },
  "sit-billing-dispute": {
    actions: ["apologise", "check_register", "remove_charge"],
    banned: ["dena_padega"],
    personas: ["p-rao", "p-agarwal", "p-chauhan"],
  },
  "sit-late-no-booking": {
    actions: ["apologise", "ask_booking_id", "offer_room_tonight", "ask_id"],
    banned: ["kahin_aur"],
    personas: ["p-sophie", "p-yadav", "p-kapoor"],
  },
  "sit-refund-after-cancel": {
    actions: ["apologise", "refund_timeline", "share_reference"],
    banned: ["bank_se_poochiye"],
    personas: ["p-das", "p-saxena", "p-bansal"],
  },
  "sit-walkin-full": {
    actions: ["apologise", "suggest_nearby", "call_ahead", "offer_tomorrow"],
    banned: ["kuch_nahi_kar_sakte"],
    personas: ["p-fernandes", "p-mishra", "p-vikram"],
  },
} as const;

type Row = [string, string, string, string, boolean, string, number, number | null, number, number, string];
const personaRows: Row[] = [
  ["p-nair", "Ms. Nair", "easy", "en", true, "female", 1, null, 1.3, 0.95, "en-GB"],
  ["p-verma", "Mr. Verma", "medium", "hi", false, "male", 2, null, 0.75, 1.05, "hi-IN"],
  ["p-rohit", "Rohit", "hard", "hinglish", false, "male", 3, 20, 0.75, 1.05, "hi-IN"],
  ["p-david", "David", "easy", "en", true, "male", 1, null, 0.75, 1.05, "en-GB"],
  ["p-joshi", "Mrs. Joshi", "medium", "hi", false, "female", 2, null, 1.3, 0.95, "hi-IN"],
  ["p-malhotra", "Mr. Malhotra", "hard", "hinglish", false, "male", 3, 20, 0.75, 1.05, "hi-IN"],
  ["p-rao", "Mr. Rao", "easy", "en", true, "male", 1, null, 0.75, 1.05, "en-GB"],
  ["p-agarwal", "Mrs. Agarwal", "medium", "hi", false, "female", 2, null, 1.3, 0.95, "hi-IN"],
  ["p-chauhan", "Mr. Chauhan", "hard", "hinglish", false, "male", 3, 20, 0.75, 1.05, "hi-IN"],
  ["p-sophie", "Sophie", "easy", "en", true, "female", 1, null, 1.3, 0.95, "en-GB"],
  ["p-yadav", "Mr. Yadav", "medium", "hi", false, "male", 2, null, 0.75, 1.05, "hi-IN"],
  ["p-kapoor", "Mrs. Kapoor", "hard", "hinglish", false, "female", 3, 20, 1.3, 0.95, "hi-IN"],
  ["p-das", "Mr. Das", "easy", "en", true, "male", 1, null, 0.75, 1.05, "en-GB"],
  ["p-saxena", "Mrs. Saxena", "medium", "hi", false, "female", 2, null, 1.3, 0.95, "hi-IN"],
  ["p-bansal", "Mr. Bansal", "hard", "hinglish", false, "male", 3, 20, 0.75, 1.05, "hi-IN"],
  ["p-fernandes", "Mr. Fernandes", "easy", "en", true, "male", 1, null, 0.75, 1.05, "en-GB"],
  ["p-mishra", "Mrs. Mishra", "medium", "hi", false, "female", 2, null, 1.3, 0.95, "hi-IN"],
  ["p-vikram", "Vikram", "hard", "hinglish", false, "male", 3, 20, 0.75, 1.05, "hi-IN"],
];

const words = (s: string) => s.trim().split(/\s+/).length;
const isText3 = (t: Text3) =>
  [t.hi, t.hinglish, t.hinglishDeva, t.en].every((s) => typeof s === "string" && s.trim() !== "");

const all = seedDb.situations;
const extra = all.filter((s) => s.id in ids);
const allPersonas = all.flatMap((s) => s.personas);

describe("AC-55 seed situations", () => {
  it("seed situation ids in order", () => {
    expect(all.map((s) => s.id)).toEqual([
      "sit-early-checkin",
      "sit-noise-complaint",
      "sit-room-not-as-booked",
      "sit-billing-dispute",
      "sit-late-no-booking",
      "sit-refund-after-cancel",
      "sit-walkin-full",
    ]);
  });

  it("action, banned and persona ids equal the 11.3 id table; source seed and createdAt", () => {
    for (const s of extra) {
      const want = ids[s.id as keyof typeof ids];
      expect(s.actions.map((a) => a.id)).toEqual(want.actions);
      expect(s.banned.map((b) => b.id)).toEqual(want.banned);
      expect(s.personas.map((p) => p.id)).toEqual(want.personas);
      expect(s.source).toBe("seed");
      expect(s.createdAt).toBe("2026-11-29T00:00:00.000Z");
    }
  });

  it("every new persona has the fields in the 11.3 persona table", () => {
    const got = extra.flatMap((s) => s.personas);
    expect(got.map((p) => p.id)).toEqual(personaRows.map((r) => r[0]));
    for (const [id, name, difficulty, language, englishOnly, gender, pushbacks, interruptAfterSec, pitch, rate, prefer] of personaRows) {
      const p = got.find((x) => x.id === id)!;
      expect(p).toMatchObject({ name, difficulty, language, englishOnly, gender, pushbacks, interruptAfterSec, script: null });
      expect(p.voice).toEqual({ pitch, rate, prefer });
    }
  });

  it("persona ids are unique across all situations", () => {
    const pids = allPersonas.map((p) => p.id);
    expect(new Set(pids).size).toBe(pids.length);
  });

  it("every opening has fewer than 25 words; opening.deva is null exactly when language is en", () => {
    for (const p of allPersonas) {
      expect(words(p.opening.roman)).toBeLessThan(25);
      if (p.opening.deva !== null) expect(words(p.opening.deva)).toBeLessThan(25);
      expect(p.opening.deva === null).toBe(p.language === "en");
    }
  });

  it("every Text3 field is a non-empty string; description.hinglishDeva equals description.hi", () => {
    for (const s of all) {
      const texts: Text3[] = [s.title, s.briefing, ...s.facts];
      for (const a of s.actions) texts.push(a.label, a.praise, a.miss, a.suggestedLine);
      for (const b of s.banned) texts.push(b.miss, b.suggestedLine);
      for (const p of s.personas) texts.push(p.description);
      for (const t of texts) expect(isText3(t)).toBe(true);
      for (const p of s.personas) expect(p.description.hinglishDeva).toBe(p.description.hi);
    }
  });

  it("each apologise action has the early check-in apologise label, praise, miss and keywords", () => {
    const seedApologise = all[0].actions.find((a) => a.id === "apologise")!;
    for (const s of extra) {
      const a = s.actions.find((x) => x.id === "apologise")!;
      expect(a.label).toEqual(seedApologise.label);
      expect(a.praise).toEqual(seedApologise.praise);
      expect(a.miss).toEqual(seedApologise.miss);
      expect(a.keywords).toEqual(seedApologise.keywords);
    }
  });

  it("PM-68: the hotel situations whose personas all have script null are exactly the 6 non-early-checkin ids", () => {
    const scriptless = all.filter((s) => s.personas.every((p) => p.script === null)).map((s) => s.id);
    expect(scriptless).toEqual(Object.keys(ids));
    expect(scriptless).not.toContain("sit-early-checkin");
  });
});

describe("AC-27 rule part: needsLlm", () => {
  const listed = (scripted: boolean[]) => ({ personas: scripted.map((x) => ({ scripted: x })) });

  it("is false when at least one persona is scripted", () => {
    expect(needsLlm(listed([true, true, true]))).toBe(false);
    expect(needsLlm(listed([true, false]))).toBe(false);
  });

  it("is true when no persona is scripted", () => {
    expect(needsLlm(listed([false, false, false]))).toBe(true);
    expect(needsLlm(listed([]))).toBe(true);
  });

  it("on the hotel seed, with scripted = script non-null, is true exactly for the 6 non-early-checkin situations", () => {
    const got = all
      .filter((s) => needsLlm({ personas: s.personas.map((p) => ({ scripted: p.script !== null })) }))
      .map((s) => s.id);
    expect(got).toEqual(Object.keys(ids));
  });
});
