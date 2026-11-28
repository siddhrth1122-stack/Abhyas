import { describe, expect, it } from "vitest";
import { isUnclear, type TurnStats } from "../src/lib/call/unclear";

// AC-27 (rule part): the three unclear rules of spec 4.5.

const base: TurnStats = { text: "", speechStartAt: 0, firstResultAt: 100, lastResultAt: 1000, confidence: null };

describe("AC-27 unclear rules", () => {
  it("rule 1: empty transcript after normalisation", () => {
    expect(isUnclear({ ...base, text: "" })).toBe("empty");
    expect(isUnclear({ ...base, text: " ... ? " })).toBe("empty");
    expect(isUnclear({ ...base, text: "", firstResultAt: null, lastResultAt: null })).toBe("empty");
  });

  it("rule 2: fewer than 2 words over more than 3 seconds of speech", () => {
    expect(isUnclear({ ...base, text: "haan", speechStartAt: 0, lastResultAt: 3001 })).toBe("short");
    expect(isUnclear({ ...base, text: "haan", speechStartAt: 0, lastResultAt: 3000 })).toBeNull();
    expect(isUnclear({ ...base, text: "haan ji", speechStartAt: 0, lastResultAt: 5000 })).toBeNull();
    // firstResultAt is used when speechStartAt is missing
    expect(isUnclear({ ...base, text: "haan", speechStartAt: null, firstResultAt: 500, lastResultAt: 3600 })).toBe("short");
    expect(isUnclear({ ...base, text: "haan", speechStartAt: null, firstResultAt: 500, lastResultAt: 3500 })).toBeNull();
  });

  it("rule 3: confidence above 0 and below 0.6", () => {
    expect(isUnclear({ ...base, text: "sorry sir abhi check karta hoon", confidence: 0.59 })).toBe("low_confidence");
    expect(isUnclear({ ...base, text: "sorry sir abhi check karta hoon", confidence: 0.6 })).toBeNull();
    expect(isUnclear({ ...base, text: "sorry sir abhi check karta hoon", confidence: 0 })).toBeNull();
    expect(isUnclear({ ...base, text: "sorry sir abhi check karta hoon", confidence: null })).toBeNull();
  });
});
