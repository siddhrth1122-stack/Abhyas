import { z } from "zod";
import { SHIPPED_TYPES } from "@/lib/businessTypes";
import { hashSessionToken } from "@/lib/server/auth/context";
import { jsonWithCookies, newToken, sessionCookie } from "@/lib/server/auth/cookies";
import { hashSecret } from "@/lib/server/auth/otp";
import { createSession } from "@/lib/server/db/auth";
import { createTrialBusiness } from "@/lib/server/db/businesses";
import { getSql } from "@/lib/server/db/client";
import { trialOn } from "@/lib/server/env";
import { errorResponse, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { checkTrialIp, recordTrialIp } from "@/lib/server/rateLimit";
import { PRIVACY_NOTICE_VERSION, typeKeyField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/trial/start (spec OQ-56): one tap gives a signed-in trial business of the chosen type. 404 when
// TRIAL_MODE is not "on"; 429 rate_limited over 60 creations per IP per hour.

const TRIAL_PIN = "1234"; // shown on owner home (spec OQ-56)

const Body = z.strictObject({ type: typeKeyField.refine((t) => SHIPPED_TYPES.includes(t)) });

export const POST = route(
  async ({ request, body, ip, now }) => {
    if (!trialOn()) return errorResponse(404, "not_found", "Trial accounts are off.");
    if (!(await checkTrialIp(ip, now))) {
      log("warn", "rate_limited", { kind: "trial" });
      return errorResponse(429, "rate_limited", "Too many trial accounts from this network. Please wait a while.");
    }
    const pinHash = await hashSecret(TRIAL_PIN);
    const token = newToken();
    const sql = await getSql();
    const created = await sql.tx(async (tx) => {
      const made = await createTrialBusiness(tx, { type: body.type, pinHash, noticeVersion: PRIVACY_NOTICE_VERSION }, now);
      await createSession({ tokenHash: hashSessionToken(token), userId: made.user.id, businessId: made.business.id }, now, tx);
      return made;
    });
    await recordTrialIp(ip, now);
    return jsonWithCookies({ business: created.business, user: created.user }, [sessionCookie(request, token)]);
  },
  { context: "none", body: Body },
);
