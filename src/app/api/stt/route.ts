import { z } from "zod";
import { getSttProvider } from "../../../lib/server/config";
import { fallbackReason, logProviderFallback, TimeoutError, withTimeout } from "../../../lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/stt (spec 2.9, D-27, D-21; architecture 5.2). Multipart `audio` (webm or ogg) and `lang`.
// Every adapter failure or timeout logs `provider_fallback` kind stt; the client keeps the browser transcript.

const STT_TIMEOUT_MS = 8000;

const Lang = z.enum(["hi-IN", "en-IN"]);

function error(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return error(400, "bad_request", "Body must be multipart form data.");
  }
  const audio = form.get("audio");
  const lang = Lang.safeParse(form.get("lang"));
  if (!(audio instanceof Blob) || audio.size === 0 || audio.size > 1_000_000 || !lang.success) return error(400, "bad_request", "Invalid STT request.");
  // Without parameters: Sarvam rejects "audio/webm;codecs=opus" but accepts the same bytes as "audio/webm".
  const mime = audio.type.toLowerCase().split(";")[0].trim();
  if (!/^(audio|video)\/(webm|ogg)\b/.test(mime)) return error(400, "bad_request", "Audio must be webm or ogg.");

  const stt = getSttProvider();
  if (stt === null) return error(409, "key_not_set", "Premium STT is not active.");

  const buffer = Buffer.from(await audio.arrayBuffer());
  const started = performance.now();
  try {
    const out = await withTimeout((signal) => stt.transcribe({ audio: buffer, mime, lang: lang.data }, signal), STT_TIMEOUT_MS);
    return Response.json({ text: out.text, confidence: out.confidence, source: stt.name });
  } catch (err) {
    logProviderFallback("stt", stt.name, fallbackReason(err), performance.now() - started, err);
    if (err instanceof TimeoutError) return error(504, "provider_timeout", "Speech-to-text timed out.");
    return error(502, "provider_failed", "Speech-to-text failed.");
  }
}
