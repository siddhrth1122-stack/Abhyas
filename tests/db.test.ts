import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureDb, readDb, updateDb } from "../src/lib/server/db";
import type { Db } from "../src/lib/types";

// AC-5 (seed content and ids), AC-6 (data persists; no re-seed over existing data), with a temp directory.

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "abhyaas-db-"));
  file = path.join(dir, "data", "db.json");
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.stubEnv("STORAGE", "");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

async function stored(): Promise<Db> {
  return JSON.parse(await readFile(file, "utf8")) as Db;
}

describe("seeding", () => {
  it("ensureDb writes the seed to data/db.json (AC-5)", async () => {
    await ensureDb();
    const db = await stored();
    expect(db.version).toBe(1);
    expect(db.hotel).toEqual({ id: "hotel-kesar", name: "Hotel Kesar", city: "Jaipur" });
    expect(db.staff).toEqual([
      { id: "staff-ravi", name: "Ravi" },
      { id: "staff-pooja", name: "Pooja" },
    ]);
    expect(db.situations).toHaveLength(1);
    const s = db.situations[0];
    expect(s.id).toBe("sit-early-checkin");
    expect(s.actions.map((a) => a.id)).toEqual(["apologise", "offer_tea", "keep_luggage", "exact_time"]);
    expect(s.banned.map((b) => b.id)).toEqual(["pata_nahi"]);
    expect(s.personas.map((p) => p.id)).toEqual(["p-emma", "p-gupta", "p-sharma"]);
    expect(db.attempts).toEqual([]);
  });

  it("readDb seeds lazily when the file is missing", async () => {
    const db = await readDb();
    expect(db.hotel.name).toBe("Hotel Kesar");
    expect((await stored()).situations[0].id).toBe("sit-early-checkin");
  });

  it("never overwrites an existing file", async () => {
    await mkdir(path.dirname(file), { recursive: true });
    const custom = { version: 1, hotel: { id: "h", name: "Other", city: "C" }, staff: [], situations: [], attempts: [] };
    await writeFile(file, JSON.stringify(custom));
    await ensureDb();
    expect((await stored()).hotel.name).toBe("Other");
  });
});

describe("updates", () => {
  it("keeps a written change for later reads (AC-6)", async () => {
    await updateDb((db) => {
      db.staff.push({ id: "staff-test", name: "Test" });
    });
    const again = await readDb();
    expect(again.staff.map((s) => s.id)).toContain("staff-test");
  });

  it("serialises concurrent updates with the lock", async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        updateDb(async (db) => {
          await new Promise((r) => setTimeout(r, 1));
          db.staff.push({ id: `s${i}`, name: `S${i}` });
        }),
      ),
    );
    expect((await stored()).staff).toHaveLength(12);
  });
});

describe("PM-59 storage_error reason", () => {
  function logged(spy: { mock: { calls: unknown[][] } }) {
    return spy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes("storage_error")).map((l) => JSON.parse(l));
  }

  it("a corrupt db.json logs reason invalid_json, never its text", async () => {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "secret guest ko chai nahi di", "utf8");
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await expect(readDb()).rejects.toThrow();
    const lines = logged(spy as never);
    expect(lines).toHaveLength(1);
    expect(lines[0].reason).toBe("invalid_json");
    expect(JSON.stringify(lines[0])).not.toContain("secret");
  });

  it("another error logs its code, not its message", async () => {
    await mkdir(file, { recursive: true }); // db.json is a folder: the read fails with EISDIR
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await expect(readDb()).rejects.toThrow();
    const lines = logged(spy as never);
    expect(lines[0].reason).toBe("EISDIR");
  });
});
