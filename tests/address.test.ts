import { describe, expect, it } from "vitest";
import { addressFor, addressText } from "../src/lib/address";
import { buildFeedback } from "../src/lib/feedback/build";
import { scoreAttempt } from "../src/lib/scoring/score";
import { clinicPack } from "../src/lib/seed/packs/clinic";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { restaurantPack } from "../src/lib/seed/packs/restaurant";
import { retailPack } from "../src/lib/seed/packs/retail";
import { salonPack } from "../src/lib/seed/packs/salon";
import { customPack } from "../src/lib/seed/packs/custom";
import { gymPack } from "../src/lib/seed/packs/gym";

// Spec OQ-68: suggested lines and feedback use Madam for a female persona and Sir for a male one, in every pack.
const packs = { hotel: hotelPack, clinic: clinicPack, restaurant: restaurantPack, retail: retailPack, salon: salonPack, gym: gymPack, custom: customPack };

describe("form of address", () => {
  it("switches Sir, sir and साहब for a female persona only", () => {
    expect(addressText("Sir, aapse pehle do log hain", "female")).toBe("Madam, aapse pehle do log hain");
    expect(addressText("ji sir", "female")).toBe("ji madam");
    expect(addressText("जी साहब", "female")).toBe("जी मैडम");
    expect(addressText("Sir, aapse pehle", "male")).toBe("Sir, aapse pehle");
  });

  for (const [name, pack] of Object.entries(packs)) {
    it(`${name}: no suggested line or miss says Sir for a female persona, and male personas keep Sir`, () => {
      for (const sit of pack) {
        for (const p of sit.personas) {
          const a = addressFor(sit, p.id);
          const texts = [...a.actions.flatMap((x) => [x.suggestedLine, x.miss, x.praise]), ...a.banned.flatMap((x) => [x.suggestedLine, x.miss])].flatMap((t) => [t.hi, t.hinglish, t.hinglishDeva, t.en]);
          if (p.gender === "female") for (const t of texts) expect(t, `${sit.id} ${p.id}`).not.toMatch(/\bsir\b|साहब/i);
          else expect(a).toBe(sit);
        }
      }
    });
  }

  it("the coach feedback for the clinic repro addresses Mrs. Kulkarni as Madam", () => {
    const sit = clinicPack.find((s) => s.personas.some((p) => p.gender === "female"))!;
    const female = sit.personas.find((p) => p.gender === "female")!;
    const turn = { id: "t1", speaker: "staff" as const, text: "ok", textDeva: null, status: "ok" as const, kind: "staff" as const, atMs: 0, durationMs: 1, confidence: 0.9, sttSource: "browser" as const, replySource: null, ttsSource: null };
    const r = scoreAttempt([turn], sit, true);
    const text = buildFeedback(r, addressFor(sit, female.id), "hinglish").text;
    expect(text).not.toMatch(/\bSir\b/);
  });
});
