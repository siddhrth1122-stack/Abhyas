import { describe, expect, it } from "vitest";
import { DEMO_CAP, includedMinutes, isMetered, istMonth, minutesFor, nextMonthStart, usageFlags } from "../src/lib/metering";
import type { Turn } from "../src/lib/types";

// AC-34 (metering units), AC-35 (80% warning rule), AC-33 server part (included minutes per plan), AC-37 (demo cap).

function turn(over: Partial<Turn>): Turn {
  return {
    id: "t1",
    speaker: "staff",
    text: "x",
    textDeva: null,
    status: "ok",
    kind: "staff",
    atMs: 0,
    durationMs: 1000,
    confidence: null,
    sttSource: "browser",
    replySource: null,
    ttsSource: null,
    ...over,
  };
}

const keyless: Turn[] = [
  turn({ id: "t1", speaker: "guest", kind: "opening", replySource: "script", ttsSource: "browser", sttSource: null }),
  turn({ id: "t2", sttSource: "browser" }),
  turn({ id: "t3", speaker: "guest", kind: "fallback", replySource: "fallback", ttsSource: "browser", sttSource: null }),
];

describe("AC-34 metering", () => {
  it("a call with any Sarvam STT, Sarvam TTS or LLM reply turn is metered", () => {
    expect(isMetered([...keyless, turn({ id: "t4", sttSource: "sarvam" })])).toBe(true);
    expect(isMetered([...keyless, turn({ id: "t4", speaker: "guest", ttsSource: "sarvam", sttSource: null })])).toBe(true);
    expect(isMetered([...keyless, turn({ id: "t4", speaker: "guest", kind: "llm", replySource: "llm", sttSource: null })])).toBe(true);
  });

  it("keyless calls (browser, wispr, script, fallback) are not metered and count 0", () => {
    expect(isMetered(keyless)).toBe(false);
    expect(isMetered([...keyless, turn({ id: "t4", sttSource: "wispr" })])).toBe(false);
    expect(isMetered([])).toBe(false);
    expect(minutesFor(keyless, 600)).toBe(0);
  });

  it("61 seconds counts 2 minutes and 60 seconds counts 1", () => {
    const metered = [...keyless, turn({ id: "t4", sttSource: "sarvam" })];
    expect(minutesFor(metered, 61)).toBe(2);
    expect(minutesFor(metered, 60)).toBe(1);
    expect(minutesFor(metered, 1)).toBe(1);
    expect(minutesFor(metered, 120)).toBe(2);
  });

  it("the IST month: 18:29:59 UTC on 31 December is December, 18:30:00 UTC is January", () => {
    expect(istMonth(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12");
    expect(istMonth(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01");
  });

  it("the next month starts on the first day of the following IST month", () => {
    expect(nextMonthStart(new Date("2026-12-31T18:29:59Z"))).toBe("2027-01-01");
    expect(nextMonthStart(new Date("2026-12-31T18:30:00Z"))).toBe("2027-02-01");
    expect(nextMonthStart(new Date("2026-02-10T10:00:00Z"))).toBe("2026-03-01");
  });
});

describe("AC-33 included minutes per plan, AC-37 demo cap", () => {
  it("Lite 150, Starter 500, Growth 1000; demo businesses share 1,500 (OQ-53)", () => {
    expect(includedMinutes("lite")).toBe(150);
    expect(includedMinutes("starter")).toBe(500);
    expect(includedMinutes("growth")).toBe(1000);
    expect(DEMO_CAP).toBe(1500);
  });
});

describe("AC-35 warning at 80%, block at 100%", () => {
  it("warns at 80% and not at 79%", () => {
    expect(usageFlags(80, 100)).toEqual({ warn: true, blocked: false });
    expect(usageFlags(79, 100)).toEqual({ warn: false, blocked: false });
    expect(usageFlags(120, 150).warn).toBe(true);
    expect(usageFlags(119, 150).warn).toBe(false);
    expect(usageFlags(1200, DEMO_CAP).warn).toBe(true);
    expect(usageFlags(1199, DEMO_CAP).warn).toBe(false);
  });

  it("blocks at 100% and above", () => {
    expect(usageFlags(149, 150).blocked).toBe(false);
    expect(usageFlags(150, 150)).toEqual({ warn: true, blocked: true });
    expect(usageFlags(151, 150).blocked).toBe(true);
  });
});
