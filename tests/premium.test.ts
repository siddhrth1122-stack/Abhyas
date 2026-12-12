import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as sttPost } from "../src/app/api/stt/route";
import { POST as ttsPost } from "../src/app/api/tts/route";
import { type CallEffect, type CallEvent, type CallState, callReducer, createCallState } from "../src/lib/call/callMachine";
import { premiumTranscript, ttsRoleFor, withPremiumText } from "../src/lib/call/useCall";
import { seedDb } from "../src/lib/seed/seed";
import { getConfig } from "../src/lib/server/config";
import type { Persona } from "../src/lib/types";
import { fetchTts, ttsRequestFor } from "../src/lib/voice/synth";
import { createTestDb, type TestDb } from "./helpers/testDb";

// T16 and T17. AC-45 (premium STT and TTS with an invalid key fall back to browser speech and log
// `provider_fallback`; provider responses are mocked: UNVERIFIABLE against real providers) and AC-53 (config
// part; the Wispr adapter is the PM-19 stand-in, so the invalid-key and docs parts are BLOCKED).

const situation = seedDb.situations[0];
const persona = (id: string): Persona => situation.personas.find((p) => p.id === id)!;

const ENV = [
  "STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "WISPR_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY",
  "SARVAM_API_KEY", "ELEVENLABS_API_KEY", "STT_MODEL", "TTS_MODEL", "SARVAM_TTS_SPEAKERS", "ELEVENLABS_VOICE_IDS", "STORAGE",
];

let lines: string[];
let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  for (const k of ENV) vi.stubEnv(k, "");
});

afterEach(async () => {
  vi.useRealTimers();
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const events = (name: string) => lines.map((l) => JSON.parse(l)).filter((l) => l.event === name);

function sttRequest(opts: { type?: string; lang?: string; audio?: boolean } = {}) {
  const form = new FormData();
  if (opts.audio !== false) form.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: opts.type ?? "audio/webm" }), "turn.webm");
  form.append("lang", opts.lang ?? "hi-IN");
  return new Request("http://localhost/api/stt?biz=hotel-kesar", { method: "POST", body: form });
}

function ttsRequest(body: unknown) {
  return new Request("http://localhost/api/tts?biz=hotel-kesar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

// A fetch that never answers until its signal aborts.
function hangingFetch() {
  return vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  }));
}

describe("POST /api/stt", () => {
  it("returns 409 key_not_set when premium STT is inactive", async () => {
    const res = await sttPost(sttRequest());
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
  });

  it("returns 400 for missing audio, a bad lang or a non webm/ogg type", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-invalid");
    for (const req of [sttRequest({ audio: false }), sttRequest({ lang: "fr-FR" }), sttRequest({ type: "audio/mpeg" })]) {
      expect((await sttPost(req)).status).toBe(400);
    }
  });

  for (const [provider, keyVar, host] of [
    ["sarvam", "SARVAM_API_KEY", "api.sarvam.ai"],
    ["elevenlabs", "ELEVENLABS_API_KEY", "api.elevenlabs.io"],
    ["openai", "OPENAI_API_KEY", "api.openai.com"],
  ] as const) {
    it(`AC-45 (mock): ${provider} with an invalid key gives 502 and logs provider_fallback kind stt`, async () => {
      vi.stubEnv("STT_PROVIDER", provider);
      vi.stubEnv(keyVar, "test-invalid");
      const fetchMock = vi.fn(async () => new Response("unauthorized", { status: 401 }));
      vi.stubGlobal("fetch", fetchMock);
      const res = await sttPost(sttRequest());
      expect(res.status).toBe(502);
      expect((await res.json()).error.code).toBe("provider_failed");
      expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain(host);
      const fb = events("provider_fallback");
      expect(fb).toHaveLength(1);
      expect(fb[0]).toMatchObject({ level: "warn", kind: "stt", provider, reason: "http_status" });
      expect(lines.join("")).not.toContain("test-invalid");
    });
  }

  it("(mock) returns the provider transcript with its source", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ transcript: " Sorry sir, room do baje ready hoga. " })));
    const res = await sttPost(sttRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "Sorry sir, room do baje ready hoga.", confidence: null, source: "sarvam" });
    expect(events("provider_fallback")).toHaveLength(0);
  });

  it("forwards the audio type without codec parameters (live: Sarvam rejects audio/webm;codecs=opus)", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ transcript: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await sttPost(sttRequest({ type: "audio/webm;codecs=opus" }));
    expect(res.status).toBe(200);
    const sent = (fetchMock.mock.calls[0][1] as RequestInit).body as FormData;
    expect((sent.get("file") as File).type).toBe("audio/webm");
  });

  it("accepts iPhone audio/mp4 and sends it as an m4a file (spec OQ-62)", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ transcript: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await sttPost(sttRequest({ type: "audio/mp4" }));
    expect(res.status).toBe(200);
    const file = ((fetchMock.mock.calls[0][1] as RequestInit).body as FormData).get("file") as File;
    expect(file.type).toBe("audio/mp4");
    expect(file.name).toBe("turn.m4a");
  });

  it("times out at 8 s with 504 and reason timeout", async () => {
    // Only timers are faked: multipart parsing needs the real setImmediate.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubEnv("STT_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetchMock = hangingFetch();
    vi.stubGlobal("fetch", fetchMock);
    const p = sttPost(sttRequest());
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(8000);
    const res = await p;
    expect(res.status).toBe(504);
    expect(events("provider_fallback")[0]).toMatchObject({ kind: "stt", provider: "openai", reason: "timeout" });
  });
});

describe("AC-53 Wispr (config part; adapter is the PM-19 stand-in)", () => {
  it("STT_PROVIDER=wispr with WISPR_API_KEY reports stt.provider wispr, active true", () => {
    vi.stubEnv("STT_PROVIDER", "wispr");
    vi.stubEnv("WISPR_API_KEY", "test-key");
    const c = getConfig();
    expect(c.stt).toEqual({ provider: "wispr", requested: "wispr", active: true, reason: null });
    expect(c.features.premiumStt).toBe(true);
    expect(c.mode).toBe("keyed");
    expect(JSON.stringify(c)).not.toContain("test-key");
  });

  it("the stand-in fails at once with no network call: 502 and provider_fallback kind stt, provider wispr", async () => {
    vi.stubEnv("STT_PROVIDER", "wispr");
    vi.stubEnv("WISPR_API_KEY", "test-key");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = await sttPost(sttRequest());
    expect(res.status).toBe(502);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(events("provider_fallback")[0]).toMatchObject({ kind: "stt", provider: "wispr", reason: "http_status" });
  });

  it("TTS_PROVIDER does not accept wispr", () => {
    vi.stubEnv("TTS_PROVIDER", "wispr");
    vi.stubEnv("WISPR_API_KEY", "test-key");
    const c = getConfig();
    expect(c.tts.provider).toBe("browser");
    expect(c.tts.active).toBe(false);
    expect(c.features.premiumTts).toBe(false);
  });
});

describe("POST /api/tts", () => {
  const body = { text: "Namaste, main Mrs. Gupta.", lang: "hi-IN", role: "guest_female" };

  it("returns 409 when premium TTS is inactive and 400 for a bad body", async () => {
    expect((await ttsPost(ttsRequest(body))).status).toBe(409);
    vi.stubEnv("TTS_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    expect((await ttsPost(ttsRequest({ ...body, role: "narrator" }))).status).toBe(400);
    expect((await ttsPost(ttsRequest({ ...body, text: " " }))).status).toBe(400);
  });

  it("AC-45 (mock): sarvam with an invalid key gives 502 and logs provider_fallback kind tts", async () => {
    vi.stubEnv("TTS_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-invalid");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("forbidden", { status: 403 })));
    const res = await ttsPost(ttsRequest(body));
    expect(res.status).toBe(502);
    expect(events("provider_fallback")[0]).toMatchObject({ kind: "tts", provider: "sarvam", reason: "http_status" });
  });

  it("(mock) sarvam returns the audio with its type and uses the role speaker (default, then override)", async () => {
    vi.stubEnv("TTS_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ audios: [Buffer.from("RIFFwav").toString("base64")] }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await ttsPost(ttsRequest(body));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/wav");
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe("RIFFwav");
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(sent).toMatchObject({ speaker: "priya", model: "bulbul:v3", target_language_code: "hi-IN" });

    vi.stubEnv("SARVAM_TTS_SPEAKERS", "guest_female:neha");
    vi.stubEnv("TTS_MODEL", "bulbul:v3-test");
    await ttsPost(ttsRequest(body));
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ speaker: "neha", model: "bulbul:v3-test" });
  });

  it("AD-7: elevenlabs with no voice id for the role gives 409 and logs nothing", async () => {
    vi.stubEnv("TTS_PROVIDER", "elevenlabs");
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key");
    vi.stubEnv("ELEVENLABS_VOICE_IDS", "coach:voice-c");
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([9, 9]), { headers: { "Content-Type": "audio/mpeg" } }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await ttsPost(ttsRequest(body));
    expect(res.status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(events("provider_fallback")).toHaveLength(0);

    const ok = await ttsPost(ttsRequest({ ...body, role: "coach" }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("audio/mpeg");
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("/v1/text-to-speech/voice-c");
  });

  it("times out at 8 s with 504 and reason timeout", async () => {
    vi.useFakeTimers();
    vi.stubEnv("TTS_PROVIDER", "elevenlabs");
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key");
    vi.stubEnv("ELEVENLABS_VOICE_IDS", "guest_female:voice-f");
    vi.stubGlobal("fetch", hangingFetch());
    const p = ttsPost(ttsRequest(body));
    await vi.advanceTimersByTimeAsync(8000);
    expect((await p).status).toBe(504);
    expect(events("provider_fallback")[0]).toMatchObject({ kind: "tts", provider: "elevenlabs", reason: "timeout" });
  });
});

describe("client fallback (synth.ts, useCall.ts)", () => {
  it("AC-45: fetchTts gives null on 502, 409 or a network error, so the line is spoken in browser voice", async () => {
    const req = ttsRequestFor({ roman: "Achha.", deva: "अच्छा।" }, "coach", "hi-IN")!;
    const signal = new AbortController().signal;
    expect(await fetchTts(req, signal, (async () => new Response("", { status: 502 })) as typeof fetch)).toBeNull();
    expect(await fetchTts(req, signal, (async () => new Response("", { status: 409 })) as typeof fetch)).toBeNull();
    expect(await fetchTts(req, signal, (async () => { throw new TypeError("network"); }) as typeof fetch)).toBeNull();
    const blob = await fetchTts(req, signal, (async () => new Response(new Uint8Array([1]), { headers: { "Content-Type": "audio/wav" } })) as typeof fetch);
    expect(blob?.size).toBe(1);
  });

  it("ttsRequestFor: Devanagari for hi-IN, Roman for en voices, role from the persona or app/coach", () => {
    const line = { roman: "Achha.", deva: "अच्छा।" };
    expect(ttsRequestFor(line, "app", "hi-IN")).toEqual({ text: "अच्छा।", lang: "hi-IN", role: "app" });
    expect(ttsRequestFor(line, { pitch: 1, rate: 1 }, "en-GB", "guest_en")).toEqual({ text: "Achha.", lang: "en-IN", role: "guest_en" });
    expect(ttsRequestFor(line, { pitch: 1, rate: 1 }, "hi-IN")).toBeNull();
    expect(ttsRoleFor(persona("p-emma"))).toBe("guest_en");
    expect(ttsRoleFor(persona("p-sharma"))).toBe("guest_male");
    expect(ttsRoleFor(persona("p-gupta"))).toBe("guest_female");
  });

  it("AC-45: premiumTranscript gives null on failure or an empty text, else the transcript", async () => {
    const audio = new Blob([new Uint8Array([1])], { type: "audio/webm" });
    expect(await premiumTranscript(audio, "hi-IN", (async () => new Response("", { status: 502 })) as typeof fetch)).toBeNull();
    expect(await premiumTranscript(audio, "hi-IN", (async () => Response.json({ text: " ", confidence: null, source: "sarvam" })) as typeof fetch)).toBeNull();
    const ok = await premiumTranscript(audio, "hi-IN", (async () => Response.json({ text: "Sorry sir.", confidence: null, source: "wispr" })) as typeof fetch);
    expect(ok).toEqual({ text: "Sorry sir.", confidence: null, source: "wispr" });
  });
});

// Call machine: the premium transcript replaces the browser one for the turn (D-27); the guest turn records
// the TTS source that spoke it.
function toThinking(p: Persona) {
  let s = createCallState({ callId: "c1", persona: p, situation, headphones: false });
  const run = (ev: CallEvent) => {
    const r = callReducer(s, ev);
    s = r.state;
    return r.effects;
  };
  const speak = run({ type: "CALL_START", now: 0 }).find((e) => e.type === "speak") as Extract<CallEffect, { type: "speak" }>;
  run({ type: "SPEECH_STARTED", now: 0, speakId: speak.speakId, ttsSource: "sarvam" });
  run({ type: "SPEECH_DONE", now: 1000, speakId: speak.speakId });
  run({ type: "MIC_GUARD", now: 1300 });
  run({ type: "REC_STARTED", now: 1300 });
  run({ type: "STT_RESULT", now: 2000, text: "sorry sir room do baje", isFinal: true, confidence: 0.9 });
  const req = run({ type: "TURN_END_TIMER", now: 3200 }).find((e) => e.type === "requestReply") as Extract<CallEffect, { type: "requestReply" }>;
  return { s: s as CallState, req };
}

describe("call machine with premium speech", () => {
  it("REPLY_READY with a premium transcript replaces the staff turn text, confidence and sttSource", () => {
    const { s, req } = toThinking(persona("p-gupta"));
    expect(s.turns[0]).toMatchObject({ speaker: "guest", ttsSource: "sarvam" });
    const stt = { text: "Sorry sir, room do baje ready hoga.", confidence: null, source: "sarvam" as const };
    const r = callReducer(s, { type: "REPLY_READY", now: 4000, turnId: req.turnId, stt });
    expect(r.state.turns.find((t) => t.id === req.turnId)).toMatchObject({ text: stt.text, confidence: null, sttSource: "sarvam" });
    expect(r.state.name).toBe("speaking");
    expect(withPremiumText(s, req.turnId, stt).turns.find((t) => t.id === req.turnId)?.text).toBe(stt.text);
  });

  it("AC-45: without a premium transcript the browser transcript stays and the call goes on", () => {
    const { s, req } = toThinking(persona("p-gupta"));
    const r = callReducer(s, { type: "REPLY_READY", now: 4000, turnId: req.turnId });
    expect(r.state.turns.find((t) => t.id === req.turnId)).toMatchObject({ text: "sorry sir room do baje", sttSource: "browser" });
    expect(r.state.name).toBe("speaking");
    expect(withPremiumText(s, req.turnId, null)).toBe(s);
  });
});

// PM-63 (spec-clarifications 10.3): size limits, checked with the other body checks, before 409 key_not_set.
describe("PM-63 size limits on /api/stt and /api/tts", () => {
  const sttSized = (bytes: number) => {
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array(bytes)], { type: "audio/webm" }), "turn.webm");
    form.append("lang", "hi-IN");
    return new Request("http://localhost/api/stt?biz=hotel-kesar", { method: "POST", body: form });
  };

  it("STT: audio of 1,000,001 bytes gets 400 bad_request and no provider call (L-1)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await sttPost(sttSized(1_000_001));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message: "Invalid STT request." } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("STT: audio of exactly 1,000,000 bytes is not rejected by the limit (L-3)", async () => {
    const res = await sttPost(sttSized(1_000_000));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
  });

  const ttsBody = (text: string) => ({ text, lang: "hi-IN", role: "app" });

  it("TTS: text of 1,001 characters after trim gets 400 bad_request and no provider call (L-1)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await ttsPost(ttsRequest(ttsBody(`  ${"a".repeat(1001)}  `)));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message: "Invalid TTS request." } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("TTS: text of exactly 1,000 characters after trim is not rejected by the limit (L-3)", async () => {
    const res = await ttsPost(ttsRequest(ttsBody(`  ${"a".repeat(1000)}  `)));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
  });
});
