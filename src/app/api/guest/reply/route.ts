import { z } from "zod";
import { getLlmProvider } from "../../../../lib/server/config";
import { readDb } from "../../../../lib/server/db";
import { llmGuestReply } from "../../../../lib/server/llmGuest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/guest/reply (spec 2.9, 5.1, D-34; arch 5.2, AD-2, AD-6). The client falls back to the keyless
// line on any non-200 response (4.3 last note).
// `interrupted` (optional, default false) fills the 5.1 user message line; the PM-29 item 6 decision
// says the request carries it.

const Count = z.number().int().nonnegative();

const Body = z.object({
  situationId: z.string().min(1),
  personaId: z.string().min(1),
  lang: z.enum(["hi", "hinglish", "en"]),
  turns: z.array(z.object({ speaker: z.enum(["staff", "guest"]), text: z.string() })).refine((turns) => turns.reduce((n, t) => n + t.text.length, 0) <= 100_000),
  state: z.object({ pushbacksDone: Count, escalationsUsed: Count, insistsUsed: Count }),
  interrupted: z.boolean().optional(),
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
  if (!parsed.success) return error(400, "bad_request", "Invalid guest reply request.");
  const input = parsed.data;

  const llm = getLlmProvider();
  if (llm === null) return error(409, "key_not_set", "The LLM is not active.");

  let db;
  try {
    db = await readDb();
  } catch {
    return error(500, "internal", "Could not read data.");
  }
  const situation = db.situations.find((s) => s.id === input.situationId);
  const persona = situation?.personas.find((p) => p.id === input.personaId);
  if (!situation || !persona) return error(400, "bad_request", "Unknown situation or persona.");

  const out = await llmGuestReply(llm, {
    hotel: db.hotel,
    situation,
    persona,
    turns: input.turns,
    state: input.state,
    interrupted: input.interrupted ?? false,
  });
  if (!out.ok) {
    if (out.reason === "timeout") return error(504, "provider_timeout", "The LLM timed out.");
    return error(502, "provider_failed", "The LLM reply could not be used.");
  }
  return Response.json({ text: out.reply.text, deva: out.reply.deva, kind: out.reply.kind, source: "llm" });
}
