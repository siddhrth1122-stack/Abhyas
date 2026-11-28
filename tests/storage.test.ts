import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedDb } from "../src/lib/seed/seed";
import { getStorage } from "../src/lib/server/storage";
import { createFileStorage } from "../src/lib/server/storage/file";

// AC-51 (file part): storage interface tests for the file adapter; STORAGE unset uses file.

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "abhyaas-storage-"));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("file storage adapter", () => {
  it("reads null when nothing is stored yet", async () => {
    const storage = createFileStorage(path.join(dir, "data", "db.json"));
    expect(storage.name).toBe("file");
    expect(await storage.read()).toBeNull();
  });

  it("returns what was written, creating the folder", async () => {
    const storage = createFileStorage(path.join(dir, "data", "db.json"));
    const db = createSeedDb();
    await storage.write(db);
    expect(await storage.read()).toEqual(db);
  });

  it("overwrites atomically and leaves no temp file", async () => {
    const file = path.join(dir, "data", "db.json");
    const storage = createFileStorage(file);
    const db = createSeedDb();
    await storage.write(db);
    db.staff.push({ id: "x", name: "X" });
    await storage.write(db);
    expect((await storage.read())?.staff).toHaveLength(3);
    expect(await readdir(path.dirname(file))).toEqual(["db.json"]);
  });

  it("uses data/db.json under the working directory by default", async () => {
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    await createFileStorage().write(createSeedDb());
    expect(await readdir(path.join(dir, "data"))).toEqual(["db.json"]);
  });
});

describe("adapter choice", () => {
  it("uses the file adapter when STORAGE is unset", () => {
    vi.stubEnv("STORAGE", "");
    expect(getStorage().name).toBe("file");
  });

  it("uses the file adapter when STORAGE is file", () => {
    vi.stubEnv("STORAGE", "file");
    expect(getStorage().name).toBe("file");
  });
});
