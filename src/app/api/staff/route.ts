import { z } from "zod";
import { isRoleOfType } from "@/lib/businessTypes";
import { HttpError, route } from "@/lib/server/http";
import { addStaff, listStaff, type StaffListItem } from "@/lib/server/db/users";
import type { ContextKind } from "@/lib/server/auth/context";
import { log } from "@/lib/server/log";
import { emailField, phoneField, roleKeyField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET and POST /api/staff (architecture R2-8.2, R2-8.3, AD-R2-25; assumptions.md D-2: WP-D owns this file).

// R2-8.2: { id, name, roleKey }; owner context adds phone and hasEmail; owner and staff-mode contexts add consented.
function listItem(s: StaffListItem, kind: ContextKind): Record<string, unknown> {
  const item: Record<string, unknown> = { id: s.id, name: s.name, roleKey: s.roleKey };
  if (kind === "owner") {
    item.phone = s.phone;
    item.hasEmail = s.email !== null;
  }
  if (kind === "owner" || kind === "staffMode") item.consented = s.consented;
  return item;
}

export const GET = route(
  async ({ ctx }) => {
    const staff = await listStaff(ctx.businessId);
    return Response.json({ staff: staff.map((s) => listItem(s, ctx.kind)) });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "no" } },
);

const addBody = z.object({
  name: z.string().trim().min(1).max(60),
  phone: phoneField,
  email: emailField.nullable(),
  roleKey: roleKeyField,
});

export const POST = route(
  async ({ ctx, body, now }) => {
    // R2-4.1: the role key must belong to the business type (app check), else 400.
    if (!isRoleOfType(ctx.business.type, body.roleKey)) throw new HttpError(400, "bad_request", "Invalid body.");
    const out = await addStaff(ctx.businessId, ctx.user!.id, body, now);
    if ("error" in out) throw new HttpError(409, "phone_in_use", "This number is already in use.");
    log("info", "staff_added", { businessId: ctx.businessId, staffId: out.staff.id });
    return Response.json({ staff: listItem(out.staff, "owner") });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" }, body: addBody },
);
