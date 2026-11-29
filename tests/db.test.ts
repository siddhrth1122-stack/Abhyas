import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureDb, readDb, updateDb } from "../src/lib/server/db";
import { createSeedDb } from "../src/lib/seed/seed";
import type { Attempt, Db, Situation } from "../src/lib/types";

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
    expect(db.situations.map((x) => x.id)).toEqual([
      "sit-early-checkin",
      "sit-noise-complaint",
      "sit-room-not-as-booked",
      "sit-billing-dispute",
      "sit-late-no-booking",
      "sit-refund-after-cancel",
      "sit-walkin-full",
    ]);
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

// AC-60 (spec-clarifications 11.6, PM-69): seed situations missing by id are added on read, in memory only.
describe("AC-60 read-time top-up", () => {
  const NEW_IDS = [
    "sit-noise-complaint",
    "sit-room-not-as-booked",
    "sit-billing-dispute",
    "sit-late-no-booking",
    "sit-refund-after-cancel",
    "sit-walkin-full",
  ];

  function attempt(id: string): Attempt {
    return {
      id, staffId: "staff-ravi", situationId: "sit-early-checkin", personaId: "p-emma", lang: "hinglish", mode: "demo",
      startedAt: "2026-11-28T10:00:00.000Z", endedAt: "2026-11-28T10:02:00.000Z", durationSec: 120, endReason: "guest_closed",
      pushToTalkUsed: false, turns: [],
      result: { actions: [], banned: [], score: 0, passed: false },
      feedback: { text: "x", lang: "hinglish" }, scoringSource: "keyword",
    };
  }

  function oldStore(): Db {
    const seed = createSeedDb();
    const early = seed.situations[0];
    const owner: Situation = {
      ...structuredClone(early),
      id: "sit-0a1b2c",
      source: "owner",
      personas: early.personas.map((p, i) => ({ ...structuredClone(p), id: `p-00${i}`, script: null })),
    };
    return { ...seed, situations: [early, owner], attempts: [attempt("att_1"), attempt("att_2")] };
  }

  async function writeStored(db: Db): Promise<string> {
    await mkdir(path.dirname(file), { recursive: true });
    const text = JSON.stringify(db);
    await writeFile(file, text, "utf8");
    return text;
  }

  it("readDb appends the six new seed situations after the stored ones, without writing", async () => {
    const before = oldStore();
    const bytes = await writeStored(before);
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const db = await readDb();
    expect(db.situations.map((x) => x.id)).toEqual(["sit-early-checkin", "sit-0a1b2c", ...NEW_IDS]);
    expect(db.attempts).toEqual(before.attempts);
    expect(await readFile(file, "utf8")).toBe(bytes);
    const again = await readDb();
    const againIds = again.situations.map((x) => x.id);
    expect(new Set(againIds).size).toBe(againIds.length);
    expect(againIds).toHaveLength(8);
    expect(spy.mock.calls.map((c) => String(c[0])).some((l) => l.includes("db_seeded"))).toBe(false);
  });

  it("the next updateDb stores the appended situations and keeps the attempts", async () => {
    const before = oldStore();
    await writeStored(before);
    const spy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    await updateDb((db) => {
      db.attempts.push(attempt("att_3"));
    });
    const after = await stored();
    expect(after.situations).toHaveLength(8);
    expect(after.situations.map((x) => x.id)).toEqual(["sit-early-checkin", "sit-0a1b2c", ...NEW_IDS]);
    expect(after.attempts).toHaveLength(3);
    expect(after.attempts.slice(0, 2)).toEqual(before.attempts);
    expect(spy.mock.calls.map((c) => String(c[0])).some((l) => l.includes("db_seeded"))).toBe(false);
  });

  it("a stored situation with a seed id keeps its stored content", async () => {
    const before = oldStore();
    const noise = structuredClone(createSeedDb().situations.find((x) => x.id === "sit-noise-complaint")!);
    noise.title = { hi: "पुराना", hinglish: "Purana", hinglishDeva: "पुराना", en: "Old title" };
    before.situations.push(noise);
    await writeStored(before);
    const db = await readDb();
    const ids = db.situations.map((x) => x.id);
    expect(ids.filter((id) => id === "sit-noise-complaint")).toHaveLength(1);
    expect(db.situations.find((x) => x.id === "sit-noise-complaint")!.title.en).toBe("Old title");
    expect(ids).toEqual(["sit-early-checkin", "sit-0a1b2c", "sit-noise-complaint", ...NEW_IDS.slice(1)]);
  });
});
