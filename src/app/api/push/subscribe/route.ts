import { z } from "zod";
import { deleteOwnSubscription, upsertSubscription } from "@/lib/server/db/push";
import { HttpError, route } from "@/lib/server/http";
import { pushState } from "@/lib/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST and DELETE /api/push/subscribe (architecture R2-8.3, R2-12, AD-R2-16). Signed-in staff only (their own
// subscription); demo, owner and Staff mode get 403. POST upserts by endpoint and gives 409 key_not_set while push
// is off.

const ROW = { demo: "no", owner: "no", staffMode: "no", staff: "yes" } as const;
const endpoint = z.url({ protocol: /^https$/ }).max(2048);

export const POST = route(
  async ({ ctx, body, now }) => {
    if (!pushState().enabled) throw new HttpError(409, "key_not_set", "Reminders are not available.");
    await upsertSubscription(ctx.businessId, ctx.user!.id, { endpoint: body.endpoint, ...body.keys, lang: body.lang }, now);
    return Response.json({ ok: true });
  },
  {
    context: ROW,
    body: z.strictObject({
      endpoint,
      keys: z.strictObject({ p256dh: z.string().min(1).max(512), auth: z.string().min(1).max(512) }),
      lang: z.enum(["hinglish", "hi", "en"]),
    }),
  },
);

export const DELETE = route(
  async ({ ctx, body }) => {
    await deleteOwnSubscription(ctx.businessId, ctx.user!.id, body.endpoint);
    return Response.json({ ok: true });
  },
  { context: ROW, body: z.strictObject({ endpoint }) },
);
