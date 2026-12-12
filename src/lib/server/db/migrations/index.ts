import * as m0001 from "./0001_init";
import * as m0002 from "./0002_trial";

// Migrations in order (architecture R2-5.1). TypeScript modules exporting SQL text, so the standalone build needs no
// file reads at runtime. Migrations only add; a destructive change needs the user's OK (IR2-2).
export type Migration = { version: string; sql: string };

export const migrations: Migration[] = [m0001, m0002];

export const LATEST_VERSION = migrations[migrations.length - 1].version;
