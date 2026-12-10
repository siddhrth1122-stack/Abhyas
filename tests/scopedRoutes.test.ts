import fs from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as attemptsGet, POST as attemptsPost } from "../src/app/api/attempts/route";
import { GET as dashboardGet } from "../src/app/api/dashboard/route";
import { GET as demoBusinessesGet } from "../src/app/api/demo-businesses/route";
import { POST as guestPost } from "../src/app/api/guest/reply/route";
import { GET as situationGet, PATCH as situationPatch } from "../src/app/api/situations/[id]/route";
import { GET as situationsGet, POST as situationsPost } from "../src/app/api/situations/route";
import { POST as sttPost } from "../src/app/api/stt/route";
import { copyStarterPack } from "../src/lib/server/db/seed";
import { buildGuestPrompt } from "../src/lib/server/prompts/guest";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import type { Attempt, Situation } from "../src/lib/types";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-15 for the WP-B routes (business A's session: B's ids give 404 in a path, 400 in a body, lists give only A's
// rows), the R2-7.6 rows of these routes ("own", "no", staff-mode consent gate AD-R2-25), GET /api/demo-businesses
// (R2-8.3), the `scripted` flag of GET /api/situations (main-session addition, used by S4), AC-21 (STT writes no
// audio to disk or database) and the guest prompt place line for a business with no city.

const AT = new Date("2026-12-10T06:30:00Z");
let db: TestDb;

type Biz = { id: string; ownerToken: string; staffModeToken: string; staffId: string; otherStaffId: string; staffToken: string };

async function session(businessId: string, userId: string, staffMode: boolean): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.sql.query(
    "insert into sessions (token_hash, user_id, business_id, staff_mode, created_at, expires_at) values ($1, $2, $3, $4, $5, $6)",
    [createHash("sha256").update(token).digest("hex"), userId, businessId, staffMode, AT, new Date(AT.getTime() + 86_400_000)],
  );
  return token;
}

// A signed-up (not demo) Hotel business with an owner, two staff with consent, and sessions.
async function business(tag: string, phoneBase: number): Promise<Biz> {
  const id = `biz_${tag}`;
  await db.sql.query(
    "insert into businesses (id, name, city, type, custom_type_name, plan, is_demo, demo_order, created_at) values ($1, $2, null, 'hotel', null, 'lite', false, null, $3)",
    [id, `Business ${tag}`, AT],
  );
  await db.sql.query(
    "insert into users (id, business_id, role, phone, email, pin_hash, created_at) values ($1, $2, 'owner', $3, $4, 'x', $5)",
    [`usr_${tag}_owner`, id, String(phoneBase), `${tag}@example.com`, AT],
  );
  for (const [i, s] of ["s1", "s2"].entries()) {
    const uid = `usr_${tag}_${s}`;
    await db.sql.query(
      "insert into users (id, business_id, role, name, role_key, phone, created_at) values ($1, $2, 'staff', $3, 'front_desk', $4, $5)",
      [uid, id, `${tag} ${s}`, String(phoneBase + 1 + i), new Date(AT.getTime() + i)],
    );
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [uid, AT]);
  }
  await copyStarterPack(db.sql, id, "hotel", AT);
  return {
    id,
    ownerToken: await session(id, `usr_${tag}_owner`, false),
    staffModeToken: await session(id, `usr_${tag}_owner`, true),
    staffId: `usr_${tag}_s1`,
    otherStaffId: `usr_${tag}_s2`,
    staffToken: await session(id, `usr_${tag}_s1`, false),
  };
}

function req(path: string, opts: { token?: string; method?: string; body?: unknown } = {}): Request {
  const headers: Record<string, string> = {};
  if (opts.token) headers.cookie = `abhyaas_session=${opts.token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  return new Request(`http://localhost${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

function attemptBody(staffId: string, over: Record<string, unknown> = {}) {
  return {
    staffId,
    situationId: "sit-early-checkin",
    personaId: "p-emma",
    lang: "hinglish",
    mode: "demo",
    startedAt: "2026-12-09T05:00:00.000Z",
    endedAt: "2026-12-09T05:01:00.000Z",
    durationSec: 60,
    endReason: "end_button",
    pushToTalkUsed: false,
    turns: [],
    ...over,
  };
}

let A: Biz;
let B: Biz;
beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "SARVAM_API_KEY"]) vi.stubEnv(k, "");
  db = await createTestDb({ now: AT });
  A = await business("a", 9000000001);
  B = await business("b", 9100000001);
});
afterEach(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/demo-businesses", () => {
  it("lists the demo businesses in demo order with id, name, city, type and customTypeName only", async () => {
    const res = await demoBusinessesGet(req("/api/demo-businesses"));
    expect(res.status).toBe(200);
    const { businesses } = await res.json();
    expect(businesses[0]).toEqual({ id: "hotel-kesar", name: "Hotel Kesar", city: "Jaipur", type: "hotel", customTypeName: null });
    expect(businesses.at(-1)).toEqual({
      id: "mobile-repair-centre",
      name: "Mobile Repair Centre",
      city: "Agra",
      type: "custom",
      customTypeName: "Mobile repair",
    });
    expect(businesses.map((b: { id: string }) => b.id)).not.toContain(A.id);
  });
});

describe("GET /api/situations `scripted` flag", () => {
  it("marks each listed persona scripted when its script is not null, without sending the script", async () => {
    const res = await situationsGet(req("/api/situations?biz=hotel-kesar"));
    const { situations } = (await res.json()) as { situations: Situation[] };
    expect(situations.map((s) => s.id)).toEqual(hotelPack.map((s) => s.id));
    for (const [i, s] of situations.entries()) {
      for (const [j, p] of s.personas.entries()) {
        expect(p).not.toHaveProperty("script");
        expect(p).toHaveProperty("scripted", hotelPack[i].personas[j].script !== null);
      }
    }
    expect(situations.flatMap((s) => s.personas).some((p) => (p as unknown as { scripted: boolean }).scripted)).toBe(true);
    expect(situations.flatMap((s) => s.personas).some((p) => !(p as unknown as { scripted: boolean }).scripted)).toBe(true);
  });
});

describe("AC-15 with businesses A and B (WP-B routes)", () => {
  it("lists only A's situations; B's situation id gives 404 in GET and PATCH paths", async () => {
    const draft = (({ id: _i, personas: _p, source: _s, createdAt: _c, ...d }) => d)(hotelPack[0]);
    const made = await situationsPost(req("/api/situations", { token: B.ownerToken, method: "POST", body: { draft } }));
    expect(made.status).toBe(200);
    const bSit = ((await made.json()) as { situation: Situation }).situation;
    const list = ((await (await situationsGet(req("/api/situations", { token: A.ownerToken }))).json()) as { situations: Situation[] }).situations;
    expect(list.map((s) => s.id)).not.toContain(bSit.id);
    expect((await situationGet(req(`/api/situations/${bSit.id}`, { token: A.ownerToken }), params(bSit.id))).status).toBe(404);
    expect((await situationGet(req(`/api/situations/${bSit.id}`, { token: B.ownerToken }), params(bSit.id))).status).toBe(200);
    const patch = await situationPatch(
      req(`/api/situations/${bSit.id}`, { token: A.ownerToken, method: "PATCH", body: { personas: [] } }),
      params(bSit.id),
    );
    expect(patch.status).toBe(404);
  });

  it("POST /api/attempts with B's staff id from A gives 400; attempt and dashboard lists hold only A's rows", async () => {
    expect((await attemptsPost(req("/api/attempts", { token: A.staffModeToken, method: "POST", body: attemptBody(B.staffId) }))).status).toBe(400);
    expect((await attemptsPost(req("/api/attempts", { token: A.staffModeToken, method: "POST", body: attemptBody(A.staffId) }))).status).toBe(200);
    expect((await attemptsPost(req("/api/attempts", { token: B.staffModeToken, method: "POST", body: attemptBody(B.staffId) }))).status).toBe(200);
    const listA = ((await (await attemptsGet(req("/api/attempts", { token: A.ownerToken }))).json()) as { attempts: Attempt[] }).attempts;
    expect(listA.map((a) => a.staffId)).toEqual([A.staffId]);
    const filtered = ((await (await attemptsGet(req(`/api/attempts?staffId=${B.staffId}`, { token: A.ownerToken }))).json()) as { attempts: Attempt[] }).attempts;
    expect(filtered).toEqual([]);
    const dash = await (await dashboardGet(req("/api/dashboard", { token: A.ownerToken }))).json();
    expect(dash.rows.map((r: { staffId: string }) => r.staffId)).toEqual([A.staffId]);
    expect(dash.staff.map((s: { id: string }) => s.id)).toEqual([A.staffId, A.otherStaffId]);
  });

  it("guest reply with B's situation id from A gives 400", async () => {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LLM_MODEL", "test-model");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-invalid");
    const draft = (({ id: _i, personas: _p, source: _s, createdAt: _c, ...d }) => d)(hotelPack[0]);
    const bSit = ((await (await situationsPost(req("/api/situations", { token: B.ownerToken, method: "POST", body: { draft } }))).json()) as { situation: Situation }).situation;
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const res = await guestPost(
      req("/api/guest/reply", {
        token: A.ownerToken,
        method: "POST",
        body: { situationId: bSit.id, personaId: "p-emma", lang: "hinglish", turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 } },
      }),
    );
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("R2-7.6 rows of the attempts routes", () => {
  it("owner (not staff mode) cannot save practice: 403", async () => {
    const res = await attemptsPost(req("/api/attempts", { token: A.ownerToken, method: "POST", body: attemptBody(A.staffId) }));
    expect(res.status).toBe(403);
  });

  it("staff save only their own attempts and list only their own", async () => {
    expect((await attemptsPost(req("/api/attempts", { token: A.staffToken, method: "POST", body: attemptBody(A.otherStaffId) }))).status).toBe(403);
    expect((await attemptsPost(req("/api/attempts", { token: A.staffModeToken, method: "POST", body: attemptBody(A.otherStaffId) }))).status).toBe(200);
    expect((await attemptsPost(req("/api/attempts", { token: A.staffToken, method: "POST", body: attemptBody(A.staffId) }))).status).toBe(200);
    const own = ((await (await attemptsGet(req("/api/attempts", { token: A.staffToken }))).json()) as { attempts: Attempt[] }).attempts;
    expect(own.map((a) => a.staffId)).toEqual([A.staffId]);
    expect((await attemptsGet(req(`/api/attempts?staffId=${A.otherStaffId}`, { token: A.staffToken }))).status).toBe(403);
  });

  it("staff mode cannot list attempts or open the dashboard: 403", async () => {
    expect((await attemptsGet(req("/api/attempts", { token: A.staffModeToken }))).status).toBe(403);
    expect((await dashboardGet(req("/api/dashboard", { token: A.staffModeToken }))).status).toBe(403);
    expect((await dashboardGet(req("/api/dashboard", { token: A.staffToken }))).status).toBe(403);
  });

  it("staff mode: a picked staff member without consent gets 403 consent_required (AD-R2-25)", async () => {
    await db.sql.query("delete from consents where user_id = $1", [A.otherStaffId]);
    const res = await attemptsPost(req("/api/attempts", { token: A.staffModeToken, method: "POST", body: attemptBody(A.otherStaffId) }));
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("consent_required");
    const n = await db.sql.query<{ n: number }>("select count(*)::int as n from attempts where staff_id = $1", [A.otherStaffId]);
    expect(n[0].n).toBe(0);
  });

  it("no context gives 401", async () => {
    expect((await attemptsGet(req("/api/attempts"))).status).toBe(401);
    expect((await situationsGet(req("/api/situations"))).status).toBe(401);
  });
});

describe("AC-21 STT part: POST /api/stt writes no audio to disk or database", () => {
  it("transcribes without fs writes and without database writes", async () => {
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ transcript: "namaste" })));
    const writes = [
      vi.spyOn(fs, "writeFileSync"),
      vi.spyOn(fs, "appendFileSync"),
      vi.spyOn(fs, "createWriteStream"),
      vi.spyOn(fs.promises, "writeFile"),
      vi.spyOn(fs.promises, "appendFile"),
    ];
    const query = vi.spyOn(db.sql, "query");
    const form = new FormData();
    form.append("audio", new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), "turn.webm");
    form.append("lang", "hi-IN");
    const res = await sttPost(new Request("http://localhost/api/stt?biz=hotel-kesar", { method: "POST", body: form }));
    expect(res.status).toBe(200);
    for (const w of writes) expect(w).not.toHaveBeenCalled();
    for (const call of query.mock.calls) expect(String(call[0])).not.toMatch(/\b(insert|update|delete)\b/i);
  });
});

describe("guest prompt place line for a business with no city", () => {
  it("never prints null or undefined for a signed-up business", async () => {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LLM_MODEL", "test-model");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-invalid");
    const fetchMock = vi.fn(async () =>
      Response.json({ choices: [{ message: { content: JSON.stringify({ reply_roman: "Haan?", reply_devanagari: "हाँ?", kind: "other" }) } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await guestPost(
      req("/api/guest/reply", {
        token: A.ownerToken,
        method: "POST",
        body: { situationId: "sit-early-checkin", personaId: "p-gupta", lang: "hinglish", turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 } },
      }),
    );
    expect(res.status).toBe(200);
    const system = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)).messages[0].content as string;
    expect(system).toContain("Business a");
    expect(system).not.toMatch(/null|undefined/);
    // The prompt module still takes the place as { name, city }.
    const p = buildGuestPrompt({
      hotel: { id: "b1", name: "X", city: "Y" },
      situation: hotelPack[0],
      persona: hotelPack[0].personas[0],
      turns: [],
      state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 },
      interrupted: false,
    });
    expect(p.system).toContain("X, Y, India");
  });
});
