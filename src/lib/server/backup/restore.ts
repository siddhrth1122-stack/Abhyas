import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import type { Sql } from "../db/client";
import { BACKUP_TABLES, countRows, importTables, type BackupTables } from "../db/backup";

// Backup file format and restore (architecture R2-14.3, IR2-10). File = ASCII "ABK1" + 12-byte IV + AES-256-GCM
// ciphertext of the gzipped JSON + 16-byte tag. No "server-only" import, so scripts/restore-backup.ts can use it.

export const BACKUP_MAGIC = Buffer.from("ABK1", "ascii");
export const IV_BYTES = 12;
export const TAG_BYTES = 16;

export type BackupData = {
  format: "abhyaas-backup";
  version: 1;
  schemaVersion: string | null;
  createdAt: string;
  tables: BackupTables;
};

// BACKUP_ENCRYPTION_KEY is 32 bytes encoded as base64 (AD-R2-14).
export function parseBackupKey(base64: string): Buffer {
  const key = Buffer.from(base64.trim(), "base64");
  if (key.length !== 32) throw new Error("BACKUP_ENCRYPTION_KEY must be 32 bytes encoded as base64");
  return key;
}

export function decryptBackup(file: Buffer, key: Buffer): BackupData {
  if (file.length < BACKUP_MAGIC.length + IV_BYTES + TAG_BYTES || !file.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)) {
    throw new Error("not an Abhyaas backup file");
  }
  const iv = file.subarray(BACKUP_MAGIC.length, BACKUP_MAGIC.length + IV_BYTES);
  const tag = file.subarray(file.length - TAG_BYTES);
  const ciphertext = file.subarray(BACKUP_MAGIC.length + IV_BYTES, file.length - TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const gz = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const data = JSON.parse(gunzipSync(gz).toString("utf8")) as BackupData;
  if (data.format !== "abhyaas-backup" || data.version !== 1) throw new Error("unsupported backup format");
  return data;
}

// Restores into an empty, migrated database; refuses if any app table has rows. Returns the row counts per table.
export async function restoreBackup(sql: Sql, file: Buffer, key: Buffer): Promise<Record<string, number>> {
  const data = decryptBackup(file, key);
  const before = await countRows(sql);
  const notEmpty = BACKUP_TABLES.filter((t) => before[t] > 0);
  if (notEmpty.length > 0) throw new Error(`database is not empty (${notEmpty.join(", ")})`);
  await importTables(sql, data.tables);
  return countRows(sql);
}
