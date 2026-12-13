import { randomBytes } from "node:crypto";
import { z } from "zod";
import { wordingFor } from "@/lib/businessTypes";
import { isMetered, istMonth, minutesFor } from "@/lib/metering";
import { isOwnStaff } from "@/lib/server/auth/context";
import { now as clockNow } from "@/lib/server/clock";
import { getLlmProvider } from "@/lib/server/config";
import { insertAttempt, listAttempts } from "@/lib/server/db/attempts";
import { getSituation } from "@/lib/server/db/situations";
import { getActiveStaff, hasConsent } from "@/lib/server/db/users";
import { errorResponse, route } from "@/lib/server/http";
import { addressFor } from "@/lib/address";
import { scoreOnServer } from "@/lib/server/llmScoring";
import { log } from "@/lib/server/log";
import { tryConsumeAiForScoring, tryConsumeDemoMinutes } from "@/lib/server/rateLimit";
import type { Attempt } from "@/lib/types";
import { customerLangField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST and GET /api/attempts (spec 2.9, D-33, arch 5.2, AD-2, AD-8; architecture R2-8.2, R2-10, AD-R2-8, AD-R2-25).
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
  durationSec: z.number().min(0).max(300), // OQ-48: finite, 0 to 300 inclusive; anything else is 400
  endReason: z.enum(["guest_closed", "guest_unhappy", "staff_command", "end_button", "timeout"]),
  pushToTalkUsed: z.boolean(),
  customerLang: customerLangField.nullish(), // WP-O: spec 5.9
  turns: z.array(Turn).refine((turns) => new Set(turns.map((t) => t.id)).size === turns.length, "Turn ids must be unique.").refine((turns) => turns.reduce((n, t) => n + t.text.length, 0) <= 100_000),
});

export const POST = route(
  async ({ ctx, request, ip, now }) => {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse(400, "bad_request", "Body must be JSON.");
    }
    const parsed = Body.safeParse(json);
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid attempt.");
    const input = parsed.data;

    // R2-7.6 "own": a signed-in staff member saves only their own attempts.
    if (ctx.kind === "staff" && !isOwnStaff(ctx, input.staffId)) return errorResponse(403, "forbidden", "Not allowed.");
    // AD-2: unknown staffId or situationId, a personaId not in that situation, or ids of another business.
    const staff = await getActiveStaff(ctx.businessId, input.staffId);
    const situation = await getSituation(ctx.businessId, input.situationId);
    if (!staff || !situation || !situation.personas.some((p) => p.id === input.personaId)) {
      return errorResponse(400, "bad_request", "Unknown staff, situation or persona.");
    }
    // AD-R2-25: in Staff mode the picked staff member must have given consent.
    if (ctx.kind === "staffMode" && !(await hasConsent(staff.id))) {
      return errorResponse(403, "consent_required", "Consent is required first.");
    }
    // Spec OQ-52: per-IP cap on demo minutes; only minutes already used are checked, so this call is saved if under.
    if (ctx.business.isDemo && minutesFor(input.turns, input.durationSec) > 0) {
      if (!(await tryConsumeDemoMinutes(ip, minutesFor(input.turns, input.durationSec), now))) {
        log("warn", "rate_limited", { kind: "demo" });
        return errorResponse(429, "rate_limited", "Too many demo practice minutes from this network today.");
      }
    }

    // D-33: LLM scoring with keyword fallback when the LLM is active, else keyword scoring. Over the AI limit the
    // attempt is still saved, scored with keywords, with no 429 (spec OQ-34, AC-19).
    let llm = getLlmProvider();
    if (llm !== null && !(await tryConsumeAiForScoring(ip, ctx.businessId, now))) {
      log("warn", "rate_limited", { kind: "ai" });
      llm = null;
    }
    const scored = await scoreOnServer(input.turns, addressFor(situation, input.personaId), input.lang, llm, input.customerLang ?? null, wordingFor(ctx.business.type), input.endReason, situation.personas.find((p) => p.id === input.personaId)?.gender ?? null);
    const attempt: Attempt = {
      id: `att_${randomBytes(8).toString("hex")}`,
      ...input,
      customerLang: input.customerLang ?? null,
      result: scored.result,
      feedback: { text: scored.feedbackText, lang: scored.feedbackLang },
      scoringSource: scored.scoringSource,
    };
    // R2-10: metering from the turn sources; month from the server save time (AD-R2-9). Never refused for minutes
    // (AC-36).
    const savedAt = clockNow();
    await insertAttempt(
      ctx.businessId,
      attempt,
      {
        metered: isMetered(input.turns),
        minutes: minutesFor(input.turns, input.durationSec),
        pool: ctx.business.isDemo ? "demo" : ctx.businessId,
        month: istMonth(savedAt),
      },
      savedAt,
    );
    log("info", "attempt_saved", {
      attemptId: attempt.id,
      personaId: attempt.personaId,
      score: attempt.result.score,
      passed: attempt.result.passed,
      endReason: attempt.endReason,
      turns: attempt.turns.length,
    });
    return Response.json({ attempt, feedbackTts: scored.feedbackTts }); // PM-58: not stored
  },
  { context: { demo: "yes", owner: "no", staffMode: "yes", staff: "own" } },
);

const Query = z.object({ staffId: z.string().optional(), situationId: z.string().optional() });

// Newest first (AD-8). Filters match exactly; unknown values give []. Staff context: own attempts only.
export const GET = route(
  async ({ ctx, query }) => {
    let staffId = query.staffId;
    if (ctx.kind === "staff") {
      if (staffId !== undefined && !isOwnStaff(ctx, staffId)) return errorResponse(403, "forbidden", "Not allowed.");
      staffId = ctx.user!.id;
    }
    const attempts = await listAttempts(ctx.businessId, { staffId, situationId: query.situationId });
    return Response.json({ attempts });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "own" }, query: Query },
);
