import { withBiz } from "../client/api";
import type { PremiumTranscript } from "../call/callMachine";
import type { CustomerLang } from "../types";
import type { RecognizerLang } from "./recognizer";

export const STT_CLIENT_TIMEOUT_MS = 9000;
const STT_SOURCES: readonly PremiumTranscript["source"][] = ["wispr", "sarvam", "elevenlabs", "openai"];

export async function premiumTranscript(
  audio: Blob,
  lang: RecognizerLang | `${CustomerLang}-IN`, // WP-O: a customer language sends its Sarvam code
  fetchImpl: typeof fetch = fetch,
): Promise<PremiumTranscript | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), STT_CLIENT_TIMEOUT_MS);
  try {
    const form = new FormData();
    form.append("audio", audio, audio.type.includes("ogg") ? "turn.ogg" : audio.type.includes("mp4") ? "turn.m4a" : "turn.webm");
    form.append("lang", lang);
    const res = await fetchImpl(withBiz("/api/stt"), { method: "POST", body: form, signal: ctrl.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { text?: unknown; confidence?: unknown; source?: unknown };
    // An empty premium transcript does not replace the browser one.
    if (typeof body.text !== "string" || body.text.trim() === "") return null;
    if (!STT_SOURCES.includes(body.source as PremiumTranscript["source"])) return null;
    const confidence = typeof body.confidence === "number" ? body.confidence : null;
    return { text: body.text.trim(), confidence, source: body.source as PremiumTranscript["source"] };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

