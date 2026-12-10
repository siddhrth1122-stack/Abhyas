import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as extractPost } from "../src/app/api/owner/extract/route";
import { POST as personasPost } from "../src/app/api/owner/personas/route";
import { GET as situationsGet, POST as situationsPost } from "../src/app/api/situations/route";
import { PATCH as situationPatch } from "../src/app/api/situations/[id]/route";
import { buildExtractionPrompt } from "../src/lib/server/prompts/extraction";
import { buildPersonasPrompt } from "../src/lib/server/prompts/personas";
import type { Draft, PersonaDraft, Situation } from "../src/lib/types";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-47 with a mocked LLM (UNVERIFIABLE against a real provider), AC-33 (prompts 5.3 and 5.4), AD-3, AD-4, AD-5,
// spec 6 row "Provider failure or timeout (Flow 1)".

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

function keyed() {
  vi.stubEnv("LLM_PROVIDER", "openai");
  vi.stubEnv("LLM_MODEL", "test-model");
  vi.stubEnv("OPENAI_API_KEY", "sk-test-invalid");
}

function llmReturns(out: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const t3 = (s: string, deva = `देव ${s}`) => ({ hi: `हि ${s}`, hinglish: s, hinglish_devanagari: deva, en: `en ${s}` });
const actionOut = (id: string) => ({
  id,
  label: t3(`${id} karna`, `${id} करना`),
  keywords_roman: [id, `${id} ji`, `${id} karo`],
  keywords_devanagari: [`${id}`, "सॉरी", "माफ़"],
  suggested_line: t3(`${id} line`),
  praise: t3(`${id} achha`),
  miss: t3(`${id} nahi`),
});
const bannedOut = (id: string, roman: string, deva: string) => ({
  id,
  phrase_roman: roman,
  phrase_devanagari: deva,
  keywords_roman: [roman, `${roman} ji`, `${roman} hai`],
  keywords_devanagari: [deva, `${deva} जी`, `${deva} है`],
  suggested_line: t3(`${id} line`),
  miss: t3(`${id} bola`),
});
const draftOut = (over: Record<string, unknown> = {}) => ({
  unclear: false,
  title: t3("Late checkout"),
  facts: [t3("Checkout 11 baje")],
  briefing: t3("Guest late checkout chahte hain. Taiyaar ho toh 'shuru karo' boliye."),
  actions: [actionOut("sorry"), actionOut("chai")],
  banned: [bannedOut("pata_nahi", "pata nahi", "पता नहीं")],
  changes: [],
  ...over,
});

const req = (body: unknown, method = "POST") =>
  new Request("http://localhost/api?biz=hotel-kesar", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const extractBody = (over: Record<string, unknown> = {}) => ({
  transcript: "Late checkout ho toh sorry bolna, chai offer karna, pata nahi mat bolna",
  lang: "hinglish",
  previousDraft: null,
  correction: null,
  ...over,
});
const fallbackLines = () => lines.map((l) => JSON.parse(l)).filter((l) => l.event === "provider_fallback");

async function extractDraft(): Promise<Draft> {
  keyed();
  llmReturns(draftOut());
  const res = await extractPost(req(extractBody()));
  return ((await res.json()) as { draft: Draft }).draft;
}

const personaOut = (name: string, difficulty: string, over: Record<string, unknown> = {}) => ({
  name,
  difficulty,
  language: "hinglish",
  english_only: false,
  gender: "male",
  description: t3(`${name} guest`),
  opening_roman: "Namaste, mujhe late checkout chahiye.",
  opening_devanagari: "नमस्ते, मुझे लेट चेकआउट चाहिए।",
  ...over,
});
const threePersonas = () => [
  personaOut("Mr. Rao", "hard", { gender: "male" }),
  personaOut("Mrs. Khan", "easy", { gender: "female" }),
  personaOut("John", "medium", { language: "en", english_only: true, opening_roman: "Hi, can I check out late?", opening_devanagari: null }),
];

describe("AC-33: Flow 1 prompts", () => {
  it("both prompts contain the instruction not to comment on accent, pronunciation, grammar or fluency", async () => {
    const d = await extractDraft();
    const e = buildExtractionPrompt({ lang: "hinglish", transcript: "x", previousDraft: null, correction: null });
    const p = buildPersonasPrompt(d);
    for (const system of [e.system, p.system]) {
      expect(system).toContain("Never include anything about accent, pronunciation, grammar or fluency.");
    }
  });
});

describe("POST /api/owner/extract", () => {
  it("returns 409 key_not_set when the LLM is inactive (AD-5)", async () => {
    const res = await extractPost(req(extractBody()));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("key_not_set");
  });

  it("maps the output, trims actions to 6 and builds the Hinglish read-back (4.13 step 4)", async () => {
    keyed();
    const fetchMock = llmReturns(draftOut({ actions: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"].map(actionOut) }));
    const res = await extractPost(req(extractBody()));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { draft: Draft; readBack: { text: string; tts: string }; changes: unknown[]; unclear: boolean };
    expect(body.draft.actions.map((a) => a.id)).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
    expect(body.draft.actions[0].keywords).toEqual({ roman: ["a1", "a1 ji", "a1 karo"], deva: ["a1", "सॉरी", "माफ़"] });
    expect(body.draft.title.hinglishDeva).toBe("देव Late checkout");
    expect(body.draft.banned[0].phrase).toEqual({ roman: "pata nahi", deva: "पता नहीं" });
    expect(body.readBack.text).toBe("a1 karna, a2 karna, a3 karna, a4 karna, a5 karna, a6 karna, 'pata nahi' nahi bolna. Sahi hai?");
    expect(body.readBack.tts).toBe("a1 करना, a2 करना, a3 करना, a4 करना, a5 करना, a6 करना, 'पता नहीं' नहीं बोलना। सही है?");
    expect(body.unclear).toBe(false);
    expect(body.changes).toEqual([]);
    // The prompt carries the 5.3 user message and schema name.
    const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent.response_format.json_schema.name).toBe("situation_draft");
    expect(sent.messages[1].content).toContain("Owner language: hinglish\nTranscript: Late checkout");
    expect(sent.messages[1].content).toContain("Previous draft: none\nCorrection: none");
  });

  it("builds the Hindi and English read-backs, with and without banned phrases", async () => {
    keyed();
    llmReturns(draftOut());
    let body = (await (await extractPost(req(extractBody({ lang: "en" })))).json()) as { readBack: { text: string } };
    expect(body.readBack.text).toBe("en sorry karna, en chai karna, never say 'pata nahi'. Is that right?");
    llmReturns(draftOut({ banned: [] }));
    body = (await (await extractPost(req(extractBody({ lang: "hi" })))).json()) as { readBack: { text: string } };
    expect(body.readBack.text).toBe("हि sorry karna, हि chai karna। सही है?");
    body = (await (await extractPost(req(extractBody({ lang: "hinglish" })))).json()) as { readBack: { text: string } };
    expect(body.readBack.text).toBe("sorry karna, chai karna. Sahi hai?");
  });

  it("after a correction reads back only the changes (4.13 step 5)", async () => {
    const previous = await extractDraft();
    const fetchMock = llmReturns(draftOut({ changes: [t3("Checkout ab 12 baje", "चेकआउट अब 12 बजे"), t3("Chai ki jagah coffee", "चाय की जगह कॉफ़ी")] }));
    const res = await extractPost(req(extractBody({ previousDraft: previous, correction: "checkout 12 baje hai" })));
    const body = (await res.json()) as { readBack: { text: string; tts: string }; changes: unknown[] };
    expect(body.changes).toHaveLength(2);
    expect(body.readBack.text).toBe("Badlaav: Checkout ab 12 baje; Chai ki jagah coffee. Sahi hai?");
    expect(body.readBack.tts).toBe("बदलाव: चेकआउट अब 12 बजे; चाय की जगह कॉफ़ी। सही है?");
    const user = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body).messages[1].content as string;
    expect(user).toContain(`Previous draft: ${JSON.stringify(previous)}`);
    expect(user).toContain("Correction: checkout 12 baje hai");
  });

  it("passes `unclear` through", async () => {
    keyed();
    llmReturns(draftOut({ unclear: true, facts: [], actions: [], banned: [] }));
    const body = (await (await extractPost(req(extractBody()))).json()) as { unclear: boolean };
    expect(body.unclear).toBe(true);
  });

  it("invalid output gives 502 and logs provider_fallback kind llm_extract, reason invalid_json", async () => {
    keyed();
    llmReturns({ unclear: false });
    const res = await extractPost(req(extractBody()));
    expect(res.status).toBe(502);
    expect(fallbackLines()).toEqual([expect.objectContaining({ kind: "llm_extract", provider: "openai", reason: "invalid_json" })]);
  });

  it("a provider error gives 502 with reason http_status", async () => {
    keyed();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    const res = await extractPost(req(extractBody()));
    expect(res.status).toBe(502);
    expect(fallbackLines()[0]).toMatchObject({ kind: "llm_extract", reason: "http_status" });
  });

  it("times out at 30 s with 504 and reason timeout (D-21)", async () => {
    keyed();
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => undefined)));
    const pending = extractPost(req(extractBody()));
    await vi.advanceTimersByTimeAsync(29999);
    expect(fallbackLines()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    const res = await pending;
    expect(res.status).toBe(504);
    expect(fallbackLines()[0]).toMatchObject({ kind: "llm_extract", reason: "timeout" });
  });
});

describe("POST /api/situations (AD-4)", () => {
  it("saves the draft with personas [] and source owner", async () => {
    const draft = await extractDraft();
    const res = await situationsPost(req({ draft }));
    expect(res.status).toBe(200);
    const { situation } = (await res.json()) as { situation: Situation };
    expect(situation.id).toMatch(/^sit-[0-9a-f]+$/);
    expect(situation).toMatchObject({ ...draft, personas: [], source: "owner" });
    expect(new Date(situation.createdAt).toISOString()).toBe(situation.createdAt);
    const all = (await (await situationsGet(new Request("http://localhost/api/situations?biz=hotel-kesar"))).json()) as { situations: Situation[] };
    expect(all.situations.map((s) => s.id)).toEqual([
      "sit-early-checkin",
      "sit-noise-complaint",
      "sit-room-not-as-booked",
      "sit-billing-dispute",
      "sit-late-no-booking",
      "sit-refund-after-cancel",
      "sit-walkin-full",
      situation.id,
    ]);
  });

  it("rejects 0 or 7 actions, duplicate ids and more than 5 banned with 400", async () => {
    const draft = await extractDraft();
    const bad: Draft[] = [
      { ...draft, actions: [] },
      { ...draft, actions: Array.from({ length: 7 }, (_, i) => ({ ...draft.actions[0], id: `a${i}` })) },
      { ...draft, actions: [draft.actions[0], draft.actions[0]] },
      { ...draft, banned: Array.from({ length: 6 }, (_, i) => ({ ...draft.banned[0], id: `b${i}` })) },
    ];
    for (const d of bad) expect((await situationsPost(req({ draft: d }))).status).toBe(400);
  });
});

describe("POST /api/owner/personas", () => {
  it("returns 409 key_not_set when the LLM is inactive (AD-5)", async () => {
    const draft = await extractDraft();
    vi.stubEnv("LLM_PROVIDER", "");
    expect((await personasPost(req({ draft }))).status).toBe(409);
  });

  it("returns exactly three PersonaDrafts sorted easy, medium, hard", async () => {
    const draft = await extractDraft();
    const fetchMock = llmReturns({ personas: threePersonas() });
    const res = await personasPost(req({ draft }));
    expect(res.status).toBe(200);
    const { personas } = (await res.json()) as { personas: PersonaDraft[] };
    expect(personas.map((p) => [p.name, p.difficulty])).toEqual([
      ["Mrs. Khan", "easy"],
      ["John", "medium"],
      ["Mr. Rao", "hard"],
    ]);
    expect(personas[1]).toEqual({
      name: "John",
      description: { hi: "हि John guest", hinglish: "John guest", hinglishDeva: "देव John guest", en: "en John guest" },
      difficulty: "medium",
      language: "en",
      englishOnly: true,
      gender: "male",
      opening: { roman: "Hi, can I check out late?", deva: null },
    });
    const user = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body).messages[1].content as string;
    expect(user).toContain("en Late checkout");
    expect(user).toContain("- en sorry karna");
  });

  it("fails the server checks (two of one difficulty, opening of 25 words) with 502 llm_personas", async () => {
    const draft = await extractDraft();
    llmReturns({ personas: [personaOut("A", "easy"), personaOut("B", "easy"), personaOut("C", "hard")] });
    expect((await personasPost(req({ draft }))).status).toBe(502);
    llmReturns({ personas: [personaOut("A", "easy", { opening_roman: Array(25).fill("word").join(" ") }), personaOut("B", "medium"), personaOut("C", "hard")] });
    expect((await personasPost(req({ draft }))).status).toBe(502);
    expect(fallbackLines().map((l) => [l.kind, l.reason])).toEqual([
      ["llm_personas", "invalid_json"],
      ["llm_personas", "invalid_json"],
    ]);
  });
});

describe("PATCH /api/situations/:id (AD-3) and the staff list", () => {
  async function savedOwnerSituation(): Promise<{ id: string; personas: PersonaDraft[] }> {
    const draft = await extractDraft();
    const { situation } = (await (await situationsPost(req({ draft }))).json()) as { situation: Situation };
    llmReturns({ personas: threePersonas() });
    const { personas } = (await (await personasPost(req({ draft }))).json()) as { personas: PersonaDraft[] };
    return { id: situation.id, personas };
  }
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

  it("keeping all three fills the 5.4 fields and the situation then has 3 personas in GET /api/situations", async () => {
    const { id, personas } = await savedOwnerSituation();
    const res = await situationPatch(req({ personas }, "PATCH"), ctx(id));
    expect(res.status).toBe(200);
    const { situation } = (await res.json()) as { situation: Situation };
    expect(situation.personas.map((p) => [p.difficulty, p.pushbacks, p.interruptAfterSec, p.script])).toEqual([
      ["easy", 1, null, null],
      ["medium", 2, null, null],
      ["hard", 3, 20, null],
    ]);
    expect(situation.personas.map((p) => p.voice)).toEqual([
      { pitch: 1.3, rate: 0.95, prefer: "hi-IN" },
      { pitch: 0.75, rate: 1.05, prefer: "en-GB" },
      { pitch: 0.75, rate: 1.05, prefer: "hi-IN" },
    ]);
    for (const p of situation.personas) expect(p.id).toMatch(/^p-[0-9a-f]+$/);
    const all = (await (await situationsGet(new Request("http://localhost/api/situations?biz=hotel-kesar"))).json()) as { situations: Situation[] };
    const listed = all.situations.find((s) => s.id === id)!;
    expect(listed.personas).toHaveLength(3);
    expect(listed.personas[0]).not.toHaveProperty("script");
  });

  it("keeps one persona", async () => {
    const { id, personas } = await savedOwnerSituation();
    const { situation } = (await (await situationPatch(req({ personas: [personas[2]] }, "PATCH"), ctx(id))).json()) as { situation: Situation };
    expect(situation.personas.map((p) => p.name)).toEqual(["Mr. Rao"]);
  });

  it("AC-34: owner situation creation (extract, save, personas, keep) counts 0 minutes", async () => {
    const { id, personas } = await savedOwnerSituation();
    expect((await situationPatch(req({ personas }, "PATCH"), ctx(id))).status).toBe(200);
    const rows = await db.sql.query<{ n: number; minutes: number }>("select count(*)::int as n, coalesce(sum(minutes), 0)::int as minutes from usage_ledger");
    expect(rows[0]).toEqual({ n: 0, minutes: 0 });
  });

  it("rejects a second PATCH, the seed situation, two of one difficulty and an empty list with 400; unknown id 404", async () => {
    const { id, personas } = await savedOwnerSituation();
    expect((await situationPatch(req({ personas: [personas[0], personas[0]] }, "PATCH"), ctx(id))).status).toBe(400);
    expect((await situationPatch(req({ personas: [] }, "PATCH"), ctx(id))).status).toBe(400);
    expect((await situationPatch(req({ personas }, "PATCH"), ctx(id))).status).toBe(200);
    expect((await situationPatch(req({ personas }, "PATCH"), ctx(id))).status).toBe(400);
    expect((await situationPatch(req({ personas }, "PATCH"), ctx("sit-early-checkin"))).status).toBe(400);
    expect((await situationPatch(req({ personas }, "PATCH"), ctx("sit-unknown"))).status).toBe(404);
    const seed = ((await (await situationsGet(new Request("http://localhost/api/situations?biz=hotel-kesar"))).json()) as { situations: Situation[] }).situations[0];
    expect(seed.personas.map((p) => p.id)).toEqual(["p-emma", "p-gupta", "p-sharma"]);
  });
});

// PM-63 (spec-clarifications 10.3): size limits on the Flow 1 routes, checked with the other body checks.
describe("PM-63 size limits on /api/owner/extract and /api/owner/personas", () => {
  // A draft whose JSON text is exactly `chars` characters long (padding goes in title.en).
  async function draftOfJsonLength(chars: number): Promise<Draft> {
    const draft = await extractDraft();
    vi.stubEnv("LLM_PROVIDER", "");
    const pad = chars - JSON.stringify(draft).length;
    const sized = { ...draft, title: { ...draft.title, en: draft.title.en + "x".repeat(pad) } };
    expect(JSON.stringify(sized).length).toBe(chars);
    return sized;
  }
  const expect400 = async (res: Response, message: string) => {
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message } });
  };

  it("extract: transcript or correction of 10,001 characters gets 400 bad_request and no provider call (L-1)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect400(await extractPost(req(extractBody({ transcript: "a".repeat(10_001) }))), "Invalid extraction request.");
    await expect400(await extractPost(req(extractBody({ correction: "a".repeat(10_001) }))), "Invalid extraction request.");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("extract: transcript or correction of exactly 10,000 characters is not rejected by the limit (L-3)", async () => {
    expect((await extractPost(req(extractBody({ transcript: "a".repeat(10_000) })))).status).toBe(409);
    expect((await extractPost(req(extractBody({ correction: "a".repeat(10_000) })))).status).toBe(409);
  });

  it("extract: previousDraft JSON of 100,001 characters gets 400; exactly 100,000 is not rejected (L-1, L-3)", async () => {
    const over = await draftOfJsonLength(100_001);
    const at = await draftOfJsonLength(100_000);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect400(await extractPost(req(extractBody({ previousDraft: over, correction: "x" }))), "Invalid extraction request.");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await extractPost(req(extractBody({ previousDraft: at, correction: "x" })))).status).toBe(409);
  });

  it("personas: draft JSON of 100,001 characters gets 400; exactly 100,000 is not rejected (L-1, L-3)", async () => {
    const over = await draftOfJsonLength(100_001);
    const at = await draftOfJsonLength(100_000);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect400(await personasPost(req({ draft: over })), "Invalid personas request.");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await personasPost(req({ draft: at }))).status).toBe(409);
  });
});
