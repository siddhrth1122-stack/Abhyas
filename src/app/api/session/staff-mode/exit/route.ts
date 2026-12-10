import { z } from "zod";
import { verifySecret } from "@/lib/server/auth/otp";
import { recordWrongPin, resetWrongPins, setSessionStaffMode } from "@/lib/server/db/auth";
import { getOwnerPinState } from "@/lib/server/db/users";
import { HttpError, route } from "@/lib/server/http";
import { pinField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/session/staff-mode/exit { pin } (architecture R2-7.5, spec OQ-14, AC-14). Locked: 429 pin_locked. Wrong:
// 400 pin_wrong; at 5 wrong, locked for 15 minutes and the count resets. Right: count reset, Staff mode off. The lock
// is on the owner user, so a new session does not clear it.

const PIN_WRONG_LIMIT = 5;
const PIN_LOCK_MS = 15 * 60_000;

export const POST = route(
  async ({ ctx, body, now }) => {
    const state = await getOwnerPinState(ctx.businessId);
    if (!state) throw new HttpError(403, "forbidden", "Not allowed.");
    if (state.lockedUntil && state.lockedUntil.getTime() > now.getTime()) {
      throw new HttpError(429, "pin_locked", "Too many wrong PINs. Please wait 15 minutes.");
    }
    if (!(await verifySecret(body.pin, state.pinHash))) {
      await recordWrongPin(ctx.businessId, state.userId, now, PIN_WRONG_LIMIT, PIN_LOCK_MS);
      throw new HttpError(400, "pin_wrong", "Wrong PIN.");
    }
    await resetWrongPins(ctx.businessId, state.userId);
    await setSessionStaffMode(ctx.sessionTokenHash as string, false);
    return Response.json({ ok: true });
  },
  { context: { demo: "no", owner: "no", staffMode: "yes", staff: "no" }, body: z.strictObject({ pin: pinField }) },
);
