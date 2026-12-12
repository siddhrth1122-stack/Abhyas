import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as deleteBusiness } from "../src/app/api/business/delete/route";
import { POST as callsStart } from "../src/app/api/calls/start/route";
import { GET as config } from "../src/app/api/config/route";
import { GET as me } from "../src/app/api/me/route";
import { POST as emailStart } from "../src/app/api/owner/email/start/route";
import { POST as emailVerify } from "../src/app/api/owner/email/verify/route";
import { POST as trialStart } from "../src/app/api/trial/start/route";
import { createSession } from "./helpers/ownerSession";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// Spec OQ-56: trial accounts behind TRIAL_MODE=on.

const NOW = new Date("2026-12-12T06:30:00Z");
const IP = "203.0.113.50";
let db: TestDb;

beforeAll(async () => {
  db = await createTestDb({ now: NOW });
});
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.unstubAllEnvs();
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"]) vi.stubEnv(k, "");
  await db.sql.query("delete from rate_limit_hits");
  setClockForTests(NOW);
});

function start(body: unknown, ip = IP): Promise<Response> {
  return trialStart(
    new Request("http://localhost/api/trial/start", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
}

function cookieOf(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  return raw.split(";")[0];
}

function post(handler: (r: Request) => Promise<Response>, path: string, cookie: string, body: unknown): Promise<Response> {
  return handler(new Request(`http://localhost${path}`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body) }));
}

describe("spec OQ-56 trial accounts", () => {
  it("off by default: config auth.trial is false and the route gives 404", async () => {
    expect((await (await config()).json()).auth.trial).toBe(false);
    const res = await start({ type: "restaurant" });
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("not_found");
  });

  it("invalid body gives 400 even when on", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    expect((await start({ type: "spaceship" })).status).toBe(400);
  });

  it("on: creates a signed-in trial business with the starter pack and 2 consented staff", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    expect((await (await config()).json()).auth.trial).toBe(true);
    const res = await start({ type: "restaurant" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.business).toMatchObject({ name: "Trial Restaurant/cafe", type: "restaurant", plan: "growth", isTrial: true, isDemo: false });
    const cookie = cookieOf(res);
    expect(cookie).toMatch(/=/);

    const meRes = await me(new Request("http://localhost/api/me", { headers: { cookie } }));
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.context).toBe("owner");
    expect(meBody.business.isTrial).toBe(true);

    const bizId = body.business.id as string;
    const sits = await db.sql.query<{ n: number }>("select count(*)::int as n from situations where business_id = $1", [bizId]);
    expect(sits[0].n).toBeGreaterThan(0);
    const staff = await db.sql.query<{ name: string; consents: number }>(
      `select u.name, (select count(*)::int from consents c where c.user_id = u.id) as consents
       from users u where u.business_id = $1 and u.role = 'staff' order by u.name`,
      [bizId],
    );
    expect(staff).toEqual([
      { name: "Asha", consents: 1 },
      { name: "Ravi", consents: 1 },
    ]);
    const hits = await db.sql.query<{ n: number }>("select count(*)::int as n from rate_limit_hits where bucket = $1", [`ip:${IP}:trial`]);
    expect(hits[0].n).toBe(1);
  });

  it("custom type gets the custom type name 'Trial business'", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    const res = await start({ type: "custom" });
    expect(res.status).toBe(200);
    expect((await res.json()).business).toMatchObject({ type: "custom", customTypeName: "Trial business" });
  });

  it("no minutes cap: calls start in Staff mode even with usage over the Growth plan", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    const body = await (await start({ type: "hotel" })).json();
    const bizId = body.business.id as string;
    await db.sql.query(
      "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ($1, $1, null, '2026-12', 1200, $2)",
      [bizId, NOW],
    );
    const staffModeCookie = await createSession(db.sql, body.user.id, bizId, NOW, true);
    const [staff] = await db.sql.query<{ id: string }>("select id from users where business_id = $1 and role = 'staff' order by name limit 1", [bizId]);
    const [p] = await db.sql.query<{ situation_id: string; id: string }>("select situation_id, id from personas where business_id = $1 limit 1", [bizId]);
    const res = await post(callsStart, "/api/calls/start", staffModeCookie, { staffId: staff.id, situationId: p.situation_id, personaId: p.id });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 1200, blocked: true });
  });

  it("delete and email change are blocked with 403 trial_blocked", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    const res = await start({ type: "salon" });
    const body = await res.json();
    const cookie = cookieOf(res);
    for (const [handler, path, b] of [
      [deleteBusiness, "/api/business/delete", { confirmName: body.business.name }],
      [emailStart, "/api/owner/email/start", { email: "new@example.com" }],
      [emailVerify, "/api/owner/email/verify", { code: "123456" }],
    ] as const) {
      const r = await post(handler, path, cookie, b);
      expect(r.status).toBe(403);
      expect((await r.json()).error.code).toBe("trial_blocked");
    }
    const left = await db.sql.query<{ n: number }>("select count(*)::int as n from businesses where id = $1", [body.business.id]);
    expect(left[0].n).toBe(1);
  });

  it("the 61st creation from one IP in an hour gets 429 rate_limited and creates nothing", async () => {
    vi.stubEnv("TRIAL_MODE", "on");
    for (let i = 0; i < 60; i++) {
      await db.sql.query("insert into rate_limit_hits (bucket, at) values ($1, $2)", [`ip:${IP}:trial`, new Date(NOW.getTime() - 1000 * i)]);
    }
    const before = await db.sql.query<{ n: number }>("select count(*)::int as n from businesses");
    const res = await start({ type: "gym" });
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("rate_limited");
    const after = await db.sql.query<{ n: number }>("select count(*)::int as n from businesses");
    expect(after[0].n).toBe(before[0].n);
    expect((await start({ type: "gym" }, "198.51.100.77")).status).toBe(200);
  });
});
