import { z } from "zod";
import { getLlmProvider } from "@/lib/server/config";
import { getSituation } from "@/lib/server/db/situations";
import { errorResponse, route } from "@/lib/server/http";
import { llmGuestReply } from "@/lib/server/llmGuest";
import { log } from "@/lib/server/log";
import { customerLangField } from "@/lib/validation";
import { checkPaid } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/guest/reply (spec 2.9, 5.1, D-34; arch 5.2, AD-2, AD-6; architecture R2-8.2). The client falls back to
// the keyless line on any non-200 response (4.3 last note).
// `interrupted` (optional, default false) fills the 5.1 user message line; the PM-29 item 6 decision
// says the request carries it.
// Order (spec-clarifications 10.3, architecture R2-9.1): body checks, then the AI rate limit (counted once validation
// passes), then 409 key_not_set, then the situation and persona of the business.

const Count = z.number().int().nonnegative();

const Body = z.object({
  situationId: z.string().min(1),
  personaId: z.string().min(1),
  lang: z.enum(["hi", "hinglish", "en"]),
  turns: z.array(z.object({ speaker: z.enum(["staff", "guest"]), text: z.string() })).refine((turns) => turns.reduce((n, t) => n + t.text.length, 0) <= 100_000),
  state: z.object({ pushbacksDone: Count, escalationsUsed: Count, insistsUsed: Count }),
  interrupted: z.boolean().optional(),
  customerLang: customerLangField.nullish(), // WP-O: spec 5.9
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
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid guest reply request.");
    const input = parsed.data;

    const limit = await checkPaid("ai", ip, ctx.businessId, now);
    if (!limit.ok) {
      log("warn", "rate_limited", { kind: limit.kind });
      return errorResponse(429, "rate_limited", "Too many requests. Please wait a minute.");
    }

    const llm = getLlmProvider();
    if (llm === null) return errorResponse(409, "key_not_set", "The LLM is not active.");

    const situation = await getSituation(ctx.businessId, input.situationId);
    const persona = situation?.personas.find((p) => p.id === input.personaId);
    if (!situation || !persona) return errorResponse(400, "bad_request", "Unknown situation or persona.");

    const b = ctx.business;
    const out = await llmGuestReply(llm, {
      // Signed-up businesses have no city (architecture R2-2); an empty value keeps "null" out of the prompt.
      hotel: { id: b.id, name: b.name, city: b.city ?? "" },
      business: { type: b.type, customTypeName: b.customTypeName },
      situation,
      persona,
      turns: input.turns,
      state: input.state,
      interrupted: input.interrupted ?? false,
      customerLang: input.customerLang ?? null,
    });
    if (!out.ok) {
      if (out.reason === "timeout") return errorResponse(504, "provider_timeout", "The LLM timed out.");
      return errorResponse(502, "provider_failed", "The LLM reply could not be used.");
    }
    return Response.json({ text: out.reply.text, deva: out.reply.deva, ...(out.reply.english ? { english: out.reply.english } : {}), kind: out.reply.kind, source: "llm" });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } },
);
