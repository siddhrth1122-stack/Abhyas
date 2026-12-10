import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PermissionRow } from "../src/lib/server/auth/context";
import { createOwnerSituation } from "../src/lib/server/db/situations";
import { addStaff } from "../src/lib/server/db/users";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { createOwnerBusiness, createSession } from "./helpers/ownerSession";
import { ROUTES, type RouteEntry, type SampleRequest } from "./helpers/routes";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// Route matrix over the registry tests/helpers/routes/*.ts (architecture R2-20, assumptions.md D-7):
// - meta-test: every src/app/api/**/route.ts has a registry entry;
// - AC-16: every signed-in route gives 401 with no session, and every route that staff may not use gives 403 to a
//   staff session;
// - AC-17: every route with a body or query gives 400 bad_request for its invalid sample;
// - AC-15: per-route checks with businesses A and B for the routes that tests/scopedRoutes.test.ts (WP-B) does not
//   cover. Covered there: GET /api/situations (list), GET and PATCH /api/situations/:id (path id), POST and GET
//   /api/attempts (body id, list), GET /api/dashboard (list), POST /api/guest/reply (body id).

const AT = new Date("2026-12-10T06:30:00Z");
const ROUTE_MODULES = import.meta.glob<Record<string, (req: Request, next?: unknown) => Promise<Response>>>(
  "../src/app/api/**/route.ts",
);
const moduleKey = (file: string) => `../${file}`;
const OWNER_SITUATION_ID = "sit-0e0e0e0e0e0e";

type Fixture = {
  businessId: string;
  ownerCookie: string;
  staffModeCookie: string;
  staffCookie: string;
  staffId: string; // consented, has its own session
  otherStaffId: string; // no consent row
};

let db: TestDb;
let A: Fixture;
let B: Fixture;

async function fixture(name: string, phoneBase: number): Promise<Fixture> {
  const { business, owner, ownerCookie } = await createOwnerBusiness(db.sql, { name, phone: String(phoneBase), at: AT });
  const staffIds: string[] = [];
  for (const i of [1, 2]) {
    const out = await addStaff(business.id, owner.id, { name: `${name} staff ${i}`, phone: String(phoneBase + i), email: null, roleKey: "front_desk" }, new Date(AT.getTime() + i));
    if ("error" in out) throw new Error(out.error);
    staffIds.push(out.staff.id);
  }
  await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffIds[0], AT]);
  return {
    businessId: business.id,
    ownerCookie,
    staffModeCookie: await createSession(db.sql, owner.id, business.id, AT, true),
    staffCookie: await createSession(db.sql, staffIds[0], business.id, AT, false),
    staffId: staffIds[0],
    otherStaffId: staffIds[1],
  };
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "SARVAM_API_KEY", "OTP_MODE", "VERCEL"]) {
    vi.stubEnv(k, "");
  }
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  A = await fixture("Business A", 9000000001);
  B = await fixture("Business B", 9100000001);
  // The owner situation with no personas named by the PATCH /api/situations/:id samples in routes/b.ts.
  const { id: _i, personas: _p, source: _s, createdAt: _c, ...draft } = hotelPack[0];
  const made = await createOwnerSituation("hotel-kesar", draft, AT);
  await db.sql.query("update situations set id = $1 where business_id = 'hotel-kesar' and id = $2", [OWNER_SITUATION_ID, made.id]);
});
afterAll(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// "src/app/api/staff/[id]/route.ts" with params { id } gives "/api/staff/<id>".
function pathOf(file: string, params: Record<string, string> = {}): string {
  return file
    .replace(/^src\/app/, "")
    .replace(/\/route\.ts$/, "")
    .replace(/\[(\w+)\]/g, (_m, name: string) => encodeURIComponent(params[name] ?? "x"));
}

async function call(entry: RouteEntry, sample: SampleRequest, opts: { cookie?: string; keepBiz: boolean }): Promise<Response> {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(sample.query ?? {})) if (k !== "biz" || opts.keepBiz) query.set(k, v);
  const qs = query.toString();
  const headers: Record<string, string> = { "x-forwarded-for": "198.51.100.7" };
  if (opts.cookie) headers.cookie = opts.cookie;
  const hasBody = sample.body !== undefined && entry.method !== "GET";
  if (hasBody) headers["Content-Type"] = "application/json";
  const request = new Request(`http://localhost${pathOf(entry.file, sample.params)}${qs ? `?${qs}` : ""}`, {
    method: entry.method,
    headers,
    body: hasBody ? JSON.stringify(sample.body) : undefined,
  });
  const mod = await ROUTE_MODULES[moduleKey(entry.file)]();
  const handler = mod[entry.method];
  expect(handler, `${entry.method} export of ${entry.file}`).toBeTypeOf("function");
  return handler(request, { params: Promise.resolve(sample.params ?? {}) });
}

const label = (e: RouteEntry) => `${e.method} ${pathOf(e.file)}`;
const signedIn = ROUTES.filter((e): e is RouteEntry & { contexts: PermissionRow } => e.contexts !== "none");

describe("route registry meta-test", () => {
  it("has an entry for every src/app/api/**/route.ts", () => {
    const files = Object.keys(ROUTE_MODULES).map((k) => k.replace(/^\.\.\//, "")).sort();
    const registered = new Set(ROUTES.map((e) => e.file));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !registered.has(f))).toEqual([]);
  });

  it("names only route files that exist", () => {
    expect(ROUTES.map((e) => e.file).filter((f) => !existsSync(resolve(__dirname, "..", f)))).toEqual([]);
  });
});

describe("AC-16 401 with no session", () => {
  it.each(signedIn.map((e) => [label(e), e] as const))("%s", async (_l, entry) => {
    const res = await call(entry, entry.valid, { keepBiz: false });
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthorized");
  });
});

describe("AC-16 403 for a staff session on routes staff may not use", () => {
  const rows = signedIn.filter((e) => e.contexts.staff === "no");
  it.each(rows.map((e) => [label(e), e] as const))("%s", async (_l, entry) => {
    const res = await call(entry, entry.valid, { cookie: A.staffCookie, keepBiz: false });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("forbidden");
  });
});

// The invalid sample is sent in the demo context when it carries `biz` and the route allows demo; otherwise in the
// first session context of business A that the route allows (owner, staff mode, staff); routes with no context get
// no cookie.
function contextFor(entry: RouteEntry, sample: SampleRequest): { cookie?: string; keepBiz: boolean } {
  if (entry.contexts === "none") return { keepBiz: true };
  if (sample.query?.biz !== undefined && entry.contexts.demo === "yes") return { keepBiz: true };
  if (entry.contexts.owner === "yes") return { cookie: A.ownerCookie, keepBiz: false };
  if (entry.contexts.staffMode === "yes") return { cookie: A.staffModeCookie, keepBiz: false };
  return { cookie: A.staffCookie, keepBiz: false };
}

describe("AC-17 400 bad_request for invalid input", () => {
  const rows = ROUTES.filter((e) => e.invalid !== null);
  it.each(rows.map((e) => [label(e), e] as const))("%s", async (_l, entry) => {
    const res = await call(entry, entry.invalid!, contextFor(entry, entry.invalid!));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("bad_request");
  });
});

describe("AC-15 businesses A and B (routes not covered by tests/scopedRoutes.test.ts)", () => {
  function req(path: string, cookie: string, method = "GET", body?: unknown): Request {
    const headers: Record<string, string> = { cookie };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return new Request(`http://localhost${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  }
  const params = (id: string) => ({ params: Promise.resolve({ id }) });

  it("GET /api/staff lists only A's staff", async () => {
    const { GET } = await import("../src/app/api/staff/route");
    const res = await GET(req("/api/staff", A.ownerCookie));
    expect(res.status).toBe(200);
    const ids = ((await res.json()).staff as { id: string }[]).map((s) => s.id);
    expect(ids).toEqual([A.staffId, A.otherStaffId]);
  });

  it("GET /api/dashboard with B's staff id as filter gives no rows; its staff list holds only A's staff", async () => {
    const { GET } = await import("../src/app/api/dashboard/route");
    const res = await GET(req(`/api/dashboard?staffId=${B.staffId}`, A.ownerCookie));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.rows).toEqual([]);
    expect((json.staff as { id: string }[]).map((s) => s.id)).toEqual([A.staffId, A.otherStaffId]);
  });

  it("DELETE /api/staff/:id with B's staff id gives 404 and B's staff stays active", async () => {
    const { DELETE } = await import("../src/app/api/staff/[id]/route");
    const res = await DELETE(req(`/api/staff/${B.otherStaffId}`, A.ownerCookie, "DELETE"), params(B.otherStaffId));
    expect(res.status).toBe(404);
    const rows = await db.sql.query<{ removed_at: Date | null }>("select removed_at from users where id = $1", [B.otherStaffId]);
    expect(rows[0].removed_at).toBeNull();
  });

  it("POST /api/calls/start with B's staff id gives 400 (body id)", async () => {
    const { POST } = await import("../src/app/api/calls/start/route");
    const body = { staffId: B.staffId, situationId: "sit-early-checkin", personaId: "p-emma" };
    expect((await POST(req("/api/calls/start", A.staffModeCookie, "POST", body))).status).toBe(400);
    expect((await POST(req("/api/calls/start", A.staffModeCookie, "POST", { ...body, staffId: A.staffId }))).status).toBe(200);
  });

  it("POST /api/consent in staff mode with B's staff id gives 404 and stores no consent", async () => {
    const { POST } = await import("../src/app/api/consent/route");
    const res = await POST(req("/api/consent", A.staffModeCookie, "POST", { noticeVersion: "1", staffId: B.otherStaffId }));
    expect(res.status).toBe(404);
    const rows = await db.sql.query<{ n: number }>("select count(*)::int as n from consents where user_id = $1", [B.otherStaffId]);
    expect(rows[0].n).toBe(0);
  });
});
