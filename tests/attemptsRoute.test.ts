import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../src/app/api/attempts/route";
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

// PM-63 (spec-clarifications 10.3): total turn text limit; an over-limit attempt stores nothing.
describe("PM-63 size limit on POST /api/attempts", () => {
  const turn = (id: string, text: string) => ({
    id, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 0,
    confidence: null, sttSource: "browser", replySource: null, ttsSource: null,
  });
  const sized = (total: number) => {
    const situation = seedDb.situations[0];
    return {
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
      turns: [turn("t1", "a".repeat(50_000)), turn("t2", "b".repeat(total - 50_000))],
    };
  };
  const post = (b: unknown) =>
    POST(new Request("http://x/api/attempts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }));
  const count = async () => ((await (await GET(new Request("http://x/api/attempts"))).json()) as { attempts: unknown[] }).attempts.length;

  it("turn text adding up to 100,001 characters gets 400 bad_request and stores nothing (L-1, L-2)", async () => {
    const before = await count();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await post(sized(100_001));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message: "Invalid attempt." } });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await count()).toBe(before);
  });

  it("turn text adding up to exactly 100,000 characters is saved as today (L-3)", async () => {
    const before = await count();
    const res = await post(sized(100_000));
    expect(res.status).toBe(200);
    expect(await count()).toBe(before + 1);
  });
});
