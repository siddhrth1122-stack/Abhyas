import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as attemptsPost } from "../src/app/api/attempts/route";
import { POST as guestPost } from "../src/app/api/guest/reply/route";
import { POST as sttPost } from "../src/app/api/stt/route";
import { POST as ttsPost } from "../src/app/api/tts/route";
import { keyedReply, premiumTranscript } from "../src/lib/call/useCall";
import { seedDb } from "../src/lib/seed/seed";
import { getConfig } from "../src/lib/server/config";
import { scoreOnServer } from "../src/lib/server/llmScoring";
import { buildScoringPrompt } from "../src/lib/server/prompts/scoring";
import { buildGuestPrompt } from "../src/lib/server/prompts/guest";
import type { CustomerLang, LlmProvider, Turn } from "../src/lib/types";
import { ttsRequestFor } from "../src/lib/voice/synth";
import { createTestDb, type TestDb } from "./helpers/testDb";

// WP-O, spec 5.9: AC-50 (customer language options only when Sarvam STT, Sarvam TTS and the LLM are active) and AC-51
// (guest TTS and STT use ta-IN, te-IN, mr-IN, bn-IN; coach feedback in that language; the attempt stores it).
// Providers are mocked (UNVERIFIABLE against live Sarvam and LLM). Sarvam codes checked in WP-O against docs.sarvam.ai.

const ENV = ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "SARVAM_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "WISPR_API_KEY", "STORAGE"];
const LANGS: [CustomerLang, string][] = [["ta", "ta-IN"], ["te", "te-IN"], ["mr", "mr-IN"], ["bn", "bn-IN"], ["kn", "kn-IN"], ["pa", "pa-IN"], ["gu", "gu-IN"], ["ml", "ml-IN"], ["od", "od-IN"]];
const situation = seedDb.situations[0];

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  for (const k of ENV) vi.stubEnv(k, "");
});
afterEach(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function allActive() {
  vi.stubEnv("STT_PROVIDER", "sarvam");
  vi.stubEnv("TTS_PROVIDER", "sarvam");
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.stubEnv("LLM_PROVIDER", "openai");
  vi.stubEnv("LLM_MODEL", "test-model");
  vi.stubEnv("OPENAI_API_KEY", "sk-test");
}

const openAiOk = (out: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200 });
const json = (url: string, body: unknown) => new Request(`http://localhost${url}?biz=hotel-kesar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
function sttRequest(lang: string) {
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "turn.webm");
  form.append("lang", lang);
  return new Request("http://localhost/api/stt?biz=hotel-kesar", { method: "POST", body: form });
}

describe("AC-50 features.customerLanguages", () => {
  it("is true only with Sarvam STT, Sarvam TTS and the LLM all active", () => {
    expect(getConfig().features.customerLanguages).toBe(false); // demo setup
    allActive();
    expect(getConfig().features.customerLanguages).toBe(true);
    vi.stubEnv("LLM_MODEL", "");
    expect(getConfig().features.customerLanguages).toBe(false); // LLM inactive
    vi.stubEnv("LLM_MODEL", "test-model");
    vi.stubEnv("TTS_PROVIDER", "elevenlabs");
    vi.stubEnv("ELEVENLABS_API_KEY", "k");
    expect(getConfig().features.customerLanguages).toBe(false); // TTS is not Sarvam
    vi.stubEnv("TTS_PROVIDER", "sarvam");
    vi.stubEnv("STT_PROVIDER", "wispr");
    vi.stubEnv("WISPR_API_KEY", "k");
    expect(getConfig().features.customerLanguages).toBe(false); // STT is not Sarvam
  });

  for (const [, code] of LANGS) {
    it(`POST /api/stt and /api/tts refuse ${code} with 400 when the feature is off`, async () => {
      vi.stubEnv("STT_PROVIDER", "sarvam");
      vi.stubEnv("TTS_PROVIDER", "sarvam");
      vi.stubEnv("SARVAM_API_KEY", "test-key"); // no LLM
      expect((await sttPost(sttRequest(code))).status).toBe(400);
      expect((await ttsPost(json("/api/tts", { text: "x", lang: code, role: "guest_male" }))).status).toBe(400);
    });
  }
});

describe("AC-51 STT and TTS use the customer language code", () => {
  for (const [short, code] of LANGS) {
    it(`${short}: STT sends ${code} to Sarvam`, async () => {
      allActive();
      const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ transcript: "வணக்கம்" }));
      vi.stubGlobal("fetch", fetchMock);
      const res = await sttPost(sttRequest(code));
      expect(res.status).toBe(200);
      expect(((fetchMock.mock.calls[0][1] as RequestInit).body as FormData).get("language_code")).toBe(code);
    });

    it(`${short}: TTS sends ${code} to Sarvam`, async () => {
      allActive();
      const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ audios: [Buffer.from("wav").toString("base64")] }));
      vi.stubGlobal("fetch", fetchMock);
      const res = await ttsPost(json("/api/tts", { text: "வணக்கம்", lang: code, role: "guest_female" }));
      expect(res.status).toBe(200);
      expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toMatchObject({ target_language_code: code, speaker: "priya" });
    });

    it(`${short}: the client asks for ${code} for guest TTS and STT and sends customerLang with the reply request`, async () => {
      expect(ttsRequestFor({ roman: "வணக்கம்", deva: null }, { pitch: 1, rate: 1 }, "hi-IN", "guest_male", short)).toEqual({ text: "வணக்கம்", lang: code, role: "guest_male" });
      expect(ttsRequestFor({ roman: "hello", deva: "हैलो" }, "coach", "hi-IN")).toEqual({ text: "हैलो", lang: "hi-IN", role: "coach" }); // unchanged without it
      const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ text: "ok", confidence: null, source: "sarvam" }));
      await premiumTranscript(new Blob(["a"], { type: "audio/webm" }), code as `${CustomerLang}-IN`, fetchImpl as never);
      expect(((fetchImpl.mock.calls[0][1] as RequestInit).body as FormData).get("lang")).toBe(code);
      const post = vi.fn(async () => ({ text: "t", deva: null, kind: "other", source: "llm" })) as never;
      const { createCallState } = await import("../src/lib/call/callMachine");
      const state = createCallState({ callId: "c", persona: situation.personas[0], situation, headphones: false, pushToTalk: true });
      await keyedReply(state, "t1", false, "hinglish", post, short);
      expect((post as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][1]).toMatchObject({ customerLang: short });
    });
  }
});

describe("AC-51 guest reply in the customer language", () => {
  it("the guest prompt speaks the language and POST /api/guest/reply returns deva null", async () => {
    allActive();
    const input = { hotel: { id: "h", name: "Kesar", city: "Pune" }, situation, persona: situation.personas[0], turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 }, interrupted: false };
    expect(buildGuestPrompt({ ...input, customerLang: "ta" }).system).toContain("Speak only Tamil");
    expect(buildGuestPrompt(input).system).not.toContain("Speak only Tamil");
    const sent: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => {
      sent.push(String(init?.body));
      return openAiOk({ reply_roman: "ரூம் எப்போது ரெடி?", reply_devanagari: "रूम", kind: "pushback" });
    }));
    const res = await guestPost(json("/api/guest/reply", {
      situationId: "sit-early-checkin", personaId: "p-gupta", lang: "hinglish", customerLang: "ta",
      turns: [{ speaker: "staff", text: "வணக்கம்" }], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 },
    }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ text: "ரூம் எப்போது ரெடி?", deva: null, source: "llm" });
    expect(sent[0]).toContain("Speak only Tamil");
    expect((await guestPost(json("/api/guest/reply", { situationId: "sit-early-checkin", personaId: "p-gupta", lang: "hinglish", customerLang: "xx", turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 } }))).status).toBe(400);
  });
});

function staffTurn(id: string, text: string): Turn {
  return { id, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 1000, confidence: 0.9, sttSource: "sarvam", replySource: null, ttsSource: null };
}
const scoreOut = (done: boolean, text: string) => ({
  actions: situation.actions.map((a) => ({ id: a.id, done, turn_id: done ? "t1" : null, evidence: done ? text : null })),
  banned: [],
  feedback: { well_done: "நல்லது", biggest_miss: "நேரம் சொல்லவில்லை", better_line: "ஐயா, 2 மணிக்கு தயார்.", well_done_devanagari: null, biggest_miss_devanagari: null, better_line_devanagari: null },
});
const fakeLlm = (out: unknown): LlmProvider & { prompts: { system: string }[] } => {
  const prompts: { system: string }[] = [];
  return { name: "openai", model: "m", prompts, async completeJson(i) { prompts.push(i); return out; } };
};

describe("AC-51 scoring feedback in the customer language", () => {
  it("the scoring prompt asks for the customer language", () => {
    const counted = [staffTurn("t1", "வணக்கம்")];
    expect(buildScoringPrompt({ situation, lang: "hinglish", counted, customerLang: "te" }).system).toContain("Telugu");
    expect(buildScoringPrompt({ situation, lang: "hinglish", counted }).system).not.toContain("Telugu");
  });

  it("LLM scoring returns the feedback in the customer language and keeps other fields", async () => {
    const turns = [staffTurn("t1", "வணக்கம் ஐயா")];
    const llm = fakeLlm(scoreOut(false, ""));
    const out = await scoreOnServer(turns, situation, "en", llm, "ta");
    expect(out.scoringSource).toBe("llm");
    expect(out.feedbackLang).toBe("ta");
    expect(out.feedbackText).toBe("நல்லது நேரம் சொல்லவில்லை ஐயா, 2 மணிக்கு தயார்.");
    expect(out.feedbackTts).toBeNull();
    expect(llm.prompts[0].system).toContain("Tamil");
  });

  it("falls back to keyword feedback in the interface language when LLM scoring fails", async () => {
    const turns = [staffTurn("t1", "வணக்கம் ஐயா")];
    const bad = { name: "openai", model: "m", async completeJson() { throw new Error("down"); } } as LlmProvider;
    const out = await scoreOnServer(turns, situation, "en", bad, "ta");
    expect(out.scoringSource).toBe("keyword");
    expect(out.feedbackLang).toBe("en");
    expect(out.feedbackText).toMatch(/[A-Za-z]/);
  });

  for (const [short] of LANGS) {
    it(`POST /api/attempts stores customerLang ${short} and feedback.lang ${short} (LLM mocked)`, async () => {
      allActive();
      const text = "வணக்கம் ஐயா";
      vi.stubGlobal("fetch", vi.fn(async () => openAiOk(scoreOut(true, text))));
      const base = {
        staffId: seedDb.staff[0].id, situationId: situation.id, personaId: situation.personas[0].id, lang: "en", mode: "keyed",
        startedAt: "2026-11-29T00:00:00.000Z", endedAt: "2026-11-29T00:01:00.000Z", durationSec: 60, endReason: "end_button", pushToTalkUsed: false,
        turns: [staffTurn("t1", text)],
      };
      const res = await attemptsPost(json("/api/attempts", { ...base, customerLang: short }));
      expect(res.status).toBe(200);
      const { attempt } = await res.json();
      expect(attempt.customerLang).toBe(short);
      expect(attempt.feedback.lang).toBe(short);
      expect(attempt.scoringSource).toBe("llm");
      expect((await attemptsPost(json("/api/attempts", { ...base, customerLang: "xx" }))).status).toBe(400);
      const none = await (await attemptsPost(json("/api/attempts", base))).json();
      expect(none.attempt.customerLang).toBeNull();
    });
  }
});
