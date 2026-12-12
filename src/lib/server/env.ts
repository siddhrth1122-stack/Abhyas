import "server-only";
import { log } from "./log";

// The only reader of the Round 2 environment variables (architecture R2-7.2, R2-7.8, R2-16).
// Secret values are returned only to the server modules that need them and never logged.

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

const loggedInvalid = new Set<string>();

export function databaseUrl(): string {
  return env("DATABASE_URL");
}

export function isVercel(): boolean {
  return env("VERCEL") !== "";
}

// VERCEL_PROJECT_PRODUCTION_URL is a host name without scheme (set by Vercel).
export function productionHost(): string {
  return env("VERCEL_PROJECT_PRODUCTION_URL");
}

export type OtpMode = "demo" | "email";

// OTP_MODE in (demo, email), default demo; an unknown value is logged once and uses demo (R2-7.2).
export function otpMode(): OtpMode {
  const value = env("OTP_MODE");
  if (value === "" || value === "demo") return "demo";
  if (value === "email") return "email";
  if (!loggedInvalid.has("OTP_MODE")) {
    loggedInvalid.add("OTP_MODE");
    log("warn", "config_invalid_value", { variable: "OTP_MODE", value });
  }
  return "demo";
}

export function brevo(): { apiKey: string; from: string } {
  return { apiKey: env("BREVO_API_KEY"), from: env("OTP_EMAIL_FROM") };
}

// Sign-in is off on Vercel in demo mode (spec OQ-13), and in email mode without the Brevo key or sender (AC-8).
export function signInOn(): boolean {
  const mode = otpMode();
  if (mode === "demo") return !isVercel();
  const { apiKey, from } = brevo();
  return apiKey !== "" && from !== "";
}

// Trial accounts (spec OQ-56): on only when TRIAL_MODE is exactly "on".
export function trialOn(): boolean {
  return env("TRIAL_MODE") === "on";
}

function base64urlBytes(value: string): number | null {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return null;
  return Buffer.from(value, "base64url").length;
}

// Both VAPID keys set and well-formed: public key 65 bytes (uncompressed P-256 point), private key 32 bytes,
// both base64url. Otherwise null (push off, spec 5.7).
export function vapidKeys(): { publicKey: string; privateKey: string } | null {
  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  if (publicKey === "" || privateKey === "") return null;
  if (base64urlBytes(publicKey) !== 65 || base64urlBytes(privateKey) !== 32) return null;
  return { publicKey, privateKey };
}

export function cronSecret(): string {
  return env("CRON_SECRET");
}

export function backupEncryptionKey(): string {
  return env("BACKUP_ENCRYPTION_KEY");
}

export function sentryDsn(): string {
  return env("SENTRY_DSN");
}

export function blobToken(): string {
  return env("BLOB_READ_WRITE_TOKEN");
}
