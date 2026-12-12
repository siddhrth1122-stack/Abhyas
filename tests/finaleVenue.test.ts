import { describe, expect, it } from "vitest";
import { startErrorKey } from "../src/lib/client/startOutcome";
import { COPY } from "../src/lib/copy";

// Spec OQ-55: a 429 rate_limited from POST /api/calls/start (the per-IP demo cap) shows a clear message.

describe("spec OQ-55 demo limit message", () => {
  it("has the two copy keys in hi, hinglish and en", () => {
    for (const key of ["practice.demoLimit", "practice.demoLimitTrial"] as const) {
      const entry = (COPY as Record<string, { hi: string; hinglish: string; en: string }>)[key];
      expect(entry).toBeDefined();
      expect(entry.hi.length).toBeGreaterThan(0);
      expect(entry.hinglish.length).toBeGreaterThan(0);
      expect(entry.en.length).toBeGreaterThan(0);
    }
  });

  it("maps 429 rate_limited to the demo-limit message, with the trial hint only when trial is on", () => {
    expect(startErrorKey("rate_limited", true)).toBe("practice.demoLimitTrial");
    expect(startErrorKey("rate_limited", false)).toBe("practice.demoLimit");
    expect(startErrorKey("internal", true)).toBe("error.generic");
    expect(startErrorKey(undefined, false)).toBe("error.generic");
  });
});
