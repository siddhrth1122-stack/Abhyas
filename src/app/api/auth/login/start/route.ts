import { z } from "zod";
import { issueLogin, checkSend, requireSignIn } from "@/lib/server/auth/otp";
import { findActiveUserByPhone } from "@/lib/server/db/users";
import { route } from "@/lib/server/http";
import { phoneField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/login/start (architecture R2-7.3, R2-8.3, AD-R2-21, AD-R2-22). Strict body: an email field gives 400
// (AC-7). Email mode: always 200 { ok: true }; only a number that can log in gets a code. Demo mode: the code on
// screen, or 409 demo_cannot_login. Shared with POST /api/auth/login/resend.

const LoginSendBody = z.strictObject({ phone: phoneField });

export const POST = route(
  async ({ body, ip, now }) => {
    requireSignIn();
    await checkSend("login", body.phone, ip, now);
    const user = await findActiveUserByPhone(body.phone);
    const target = user && user.email ? { userId: user.id, email: user.email } : null;
    return Response.json(await issueLogin(body.phone, target, ip, now));
  },
  { context: "none", body: LoginSendBody },
);
