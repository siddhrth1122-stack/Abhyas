import { randomBytes } from "node:crypto";
import { z } from "zod";
import { readDb, updateDb } from "@/lib/server/db";
import { log } from "@/lib/server/log";
import { getLlmProvider } from "@/lib/server/config";
import { scoreOnServer } from "@/lib/server/llmScoring";
import type { Attempt } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST and GET /api/attempts (spec 2.9, D-33, arch 5.2, AD-2, AD-8).
// `result`, `feedback` and `scoringSource` are computed here, never taken from the client.

const Turn = z.object({
  id: z.string().min(1),
  speaker: z.enum(["staff", "guest"]),
  text: z.string(),
  textDeva: z.string().nullable(),
  status: z.enum(["ok", "unclear", "interrupted", "cut"]),
  kind: z.enum(["staff", "opening", "pushback", "escalation", "insist", "acceptance", "unhappy_close", "nudge", "unclear", "fallback", "llm"]),
  atMs: z.number().nonnegative(),
  durationMs: z.number().nonnegative(),
  confidence: z.number().nullable(),
  sttSource: z.enum(["browser", "wispr", "sarvam", "elevenlabs", "openai"]).nullable(),
  replySource: z.enum(["script", "llm", "fallback"]).nullable(),
  ttsSource: z.enum(["browser", "sarvam", "elevenlabs"]).nullable(),
});

const Body = z.object({
  staffId: z.string().min(1),
  situationId: z.string().min(1),
  personaId: z.string().min(1),
  lang: z.enum(["hi", "hinglish", "en"]),
  mode: z.enum(["demo", "keyed"]),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime(),
  durationSec: z.number().nonnegative(),
  endReason: z.enum(["guest_closed", "guest_unhappy", "staff_command", "end_button", "timeout"]),
  pushToTalkUsed: z.boolean(),
  turns: z.array(Turn).refine((turns) => new Set(turns.map((t) => t.id)).size === turns.length, "Turn ids must be unique.").refine((turns) => turns.reduce((n, t) => n + t.text.length, 0) <= 100_000),
});

function error(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return error(400, "bad_request", "Body must be JSON.");
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return error(400, "bad_request", "Invalid attempt.");
  const input = parsed.data;

  try {
    // Read and check first, score outside the db lock (LLM scoring can take up to 8 s), then save.
    const db = await readDb();
    const situation = db.situations.find((s) => s.id === input.situationId);
    // AD-2: unknown staffId or situationId, or a personaId not in that situation.
    if (!db.staff.some((s) => s.id === input.staffId) || !situation || !situation.personas.some((p) => p.id === input.personaId)) {
      return error(400, "bad_request", "Unknown staff, situation or persona.");
    }
    // D-33: LLM scoring with keyword fallback when the LLM is active, else keyword scoring.
    const scored = await scoreOnServer(input.turns, situation, input.lang, getLlmProvider());
    const attempt: Attempt = {
      id: `att_${randomBytes(8).toString("hex")}`,
      ...input,
      result: scored.result,
      feedback: { text: scored.feedbackText, lang: input.lang },
      scoringSource: scored.scoringSource,
    };
    await updateDb((d) => {
      d.attempts.push(attempt);
    });
    log("info", "attempt_saved", {
      attemptId: attempt.id,
      personaId: attempt.personaId,
      score: attempt.result.score,
      passed: attempt.result.passed,
      endReason: attempt.endReason,
      turns: attempt.turns.length,
    });
    return Response.json({ attempt, feedbackTts: scored.feedbackTts }); // PM-58: not stored
  } catch {
    return error(500, "internal", "Could not save the attempt.");
  }
}

// Newest first: the reverse of the saved order (AD-8). Filters match exactly; unknown values give [].
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const staffId = q.get("staffId");
  const situationId = q.get("situationId");
  try {
    const db = await readDb();
    const attempts = db.attempts
      .filter((a) => (staffId === null || a.staffId === staffId) && (situationId === null || a.situationId === situationId))
      .reverse();
    return Response.json({ attempts });
  } catch {
    return error(500, "internal", "Could not read data.");
  }
}
