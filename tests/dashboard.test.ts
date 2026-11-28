import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/dashboard/route";
import { createSeedDb } from "../src/lib/seed/seed";
import type { Attempt, Db } from "../src/lib/types";

// AC-49 (dashboard part): one row per staff member and situation with at least one attempt, with best score,
// pass status (any attempt passed) and attempt count equal to the values computed from db.json. Order per AD-11.

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "abhyaas-dash-"));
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

function attempt(n: number, staffId: string, situationId: string, score: number): Attempt {
  return {
    id: `att_${n}`,
    staffId,
    situationId,
    personaId: "p",
    lang: "hinglish",
    mode: "demo",
    startedAt: "2026-11-28T10:00:00.000Z",
    endedAt: "2026-11-28T10:02:00.000Z",
    durationSec: 120,
    endReason: "end_button",
    pushToTalkUsed: false,
    turns: [],
    result: { actions: [], banned: [], score, passed: score >= 80 },
    feedback: { text: "x", lang: "hinglish" },
    scoringSource: "keyword",
  };
}

async function writeDb(db: Db) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(db));
}

// Reference computation straight from db.json.
function expected(db: Db) {
  const rows = [];
  for (const s of db.staff) {
    for (const situ of db.situations) {
      const list = db.attempts.filter((a) => a.staffId === s.id && a.situationId === situ.id);
      if (list.length === 0) continue;
      rows.push({
        staffId: s.id,
        staffName: s.name,
        situationId: situ.id,
        situationTitle: situ.title,
        bestScore: Math.max(...list.map((a) => a.result.score)),
        passed: list.some((a) => a.result.passed),
        attempts: list.length,
      });
    }
  }
  return rows;
}

describe("GET /api/dashboard", () => {
  it("returns no rows when there are no attempts", async () => {
    await writeDb(createSeedDb());
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rows: [] });
  });

  it("matches values computed from db.json, in staff then situation db order (AC-49, AD-11)", async () => {
    const db = createSeedDb();
    const seedSitu = db.situations[0];
    const owner = { ...seedSitu, id: "situ-owner", source: "owner" as const, personas: [] };
    db.situations.push(owner);
    // Pooja first in the attempt list, so the order must come from the staff list, not the attempts.
    db.attempts = [
      attempt(1, "staff-pooja", seedSitu.id, 90),
      attempt(2, "staff-ravi", "situ-owner", 40),
      attempt(3, "staff-ravi", seedSitu.id, 55),
      attempt(4, "staff-ravi", seedSitu.id, 85),
      attempt(5, "staff-ravi", seedSitu.id, 70),
      attempt(6, "staff-pooja", seedSitu.id, 30),
    ];
    await writeDb(db);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { rows: unknown[] };
    const fromFile = JSON.parse(await readFile(file, "utf8")) as Db;
    expect(body.rows).toEqual(expected(fromFile));
    expect(body.rows).toEqual([
      expect.objectContaining({ staffId: "staff-ravi", situationId: seedSitu.id, bestScore: 85, passed: true, attempts: 3 }),
      expect.objectContaining({ staffId: "staff-ravi", situationId: "situ-owner", bestScore: 40, passed: false, attempts: 1 }),
      expect.objectContaining({ staffId: "staff-pooja", situationId: seedSitu.id, bestScore: 90, passed: true, attempts: 2 }),
    ]);
    expect(body.rows[0]).toMatchObject({ staffName: "Ravi", situationTitle: seedSitu.title });
  });

  it("returns 500 internal when storage cannot be read", async () => {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "{not json");
    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: "internal" } });
  });
});
