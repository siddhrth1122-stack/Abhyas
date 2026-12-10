// Restores an Abhyaas backup file into an empty database (architecture R2-14.3).
//
//   DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... npx tsx scripts/restore-backup.ts <path-to-backup.bak>
//
// The database is migrated first; the restore refuses if any app table already has rows. Download the file from the
// Blob store (abhyaas/backups/) first. The key must be the one the backup was written with (IR2-10).

import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";

// The server modules start with `import "server-only"`, which only Next.js resolves. Here it resolves to a built-in
// module instead (a side-effect-free stand-in that loads under both require and import).
registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === "server-only" ? "node:util" : specifier, context);
  },
});

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path) throw new Error("usage: tsx scripts/restore-backup.ts <path-to-backup.bak>");
  const { rawSql } = await import("../src/lib/server/db/client");
  const { ensureSchema } = await import("../src/lib/server/db/migrate");
  const { parseBackupKey, restoreBackup } = await import("../src/lib/server/backup/restore");
  const key = parseBackupKey(process.env.BACKUP_ENCRYPTION_KEY ?? "");
  const sql = rawSql();
  await ensureSchema(sql);
  const counts = await restoreBackup(sql, readFileSync(path), key);
  process.stdout.write(JSON.stringify({ restored: counts }) + "\n");
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    process.stderr.write(`restore failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  },
);
