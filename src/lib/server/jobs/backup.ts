import "server-only";
import type { Sql } from "../db/client";

// Backup job (spec 5.10, AC-54, architecture R2-14.3). Final signature; the body is written by WP-P.
export async function runBackup(_now: Date, _sql: Sql): Promise<Record<string, number>> {
  return {};
}
