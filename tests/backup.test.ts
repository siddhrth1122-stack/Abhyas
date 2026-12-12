import { randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { isValidElement, type ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import RootLayout from "../src/app/layout";
import { BACKUP_MAGIC, decryptBackup, parseBackupKey, restoreBackup } from "../src/lib/server/backup/restore";
import { BACKUP_TABLES, countRows } from "../src/lib/server/db/backup";
import {
  BACKUP_PREFIX,
  encryptBackup,
  runBackup,
  setBlobStoreForTests,
  type BlobEntry,
  type BlobStore,
} from "../src/lib/server/jobs/backup";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-54: the backup job uploads an AES-256-GCM encrypted export, deletes backups older than 7 days, and a restore
// into an empty database gives the same row counts; with the key or token empty no backup runs. Vercel Blob is a
// fake (A-3). The key is generated here and never written anywhere.
// AC-52 (Docker part): Vercel Web Analytics is not rendered without VERCEL.

const NOW = new Date("2026-12-10T21:30:00Z");
const DAY = 24 * 60 * 60 * 1000;
const KEY_B64 = randomBytes(32).toString("base64");
const TOKEN = "fake-blob-token";

class FakeBlob implements BlobStore {
  files = new Map<string, { body: Buffer; uploadedAt: Date }>();
  deleted: string[] = [];
  puts: { pathname: string; token: string }[] = [];
  async put(pathname: string, body: Buffer, token: string) {
    this.puts.push({ pathname, token });
    this.files.set(pathname, { body, uploadedAt: NOW });
  }
  // Deliberately ignores the prefix, so the job's own prefix guard is tested too.
  async list(_prefix: string, _token: string): Promise<BlobEntry[]> {
    return [...this.files].map(([pathname, f]) => ({ pathname, url: `https://blob.example/${pathname}`, uploadedAt: f.uploadedAt }));
  }
  async del(url: string, _token: string) {
    const pathname = url.replace("https://blob.example/", "");
    this.deleted.push(pathname);
    this.files.delete(pathname);
  }
}

let db: TestDb;

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: new Date(NOW.getTime() - DAY) });
  await db.sql.query("insert into rate_limit_hits (bucket, at) values ('test', $1)", [NOW]);
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
  setBlobStoreForTests(null);
});

describe("AC-54 backup encryption", () => {
  it("round-trips through AES-256-GCM with the ABK1 header, and a wrong key or changed byte fails", () => {
    const key = parseBackupKey(KEY_B64);
    const data = { format: "abhyaas-backup", version: 1, schemaVersion: "0001_init", createdAt: NOW.toISOString(), tables: { businesses: [{ id: "b1" }] } };
    const plain = gzipSync(Buffer.from(JSON.stringify(data)));
    const file = encryptBackup(plain, key);
    expect(file.subarray(0, 4).equals(BACKUP_MAGIC)).toBe(true);
    expect(file.length).toBe(4 + 12 + plain.length + 16);
    expect(decryptBackup(file, key)).toEqual(data);
    expect(() => decryptBackup(file, randomBytes(32))).toThrow();
    const tampered = Buffer.from(file);
    tampered[20] ^= 1;
    expect(() => decryptBackup(tampered, key)).toThrow();
  });

  it("rejects a key that is not 32 bytes of base64", () => {
    expect(() => parseBackupKey(randomBytes(16).toString("base64"))).toThrow();
  });
});

describe("AC-54 backup job", () => {
  it("runs no backup when BACKUP_ENCRYPTION_KEY or BLOB_READ_WRITE_TOKEN is empty", async () => {
    const blob = new FakeBlob();
    setBlobStoreForTests(blob);
    vi.stubEnv("BACKUP_ENCRYPTION_KEY", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", TOKEN);
    expect(await runBackup(NOW, db.sql)).toEqual({});
    vi.stubEnv("BACKUP_ENCRYPTION_KEY", KEY_B64);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect(await runBackup(NOW, db.sql)).toEqual({});
    expect(blob.puts).toEqual([]);
  });

  it("uploads an encrypted export under abhyaas/backups/, deletes only backups older than 7 days, and restores", async () => {
    const blob = new FakeBlob();
    const old = Buffer.from("old");
    blob.files.set(`${BACKUP_PREFIX}abhyaas-20261202T213000Z.bak`, { body: old, uploadedAt: new Date(NOW.getTime() - 8 * DAY) });
    blob.files.set(`${BACKUP_PREFIX}abhyaas-20261207T213000Z.bak`, { body: old, uploadedAt: new Date(NOW.getTime() - 3 * DAY) });
    blob.files.set("abhyaas/db.json", { body: old, uploadedAt: new Date(NOW.getTime() - 30 * DAY) });
    blob.files.set("abhyaas/db-final.json", { body: old, uploadedAt: new Date(NOW.getTime() - 30 * DAY) });
    setBlobStoreForTests(blob);
    vi.stubEnv("BACKUP_ENCRYPTION_KEY", KEY_B64);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", TOKEN);

    const counts = await runBackup(NOW, db.sql);

    const pathname = `${BACKUP_PREFIX}abhyaas-20261210T213000Z.bak`;
    expect(blob.puts).toEqual([{ pathname, token: TOKEN }]);
    const file = blob.files.get(pathname)!.body;
    expect(counts).toEqual({ bytes: file.length, deleted: 1 });
    expect(blob.deleted).toEqual([`${BACKUP_PREFIX}abhyaas-20261202T213000Z.bak`]);
    expect(blob.files.has("abhyaas/db.json")).toBe(true);
    expect(blob.files.has("abhyaas/db-final.json")).toBe(true);

    // Encrypted: the plain export (or its gzip) is not readable from the file without the key.
    expect(() => gunzipSync(file)).toThrow();
    expect(file.toString("utf8")).not.toContain("abhyaas-backup");
    const data = decryptBackup(file, parseBackupKey(KEY_B64));
    expect(Object.keys(data.tables).sort()).toEqual([...BACKUP_TABLES].sort());
    expect(data.schemaVersion).toBe("0002_trial");

    // Restore into a fresh, migrated, empty PGlite: same row counts per table.
    const source = await countRows(db.sql);
    expect(source.businesses).toBeGreaterThan(0);
    expect(source.attempts).toBeGreaterThan(0);
    const target = await createTestDb({ seed: false });
    try {
      const restored = await restoreBackup(target.sql, file, parseBackupKey(KEY_B64));
      expect(restored).toEqual(source);
      expect(await target.sql.query("select * from businesses order by id")).toEqual(
        await db.sql.query("select * from businesses order by id"),
      );
      // Sequences continue after the restored ids.
      await target.sql.query("insert into rate_limit_hits (bucket, at) values ('after', $1)", [NOW]);
      // A second restore into the now non-empty database is refused.
      await expect(restoreBackup(target.sql, file, parseBackupKey(KEY_B64))).rejects.toThrow(/not empty/);
    } finally {
      await target.close();
    }
  });
});

describe("AC-52 Web Analytics (Docker part)", () => {
  function contains(node: ReactNode, type: unknown): boolean {
    if (Array.isArray(node)) return node.some((n) => contains(n, type));
    if (!isValidElement(node)) return false;
    if (node.type === type) return true;
    return contains((node.props as { children?: ReactNode }).children, type);
  }

  it("is not rendered without VERCEL and is rendered with it", () => {
    vi.stubEnv("VERCEL", "");
    expect(contains(RootLayout({ children: null }), Analytics)).toBe(false);
    vi.stubEnv("VERCEL", "1");
    expect(contains(RootLayout({ children: null }), Analytics)).toBe(true);
  });
});
