import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as callsStart } from "../src/app/api/calls/start/route";
import { hashSessionToken, SESSION_COOKIE } from "../src/lib/server/auth/context";
import { createBusinessWithOwner } from "../src/lib/server/db/businesses";
import { getUsage } from "../src/lib/server/db/usage";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-33 server part (plan change applies at once), AC-36 server part (409 minutes_used_up, next IST month allowed),
// AC-37 (one shared 300-minute demo pool), and the POST /api/calls/start permission and consent rules
// (architecture R2-7.6, AD-R2-8, AD-R2-25).

const SEED_TIME = new Date("2026-12-10T06:30:00Z");
const DEC = new Date("2026-12-15T06:30:00Z"); // 15 December 2026, 12:00 IST
const JAN_FIRST_IST = new Date("2026-12-31T18:30:00Z"); // 1 January 2027, 00:00 IST

const HOTEL_BODY = { staffId: "staff-ravi", situationId: "sit-early-checkin", personaId: "p-emma" };

let db: TestDb;
let bizId: string;
const STAFF_ID = "usr_00000000000000a1";
const STAFF_B_ID = "usr_00000000000000a2";
const OWNER_TOKEN = "owner-token";
const STAFF_MODE_TOKEN = "staff-mode-token";
const STAFF_TOKEN = "staff-token";

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: SEED_TIME });
  const created = await createBusinessWithOwner(
    db.sql,
    {
      name: "Test Hotel",
      type: "hotel",
      customTypeName: null,
      plan: "lite",
      phone: "9876543210",
      email: "owner@example.com",
      pinHash: "x",
      noticeVersion: "1",
      consentedAt: SEED_TIME,
    },
    SEED_TIME,
  );
  if ("error" in created) throw new Error(created.error);
  bizId = created.business.id;
  const ownerId = created.user.id;
  for (const [id, name, phone] of [
    [STAFF_ID, "Asha", "9000000001"],
    [STAFF_B_ID, "Bina", "9000000002"],
  ]) {
    await db.sql.query(
      `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
       values ($1, $2, 'staff', $3, 'front_desk', $4, null, $5)`,
      [id, bizId, name, phone, SEED_TIME],
    );
  }
  await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [STAFF_ID, SEED_TIME]);
  const expires = new Date("2027-06-01T00:00:00Z");
  for (const [token, userId, staffMode] of [
    [OWNER_TOKEN, ownerId, false],
    [STAFF_MODE_TOKEN, ownerId, true],
    [STAFF_TOKEN, STAFF_ID, false],
  ] as const) {
    await db.sql.query(
      "insert into sessions (token_hash, user_id, business_id, staff_mode, created_at, expires_at) values ($1, $2, $3, $4, $5, $6)",
      [hashSessionToken(token), userId, bizId, staffMode, SEED_TIME, expires],
    );
  }
});

afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

beforeEach(async () => {
  await db.sql.query("delete from usage_ledger");
  setClockForTests(DEC);
});

async function addMinutes(pool: string, businessId: string, month: string, minutes: number): Promise<void> {
  await db.sql.query(
    "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ($1, $2, null, $3, $4, $5)",
    [pool, businessId, month, minutes, DEC],
  );
}

function start(body: unknown, opts: { biz?: string; token?: string } = {}): Promise<Response> {
  const url = new URL("http://localhost/api/calls/start");
  if (opts.biz) url.searchParams.set("biz", opts.biz);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.token) headers.cookie = `${SESSION_COOKIE}=${opts.token}`;
  return callsStart(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }));
}

describe("AC-37 demo businesses share one 1,500-minute monthly pool (OQ-53)", () => {
  it("starts a call with no usage and reports the demo pool", async () => {
    const res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      usage: { used: 0, included: 1500, pool: "demo", warn: false, blocked: false, nextMonthStart: "2027-01-01" },
    });
  });

  it("minutes of every demo business add up; warning at 1,200 and not at 1,199; block at 1,500", async () => {
    await addMinutes("demo", "hotel-kesar", "2026-12", 900);
    await addMinutes("demo", "swad-restaurant", "2026-12", 299);
    await addMinutes("demo", "hotel-kesar", "2026-11", 200); // last month does not count
    let res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 1199, warn: false, blocked: false });

    await addMinutes("demo", "roop-salon", "2026-12", 1);
    expect(await getUsage("swad-restaurant", true, null, DEC)).toMatchObject({ used: 1200, included: 1500, pool: "demo", warn: true });
    res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 1200, warn: true, blocked: false });

    await addMinutes("demo", "sharma-general-store", "2026-12", 299);
    res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 1499, blocked: false });
    await addMinutes("demo", "sharma-general-store", "2026-12", 1);
    res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error.code).toBe("minutes_used_up");
    expect(body.usage).toEqual({ used: 1500, included: 1500, pool: "demo", warn: true, blocked: true, nextMonthStart: "2027-01-01" });
  });

  it("a business's own minutes do not count toward the demo pool", async () => {
    await addMinutes(bizId, bizId, "2026-12", 500);
    expect((await getUsage("hotel-kesar", true, null, DEC)).used).toBe(0);
  });
});

describe("AC-36 at 100% calls are refused until the next IST month", () => {
  it("refuses at 1,500 demo minutes, allows again from 1 January IST", async () => {
    await addMinutes("demo", "hotel-kesar", "2026-12", 1500);
    setClockForTests(new Date("2026-12-31T18:29:59Z"));
    expect((await start(HOTEL_BODY, { biz: "hotel-kesar" })).status).toBe(409);
    setClockForTests(JAN_FIRST_IST);
    const res = await start(HOTEL_BODY, { biz: "hotel-kesar" });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 0, blocked: false, nextMonthStart: "2027-02-01" });
  });
});

describe("AC-33 a plan change applies at once", () => {
  const body = { staffId: STAFF_ID, situationId: "sit-early-checkin", personaId: "p-emma" };

  it("Lite blocks at 150; after a change to Starter the same usage is allowed", async () => {
    await addMinutes(bizId, bizId, "2026-12", 150);
    await addMinutes("demo", "hotel-kesar", "2026-12", 300); // the demo pool does not affect a business
    let res = await start(body, { token: STAFF_TOKEN });
    expect(res.status).toBe(409);
    expect((await res.json()).usage).toEqual({
      used: 150,
      included: 150,
      pool: "business",
      warn: true,
      blocked: true,
      nextMonthStart: "2027-01-01",
    });

    await db.sql.query("update businesses set plan = 'starter' where id = $1", [bizId]);
    res = await start(body, { token: STAFF_TOKEN });
    expect(res.status).toBe(200);
    expect((await res.json()).usage).toMatchObject({ used: 150, included: 500, pool: "business", warn: false, blocked: false });
    await db.sql.query("update businesses set plan = 'lite' where id = $1", [bizId]);
  });
});

describe("POST /api/calls/start: who may start a call (R2-7.6, AD-R2-8, AD-R2-25)", () => {
  it("owner context not in staff mode gets 403 forbidden", async () => {
    const res = await start({ staffId: STAFF_ID, situationId: "sit-early-checkin", personaId: "p-emma" }, { token: OWNER_TOKEN });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("forbidden");
  });

  it("staff context only for its own id", async () => {
    const res = await start({ staffId: STAFF_B_ID, situationId: "sit-early-checkin", personaId: "p-emma" }, { token: STAFF_TOKEN });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("forbidden");
  });

  it("staff mode: 403 consent_required for a staff member without consent, 200 after consent", async () => {
    const body = { staffId: STAFF_B_ID, situationId: "sit-early-checkin", personaId: "p-emma" };
    let res = await start(body, { token: STAFF_MODE_TOKEN });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("consent_required");
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [STAFF_B_ID, DEC]);
    res = await start(body, { token: STAFF_MODE_TOKEN });
    expect(res.status).toBe(200);
  });

  it("ids that are unknown or belong to another business give 400 bad_request", async () => {
    for (const body of [
      { ...HOTEL_BODY, staffId: STAFF_ID }, // staff of another business
      { ...HOTEL_BODY, situationId: "sit-unknown" },
      { ...HOTEL_BODY, personaId: "p-unknown" },
      { staffId: "staff-ravi" }, // missing fields
    ]) {
      const res = await start(body, { biz: "hotel-kesar" });
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("bad_request");
    }
  });

  it("no context gives 401", async () => {
    expect((await start(HOTEL_BODY)).status).toBe(401);
  });
});
