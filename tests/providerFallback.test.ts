import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as sttPost } from "../src/app/api/stt/route";
import { POST as ttsPost } from "../src/app/api/tts/route";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-86 (spec-clarifications.md 15.5 PM-86, 15.8): Sarvam STT and TTS failures log `httpStatus` and
// `errorType` in `provider_fallback`, and nothing else from the provider. Sarvam is stubbed (fetch):
// UNVERIFIABLE against the real API.

const ENV = [
  "STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "WISPR_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY",
  "SARVAM_API_KEY", "ELEVENLABS_API_KEY", "STT_MODEL", "TTS_MODEL", "SARVAM_TTS_SPEAKERS", "ELEVENLABS_VOICE_IDS", "STORAGE",
];

const ERROR_BODY = "secret provider error body xyz";
const LINE_TEXT = "Namaste ji, kamra saaf nahi hai";
const LOGGER_KEYS = ["ts", "level", "event"];
const ALLOWED = ["kind", "provider", "reason", "ms", "httpStatus", "errorType"];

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
  vi.stubEnv("STT_PROVIDER", "sarvam");
  vi.stubEnv("TTS_PROVIDER", "sarvam");
  vi.stubEnv("SARVAM_API_KEY", "test-key");
});

afterEach(async () => {
  vi.useRealTimers();
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const fallbacks = () => lines.map((l) => JSON.parse(l)).filter((l) => l.event === "provider_fallback");

function sttRequest(lang = "hi-IN") {
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "turn.webm");
  form.append("lang", lang);
  return new Request("http://localhost/api/stt?biz=hotel-kesar", { method: "POST", body: form });
}

function ttsRequest() {
  return new Request("http://localhost/api/tts?biz=hotel-kesar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: LINE_TEXT, lang: "hi-IN", role: "guest_male" }),
  });
}

function hangingFetch() {
  return vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  }));
}

const routes = [
  { kind: "stt", call: () => sttPost(sttRequest()) },
  { kind: "tts", call: () => ttsPost(ttsRequest()) },
] as const;

function checkLine(kind: string, httpStatus: number | null, errorType: string, reason: string) {
  const f = fallbacks();
  expect(f).toHaveLength(1);
  expect(f[0]).toMatchObject({ kind, provider: "sarvam", reason, httpStatus, errorType });
  expect(f[0].httpStatus).toBe(httpStatus);
  // (e) no other keys, no provider body text, no request text
  for (const k of Object.keys(f[0])) expect([...LOGGER_KEYS, ...ALLOWED]).toContain(k);
  const raw = lines.join("");
  expect(raw).not.toContain(ERROR_BODY);
  expect(raw).not.toContain(LINE_TEXT);
}

describe("AC-86 Sarvam failures are diagnosable in provider_fallback", () => {
  for (const r of routes) {
    it(`${r.kind} (a): 401 logs httpStatus 401, errorType http, route answers 502`, async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(ERROR_BODY, { status: 401 })));
      const res = await r.call();
      expect(res.status).toBe(502);
      checkLine(r.kind, 401, "http", "http_status");
    });

    it(`${r.kind} (b): fetch rejects: httpStatus null, errorType network`, async () => {
      vi.stubGlobal("fetch", vi.fn(async () => {
        throw new TypeError(ERROR_BODY);
      }));
      const res = await r.call();
      expect(res.status).toBe(502);
      checkLine(r.kind, null, "network", "http_status");
    });

    it(`${r.kind} (c): no answer within 8,000 ms: errorType timeout, httpStatus null, 504`, async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const fetchMock = hangingFetch();
      vi.stubGlobal("fetch", fetchMock);
      const p = r.call();
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(8000);
      const res = await p;
      expect(res.status).toBe(504);
      checkLine(r.kind, null, "timeout", "timeout");
    });

    it(`${r.kind} (d): 200 with a non-JSON body: errorType invalid_json, httpStatus null`, async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(ERROR_BODY, { status: 200 })));
      const res = await r.call();
      expect(res.status).toBe(502);
      checkLine(r.kind, null, "invalid_json", "invalid_json");
    });
  }

  for (const lang of ["hi-IN", "en-IN"]) {
    it(`stt (f): form field language_code is ${lang} for lang=${lang}`, async () => {
      let sent: string | null = null;
      vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
        sent = String((init?.body as FormData).get("language_code"));
        return Response.json({ transcript: "namaste" });
      }));
      const res = await sttPost(sttRequest(lang));
      expect(res.status).toBe(200);
      expect(sent).toBe(lang);
    });
  }
});
