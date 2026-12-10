import { describe, expect, it, vi } from "vitest";
import { SENTRY_DATA_COLLECTION, scrubEvent, sentryOptions, startSentry } from "../src/lib/server/sentryScrub";

// AC-53 (unit parts): scrubbed events carry no phone, email, code, PIN or transcript text; with SENTRY_DSN empty
// Sentry is not initialised (not even imported); the init options turn Sentry v11's data collection off (D-11).
// The live part (a test server error reaches Sentry) needs a real DSN and is checked on the live link.

const PHONE = "9876543210";
const EMAIL = "asha.k@example.com";
const CODE = "482913";
const PIN = "4826";
const TRANSCRIPT = "Good evening, I would like to check in please";

function sampleEvent() {
  return {
    event_id: "abc123def",
    message: `Login failed for +91 ${PHONE} (${EMAIL}) with code ${CODE}`,
    exception: { values: [{ type: "Error", value: `PIN ${PIN} rejected for 91${PHONE}` }] },
    request: {
      url: `https://abhyaas.example/api/auth/verify?phone=${PHONE}`,
      method: "POST",
      data: { phone: PHONE, code: CODE },
      cookies: { session: "secret-cookie" },
      query_string: `phone=${PHONE}`,
      headers: { "User-Agent": "Mozilla/5.0", Cookie: "session=secret-cookie", "X-Email": EMAIL },
    },
    extra: { body: TRANSCRIPT },
    contexts: { runtime: { name: "node" }, os: { name: "Linux" }, state: { transcript: TRANSCRIPT } },
    user: { email: EMAIL },
    breadcrumbs: [{ message: "turn", data: { text: TRANSCRIPT, turns: [TRANSCRIPT], pin: PIN, note: `call ${PHONE}` } }],
  };
}

describe("AC-53 Sentry scrub", () => {
  it("leaves no phone, email, code, PIN or transcript text in an event", () => {
    const out = JSON.stringify(scrubEvent(sampleEvent()));
    for (const secret of [PHONE, EMAIL, CODE, PIN, TRANSCRIPT, "secret-cookie"]) expect(out).not.toContain(secret);
  });

  it("drops body, cookies, query string, extra, other headers and contexts; keeps user-agent, runtime and os", () => {
    const out = scrubEvent(sampleEvent()) as Record<string, unknown> & { request: Record<string, unknown> };
    expect(out.request.data).toBeUndefined();
    expect(out.request.cookies).toBeUndefined();
    expect(out.request.query_string).toBeUndefined();
    expect(out.request.url).toBe("https://abhyaas.example/api/auth/verify");
    expect(out.request.headers).toEqual({ "User-Agent": "Mozilla/5.0" });
    expect(out.extra).toBeUndefined();
    expect(out.contexts).toEqual({ runtime: { name: "node" }, os: { name: "Linux" } });
    expect(out.user).toEqual({ email: "[scrubbed]" });
  });

  it("scrubs breadcrumbs through beforeBreadcrumb and events through beforeSend", () => {
    const opts = sentryOptions("https://key@o0.ingest.example/1");
    const crumb = opts.beforeBreadcrumb!({ message: `sent code ${CODE} to ${EMAIL}`, data: { transcript: TRANSCRIPT } });
    expect(JSON.stringify(crumb)).not.toMatch(new RegExp(`${CODE}|${EMAIL}|${TRANSCRIPT}`));
    const event = opts.beforeSend!(sampleEvent() as never, {});
    expect(JSON.stringify(event)).not.toContain(PHONE);
  });
});

describe("AC-53 Sentry initialisation", () => {
  it("is not initialised (not even imported) when SENTRY_DSN is empty", async () => {
    const load = vi.fn();
    expect(await startSentry("", load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("is initialised with the DSN, data collection off and the scrub hooks when SENTRY_DSN is set", async () => {
    const init = vi.fn();
    expect(await startSentry("https://key@o0.ingest.example/1", async () => ({ init }))).toBe(true);
    expect(init).toHaveBeenCalledTimes(1);
    const options = init.mock.calls[0][0];
    expect(options.dsn).toBe("https://key@o0.ingest.example/1");
    expect(options.dataCollection).toEqual({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      httpHeaders: false,
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
    expect(options.dataCollection).toBe(SENTRY_DATA_COLLECTION);
    expect(typeof options.beforeSend).toBe("function");
    expect(typeof options.beforeBreadcrumb).toBe("function");
  });
});
