import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedDb } from "../src/lib/seed/seed";
import { getStorage } from "../src/lib/server/storage";
import { createFileStorage } from "../src/lib/server/storage/file";
import { BLOB_PATHNAME, type BlobSdk, createVercelBlobStorage } from "../src/lib/server/storage/vercelBlob";
import { GET as health } from "../src/app/api/health/route";

// AC-51 (file part): storage interface tests for the file adapter; STORAGE unset uses file.
// AC-51 (vercel-blob part): the same interface against an in-memory fake of the @vercel/blob SDK; with no
// BLOB_READ_WRITE_TOKEN, /api/health returns "db":"error" and storage_error is logged.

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

// In-memory fake of `put` and `get` from @vercel/blob 2.9.0. Like a CDN, a `get` without `useCache: false`
// returns the copy cached at its first read, so a stale read shows up in the tests (AD-12).
function fakeBlobSdk() {
  const origin = new Map<string, string>();
  const cdn = new Map<string, string>();
  const calls: { op: "put" | "get"; pathname: string; options: Record<string, unknown> }[] = [];
  const sdk = {
    async put(pathname: string, body: unknown, options: Record<string, unknown>) {
      calls.push({ op: "put", pathname, options });
      if (origin.has(pathname) && options.allowOverwrite !== true) throw new Error("blob already exists");
      origin.set(pathname, String(body));
      return { pathname, url: `https://fake/${pathname}` };
    },
    async get(pathname: string, options: Record<string, unknown>) {
      calls.push({ op: "get", pathname, options });
      let text = origin.get(pathname);
      if (options.useCache !== false) {
        if (!cdn.has(pathname) && text !== undefined) cdn.set(pathname, text);
        text = cdn.get(pathname);
      }
      if (text === undefined) return null;
      return { statusCode: 200, stream: new Response(text).body, headers: new Headers(), blob: { pathname } };
    },
  };
  return { sdk: sdk as unknown as BlobSdk, origin, calls };
}

describe("vercel-blob storage adapter", () => {
  beforeEach(() => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token");
  });

  it("reads null when nothing is stored yet", async () => {
    const { sdk } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    expect(storage.name).toBe("vercel-blob");
    expect(await storage.read()).toBeNull();
  });

  it("returns what was written, as one JSON document at abhyaas/db.json", async () => {
    const { sdk, origin } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    const db = createSeedDb();
    await storage.write(db);
    expect(await storage.read()).toEqual(db);
    expect([...origin.keys()]).toEqual([BLOB_PATHNAME]);
    expect(BLOB_PATHNAME).toBe("abhyaas/db.json");
  });

  it("uses BLOB_DB_PATHNAME when set, so the live link can start from an empty database", async () => {
    vi.stubEnv("BLOB_DB_PATHNAME", "abhyaas/db-live.json");
    const { sdk, origin } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    expect(await storage.read()).toBeNull();
    await storage.write(createSeedDb());
    expect([...origin.keys()]).toEqual(["abhyaas/db-live.json"]);
  });

  it("overwrites the same pathname and reads the latest completed write (AD-12)", async () => {
    const { sdk, origin } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    const db = createSeedDb();
    await storage.write(db);
    expect((await storage.read())?.staff).toHaveLength(2);
    db.staff.push({ id: "x", name: "X" });
    await storage.write(db);
    expect((await storage.read())?.staff).toHaveLength(3);
    expect(origin.size).toBe(1);
  });

  it("uses private access, no random suffix, the token and an uncached read", async () => {
    const { sdk, calls } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    await storage.write(createSeedDb());
    await storage.read();
    expect(calls[0]).toMatchObject({
      op: "put",
      pathname: BLOB_PATHNAME,
      options: { access: "private", allowOverwrite: true, addRandomSuffix: false, token: "test-token" },
    });
    expect(calls[1]).toMatchObject({
      op: "get",
      pathname: BLOB_PATHNAME,
      options: { access: "private", useCache: false, token: "test-token" },
    });
  });

  it("rejects read and write without calling the SDK when BLOB_READ_WRITE_TOKEN is not set", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    const { sdk, calls } = fakeBlobSdk();
    const storage = createVercelBlobStorage(sdk);
    await expect(storage.read()).rejects.toThrow("BLOB_READ_WRITE_TOKEN not set");
    await expect(storage.write(createSeedDb())).rejects.toThrow("BLOB_READ_WRITE_TOKEN not set");
    expect(calls).toHaveLength(0);
  });

  it("passes SDK errors on", async () => {
    const { sdk } = fakeBlobSdk();
    sdk.get = () => Promise.reject(new Error("BlobStoreNotFoundError"));
    await expect(createVercelBlobStorage(sdk).read()).rejects.toThrow("BlobStoreNotFoundError");
  });

  it("is chosen when STORAGE is vercel-blob", () => {
    vi.stubEnv("STORAGE", "vercel-blob");
    expect(getStorage().name).toBe("vercel-blob");
  });

  it("with no token, /api/health returns db error and storage_error is logged", async () => {
    vi.stubEnv("STORAGE", "vercel-blob");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    const out: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });
    const res = await health();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ db: "error" });
    const line = out.map((l) => JSON.parse(l)).find((l) => l.event === "storage_error");
    expect(line).toMatchObject({ storage: "vercel-blob", reason: "Error" }); // PM-59: err.name, not the message
  });
});
