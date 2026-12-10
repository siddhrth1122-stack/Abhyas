import "server-only";
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import {
  countChallengesSince,
  deleteChallenge,
  insertChallenge,
  lockPhoneState,
  markChallengeUsed,
  newestOpenChallenge,
  phoneLockedUntil,
  recordWrongCode,
  resetWrongCodes,
  type OtpChallenge,
  type OtpPurpose,
} from "../db/auth";
import { getSql, type Sql } from "../db/client";
import { otpMode, signInOn } from "../env";
import { afterResponse, HttpError } from "../http";
import { log } from "../log";
import { checkOtpIp, recordOtpIp } from "../rateLimit";
import { fallbackReason } from "../timeout";
import { sendOtpEmail } from "./otpSender";

// OTP rules (architecture R2-7.2, AD-R2-21 to AD-R2-24, spec 5.3, AC-6, AC-7). No code, phone or email is ever
// logged or, in email mode, returned.

export const CODE_TTL_MS = 5 * 60_000;
export const SEND_WINDOW_MS = 15 * 60_000;
export const SEND_LIMIT = 4; // the first code plus 3 resends (OQ-22)
export const WRONG_LIMIT = 5;
export const LOCK_MS = 15 * 60_000;

// ---- Hashing (AD-R2-5, IR2-6): scrypt$<salt base64url>$<hash base64url>, 16-byte salt, 32-byte key, defaults ----

function scryptAsync(secret: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(secret, salt, 32, (err, key) => (err ? reject(err) : resolve(key))));
}

export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(secret, salt);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scryptAsync(secret, Buffer.from(salt, "base64url"));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// ---- Checks ----

export function requireSignIn(): void {
  if (!signInOn()) throw new HttpError(503, "signin_off", "Sign-in is off.");
}

function rejected(purpose: OtpPurpose, reason: string): void {
  log("warn", "otp_rejected", { purpose, reason });
}

// Every send route, after zod and the sign-in check (AD-R2-24): IP limit, phone lock, per-phone send limit.
export async function checkSend(purpose: OtpPurpose, phone: string, ip: string, at: Date): Promise<void> {
  if (!(await checkOtpIp(ip, at)).ok) {
    rejected(purpose, "ip_limit");
    throw new HttpError(429, "otp_send_limit", "Too many codes. Please wait and try again.");
  }
  if (await phoneLockedUntil(phone, at)) {
    rejected(purpose, "locked");
    throw new HttpError(429, "otp_locked", "Too many wrong codes. Please wait 15 minutes.");
  }
  if ((await countChallengesSince(phone, new Date(at.getTime() - SEND_WINDOW_MS))) >= SEND_LIMIT) {
    rejected(purpose, "send_limit");
    throw new HttpError(429, "otp_send_limit", "Too many codes. Please wait and try again.");
  }
}

// ---- Issue ----

export type IssueInput = {
  purpose: OtpPurpose;
  phone: string;
  targetEmail: string;
  userId: string | null;
  noticeVersion: string | null;
  consentedAt: Date | null;
};

function logFallback(err: unknown, ms: number): void {
  log("warn", "provider_fallback", { kind: "otp_email", provider: "brevo", reason: fallbackReason(err), ms: Math.round(ms) });
}

// Signup and email change: the code is sent before the response. In email mode a failed send deletes the row (it
// does not count) and gives 502 otp_send_failed (R2-7.2). Returns the on-screen code in demo mode.
export async function issueSync(input: IssueInput, ip: string, at: Date): Promise<{ demoCode?: string }> {
  const code = newCode();
  const mode = otpMode();
  const id = await insertChallenge(
    { ...input, codeHash: await hashSecret(code), expiresAt: new Date(at.getTime() + CODE_TTL_MS) },
    at,
  );
  if (mode === "email") {
    const t0 = Date.now();
    try {
      await sendOtpEmail({ to: input.targetEmail, code, purpose: input.purpose });
    } catch (err) {
      logFallback(err, Date.now() - t0);
      await deleteChallenge(id);
      throw new HttpError(502, "otp_send_failed", "Could not send the code. Please try again.");
    }
  }
  await recordOtpIp(ip, at);
  log("info", "otp_sent", { purpose: input.purpose, mode });
  return mode === "demo" ? { demoCode: code } : {};
}

// Login start and resend (AD-R2-21, AD-R2-22). `target` is the user who can log in (active, with an email), or null.
export async function issueLogin(
  phone: string,
  target: { userId: string; email: string } | null,
  ip: string,
  at: Date,
): Promise<{ ok: true; demoCode?: string }> {
  const mode = otpMode();
  const expiresAt = new Date(at.getTime() + CODE_TTL_MS);
  const base = { phone, purpose: "login" as const, noticeVersion: null, consentedAt: null, expiresAt };
  if (!target) {
    if (mode === "demo") {
      rejected("login", "demo_cannot_login");
      throw new HttpError(409, "demo_cannot_login", "This number cannot log in here.");
    }
    await insertChallenge({ ...base, targetEmail: null, userId: null, codeHash: null }, at);
    await recordOtpIp(ip, at);
    log("info", "otp_silent", { purpose: "login" });
    return { ok: true };
  }
  const code = newCode();
  await insertChallenge({ ...base, targetEmail: target.email, userId: target.userId, codeHash: await hashSecret(code) }, at);
  await recordOtpIp(ip, at);
  log("info", "otp_sent", { purpose: "login", mode });
  if (mode === "demo") return { ok: true, demoCode: code };
  // Sent after the response, so a Brevo failure cannot change the status or the timing; the row stays.
  afterResponse(async () => {
    const t0 = Date.now();
    try {
      await sendOtpEmail({ to: target.email, code, purpose: "login" });
    } catch (err) {
      logFallback(err, Date.now() - t0);
    }
  });
  return { ok: true };
}

// ---- Verify ----

// Checks a code against the newest open challenge of the phone and purpose (R2-7.2, AD-R2-21). Locked: 429. Expired
// newest row: 400 otp_expired, not counted. No row, a silent row, a wrong code, or a row that `accept` refuses:
// 400 otp_wrong, counted toward the lock. `accept` runs inside the transaction and must use its `tx`. Right: the row is used, the count resets, and the row is returned.
export async function verifyCode(
  phone: string,
  purpose: OtpPurpose,
  code: string,
  at: Date,
  accept: (row: OtpChallenge, tx: Sql) => boolean | Promise<boolean> = () => true,
): Promise<OtpChallenge> {
  if (await phoneLockedUntil(phone, at)) {
    rejected(purpose, "locked");
    throw new HttpError(429, "otp_locked", "Too many wrong codes. Please wait 15 minutes.");
  }
  const sql = await getSql();
  const outcome = await sql.tx(async (tx) => {
    // Every verify for the phone takes this row lock first, so the lock is re-checked after earlier guesses commit.
    if (await lockPhoneState(phone, at, tx)) return "locked" as const;
    const row = await newestOpenChallenge(phone, purpose, tx);
    if (row && row.expiresAt.getTime() <= at.getTime()) return "expired" as const;
    const match = row && row.codeHash !== null && (await verifySecret(code, row.codeHash)) && (await accept(row, tx));
    if (!row || !match) {
      await recordWrongCode(phone, at, WRONG_LIMIT, LOCK_MS, tx);
      return "wrong" as const;
    }
    await markChallengeUsed(row.id, at, tx);
    await resetWrongCodes(phone, tx);
    return row;
  });
  if (outcome === "locked") {
    rejected(purpose, "locked");
    throw new HttpError(429, "otp_locked", "Too many wrong codes. Please wait 15 minutes.");
  }
  if (outcome === "expired") {
    rejected(purpose, "expired");
    throw new HttpError(400, "otp_expired", "This code has expired. Ask for a new one.");
  }
  if (outcome === "wrong") {
    rejected(purpose, "wrong");
    throw new HttpError(400, "otp_wrong", "Wrong code.");
  }
  return outcome;
}
