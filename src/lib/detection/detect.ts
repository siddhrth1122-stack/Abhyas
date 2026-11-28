import type { KeywordSet, Situation } from "../types";
import { matchesAny, tokens } from "./normalize";

// Keyword detection from spec 4.8. Roman and Devanagari lists are both checked against every turn.
// Results are distinct ids in situation order.

function hit(textTokens: string[], keywords: KeywordSet): boolean {
  return matchesAny(textTokens, keywords.roman) || matchesAny(textTokens, keywords.deva);
}

export function detectActions(text: string, situation: Situation): string[] {
  const t = tokens(text);
  return situation.actions.filter((a) => hit(t, a.keywords)).map((a) => a.id);
}

export function detectBanned(text: string, situation: Situation): string[] {
  const t = tokens(text);
  return situation.banned.filter((b) => hit(t, b.keywords)).map((b) => b.id);
}
