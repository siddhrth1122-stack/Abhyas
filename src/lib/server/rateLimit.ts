import "server-only";
import { consumeAll, consumeIfUnder, isUnderLimit, recordHit, type Bucket } from "./db/rateLimit";

// Rate limits (architecture R2-9.1, AD-R2-24, spec S-5, OQ-25, OQ-34), stored in Postgres through db/rateLimit.ts.

export type PaidKind = "speech" | "ai";
export type LimitResult = { ok: true } | { ok: false; kind: "speech" | "ai" | "paid" };

const PAID_WINDOW_SEC = 60;
const IP_LIMIT: Record<PaidKind, number> = { speech: 30, ai: 20 };
const BUSINESS_PAID_LIMIT = 120;
const OTP_WINDOW_SEC = 3600;
const OTP_IP_LIMIT = 60; // spec OQ-54 (was 10)
const DEMO_WINDOW_SEC = 86_400; // spec OQ-52
// OQ-66: `DEMO_IP_MINUTES` raises the per-network cap for a venue where many people share one network (default 30).
export function demoIpMinutes(): number {
  const v = Number.parseInt(process.env.DEMO_IP_MINUTES ?? "", 10);
  return Number.isFinite(v) && v >= 1 && v <= 100_000 ? v : 30;
}

function paidBuckets(kind: PaidKind, ip: string, businessId: string): Bucket[] {
  return [
    { bucket: `ip:${ip}:${kind}`, windowSec: PAID_WINDOW_SEC, limit: IP_LIMIT[kind] },
    { bucket: `biz:${businessId}:paid`, windowSec: PAID_WINDOW_SEC, limit: BUSINESS_PAID_LIMIT },
  ];
}

function otpBucket(ip: string): Bucket {
  return { bucket: `ip:${ip}:otp`, windowSec: OTP_WINDOW_SEC, limit: OTP_IP_LIMIT };
}

// A paid request: one hit in `ip:<ip>:<kind>` and one in `biz:<businessId>:paid`; refused when either is full.
export async function checkPaid(kind: PaidKind, ip: string, businessId: string, now: Date): Promise<LimitResult> {
  const full = await consumeAll(paidBuckets(kind, ip, businessId), now);
  if (full === -1) return { ok: true };
  return { ok: false, kind: full === 0 ? kind : "paid" };
}

// LLM scoring inside POST /api/attempts (spec OQ-34): true when an AI hit was taken; false means score with keywords.
export async function tryConsumeAiForScoring(ip: string, businessId: string, now: Date): Promise<boolean> {
  return (await consumeAll(paidBuckets("ai", ip, businessId), now)) === -1;
}

// Per-IP OTP send limit, bucket `ip:<ip>:otp`, 10 per 3600 s (AD-R2-24). Only checks; records nothing.
// A refusal is answered with 429 `otp_send_limit` by the caller.
export async function checkOtpIp(ip: string, now: Date): Promise<{ ok: true } | { ok: false }> {
  return (await isUnderLimit(otpBucket(ip), now)) ? { ok: true } : { ok: false };
}

// Records one hit in `ip:<ip>:otp`. Called only when a code is actually issued, so refused requests are never
// recorded (AD-R2-24).
export async function recordOtpIp(ip: string, now: Date): Promise<void> {
  await recordHit(otpBucket(ip).bucket, now);
}

// Spec OQ-52: per-IP cap on demo minutes, bucket `ip:<ip>:demomin`, one hit per metered minute, 30 per 86400 s.
function demoBucket(ip: string): Bucket {
  return { bucket: `ip:${ip}:demomin`, windowSec: DEMO_WINDOW_SEC, limit: demoIpMinutes() };
}

// POST /api/calls/start in a demo business: true when the IP has used fewer than 30 demo minutes. Records nothing.
export async function checkDemoIp(ip: string, now: Date): Promise<boolean> {
  return isUnderLimit(demoBucket(ip), now);
}

// POST /api/attempts in a demo business: when the IP has used fewer than 30 demo minutes, records `minutes` hits and
// returns true; else records nothing and returns false.
export async function tryConsumeDemoMinutes(ip: string, minutes: number, now: Date): Promise<boolean> {
  return consumeIfUnder(demoBucket(ip), minutes, now);
}

// Spec OQ-56: trial creations per IP, bucket `ip:<ip>:trial`, 60 per 3600 s. Check, then record only on success.
function trialBucket(ip: string): Bucket {
  return { bucket: `ip:${ip}:trial`, windowSec: 3600, limit: 60 };
}

export async function checkTrialIp(ip: string, now: Date): Promise<boolean> {
  return isUnderLimit(trialBucket(ip), now);
}

export async function recordTrialIp(ip: string, now: Date): Promise<void> {
  await recordHit(trialBucket(ip).bucket, now);
}
