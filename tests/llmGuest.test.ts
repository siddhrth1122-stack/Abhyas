import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/guest/reply/route";
import { type CallEffect, type CallEvent, type CallState, callReducer, createCallState } from "../src/lib/call/callMachine";
import { keyedReply, turnsForLlm } from "../src/lib/call/useCall";
import { seedDb } from "../src/lib/seed/seed";
import { buildGuestPrompt } from "../src/lib/server/prompts/guest";
import type { Persona, Turn } from "../src/lib/types";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-43 (guest part, with a mocked provider: UNVERIFIABLE against a real provider), AC-44 (invalid key mock
// and a 9 s test double), AC-33 (prompt 5.1 part), D-34 guard (AD-6).

const situation = seedDb.situations[0];
const persona = (id: string): Persona => situation.personas.find((p) => p.id === id)!;

let db: TestDb;
let lines: string[];

beforeEach(async () => {
  db = await createTestDb();
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "STORAGE"]) vi.stubEnv(k, "");
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await db.close();
});

function keyed(provider: "openai" | "anthropic" = "openai") {
  vi.stubEnv("LLM_PROVIDER", provider);
  vi.stubEnv("LLM_MODEL", "test-model");
  vi.stubEnv(provider === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY", "sk-test-invalid");
}

// OpenAI Chat Completions response carrying `out` as the structured output.
function openAiOk(out: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200 });
}

const body = (over: Record<string, unknown> = {}) => ({
  situationId: "sit-early-checkin",
  personaId: "p-gupta",
  lang: "hinglish",
  turns: [
    { speaker: "guest", text: "Hello, mera room ready hai?" },
    { speaker: "staff", text: "Sorry sir, room 2 baje ready hoga." },
  ],
  state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 },
  ...over,
});

function post(b: unknown) {
  return POST(new Request("http://localhost/api/guest/reply?biz=hotel-kesar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }));
}

function fallbackLogs() {
  return lines.map((l) => JSON.parse(l)).filter((l) => l.event === "provider_fallback");
}

describe("POST /api/guest/reply", () => {
  it("returns 409 key_not_set when the LLM is inactive", async () => {
    const res = await post(body());
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
  });

  it("returns 400 for a persona not in the situation (AD-2)", async () => {
    keyed();
    vi.stubGlobal("fetch", vi.fn());
    const res = await post(body({ personaId: "p-nobody" }));
    expect(res.status).toBe(400);
  });

  it("AC-43 (mock): returns the LLM reply with source llm, prompt 5.1 sent with json_schema strict", async () => {
    keyed();
    const fetchMock = vi.fn(async () => openAiOk({ reply_roman: "Do baje? Main thak gaya hoon.", reply_devanagari: "दो बजे? मैं थक गया हूँ।", kind: "pushback" }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(body());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "Do baje? Main thak gaya hoon.", deva: "दो बजे? मैं थक गया हूँ।", kind: "pushback", source: "llm" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe("test-model");
    expect(sent.response_format).toMatchObject({ type: "json_schema", json_schema: { name: "guest_reply", strict: true } });
    expect(sent.messages[0].content).toContain(`You are ${persona("p-gupta").name}: ${persona("p-gupta").description.en}.`);
    expect(sent.messages[0].content).toContain("Hotel Kesar, Jaipur");
    expect(sent.messages[1].content).toContain("STAFF: Sorry sir, room 2 baje ready hoga.");
    expect(sent.messages[1].content).toContain("cut off by you after 20 seconds of talking: false.");
  });

  it("AC-43 (mock): Anthropic adapter offers the tool with tool_choice auto (this model rejects tool and any) and returns its input", async () => {
    keyed("anthropic");
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ content: [{ type: "tool_use", name: "guest_reply", input: { reply_roman: "Theek hai.", reply_devanagari: "ठीक है।", kind: "other" } }] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(body());
    expect(res.status).toBe(200);
    expect((await res.json()).kind).toBe("other");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const sent = JSON.parse(String(init.body));
    expect(sent.tool_choice).toEqual({ type: "auto" });
    expect(sent.system).toContain("guest_reply");
    expect(sent.tools[0].input_schema.required).toEqual(["reply_roman", "reply_devanagari", "kind"]);
  });

  it("AC-43 (mock): Anthropic adapter falls back to JSON in a text block when the model does not call the tool", async () => {
    keyed("anthropic");
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ content: [{ type: "text", text: 'Here it is: {"reply_roman":"Theek hai.","reply_devanagari":"ठीक है।","kind":"other"}' }] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await post(body());
    expect(res.status).toBe(200);
    expect((await res.json()).kind).toBe("other");
  });

  it("AC-44: an invalid key (HTTP 401) gives 502 and provider_fallback with kind, provider and reason", async () => {
    keyed();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    const res = await post(body());
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe("provider_failed");
    expect(fallbackLogs()).toEqual([expect.objectContaining({ level: "warn", kind: "llm_guest", provider: "openai", reason: "http_status", ms: expect.any(Number) })]);
  });

  it("AC-44: a test double that delays 9 s gives 504 at 8 s and provider_fallback reason timeout", async () => {
    keyed();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    let called = false;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) => {
        called = true;
        return new Promise<Response>((resolve, reject) => {
          const t = setTimeout(() => resolve(openAiOk({ reply_roman: "Late.", reply_devanagari: null, kind: "other" })), 9000);
          init.signal?.addEventListener("abort", () => {
            clearTimeout(t);
            reject(new DOMException("aborted", "AbortError"));
          });
        });
      }),
    );
    const p = post(body());
    while (!called) await new Promise((r) => setImmediate(r));
    await vi.advanceTimersByTimeAsync(8000);
    const res = await p;
    expect(res.status).toBe(504);
    expect((await res.json()).error.code).toBe("provider_timeout");
    const log = fallbackLogs();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ kind: "llm_guest", provider: "openai", reason: "timeout" });
    expect(log[0].ms).toBeGreaterThanOrEqual(8000);
  });

  it("invalid JSON (schema mismatch or 25 words or more) gives 502 reason invalid_json", async () => {
    keyed();
    const long = Array.from({ length: 25 }, () => "word").join(" ");
    vi.stubGlobal("fetch", vi.fn(async () => openAiOk({ reply_roman: long, reply_devanagari: null, kind: "other" })));
    expect((await post(body())).status).toBe(502);
    vi.stubGlobal("fetch", vi.fn(async () => openAiOk({ reply: "x" })));
    expect((await post(body())).status).toBe(502);
    expect(fallbackLogs().map((l) => l.reason)).toEqual(["invalid_json", "invalid_json"]);
  });

  it("D-34 guard: accept before the required pushbacks gives 502 reason guard (AD-6); after them it is allowed", async () => {
    keyed();
    vi.stubGlobal("fetch", vi.fn(async () => openAiOk({ reply_roman: "Theek hai, dhanyavaad.", reply_devanagari: "ठीक है, धन्यवाद।", kind: "accept" })));
    const p = persona("p-gupta").pushbacks;
    const early = await post(body({ state: { pushbacksDone: p - 1, escalationsUsed: 0, insistsUsed: 0 } }));
    expect(early.status).toBe(502);
    expect(fallbackLogs()[0]).toMatchObject({ kind: "llm_guest", reason: "guard" });
    const done = await post(body({ state: { pushbacksDone: p, escalationsUsed: 0, insistsUsed: 0 } }));
    expect(done.status).toBe(200);
    expect((await done.json()).kind).toBe("accept");
  });
});

describe("AC-33 prompt 5.1", () => {
  it("contains the instruction not to comment on accent, pronunciation, grammar or fluency", () => {
    const p = buildGuestPrompt({ hotel: seedDb.hotel, situation, persona: persona("p-emma"), turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 }, interrupted: false });
    expect(p.system).toContain("Never comment on the staff member's accent, pronunciation, grammar or fluency.");
    expect(p.system).toContain("Language: Speak only English, even if the staff member speaks Hindi.");
  });
});

// Client side (useCall): the keyed request and the per-turn fallback, run through the real call machine.
function step(state: CallState, ev: CallEvent): { state: CallState; effects: CallEffect[] } {
  return callReducer(state, ev);
}

// Opening spoken, recogniser on, one clear staff turn ended: the machine is in `thinking` with a requestReply.
function toThinking(p: Persona, text = "Sorry sir, aap lobby mein chai lijiye.") {
  let s = createCallState({ callId: "c1", persona: p, situation, headphones: false });
  let now = 0;
  const run = (ev: CallEvent) => {
    const r = step(s, ev);
    s = r.state;
    return r.effects;
  };
  const speak = run({ type: "CALL_START", now }).find((e) => e.type === "speak") as Extract<CallEffect, { type: "speak" }>;
  run({ type: "SPEECH_STARTED", now, speakId: speak.speakId });
  now = 1000;
  run({ type: "SPEECH_DONE", now, speakId: speak.speakId });
  now = 1300;
  run({ type: "MIC_GUARD", now });
  run({ type: "REC_STARTED", now });
  now = 2000;
  run({ type: "STT_RESULT", now, text, isFinal: true, confidence: 0.9 });
  now = 3200;
  const fx = run({ type: "TURN_END_TIMER", now });
  const req = fx.find((e) => e.type === "requestReply") as Extract<CallEffect, { type: "requestReply" }>;
  expect(s.name).toBe("thinking");
  return { state: s, req, now };
}

function lastGuest(s: CallState): Turn {
  return s.turns.filter((t) => t.speaker === "guest").at(-1)!;
}

describe("OQ-71 English translation of a customer-language reply", () => {
  it("is returned for a customer language and left out otherwise", async () => {
    keyed();
    const reply = { reply_roman: "ಎರಡು ಗಂಟೆಗೆ? ತುಂಬಾ ತಡ.", reply_devanagari: null, reply_english: "At two? That is very late.", kind: "pushback" };
    vi.stubGlobal("fetch", vi.fn(async () => openAiOk(reply)));
    const kn = await (await post({ ...body(), customerLang: "kn" })).json();
    expect(kn).toMatchObject({ text: "ಎರಡು ಗಂಟೆಗೆ? ತುಂಬಾ ತಡ.", english: "At two? That is very late." });
    const plain = await (await post(body())).json();
    expect(plain).not.toHaveProperty("english");
  });

  it("reaches the guest turn as textEn, and the prompt asks for it", async () => {
    const { state, req, now } = toThinking(persona("p-gupta"));
    const post = vi.fn(async () => ({ text: "ಎರಡು ಗಂಟೆಗೆ?", deva: null, english: "At two?", kind: "pushback", source: "llm" })) as never;
    const ev = await keyedReply(state, req.turnId, req.interrupted, "hinglish", post, "kn");
    const r = step(state, { ...ev, now: now + 500 } as CallEvent);
    expect(lastGuest(r.state)).toMatchObject({ text: "ಎರಡು ಗಂಟೆಗೆ?", textEn: "At two?" });
    const p = buildGuestPrompt({ hotel: { id: "h", name: "Hotel Kesar", city: "Jaipur" }, situation, persona: persona("p-gupta"), turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 }, interrupted: false, customerLang: "kn" });
    expect(p.system).toContain("reply_english");
  });
});

describe("useCall keyed reply", () => {
  it("AC-43 (mock): an LLM reply is spoken and saved with replySource llm", async () => {
    const { state, req, now } = toThinking(persona("p-gupta"));
    const post = vi.fn(async () => ({ text: "Do baje? Bahut der hai.", deva: "दो बजे? बहुत देर है।", kind: "pushback", source: "llm" })) as never;
    const ev = await keyedReply(state, req.turnId, req.interrupted, "hinglish", post);
    const r = step(state, { ...ev, now: now + 500 } as CallEvent);
    expect(r.state.name).toBe("speaking");
    expect(lastGuest(r.state)).toMatchObject({ text: "Do baje? Bahut der hai.", textDeva: "दो बजे? बहुत देर है।", replySource: "llm", kind: "llm" });
    const sent = (post as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(sent[0]).toBe("/api/guest/reply");
    expect(sent[2]).toBe(9000);
    expect(sent[1]).toMatchObject({ situationId: "sit-early-checkin", personaId: "p-gupta", lang: "hinglish", interrupted: false, state: { pushbacksDone: 0 } });
    // The next request counts the LLM pushback (5.1: the client increments pushbacksDone; PM-45 engine state).
    expect(ev).toMatchObject({ llmKind: "pushback" });
    expect(r.state.engineState.pushbacksDone).toBe(1);
  });

  it("AC-44: a failed or aborted request gives the scripted line with replySource fallback and the call continues", async () => {
    const { state, req, now } = toThinking(persona("p-gupta"));
    const post = vi.fn(async () => {
      throw new Error("timeout");
    }) as never;
    const ev = await keyedReply(state, req.turnId, req.interrupted, "hinglish", post);
    expect(ev).toEqual({ type: "REPLY_READY", turnId: req.turnId, replySource: "fallback" });
    const r = step(state, { ...ev, now: now + 9000 } as CallEvent);
    expect(r.state.name).toBe("speaking");
    const g = lastGuest(r.state);
    expect(g.replySource).toBe("fallback");
    expect(g.text).toBe(persona("p-gupta").script!.pushbacks[0].roman);
    expect(r.state.endReason).toBeNull();
  });

  it("AC-44: an owner persona falls back to the D-35 line", async () => {
    const owner: Persona = { ...persona("p-gupta"), id: "p-owner", script: null };
    const { state, req, now } = toThinking(owner);
    const ev = await keyedReply(state, req.turnId, req.interrupted, "hinglish", (async () => {
      throw new Error("http_502");
    }) as never);
    const r = step(state, { ...ev, now: now + 100 } as CallEvent);
    expect(lastGuest(r.state)).toMatchObject({ text: "Achha, aur bataiye.", replySource: "fallback" });
  });

  it("an LLM accept ends the call with guest_closed after it is spoken", async () => {
    const { state, req, now } = toThinking(persona("p-emma"));
    const ev = await keyedReply(state, req.turnId, false, "en", (async () => ({ text: "Thank you, that is fine.", deva: null, kind: "accept", source: "llm" })) as never);
    const r = step(state, { ...ev, now: now + 100 } as CallEvent);
    const speak = r.effects.find((e) => e.type === "speak") as Extract<CallEffect, { type: "speak" }>;
    expect(speak.why).toBe("closing");
    const done = step(r.state, { type: "SPEECH_DONE", now: now + 2000, speakId: speak.speakId });
    expect(done.state.name).toBe("ended");
    expect(done.state.endReason).toBe("guest_closed");
  });

  it("leaves unclear turns out of the conversation sent to the LLM", () => {
    const t = (over: Partial<Turn>): Turn => ({ id: "x", speaker: "staff", text: "", textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 0, confidence: null, sttSource: "browser", replySource: null, ttsSource: null, ...over });
    const turns = [
      t({ id: "t1", speaker: "guest", text: "Hello", kind: "opening" }),
      t({ id: "t2", text: "mm", status: "unclear" }),
      t({ id: "t3", speaker: "guest", text: "Sorry?", kind: "unclear" }),
      t({ id: "t4", text: "Sorry sir" }),
    ];
    expect(turnsForLlm(turns)).toEqual([
      { speaker: "guest", text: "Hello" },
      { speaker: "staff", text: "Sorry sir" },
    ]);
  });
});

// PM-63 (spec-clarifications 10.3): total turn text limit, checked with the other body checks.
describe("PM-63 size limit on /api/guest/reply", () => {
  const sized = (total: number) => body({
    turns: [
      { speaker: "guest", text: "g".repeat(50_000) },
      { speaker: "staff", text: "s".repeat(total - 50_000) },
    ],
  });

  it("turn text adding up to 100,001 characters gets 400 bad_request and no provider call (L-1)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await post(sized(100_001));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message: "Invalid guest reply request." } });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("turn text adding up to exactly 100,000 characters is not rejected by the limit (L-3)", async () => {
    const res = await post(sized(100_000));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
  });
});
