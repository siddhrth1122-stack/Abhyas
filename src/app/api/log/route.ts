import { z } from "zod";
import { log, type LogLevel } from "../../../lib/server/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Levels of the client events in spec 2.10.
const LEVELS: Record<string, LogLevel> = {
  attempt_save_failed: "error",
  turn_end: "info",
  guest_audio_start: "info",
  unclear_turn: "info",
  push_to_talk_on: "info",
  silence_nudge: "info",
  call_paused: "info",
  undo_turn: "info",
  mic_denied: "warn",
  unsupported_browser: "warn",
  insecure_context: "warn",
  recognizer_error: "warn",
  no_hindi_voice: "info",
};

const Body = z.object({
  events: z
    .array(
      z.object({
        event: z.string().min(1),
        t: z.number(),
        data: z.record(z.string(), z.unknown()),
      }),
    )
    .max(50),
});

function badRequest(message: string) {
  return Response.json({ error: { code: "bad_request", message } }, { status: 400 });
}

// AD-10: more than 50 events or a malformed event returns 400 and nothing is logged.
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return badRequest("Body must be JSON.");
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return badRequest("Send at most 50 events, each with event, t and data.");

  for (const { event, t, data } of parsed.data.events) {
    const { ts: _ts, level: _level, event: _event, ...rest } = data;
    log(LEVELS[event] ?? "info", event, { ...rest, t, source: "client" });
  }
  return Response.json({ ok: true });
}
