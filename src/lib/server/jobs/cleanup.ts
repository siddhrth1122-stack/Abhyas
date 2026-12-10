import "server-only";
import type { Sql } from "../db/client";

// Daily cleanup (architecture AD-R2-20, R2-9.1), run as the last step of the demo-reset job: expired sessions, OTP
// rows and signup tickets, and rate-limit hits older than 1 hour (the longest window, `ip:<ip>:otp`, AD-R2-24).
export const RATE_LIMIT_KEEP_MS = 60 * 60 * 1000;

export async function cleanup(now: Date, sql: Sql): Promise<Record<string, number>> {
  const hitsBefore = new Date(now.getTime() - RATE_LIMIT_KEEP_MS);
  const sessions = await sql.query("delete from sessions where expires_at <= $1 returning 1", [now]);
  const otp = await sql.query("delete from otp_challenges where expires_at <= $1 returning 1", [now]);
  const tickets = await sql.query("delete from signup_tickets where expires_at <= $1 returning 1", [now]);
  const hits = await sql.query("delete from rate_limit_hits where at < $1 returning 1", [hitsBefore]);
  return {
    sessionsDeleted: sessions.length,
    otpDeleted: otp.length,
    ticketsDeleted: tickets.length,
    rateLimitHitsDeleted: hits.length,
  };
}
