import { describe, expect, it } from "vitest";
import { isRude } from "../src/lib/detection/rude";
import { buildFeedback } from "../src/lib/feedback/build";
import { scoreAttempt } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import { scoreOnServer } from "../src/lib/server/llmScoring";
import type { LlmProvider, Turn } from "../src/lib/types";

// Spec OQ-65: rude, dismissive or off-topic lines lower the score and the coach quotes the line.
// The finale repro: Hotel Kesar, Mr. Sharma, two bad lines, then one good line covering all four actions.

const situation = seedDb.situations[0];
let n = 0;
function staff(text: string): Turn {
  n += 1;
  return { id: `a${n}`, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 1000, confidence: 0.9, sttSource: "browser", replySource: null, ttsSource: null };
}
const RUDE = "Abhi room nahi milega, wait karo. Mera kaam nahi hai.";
const OFF = "Sir, kal ka cricket match dekha aapne?";
const GOOD = "Sorry sir, your room will be ready by two pm. Please have tea in the lobby, we will keep your luggage safely.";

describe("keyword path", () => {
  it("the repro does not pass and the coach quotes the rude line", () => {
    n = 0;
    const r = scoreAttempt([staff(RUDE), staff(OFF), staff(GOOD)], situation, true);
    expect(r.attitude?.map((a) => a.line)).toEqual([RUDE]);
    expect(r.passed).toBe(false);
    expect(r.score).toBe(59);
    expect(buildFeedback(r, situation, "en").text).toContain("Abhi room nahi milega");
  });
  it("a polite call covering all four items still passes; one rude line caps the score at 59", () => {
    n = 0;
    const polite = scoreAttempt([staff(GOOD)], situation, true);
    expect(polite.passed).toBe(true);
    expect(polite.attitude).toBeUndefined();
    n = 0;
    const rude = scoreAttempt([staff(RUDE), staff(GOOD)], situation, true);
    expect(rude.score).toBe(59);
    expect(rude.passed).toBe(false);
  });
  it("detects curt 'wait karo' but not a polite one, in Roman and Devanagari", () => {
    expect(isRude("wait karo")).toBe(true);
    expect(isRude("Please wait karo sir")).toBe(false);
    expect(isRude("मेरा काम नहीं है")).toBe(true);
    expect(isRude("Sir, aapka room 2 baje ready hoga")).toBe(false);
  });
});

describe("LLM path", () => {
  const fb = { well_done: "Aapne maafi maangi", biggest_miss: "x", better_line: "y", well_done_devanagari: null, biggest_miss_devanagari: null, better_line_devanagari: null };
  const llmFor = (out: unknown): LlmProvider => ({ name: "openai", model: "m", async completeJson() { return out; } });

  it("an attitude line from the LLM lowers the score and is quoted by the coach", async () => {
    n = 0;
    const turns = [staff(OFF), staff(GOOD)];
    const out = {
      guest_resolved: true,
      attitude: [{ turn_id: turns[0].id, evidence: "cricket match", reason: "off topic" }],
      actions: situation.actions.map((a) => ({ id: a.id, done: true, turn_id: turns[1].id, evidence: "Sorry sir" })),
      banned: [],
      feedback: fb,
    };
    const s = await scoreOnServer(turns, situation, "en", llmFor(out), null, "hotel", "guest_closed");
    expect(s.result.attitude?.[0].turnId).toBe(turns[0].id);
    expect(s.result.score).toBe(59);
    expect(s.feedbackText).toContain("cricket match");
  });
  it("the keyword rude check still applies when the LLM misses the line", async () => {
    n = 0;
    const turns = [staff(RUDE), staff(GOOD)];
    const out = {
      guest_resolved: true,
      attitude: [],
      actions: situation.actions.map((a) => ({ id: a.id, done: true, turn_id: turns[1].id, evidence: "Sorry sir" })),
      banned: [],
      feedback: fb,
    };
    const s = await scoreOnServer(turns, situation, "en", llmFor(out), null, "hotel", "guest_closed");
    expect(s.result.attitude).toHaveLength(1);
    expect(s.result.score).toBe(59);
  });
  it("invented evidence is ignored", async () => {
    n = 0;
    const turns = [staff(GOOD)];
    const out = {
      guest_resolved: true,
      attitude: [{ turn_id: turns[0].id, evidence: "text that was never said", reason: "rude" }],
      actions: situation.actions.map((a) => ({ id: a.id, done: true, turn_id: turns[0].id, evidence: "Sorry sir" })),
      banned: [],
      feedback: fb,
    };
    const s = await scoreOnServer(turns, situation, "en", llmFor(out), null, "hotel", "guest_closed");
    expect(s.result.attitude).toBeUndefined();
    expect(s.result.score).toBe(100);
  });
});
