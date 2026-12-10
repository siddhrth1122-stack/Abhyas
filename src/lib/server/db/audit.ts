import "server-only";
import type { Sql } from "./client";

// Audit log (spec 5.4, OQ-16; architecture R2-2): one row for every staff add and remove. Not shown in the UI.

export type AuditAction = "staff_add" | "staff_remove";

// Run with the transaction-bound Sql of the add or remove, so the row exists exactly when the change does.
export async function writeAudit(
  tx: Sql,
  entry: { businessId: string; actorUserId: string; action: AuditAction; staffId: string },
  at: Date,
): Promise<void> {
  await tx.query(
    "insert into audit_log (business_id, actor_user_id, action, staff_id, created_at) values ($1, $2, $3, $4, $5)",
    [entry.businessId, entry.actorUserId, entry.action, entry.staffId, at],
  );
}
