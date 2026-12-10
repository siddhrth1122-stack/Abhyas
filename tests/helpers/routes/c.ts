import type { RouteEntry } from "../routes";

// WP-C routes (architecture R2-8.3, R2-7.6; assumptions.md D-7).

const OWNER_ONLY = { demo: "no", owner: "yes", staffMode: "no", staff: "no" } as const;
const signupBody = { phone: "9876500101", email: "new@example.com", consent: true, noticeVersion: "1" };

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/auth/signup/start/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: signupBody },
    invalid: { body: { ...signupBody, consent: false } },
  },
  {
    file: "src/app/api/auth/signup/resend/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { phone: "9876500101" } },
    invalid: { body: { phone: "123" } },
  },
  {
    file: "src/app/api/auth/signup/verify/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { phone: "9876500101", code: "<code>" } },
    invalid: { body: { phone: "9876500101", code: "12" } },
  },
  {
    file: "src/app/api/auth/signup/complete/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { businessName: "New Shop", type: "retail", customTypeName: null, plan: "lite", pin: "1234" } },
    invalid: { body: { businessName: "New Shop", type: "custom", customTypeName: null, plan: "lite", pin: "1234" } },
  },
  {
    file: "src/app/api/auth/login/start/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { phone: "9876500101" } },
    invalid: { body: { phone: "9876500101", email: "x@example.com" } },
  },
  {
    file: "src/app/api/auth/login/resend/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { phone: "9876500101" } },
    invalid: { body: { phone: "0000000000" } },
  },
  {
    file: "src/app/api/auth/login/verify/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { phone: "9876500101", code: "<code>" } },
    invalid: { body: { phone: "9876500101", code: "abcdef" } },
  },
  {
    file: "src/app/api/auth/logout/route.ts",
    method: "POST",
    contexts: { demo: "yes", owner: "yes", staffMode: "no", staff: "yes" },
    valid: {},
    invalid: null,
  },
  {
    file: "src/app/api/me/route.ts",
    method: "GET",
    contexts: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" },
    valid: {},
    invalid: null,
  },
  {
    file: "src/app/api/consent/route.ts",
    method: "POST",
    contexts: { demo: "no", owner: "no", staffMode: "yes", staff: "yes" },
    valid: { body: { noticeVersion: "1", staffId: "<staff id of business A>" } },
    invalid: { body: { noticeVersion: "2" } },
  },
  {
    file: "src/app/api/owner/email/start/route.ts",
    method: "POST",
    contexts: OWNER_ONLY,
    valid: { body: { email: "changed@example.com" } },
    invalid: { body: { email: "not-an-email" } },
  },
  {
    file: "src/app/api/owner/email/verify/route.ts",
    method: "POST",
    contexts: OWNER_ONLY,
    valid: { body: { code: "<code>" } },
    invalid: { body: { code: "1" } },
  },
  {
    file: "src/app/api/session/staff-mode/route.ts",
    method: "POST",
    contexts: OWNER_ONLY,
    valid: {},
    invalid: null,
  },
  {
    file: "src/app/api/session/staff-mode/exit/route.ts",
    method: "POST",
    contexts: { demo: "no", owner: "no", staffMode: "yes", staff: "no" },
    valid: { body: { pin: "1234" } },
    invalid: { body: { pin: "12" } },
  },
];
