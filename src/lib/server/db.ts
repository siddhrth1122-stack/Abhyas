import "server-only";
import { createSeedDb } from "../seed/seed";
import type { Db } from "../types";
import { log } from "./log";
import { getStorage, type Storage } from "./storage";
import { fileDbPath } from "./storage/file";

// Database functions above the storage interface (spec 2.4, D-25, D-26, D-43).
// One in-process lock serialises seeding and every update. Reads do not take the lock.

type LockHolder = { __abhyaasDbLock?: Promise<unknown> };
const holder = globalThis as LockHolder;

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = holder.__abhyaasDbLock ?? Promise.resolve();
  const run = prev.then(fn, fn);
  holder.__abhyaasDbLock = run.catch(() => undefined);
  return run;
}

function reasonOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function readStore(storage: Storage): Promise<Db | null> {
  try {
    return await storage.read();
  } catch (err) {
    log("error", "storage_error", { storage: storage.name, operation: "read", reason: reasonOf(err) });
    throw err;
  }
}

async function writeStore(storage: Storage, db: Db): Promise<void> {
  try {
    await storage.write(db);
  } catch (err) {
    log("error", "storage_error", { storage: storage.name, operation: "write", reason: reasonOf(err) });
    throw err;
  }
}

// Inside the lock: return the stored db, writing the seed first if nothing is stored.
async function loadOrSeed(storage: Storage): Promise<Db> {
  const existing = await readStore(storage);
  if (existing) return existing;
  const seeded = createSeedDb();
  await writeStore(storage, seeded);
  log("info", "db_seeded", { storage: storage.name, path: storage.name === "file" ? fileDbPath() : "abhyaas/db.json" });
  return seeded;
}

// Seeds the store if it is empty. Never overwrites existing data.
export async function ensureDb(): Promise<void> {
  const storage = getStorage();
  await withLock(() => loadOrSeed(storage));
}

// Reads the whole db, seeding lazily if nothing is stored yet (D-26).
export async function readDb(): Promise<Db> {
  const storage = getStorage();
  const existing = await readStore(storage);
  if (existing) return existing;
  return withLock(() => loadOrSeed(storage));
}

// Reads, lets fn change the db in place, then writes it, all under the lock.
export async function updateDb<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const storage = getStorage();
  return withLock(async () => {
    const db = await loadOrSeed(storage);
    const result = await fn(db);
    await writeStore(storage, db);
    return result;
  });
}
