import { logEvent } from "../client/log";
import type { Line } from "../types";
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

let lastGuestVoiceURI: string | null = null;
let generation = 0;
let pending: (() => void) | null = null;

export function cancel(): void {
  generation++;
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
  opts: { onStart?: () => void } = {},
): Promise<void> {
  cancel();
  const gen = generation;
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
        pending = null;
        resolve();
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[i]);
      if (voice) u.voice = voice;
      u.lang = voiceLang;
      u.pitch = params.pitch;
      u.rate = params.rate;
      if (i === 0) u.onstart = () => gen === generation && opts.onStart?.();
      u.onend = () => next();
      u.onerror = () => next();
      i++;
      synth().speak(u);
    };
    next();
  });
}
