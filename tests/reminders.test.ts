import { generateVAPIDKeys, WebPushError } from "web-push";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as configRoute } from "../src/app/api/config/route";
import { DELETE as unsubscribeRoute, POST as subscribeRoute } from "../src/app/api/push/subscribe/route";
import { addStaff } from "../src/lib/server/db/users";
import { runReminders } from "../src/lib/server/jobs/reminders";
import { setPushSenderForTests, type PushSender } from "../src/lib/server/push";
import { createOwnerBusiness, createSession } from "./helpers/ownerSession";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-45: reminder job with a fake clock and a fake web-push. One push goes to each subscribed staff member with no
// attempt and no reminder in the last 3 days, and none to others; the push text is in the UI language saved at
// subscription. With VAPID keys empty, push is off: GET /api/config reports push.enabled false (the reminder box is
// not shown), POST /api/push/subscribe gives 409 key_not_set and the job sends nothing.
// The VAPID key pair is generated here for the run and never written anywhere.

const DAY = 86_400_000;
const NOW = new Date("2026-12-10T04:30:00Z"); // 10:00 IST on 10 December 2026
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);
const KEYS = generateVAPIDKeys();

type Sent = { endpoint: string; payload: { title: string; body: string; url: string }; ttl: number };
let sent: Sent[];
let failWith: Map<string, number>; // endpoint -> push service status
const fakeSender: PushSender = async (subscription, payload, options) => {
  const status = failWith.get(subscription.endpoint);
  if (status !== undefined) throw new WebPushError("push failed", status, {}, "", subscription.endpoint);
  sent.push({ endpoint: subscription.endpoint, payload: JSON.parse(payload), ttl: options.TTL });
  return { statusCode: 201 };
};

let db: TestDb;
let businessId: string;
let ownerCookie: string;
let staffModeCookie: string;
const staff: Record<string, { id: string; cookie: string }> = {};
const NAMES = ["Asha", "Bina", "Chetan", "Deepa", "Esha", "Farid", "Gita", "Hari"];

function pushOn(): void {
  vi.stubEnv("VAPID_PUBLIC_KEY", KEYS.publicKey);
  vi.stubEnv("VAPID_PRIVATE_KEY", KEYS.privateKey);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "abhyaas.example.test");
}
function pushOff(): void {
  vi.stubEnv("VAPID_PUBLIC_KEY", "");
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
}

function subReq(method: "POST" | "DELETE", cookie: string | null, body: unknown): Request {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return new Request("http://localhost/api/push/subscribe", { method, headers, body: JSON.stringify(body) });
}
const endpointOf = (name: string, n = 1) => `https://push.example.test/send/${name}-${n}`;
const subBody = (name: string, lang: string, n = 1) => ({ endpoint: endpointOf(name, n), keys: { p256dh: `p-${name}`, auth: `a-${name}` }, lang });

async function subscribe(name: string, lang: string, n = 1): Promise<Response> {
  return subscribeRoute(subReq("POST", staff[name].cookie, subBody(name, lang, n)));
}

async function attempt(name: string, createdAt: Date): Promise<void> {
  const [{ situation_id, id: personaId }] = await db.sql.query<{ situation_id: string; id: string }>(
    "select situation_id, id from personas where business_id = $1 order by situation_id, id limit 1",
    [businessId],
  );
  await db.sql.query(
    `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at, duration_sec,
       end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered, minutes, created_at)
     values ($1, $2, $3, $4, $5, 'en', 'demo', $6, $6, 10, 'end_button', false, '[]', '{}', 50, false, '{}', 'keyword', false, 0, $6)`,
    [`att-${name}-${createdAt.getTime()}`, businessId, staff[name].id, situation_id, personaId, createdAt],
  );
}

async function lastReminded(name: string): Promise<Date | null> {
  return (await db.sql.query<{ last_reminded_at: Date | null }>("select last_reminded_at from users where id = $1", [staff[name].id]))[0]
    .last_reminded_at;
}

async function subscriptionCount(name: string): Promise<number> {
  return (await db.sql.query<{ n: number }>("select count(*)::int as n from push_subscriptions where user_id = $1", [staff[name].id]))[0].n;
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: ago(30) });
  setClockForTests(NOW);
  const made = await createOwnerBusiness(db.sql, { name: "Reminder Hotel", phone: "9300000001", at: ago(30) });
  businessId = made.business.id;
  ownerCookie = await createSession(db.sql, made.owner.id, businessId, NOW, false);
  staffModeCookie = await createSession(db.sql, made.owner.id, businessId, NOW, true);
  let i = 0;
  for (const name of NAMES) {
    i++;
    const out = await addStaff(businessId, made.owner.id, { name, phone: String(9300000001 + i), email: null, roleKey: "front_desk" }, new Date(ago(30).getTime() + i));
    if ("error" in out) throw new Error(out.error);
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [out.staff.id, ago(30)]);
    staff[name] = { id: out.staff.id, cookie: await createSession(db.sql, out.staff.id, businessId, NOW, false) };
  }
});
afterAll(async () => {
  setPushSenderForTests(null);
  await db.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
beforeEach(() => {
  sent = [];
  failWith = new Map();
  setPushSenderForTests(fakeSender);
  setClockForTests(NOW);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC-45 with VAPID keys empty", () => {
  it("reports push off in GET /api/config, so no reminder option is shown", async () => {
    pushOff();
    const json = await (await configRoute()).json();
    expect(json.push).toEqual({ enabled: false, publicKey: null });
  });

  it("refuses a subscription with 409 key_not_set and stores nothing", async () => {
    pushOff();
    const res = await subscribe("Asha", "hi");
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("key_not_set");
    expect(await subscriptionCount("Asha")).toBe(0);
  });

  it("sends nothing from the job even with stored subscriptions", async () => {
    pushOn();
    expect((await subscribe("Asha", "hi")).status).toBe(200);
    pushOff();
    expect(await runReminders(NOW, db.sql)).toEqual({});
    expect(sent).toEqual([]);
    expect(await lastReminded("Asha")).toBeNull();
    pushOn();
    await unsubscribeRoute(subReq("DELETE", staff.Asha.cookie, { endpoint: endpointOf("Asha") }));
    expect(await subscriptionCount("Asha")).toBe(0);
  });
});

describe("AC-45 push subscription route", () => {
  it("reports push on with the public key in GET /api/config", async () => {
    pushOn();
    const json = await (await configRoute()).json();
    expect(json.push).toEqual({ enabled: true, publicKey: KEYS.publicKey });
  });

  it("accepts only a signed-in staff member (owner and Staff mode 403, no session 401)", async () => {
    pushOn();
    expect((await subscribeRoute(subReq("POST", ownerCookie, subBody("Asha", "en")))).status).toBe(403);
    expect((await subscribeRoute(subReq("POST", staffModeCookie, subBody("Asha", "en")))).status).toBe(403);
    expect((await subscribeRoute(subReq("POST", null, subBody("Asha", "en")))).status).toBe(401);
    expect(await subscriptionCount("Asha")).toBe(0);
  });

  it("upserts by endpoint and deletes only the caller's own subscription", async () => {
    pushOn();
    expect((await subscribe("Asha", "en")).status).toBe(200);
    expect((await subscribe("Asha", "hi")).status).toBe(200);
    const rows = await db.sql.query<{ lang: string }>("select lang from push_subscriptions where user_id = $1", [staff.Asha.id]);
    expect(rows).toEqual([{ lang: "hi" }]);
    expect((await unsubscribeRoute(subReq("DELETE", staff.Bina.cookie, { endpoint: endpointOf("Asha") }))).status).toBe(200);
    expect(await subscriptionCount("Asha")).toBe(1);
    expect((await unsubscribeRoute(subReq("DELETE", staff.Asha.cookie, { endpoint: endpointOf("Asha") }))).status).toBe(200);
    expect(await subscriptionCount("Asha")).toBe(0);
  });
});

describe("AC-45 reminder job (fake clock, fake web-push)", () => {
  it("sends one push per subscription to each due staff member, in the saved language, and none to others", async () => {
    pushOn();
    // Due: subscribed, never reminded, no attempt. Two subscriptions in different languages.
    await subscribe("Asha", "hi");
    await subscribe("Asha", "en", 2);
    // Due: attempt and reminder both more than 3 days ago.
    await subscribe("Bina", "hinglish");
    await attempt("Bina", ago(4));
    await db.sql.query("update users set last_reminded_at = $2 where id = $1", [staff.Bina.id, ago(3.5)]);
    // Not due: attempt within 3 days.
    await subscribe("Chetan", "en");
    await attempt("Chetan", ago(2.9));
    // Not due: reminded within 3 days.
    await subscribe("Deepa", "en");
    await db.sql.query("update users set last_reminded_at = $2 where id = $1", [staff.Deepa.id, ago(2)]);
    // Not due: no subscription.
    // Esha has none.
    // Not due: removed staff member with a leftover subscription.
    await subscribe("Farid", "en");
    await db.sql.query("update users set removed_at = $2 where id = $1", [staff.Farid.id, ago(1)]);

    const counts = await runReminders(NOW, db.sql);

    expect(counts).toEqual({ staff: 2, sent: 3, gone: 0, failed: 0 });
    expect(sent.map((s) => s.endpoint).sort()).toEqual([endpointOf("Asha"), endpointOf("Asha", 2), endpointOf("Bina")].sort());
    const byEndpoint = new Map(sent.map((s) => [s.endpoint, s]));
    expect(byEndpoint.get(endpointOf("Asha"))!.payload).toEqual({
      title: "अभ्यास",
      body: "Asha, कुछ दिनों से अभ्यास नहीं हुआ। आज एक छोटी कॉल कर लीजिए।",
      url: "/",
    });
    expect(byEndpoint.get(endpointOf("Asha", 2))!.payload).toEqual({
      title: "Abhyaas",
      body: "Asha, you have not practised for a few days. Try a short call today.",
      url: "/",
    });
    expect(byEndpoint.get(endpointOf("Bina"))!.payload).toEqual({
      title: "Abhyaas",
      body: "Bina, kuch din se practice nahi hui. Aaj ek chhoti call kar lijiye.",
      url: "/",
    });
    expect(sent.every((s) => s.ttl === 86_400)).toBe(true);

    expect(await lastReminded("Asha")).toEqual(NOW);
    expect(await lastReminded("Bina")).toEqual(NOW);
    expect(await lastReminded("Chetan")).toBeNull();
    expect(await lastReminded("Deepa")).toEqual(ago(2));
    expect(await lastReminded("Esha")).toBeNull();
    expect(await lastReminded("Farid")).toBeNull();
  });

  it("repeats at most once every 3 days (OQ-19)", async () => {
    pushOn();
    // One day later: Asha and Bina were reminded 1 day ago. Chetan's attempt and Deepa's reminder are now 3 days old
    // or more, so they are due.
    const day1 = new Date(NOW.getTime() + DAY);
    setClockForTests(day1);
    expect(await runReminders(day1, db.sql)).toEqual({ staff: 2, sent: 2, gone: 0, failed: 0 });
    expect(sent.map((s) => s.endpoint).sort()).toEqual([endpointOf("Chetan"), endpointOf("Deepa")].sort());

    // Two days later: nobody is due.
    sent = [];
    const day2 = new Date(NOW.getTime() + 2 * DAY);
    setClockForTests(day2);
    expect(await runReminders(day2, db.sql)).toEqual({ staff: 0, sent: 0, gone: 0, failed: 0 });

    // Three days after their reminder, Asha and Bina are due again; Chetan and Deepa are not.
    sent = [];
    const day3 = new Date(NOW.getTime() + 3 * DAY);
    setClockForTests(day3);
    await runReminders(day3, db.sql);
    expect(sent.map((s) => s.endpoint).sort()).toEqual([endpointOf("Asha"), endpointOf("Asha", 2), endpointOf("Bina")].sort());
    expect(await lastReminded("Asha")).toEqual(day3);
    expect(await lastReminded("Deepa")).toEqual(day1);
  });

  it("deletes a subscription when the push service answers 404 or 410, and keeps it on other errors", async () => {
    pushOn();
    await subscribe("Gita", "en");
    await subscribe("Gita", "en", 2);
    await subscribe("Hari", "en");
    failWith.set(endpointOf("Gita"), 410);
    failWith.set(endpointOf("Gita", 2), 404);
    failWith.set(endpointOf("Hari"), 500);

    const later = new Date(NOW.getTime() + 4 * DAY);
    const counts = await runReminders(later, db.sql);

    expect(counts).toMatchObject({ gone: 2, failed: 1 });
    expect(await subscriptionCount("Gita")).toBe(0);
    expect(await subscriptionCount("Hari")).toBe(1);
  });
});
