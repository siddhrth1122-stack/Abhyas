import "server-only";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { productionHost, vapidKeys } from "./env";
import { log } from "./log";

// Web push adapter (spec 5.7, architecture R2-12, AD-R2-16). Wraps `web-push` 3.6.7:
// - setVapidDetails(subject, publicKey, privateKey) validates the subject (an https: or mailto: URL) and the keys
//   (URL-safe base64 without "=", public key 65 bytes, private key 32 bytes) and throws when one is wrong;
// - sendNotification(subscription, payload, { TTL }) takes TTL in seconds and rejects with a WebPushError whose
//   statusCode is the push service's status.
// Checked against https://github.com/web-push-libs/web-push/blob/v3.6.7/README.md (10 December 2026).
// The subject is `https://` + VERCEL_PROJECT_PRODUCTION_URL, a host name without the protocol scheme that Vercel sets
// at build and runtime, also in preview deployments. Checked against
// https://vercel.com/docs/environment-variables/system-environment-variables#VERCEL_PROJECT_PRODUCTION_URL
// (10 December 2026). No personal email is sent to push services. Without it (Docker) the subject is invalid and
// push is off.

export type PushState = { enabled: true; publicKey: string } | { enabled: false; publicKey: null };
export type PushTarget = { endpoint: string; p256dh: string | null; auth: string | null };
export type PushMessage = { title: string; body: string; url: string };
// "ok" when the push service accepted it, "gone" on 404 or 410 (the subscription is dead), "failed" otherwise.
export type PushResult = "ok" | "gone" | "failed";

// The `web-push` call, swapped for a fake in tests. Resolves with the status, or rejects like web-push.
export type PushSender = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
  options: { TTL: number },
) => Promise<{ statusCode: number }>;

export const PUSH_TTL_SECONDS = 24 * 60 * 60; // 1 day (architecture R2-11)

let senderOverride: PushSender | null = null;
let current: { key: string; state: PushState } | null = null;

// Tests only; null restores web-push.
export function setPushSenderForTests(fn: PushSender | null): void {
  senderOverride = fn;
}

// Push on when both VAPID keys are set and web-push accepts them with the subject. setVapidDetails runs once per
// distinct set of values; a disabled state is logged once (push_disabled with the reason).
export function pushState(): PushState {
  const keys = vapidKeys();
  const host = productionHost();
  const key = keys ? `${host}\n${keys.publicKey}\n${keys.privateKey}` : "";
  if (current && current.key === key) return current.state;
  let state: PushState = { enabled: false, publicKey: null };
  let reason: string | null = "keys_not_set";
  if (keys) {
    try {
      setVapidDetails(`https://${host}`, keys.publicKey, keys.privateKey);
      state = { enabled: true, publicKey: keys.publicKey };
      reason = null;
    } catch {
      reason = host === "" ? "subject_not_set" : "keys_rejected";
    }
  }
  if (reason !== null) log("warn", "push_disabled", { reason });
  current = { key, state };
  return state;
}

// Sends one push. Never throws; other errors than 404 and 410 are logged with the status only.
export async function sendPush(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const subscription = { endpoint: target.endpoint, keys: { p256dh: target.p256dh ?? "", auth: target.auth ?? "" } };
  const payload = JSON.stringify(message);
  const options = { TTL: PUSH_TTL_SECONDS };
  try {
    if (senderOverride) await senderOverride(subscription, payload, options);
    else await sendNotification(subscription, payload, options);
    return "ok";
  } catch (err) {
    const status = err instanceof WebPushError ? err.statusCode : (err as { statusCode?: unknown } | null)?.statusCode;
    if (status === 404 || status === 410) return "gone";
    log("warn", "push_failed", { status: typeof status === "number" ? status : null });
    return "failed";
  }
}
