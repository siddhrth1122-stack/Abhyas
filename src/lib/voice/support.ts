// Browser feature detection for voice (D-36, D-37). Call only in the browser.

export type Missing = "stt" | "tts";

// What is missing for voice: "stt" if neither SpeechRecognition nor webkitSpeechRecognition exists,
// "tts" if speechSynthesis is missing. Empty when voice is supported.
export function missingVoiceSupport(): Missing[] {
  const w = window as unknown as Record<string, unknown>;
  const missing: Missing[] = [];
  if (!w.SpeechRecognition && !w.webkitSpeechRecognition) missing.push("stt");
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
