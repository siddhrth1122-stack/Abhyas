import { describe, expect, it } from "vitest";
import { detectBanned } from "../src/lib/detection/detect";
import { restaurantPack } from "../src/lib/seed/packs/restaurant";
import { retailPack } from "../src/lib/seed/packs/retail";
import { salonPack } from "../src/lib/seed/packs/salon";
import type { Situation } from "../src/lib/types";

// Product-manager pack review, 13 December 2026: the four should-fix items.
const find = (pack: Situation[], id: string): Situation => pack.find((s) => s.id === id)!;

describe("pack review fixes", () => {
  it("restaurant allergy: 'bilkul safe hai' without checking is banned, asking the chef is not", () => {
    const s = restaurantPack.find((x) => x.banned.some((b) => b.id === "thoda_chalega"))!;
    expect(detectBanned("Sir bilkul safe hai, aap kha lijiye", s)).toContain("thoda_chalega");
    expect(detectBanned("Sir, main chef se poochh kar batata hoon", s)).toEqual([]);
  });

  it("retail exchange: a fact says the customer has the bill and tags", () => {
    expect(find(retailPack, "sit-exchange").facts.some((f) => f.en === "The customer has the gift bill and the tags.")).toBe(true);
  });

  it("salon allergy: skipping the patch test is banned, offering it is not", () => {
    const s = find(salonPack, "sit-allergy-worry");
    expect(detectBanned("Patch test ki zaroorat nahi hai, seedha colour kar dete hain", s)).toContain("skip_patch_test");
    expect(detectBanned("Pehle ek chhota patch test karte hain", s)).toEqual([]);
    expect(s.actions.find((a) => a.id === "gentle_colour")!.suggestedLine.en).toMatch(/patch test/);
  });

  it("salon double-booked: no promise of 'any time tomorrow'", () => {
    const day = find(salonPack, "sit-double-booked").actions.find((a) => a.id === "offer_another_day")!;
    expect(day.suggestedLine.en).not.toMatch(/any time/i);
    expect(day.suggestedLine.hinglish).not.toMatch(/koi bhi/i);
  });
});
