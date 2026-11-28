import { tokens } from "../detection/normalize";

// Unclear rules from spec 4.5 and timings from 4.4.

export type UnclearRule = "empty" | "short" | "low_confidence";

export type TurnStats = {
  text: string;
  speechStartAt: number | null;
  firstResultAt: number | null;
  lastResultAt: number | null;
  confidence: number | null; // average of the turn's final results above 0, null if none
};

export const SHORT_SPEECH_MS = 3000;
export const SHORT_MAX_WORDS = 1; // "fewer than 2 words"
export const LOW_CONFIDENCE = 0.6;

// Returns the first rule that marks the finalised turn unclear, or null if the turn is clear.
export function isUnclear(s: TurnStats): UnclearRule | null {
  const words = tokens(s.text);
  if (words.length === 0) return "empty";
  const start = s.speechStartAt ?? s.firstResultAt;
  if (start !== null && s.lastResultAt !== null && s.lastResultAt - start > SHORT_SPEECH_MS && words.length <= SHORT_MAX_WORDS) {
    return "short";
  }
  if (s.confidence !== null && s.confidence > 0 && s.confidence < LOW_CONFIDENCE) return "low_confidence";
  return null;
}
