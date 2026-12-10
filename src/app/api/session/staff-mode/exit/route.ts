import { z } from "zod";
import { verifySecret } from "@/lib/server/auth/otp";
import { recordWrongPin, resetWrongPins, setSessionStaffMode } from "@/lib/server/db/auth";
import { getSql } from "@/lib/server/db/client";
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
    // One transaction that starts by locking the owner row, so parallel guesses are counted one after another
    // (review B-2).
    const sql = await getSql();
    const outcome = await sql.tx(async (tx) => {
      const state = await getOwnerPinState(ctx.businessId, tx, true);
      if (!state) return "forbidden" as const;
      if (state.lockedUntil && state.lockedUntil.getTime() > now.getTime()) return "locked" as const;
      if (!(await verifySecret(body.pin, state.pinHash))) {
        await recordWrongPin(ctx.businessId, state.userId, now, PIN_WRONG_LIMIT, PIN_LOCK_MS, tx);
        return "wrong" as const;
      }
      await resetWrongPins(ctx.businessId, state.userId, tx);
      await setSessionStaffMode(ctx.sessionTokenHash as string, false, tx);
      return "ok" as const;
    });
    if (outcome === "forbidden") throw new HttpError(403, "forbidden", "Not allowed.");
    if (outcome === "locked") throw new HttpError(429, "pin_locked", "Too many wrong PINs. Please wait 15 minutes.");
    if (outcome === "wrong") throw new HttpError(400, "pin_wrong", "Wrong PIN.");
    return Response.json({ ok: true });
  },
  { context: { demo: "no", owner: "no", staffMode: "yes", staff: "no" }, body: z.strictObject({ pin: pinField }) },
);
