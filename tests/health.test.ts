import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/health/route";
import { setSqlForTests } from "../src/lib/server/db/client";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-1 (health part): GET /api/health returns status ok and db ok when Postgres answers and the schema is at the
// latest version; db "error" with HTTP 500 when the database cannot be reached (architecture R2-8.2, R1 AA-5).

let db: TestDb;
beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb();
});
afterEach(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/health", () => {
  it("reports status ok and db ok on a migrated database", async () => {
    const res = await GET(new Request("http://localhost/api/health"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: "ok", db: "ok", time: expect.any(String) });
    expect(new Date(body.time).toISOString()).toBe(body.time);
  });

  it("reports db error with HTTP 500 when the schema is not at the latest version", async () => {
    await db.sql.query("delete from schema_migrations");
    const res = await GET(new Request("http://localhost/api/health"));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ status: "ok", db: "error" });
  });

  it("reports db error with HTTP 500 when no database can be reached", async () => {
    setSqlForTests(null);
    vi.stubEnv("DATABASE_URL", "");
    const res = await GET(new Request("http://localhost/api/health"));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ status: "ok", db: "error" });
  });
});
