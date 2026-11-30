import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFeedback } from "../src/lib/feedback/build";
import { scoreAttempt } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import { FORBIDDEN_TERMS, scoreOnServer } from "../src/lib/server/llmScoring";
import { buildScoringPrompt } from "../src/lib/server/prompts/scoring";
import type { LlmProvider, Turn } from "../src/lib/types";

// LLM scoring in POST /api/attempts (spec 5.2, D-33): AC-43 scoring part (mocked provider, UNVERIFIABLE
// against a real one), the keyword fallback with `provider_fallback` kind `llm_scoring` (spec 6), and
// AC-33 (prompt 5.2 part).

const situation = seedDb.situations[0];
const ids = situation.actions.map((a) => a.id);

let lines: string[];
beforeEach(() => {
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function turn(id: string, text: string, over: Partial<Turn> = {}): Turn {
  return { id, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 1000, confidence: 0.9, sttSource: "browser", replySource: null, ttsSource: null, ...over };
}

const turns: Turn[] = [
  turn("t1", "Hello sir, room ready hai?", { speaker: "guest", kind: "opening", replySource: "script" }),
  turn("t2", "Maaf kijiye sir, room 2 baje ready hoga."),
  turn("t3", "mm", { status: "unclear" }),
  turn("t4", "Aap tab tak lobby mein chai lijiye, saaman hum rakh lenge."),
];

function fakeLlm(out: unknown | (() => Promise<unknown>)): LlmProvider & { calls: { system: string; user: string; schemaName: string }[] } {
  const calls: { system: string; user: string; schemaName: string }[] = [];
  return {
    name: "openai",
    model: "test-model",
    calls,
    async completeJson(input) {
      calls.push(input);
      return typeof out === "function" ? (out as () => Promise<unknown>)() : out;
    },
  };
}

const goodFeedback = {
  well_done: "Aapne maafi maangi",
  biggest_miss: "exact time nahi bataya",
  better_line: "Sir, aapka room theek 2 baje ready hoga.",
  well_done_devanagari: "आपने माफ़ी माँगी",
  biggest_miss_devanagari: "सही समय नहीं बताया",
  better_line_devanagari: "सर, आपका रूम ठीक 2 बजे रेडी होगा।",
};

function llmOut(over: Record<string, unknown> = {}) {
  return {
    actions: ids.map((id, i) => (i === 0 ? { id, done: true, turn_id: "t2", evidence: "Maaf kijiye sir" } : { id, done: false, turn_id: null, evidence: null })),
    banned: [],
    feedback: goodFeedback,
    ...over,
  };
}

function fallbacks() {
  return lines.map((l) => JSON.parse(l)).filter((l) => l.event === "provider_fallback");
}

describe("scoreOnServer", () => {
  it("LLM inactive: keyword scoring, as before", async () => {
    const out = await scoreOnServer(turns, situation, "hinglish", null);
    expect(out.scoringSource).toBe("keyword");
    expect(out.result).toEqual(scoreAttempt(turns, situation));
    expect(out.feedbackText).toBe(buildFeedback(out.result, situation, "hinglish").text);
  });

  it("AC-43 (mock): LLM scoring gives scoringSource llm, the 4.11 score and the LLM feedback slots in template A", async () => {
    const llm = fakeLlm(llmOut());
    const out = await scoreOnServer(turns, situation, "hinglish", llm);
    expect(out.scoringSource).toBe("llm");
    expect(out.result.actions[0]).toEqual({ actionId: ids[0], done: true, turnId: "t2", line: "Maaf kijiye sir, room 2 baje ready hoga." });
    expect(out.result.actions.slice(1).every((a) => !a.done)).toBe(true);
    expect(out.result.score).toBe(Math.round(100 / ids.length));
    expect(out.result.passed).toBe(false);
    expect(out.feedbackText).toContain("Aapne maafi maangi, par exact time nahi bataya. Aise boliye: 'Sir, aapka room theek 2 baje ready hoga.'");
    expect(out.feedbackText).toContain(`Aapka score ${out.result.score} hai.`);
    // Only counted staff turns are sent (the unclear t3 is left out).
    expect(llm.calls[0].schemaName).toBe("call_score");
    expect(llm.calls[0].user).toContain("- turn_id: t2: Maaf kijiye sir, room 2 baje ready hoga.");
    expect(llm.calls[0].user).not.toContain("t3");
    expect(fallbacks()).toEqual([]);
  });

  it("evidence that is not in the turn text makes the item not done; duplicate banned hits are merged", async () => {
    const out = await scoreOnServer(
      turns,
      situation,
      "en",
      fakeLlm(
        llmOut({
          actions: ids.map((id) => ({ id, done: true, turn_id: "t2", evidence: "words never said" })),
          banned: situation.banned.length > 0
            ? [
                { id: situation.banned[0].id, turn_id: "t4", evidence: "chai" },
                { id: situation.banned[0].id, turn_id: "t4", evidence: "lobby" },
              ]
            : [],
        }),
      ),
    );
    expect(out.scoringSource).toBe("llm");
    expect(out.result.actions.every((a) => !a.done)).toBe(true);
    expect(out.result.banned).toHaveLength(situation.banned.length > 0 ? 1 : 0);
    expect(out.result.score).toBe(0);
  });

  it.each([
    ["a missing action id", llmOut({ actions: llmOut().actions.slice(1) })],
    ["an unknown turn id", llmOut({ actions: ids.map((id) => ({ id, done: true, turn_id: "t99", evidence: "x" })) })],
    ["a schema mismatch", { score: 100 }],
  ])("%s falls back to keyword scoring and logs invalid_json", async (_name, bad) => {
    const out = await scoreOnServer(turns, situation, "hinglish", fakeLlm(bad));
    expect(out.scoringSource).toBe("keyword");
    expect(out.result).toEqual(scoreAttempt(turns, situation));
    expect(fallbacks()).toEqual([expect.objectContaining({ level: "warn", kind: "llm_scoring", provider: "openai", reason: "invalid_json" })]);
  });

  it("a provider error (invalid key) falls back to keyword scoring with reason http_status", async () => {
    const out = await scoreOnServer(turns, situation, "hinglish", fakeLlm(async () => {
      throw new Error("fetch failed");
    }));
    expect(out.scoringSource).toBe("keyword");
    expect(fallbacks()[0]).toMatchObject({ kind: "llm_scoring", reason: "http_status" });
  });

  it("a 9 s test double times out at 8 s and falls back to keyword scoring with reason timeout", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const p = scoreOnServer(turns, situation, "hinglish", fakeLlm(() => new Promise((r) => setTimeout(() => r(llmOut()), 9000))));
    await vi.advanceTimersByTimeAsync(8000);
    const out = await p;
    expect(out.scoringSource).toBe("keyword");
    expect(fallbacks()[0]).toMatchObject({ kind: "llm_scoring", reason: "timeout" });
    expect(fallbacks()[0].ms).toBeGreaterThanOrEqual(8000);
  });

  it("feedback with a forbidden term or over 75 words uses the template feedback, scoring stays llm", async () => {
    const bad = { ...goodFeedback, biggest_miss: "your pronunciation of the time" };
    const out = await scoreOnServer(turns, situation, "en", fakeLlm(llmOut({ feedback: bad })));
    expect(out.scoringSource).toBe("llm");
    expect(out.feedbackText).toBe(buildFeedback(out.result, situation, "en").text);
    const long = { ...goodFeedback, better_line: Array.from({ length: 70 }, () => "word").join(" ") };
    const out2 = await scoreOnServer(turns, situation, "en", fakeLlm(llmOut({ feedback: long })));
    expect(out2.feedbackText).toBe(buildFeedback(out2.result, situation, "en").text);
  });
});

describe("PM-58 Devanagari feedback for LLM-scored Hinglish", () => {
  it("fills the Hinglish Devanagari frame of template A from the *_devanagari slots", async () => {
    const out = await scoreOnServer(turns, situation, "hinglish", fakeLlm(llmOut()));
    expect(out.feedbackTts).toContain("आपने माफ़ी माँगी, पर सही समय नहीं बताया। ऐसे बोलिए: 'सर, आपका रूम ठीक 2 बजे रेडी होगा।'");
    expect(out.feedbackTts).toContain(`आपका स्कोर ${out.result.score} है। पास के लिए 80 चाहिए।`);
  });

  it("is null when a Devanagari slot is null or empty", async () => {
    for (const v of [null, " "]) {
      const out = await scoreOnServer(turns, situation, "hinglish", fakeLlm(llmOut({ feedback: { ...goodFeedback, biggest_miss_devanagari: v } })));
      expect(out.scoringSource).toBe("llm");
      expect(out.feedbackTts).toBeNull();
    }
  });

  it("is null for keyword scoring, Hindi and English", async () => {
    expect((await scoreOnServer(turns, situation, "hinglish", null)).feedbackTts).toBeNull();
    expect((await scoreOnServer(turns, situation, "hi", fakeLlm(llmOut()))).feedbackTts).toBeNull();
    expect((await scoreOnServer(turns, situation, "en", fakeLlm(llmOut()))).feedbackTts).toBeNull();
  });
});

describe("AC-33 prompt 5.2", () => {
  it("contains the instruction not to comment on accent, pronunciation, grammar or fluency", () => {
    const p = buildScoringPrompt({ situation, lang: "hi", counted: [] });
    expect(p.system).toContain("Never comment on or score accent, pronunciation, grammar or fluency.");
    expect(p.system).toContain("Write the feedback fields in Hindi in Devanagari script");
  });

  it("gives the coach the situation facts, so a better line cannot invent a time or a price", () => {
    const p = buildScoringPrompt({ situation, lang: "hinglish", counted: [] });
    expect(situation.facts.length).toBeGreaterThan(0);
    for (const f of situation.facts) expect(p.user).toContain(f.en);
    expect(p.system).toContain("Use only the situation facts");
  });

  it("uses the AC-33 term list", () => {
    expect(FORBIDDEN_TERMS).toEqual(["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"]);
  });
});
