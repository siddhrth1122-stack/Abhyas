import { canRecordAudio } from "./mic";

// Browser feature detection for voice (D-36, D-37). Call only in the browser.

// Spec OQ-67: when premium (Sarvam) speech-to-text is active and the browser can record audio, the browser's own
// recogniser is optional: the recorder-based stand-in is used instead.
let recorderFallback = false;
export function setRecorderFallback(premiumStt: boolean): void {
  recorderFallback = premiumStt && canRecordAudio();
}
export function recorderFallbackActive(): boolean {
  return recorderFallback;
}
let configLoad: Promise<void> | null = null;
// Reads /api/config once and sets the fallback from it, for pages that check voice support before they know the config.
export function loadRecorderFallback(): Promise<void> {
  configLoad ??= fetch("/api/config")
    .then((res) => (res.ok ? (res.json() as Promise<{ features?: { premiumStt?: boolean } }>) : null))
    .then((c) => setRecorderFallback(c?.features?.premiumStt === true))
    .catch(() => {
      configLoad = null; // try again next time
    });
  return configLoad;
}

export type Missing = "stt" | "tts";

// What is missing for voice: "stt" if neither SpeechRecognition nor webkitSpeechRecognition exists,
// "tts" if speechSynthesis is missing. Empty when voice is supported.
export function missingVoiceSupport(): Missing[] {
  const w = window as unknown as Record<string, unknown>;
  const missing: Missing[] = [];
  if (!w.SpeechRecognition && !w.webkitSpeechRecognition && !recorderFallback) missing.push("stt");
  if (!w.speechSynthesis) missing.push("tts");
  return missing;
}

export function isVoiceSupported(): boolean {
  return missingVoiceSupport().length === 0;
}

// D-37: the mic needs a secure context (https or localhost).
export function isSecure(): boolean {
  return window.isSecureContext === true;
}
