import { describe, expect, it } from "vitest";
import { detectActions, detectBanned } from "../src/lib/detection/detect";
import { normalize } from "../src/lib/detection/normalize";
import { matchCommand } from "../src/lib/detection/commands";
import { seedDb } from "../src/lib/seed/seed";

// Spec 4.14 detection rows (seed situation), with the normalisation of 4.8.

const situation = seedDb.situations[0];

const rows: { text: string; actions: string[]; banned: string[] }[] = [
  {
    text: "Sorry sir, room 2 baje tak ready ho jayega, tab tak chai lijiye",
    actions: ["apologise", "exact_time", "offer_tea"],
    banned: [],
  },
  { text: "माफ़ कीजिए, कमरा दो बजे तक तैयार होगा", actions: ["apologise", "exact_time"], banned: [] },
  { text: "सॉरी सर, आपका सामान हम रख लेते हैं", actions: ["apologise", "keep_luggage"], banned: [] },
  {
    text: "I am sorry, your room will be ready at 2 p.m. We can keep your bags.",
    actions: ["apologise", "exact_time", "keep_luggage"],
    banned: [],
  },
  { text: "पता नहीं सर कब होगा", actions: [], banned: ["pata_nahi"] },
  { text: "Mujhe nahi pata", actions: [], banned: ["pata_nahi"] },
  { text: "Aap tea lenge? Main abhi pata karke batata hoon", actions: ["offer_tea"], banned: [] },
  { text: "I don't know, sorry", actions: ["apologise"], banned: ["pata_nahi"] },
  { text: "Call khatam", actions: [], banned: [] },
];

describe("detection test vectors (4.14)", () => {
  for (const r of rows) {
    it(r.text, () => {
      expect([...detectActions(r.text, situation)].sort()).toEqual([...r.actions].sort());
      expect(detectBanned(r.text, situation)).toEqual(r.banned);
    });
  }

  it("'Call khatam' is the end command", () => {
    expect(matchCommand("Call khatam", ["end"])).toBe("end");
  });
});

describe("normalize (4.8)", () => {
  it("lower cases and turns punctuation into spaces", () => {
    expect(normalize("  Room at 2 P.M.!  ")).toBe("room at 2 p m");
  });
  it("removes the nukta, maps chandrabindu to anusvara and Devanagari digits to 0-9", () => {
    expect(normalize("माफ़")).toBe("माफ");
    expect(normalize("हाँ")).toBe("हां");
    expect(normalize("२ बजे")).toBe("2 बजे");
  });
  it("matches whole tokens only", () => {
    expect(detectActions("teacher", situation)).toEqual([]);
  });
});
