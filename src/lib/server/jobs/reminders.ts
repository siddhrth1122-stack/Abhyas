import "server-only";
import type { Sql } from "../db/client";

// Reminder job (spec 5.7, AC-45, architecture R2-11). Final signature; the body is written by WP-N.
export async function runReminders(_now: Date, _sql: Sql): Promise<Record<string, number>> {
  return {};
}
