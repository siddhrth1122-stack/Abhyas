import type { CopyKey } from "../copy";

// Maps server error codes (architecture R2-8.1) to the copy keys of design.md R2-1. Pure and client-safe.

// Sending a code (signup start, login start, resend, owner email start).
export function sendErrorKey(code: string | null): CopyKey {
  if (code === "otp_send_limit") return "otp.tooMany";
  if (code === "otp_locked") return "otp.locked";
  if (code === "otp_send_failed") return "otp.sendFailed";
  if (code === "demo_cannot_login") return "auth.demoCannotLogin";
  if (code === "phone_in_use") return "auth.phoneInUse";
  return "error.generic";
}

// Checking a code (signup verify, login verify, owner email verify).
export function verifyErrorKey(code: string | null): CopyKey {
  if (code === "otp_wrong") return "otp.wrong";
  if (code === "otp_expired") return "otp.expired";
  if (code === "otp_locked") return "otp.locked";
  if (code === "phone_in_use") return "auth.phoneInUse";
  return "error.generic";
}

// Leaving Staff mode (M2).
export function pinErrorKey(code: string | null): CopyKey {
  if (code === "pin_wrong") return "smode.pinWrong";
  if (code === "pin_locked") return "smode.locked";
  return "error.generic";
}

// DD-4: where an unsuccessful answer on a signed-in screen sends the person. `staffMode` is true in Staff mode.
export function deniedPath(status: number, staffMode: boolean, demoPath: boolean): string | null {
  if (demoPath) return null;
  if (status === 401) return "/login?ended=1";
  if (status === 403 && staffMode) return "/staff-mode";
  return null;
}
