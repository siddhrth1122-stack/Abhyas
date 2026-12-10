import "server-only";
import { createCipheriv, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { del, list, put } from "@vercel/blob";
import { BACKUP_MAGIC, IV_BYTES, parseBackupKey, type BackupData } from "../backup/restore";
import type { Sql } from "../db/client";
import { exportTables, latestSchemaVersion } from "../db/backup";
import { backupEncryptionKey, blobToken } from "../env";
import { log } from "../log";

// Backup job (spec 5.10, AC-54, architecture R2-14.3). Logical JSON export of every app table, gzip, AES-256-GCM,
// upload to Vercel Blob under abhyaas/backups/ with private access, then delete backups older than 7 days. Nothing
// runs when BACKUP_ENCRYPTION_KEY or BLOB_READ_WRITE_TOKEN is empty. Never touches a pathname outside the prefix
// (abhyaas/db.json and abhyaas/db-final.json stay, AC-59).
// @vercel/blob put/list/del options from https://vercel.com/docs/vercel-blob/using-blob-sdk (checked 10 December 2026):
// put(pathname, body, { access: 'private', addRandomSuffix, token }); list({ prefix, cursor }) returns blobs with
// pathname, url, uploadedAt, plus hasMore and cursor; del(urlOrPathname, { token }).

export const BACKUP_PREFIX = "abhyaas/backups/";
export const BACKUP_RETENTION_MS = 142 * 60 * 60 * 1000; // OQ-50: 142 hours, so backups expire within 7 days

export type BlobEntry = { pathname: string; url: string; uploadedAt: Date };
export type BlobStore = {
  put(pathname: string, body: Buffer, token: string): Promise<void>;
  list(prefix: string, token: string): Promise<BlobEntry[]>;
  del(url: string, token: string): Promise<void>;
};

const vercelBlob: BlobStore = {
  async put(pathname, body, token) {
    await put(pathname, body, { access: "private", addRandomSuffix: false, contentType: "application/octet-stream", token });
  },
  async list(prefix, token) {
    const out: BlobEntry[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await list({ prefix, cursor, token });
      for (const b of page.blobs) out.push({ pathname: b.pathname, url: b.url, uploadedAt: new Date(b.uploadedAt) });
      if (!page.hasMore || !page.cursor) return out;
      cursor = page.cursor;
    }
  },
  async del(url, token) {
    await del(url, { token });
  },
};

let testStore: BlobStore | null = null;

// Tests only: installs a fake Blob store; null restores @vercel/blob.
export function setBlobStoreForTests(store: BlobStore | null): void {
  testStore = store;
}

export function encryptBackup(plain: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([BACKUP_MAGIC, iv, ciphertext, cipher.getAuthTag()]);
}

// YYYYMMDDTHHmmssZ in UTC.
function stamp(now: Date): string {
  return now.toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");
}

export async function runBackup(now: Date, sql: Sql): Promise<Record<string, number>> {
  const keyText = backupEncryptionKey();
  const token = blobToken();
  if (keyText === "" || token === "") return {};
  const key = parseBackupKey(keyText);
  const store = testStore ?? vercelBlob;

  const data: BackupData = {
    format: "abhyaas-backup",
    version: 1,
    schemaVersion: await latestSchemaVersion(sql),
    createdAt: now.toISOString(),
    tables: await exportTables(sql),
  };
  const file = encryptBackup(gzipSync(Buffer.from(JSON.stringify(data), "utf8")), key);
  await store.put(`${BACKUP_PREFIX}abhyaas-${stamp(now)}.bak`, file, token);

  const cutoff = now.getTime() - BACKUP_RETENTION_MS;
  let deleted = 0;
  for (const blob of await store.list(BACKUP_PREFIX, token)) {
    if (!blob.pathname.startsWith(BACKUP_PREFIX)) continue; // refuses anything outside the backup prefix
    if (blob.uploadedAt.getTime() >= cutoff) continue;
    await store.del(blob.url, token);
    deleted++;
  }
  log("info", "backup_done", { bytes: file.length, deleted });
  return { bytes: file.length, deleted };
}
