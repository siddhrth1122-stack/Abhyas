import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/attempts/route";
import { seedDb } from "../src/lib/seed/seed";

// PM-58: POST /api/attempts returns `feedbackTts` next to `attempt` (null with keyword scoring); it is not stored.

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "abhyaas-attempts-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.stubEnv("STORAGE", "");
  vi.stubEnv("LLM_PROVIDER", "none");
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("POST /api/attempts feedbackTts", () => {
  it("is null with keyword scoring and not part of the saved attempt", async () => {
    const situation = seedDb.situations[0];
    const body = {
      staffId: seedDb.staff[0].id,
      situationId: situation.id,
      personaId: situation.personas[0].id,
      lang: "hinglish",
      mode: "demo",
      startedAt: "2026-11-29T00:00:00.000Z",
      endedAt: "2026-11-29T00:01:00.000Z",
      durationSec: 60,
      endReason: "end_button",
      pushToTalkUsed: false,
      turns: [],
    };
    const res = await POST(new Request("http://x/api/attempts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveProperty("feedbackTts", null);
    expect(json.attempt).not.toHaveProperty("feedbackTts");
  });
});
