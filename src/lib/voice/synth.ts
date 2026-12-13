import { withBiz } from "../client/api";
import { logEvent } from "../client/log";
import type { CustomerLang, Line, TtsRole } from "../types";
import { installSimFeed, simSetRole } from "./simFeed";

// Sim speech feed selection (4.15): only in builds made with NEXT_PUBLIC_SIM_SPEECH=1.
const SIM_SPEECH = process.env.NEXT_PUBLIC_SIM_SPEECH === "1";
if (SIM_SPEECH && typeof window !== "undefined") installSimFeed();

// Browser speech synthesis wrapper and voice choice (spec 4.2). Call only in the browser.
// `speak(text, role, lang)` splits the text at sentence ends, speaks the parts as a queue and resolves after
// the last one ends, or when `cancel()` stops the queue.

export type SpeechLang = "hi-IN" | "en-IN" | "en-GB";
// app (briefing, owner prompts) and coach have fixed parameters; a guest uses its persona's `voice` values.
export type SynthRole = "app" | "coach" | { pitch: number; rate: number };

type Voice = Pick<SpeechSynthesisVoice, "lang" | "name" | "voiceURI">;

export const ROLE_PARAMS = {
  app: { pitch: 1.0, rate: 1.0 },
  coach: { pitch: 0.9, rate: 0.95 },
} as const;

const VOICES_WAIT_MS = 2000;
// PM-75 (spec-clarifications.md 14.3): after the last utterance's end or error event, wait until speechSynthesis
// is neither speaking nor pending, polled every 100 ms, for at most 15,000 ms.
export const SPEECH_IDLE_POLL_MS = 100;
export const SPEECH_IDLE_MAX_MS = 15000;

const langOf = (v: Voice) => v.lang.replace("_", "-").toLowerCase();

// Voice preference per 4.2. `avoid` is the voiceURI of the current guest voice: used for the coach, which takes
// a different voice when 2 or more matching voices exist. `hindiFallback` is true when hi-IN was asked for and no
// "hi" voice exists, so an en-IN (or any en) voice speaks the Roman text.
export function chooseVoice<V extends Voice>(
  voices: V[],
  prefer: SpeechLang,
  avoid: string | null = null,
): { voice: V | null; hindiFallback: boolean } {
  const exact = (l: string) => voices.filter((v) => langOf(v) === l);
  const anyEn = () => voices.filter((v) => langOf(v).startsWith("en"));
  let tiers: V[][];
  let hindiFallback = false;
  if (prefer === "hi-IN") {
    const hi = voices.filter((v) => langOf(v).startsWith("hi"));
    const google = hi.filter((v) => v.name.includes("Google"));
    if (hi.length > 0) {
      tiers = [[...google, ...hi.filter((v) => !google.includes(v))]];
    } else {
      hindiFallback = true;
      tiers = [exact("en-in"), anyEn()];
    }
  } else if (prefer === "en-GB") {
    tiers = [exact("en-gb"), exact("en-in"), anyEn()];
  } else {
    tiers = [exact("en-in"), anyEn()];
  }
  const tier = tiers.find((t) => t.length > 0);
  if (!tier) return { voice: null, hindiFallback };
  if (avoid !== null && tier.length >= 2) {
    const other = tier.find((v) => v.voiceURI !== avoid);
    if (other) return { voice: other, hindiFallback };
  }
  return { voice: tier[0], hindiFallback };
}

// Sentence ends: ".", "?", "!", "।". Each part keeps its end mark.
export function splitSentences(text: string): string[] {
  const parts = text.match(/[^.?!।]+[.?!।]*|[.?!।]+/g) ?? [];
  return parts.map((p) => p.trim()).filter((p) => p !== "" && !/^[.?!।]+$/.test(p));
}

// A hi voice speaks Devanagari when the line has it; en voices speak Roman text.
export function textFor(line: Line, voiceLang: string): string {
  return voiceLang.toLowerCase().startsWith("hi") && line.deva ? line.deva : line.roman;
}

function synth(): SpeechSynthesis {
  return window.speechSynthesis;
}

// Waits for getVoices() to be non-empty, up to 2 seconds (listens for `voiceschanged`).
export function waitForVoices(timeoutMs = VOICES_WAIT_MS): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  const now = s.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      s.removeEventListener("voiceschanged", onChange);
      resolve(s.getVoices());
    };
    const onChange = () => {
      if (s.getVoices().length > 0) done();
    };
    const timer = setTimeout(done, timeoutMs);
    s.addEventListener("voiceschanged", onChange);
  });
}

// voice.noHindi notice and no_hindi_voice log: once per session (one page load).
let noHindiFired = false;
const noHindiListeners = new Set<() => void>();

export function hasNoHindiVoiceFired(): boolean {
  return noHindiFired;
}

// Called once, at the first fallback speech (PM-13: the screen that speaks it shows the notice).
export function onNoHindiVoice(cb: () => void): () => void {
  noHindiListeners.add(cb);
  return () => noHindiListeners.delete(cb);
}

function fireNoHindi(fallbackVoiceLang: string) {
  if (noHindiFired) return;
  noHindiFired = true;
  logEvent("no_hindi_voice", { fallbackVoiceLang });
  for (const cb of noHindiListeners) cb();
}

// Premium TTS (T16, spec 2.4 synth row, D-21): with a provider set, a line is first fetched from POST /api/tts
// and played as audio; any failure, non-200 status (including 409 for a role with no voice, AD-7) or the 9 s
// client abort speaks the same line in browser voice. The server logs `provider_fallback`.
export type TtsSource = "browser" | "sarvam" | "elevenlabs";
export const TTS_CLIENT_TIMEOUT_MS = 9000;

let premiumTts: "sarvam" | "elevenlabs" | null = null;

// Set from /api/config: `tts.provider` when `features.premiumTts` is true, else null.
export function setPremiumTts(provider: "sarvam" | "elevenlabs" | null): void {
  premiumTts = provider;
}

export type TtsRequest = { text: string; lang: "hi-IN" | "en-IN" | "ta-IN" | "te-IN" | "mr-IN" | "bn-IN" | "kn-IN" | "pa-IN" | "gu-IN" | "ml-IN" | "od-IN"; role: TtsRole };

// WP-O (spec 5.9): Sarvam code of a customer language.
export const customerSpeechCode = (c: CustomerLang): "ta-IN" | "te-IN" | "mr-IN" | "bn-IN" | "kn-IN" | "pa-IN" | "gu-IN" | "ml-IN" | "od-IN" => `${c}-IN`;

// Request body for a line. The TTS role is `ttsRole` for a guest (2.6 role bullet) or the app or coach role.
// A Hindi line sends its Devanagari text when it has one (4.2 text choice); English sends Roman text.
export function ttsRequestFor(line: Line, role: SynthRole, lang: SpeechLang, ttsRole?: TtsRole, customerLang?: CustomerLang | null): TtsRequest | null {
  const r = ttsRole ?? (typeof role === "string" ? role : null);
  if (r === null) return null;
  // WP-O: a customer-language line is spoken from its own text (no Devanagari field) in that language.
  if (customerLang) return { text: line.roman, lang: customerSpeechCode(customerLang), role: r };
  const ttsLang = lang === "hi-IN" ? "hi-IN" : "en-IN";
  const text = ttsLang === "hi-IN" && line.deva ? line.deva : line.roman;
  return { text, lang: ttsLang, role: r };
}

// POST /api/tts with the 9 s client abort. Resolves null on any failure.
export async function fetchTts(body: TtsRequest, signal: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<Blob | null> {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal.addEventListener("abort", onAbort);
  const timer = setTimeout(() => ctrl.abort(), TTS_CLIENT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(withBiz("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

// iPhone Safari only lets an audio element play if it was first played from a tap. One shared element is
// "unlocked" by unlockAudio() (called from the Start tap) and reused for every premium reply (spec OQ-62).
let sharedAudio: HTMLAudioElement | null = null;
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function unlockAudio(): void {
  try {
    if (typeof Audio === "undefined") return;
    sharedAudio ??= new Audio();
    sharedAudio.src = SILENT_WAV;
    void sharedAudio.play().catch(() => {});
  } catch {
    // Ignored: premium audio then falls back to browser speech as before.
  }
  try {
    const synth = window.speechSynthesis;
    if (synth) synth.speak(new SpeechSynthesisUtterance("")); // unlocks browser speech on iPhone
  } catch {
    // Ignored.
  }
}

let currentAudio: { audio: HTMLAudioElement; url: string; abort: AbortController } | null = null;

function stopAudio() {
  const a = currentAudio;
  currentAudio = null;
  if (!a) return;
  a.abort.abort();
  try {
    a.audio.pause();
  } catch {
    // Ignored.
  }
  if (a.url) URL.revokeObjectURL(a.url);
}

// Plays premium audio. Resolves "played" after it ends, "failed" if it cannot start (then browser speech is
// used), or "cancelled".
async function playPremium(req: TtsRequest, gen: number, onStart: () => void): Promise<"played" | "failed" | "cancelled"> {
  const holder = { audio: sharedAudio ?? new Audio(), url: "", abort: new AbortController() };
  currentAudio = holder;
  const blob = await fetchTts(req, holder.abort.signal);
  if (gen !== generation) return "cancelled";
  if (!blob) {
    currentAudio = null;
    return "failed";
  }
  const url = URL.createObjectURL(blob);
  const audio = holder.audio;
  holder.url = url;
  return new Promise((resolve) => {
    let started = false;
    pending = () => resolve("cancelled");
    const finish = (r: "played" | "failed") => {
      if (gen !== generation) return;
      pending = null;
      stopAudio();
      resolve(r);
    };
    audio.onplaying = () => {
      if (started || gen !== generation) return;
      started = true;
      onStart();
    };
    audio.onended = () => finish("played");
    audio.onerror = () => finish(started ? "played" : "failed");
    audio.src = url;
    audio.play().catch(() => {
      if (!started) finish("failed");
    });
  });
}

let lastGuestVoiceURI: string | null = null;
let generation = 0;
let pending: (() => void) | null = null;

export function cancel(): void {
  generation++;
  stopAudio();
  try {
    synth().cancel();
  } catch {
    // Ignored.
  }
  const p = pending;
  pending = null;
  p?.();
}

export async function speak(
  text: Line,
  role: SynthRole,
  lang: SpeechLang,
  opts: { onStart?: (source: TtsSource) => void; ttsRole?: TtsRole; customerLang?: CustomerLang | null } = {},
): Promise<void> {
  cancel();
  const gen = generation;
  const req = premiumTts ? ttsRequestFor(text, role, lang, opts.ttsRole, opts.customerLang) : null;
  if (req && premiumTts) {
    const source = premiumTts;
    const r = await playPremium(req, gen, () => opts.onStart?.(source));
    if (r !== "failed" || gen !== generation) return;
  }
  const voices = await waitForVoices();
  if (gen !== generation) return;

  const isGuest = typeof role !== "string";
  const { voice, hindiFallback } = chooseVoice(voices, lang, role === "coach" ? lastGuestVoiceURI : null);
  if (isGuest && voice) lastGuestVoiceURI = voice.voiceURI;
  const voiceLang = voice ? voice.lang.replace("_", "-") : hindiFallback ? "en-IN" : lang;
  if (hindiFallback) fireNoHindi(voiceLang);

  const params = typeof role === "string" ? ROLE_PARAMS[role] : role;
  const parts = splitSentences(textFor(text, voiceLang));
  if (SIM_SPEECH) simSetRole(isGuest ? "guest" : (role as "app" | "coach"));

  await new Promise<void>((resolve) => {
    pending = resolve;
    let i = 0;
    const next = () => {
      if (gen !== generation) return;
      if (i >= parts.length) {
        // PM-75: resolve only when the browser has really finished (cancel() still resolves it at once).
        const finish = () => {
          pending = null;
          resolve();
        };
        const idle = () => !synth().speaking && !synth().pending;
        if (idle()) return finish();
        let waited = 0;
        const poll = () => {
          if (gen !== generation) return;
          waited += SPEECH_IDLE_POLL_MS;
          if (idle() || waited >= SPEECH_IDLE_MAX_MS) finish();
          else setTimeout(poll, SPEECH_IDLE_POLL_MS);
        };
        setTimeout(poll, SPEECH_IDLE_POLL_MS);
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[i]);
      if (voice) u.voice = voice;
      u.lang = voiceLang;
      u.pitch = params.pitch;
      u.rate = params.rate;
      if (i === 0) u.onstart = () => gen === generation && opts.onStart?.("browser");
      u.onend = () => next();
      u.onerror = () => next();
      i++;
      synth().speak(u);
    };
    next();
  });
}
