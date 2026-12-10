import "server-only";
import { brevo } from "../env";
import { ProviderError, withTimeout } from "../timeout";
import type { OtpPurpose } from "../db/auth";

// OTP senders (architecture R2-7.2, R2-17): `demo` sends nothing (the route returns the code on screen); `email`
// sends through Brevo with `fetch` (no SDK). 8 s timeout.

// spec 5.3, OQ-24, AC-7: one text for every purpose.
export const OTP_EMAIL_SUBJECT = (code: string): string => `Abhyaas code: ${code}`;
export const OTP_EMAIL_BODY = (code: string): string =>
  `Your Abhyaas login code is ${code}. It expires in 5 minutes. If you did not ask for it, ignore this email.`;

export const OTP_SEND_TIMEOUT_MS = 8_000;

// Brevo transactional email: POST https://api.brevo.com/v3/smtp/email, header `api-key`, JSON body with `sender`
// ({ email }), `to` ([{ email }]), `subject` and `textContent` (plain text).
// Source: https://developers.brevo.com/reference/sendtransacemail (checked 10 December 2026).
const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";

export type OtpMessage = { to: string; code: string; purpose: OtpPurpose };

export async function sendOtpEmail(message: OtpMessage): Promise<void> {
  const { apiKey, from } = brevo();
  await withTimeout(async (signal) => {
    const res = await fetch(BREVO_SEND_URL, {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: from },
        to: [{ email: message.to }],
        subject: OTP_EMAIL_SUBJECT(message.code),
        textContent: OTP_EMAIL_BODY(message.code),
      }),
      signal,
    });
    if (!res.ok) throw new ProviderError("http_status", "Brevo send failed.", res.status);
  }, OTP_SEND_TIMEOUT_MS);
}
