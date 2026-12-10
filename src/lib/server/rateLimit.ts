import "server-only";

// Rate limits (architecture R2-9.1, AD-R2-24, spec OQ-25, OQ-34). Final signatures; WP-A ships stub bodies that always
// allow, WP-E writes the bodies over db/rateLimit.ts.

export type PaidKind = "speech" | "ai";
export type LimitResult = { ok: true } | { ok: false; kind: "speech" | "ai" | "paid" };

// A paid request: one hit in `ip:<ip>:<kind>` and one in `biz:<businessId>:paid`; refused when either is full.
export async function checkPaid(_kind: PaidKind, _ip: string, _businessId: string, _now: Date): Promise<LimitResult> {
  return { ok: true };
}

// LLM scoring inside POST /api/attempts (spec OQ-34): true when an AI hit was taken; false means score with keywords.
export async function tryConsumeAiForScoring(_ip: string, _businessId: string, _now: Date): Promise<boolean> {
  return true;
}

// Per-IP OTP send limit, bucket `ip:<ip>:otp`, 10 per 3600 s (AD-R2-24).
export async function checkOtpIp(_ip: string, _now: Date): Promise<{ ok: true } | { ok: false }> {
  return { ok: true };
}
