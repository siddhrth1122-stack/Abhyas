import { detectActions, detectBanned } from "../detection/detect";
import type { Result, Situation, Turn } from "../types";

// Keyword scoring from spec 4.11 and D-9.

export const PASS_SCORE = 60;
export const BANNED_PENALTY = 15;

// Counted turns: staff turns with status "ok" or "interrupted".
export function countedTurns(turns: Turn[]): Turn[] {
  return turns.filter((t) => t.speaker === "staff" && (t.status === "ok" || t.status === "interrupted"));
}

export function scoreAttempt(turns: Turn[], situation: Situation): Result {
  const counted = countedTurns(turns);
  const n = situation.actions.length;

  const actions = situation.actions.map((a) => {
    const t = counted.find((turn) => detectActions(turn.text, situation).includes(a.id));
    return { actionId: a.id, done: t !== undefined, turnId: t ? t.id : null, line: t ? t.text : null };
  });

  const banned: Result["banned"] = [];
  for (const t of counted) {
    for (const b of detectBanned(t.text, situation)) banned.push({ bannedId: b, turnId: t.id, line: t.text });
  }

  if (counted.length === 0) return { actions, banned, score: 0, passed: false };

  const raw = actions.filter((a) => a.done).length * (100 / n);
  const score = Math.max(0, Math.round(raw) - BANNED_PENALTY * banned.length);
  return { actions, banned, score, passed: score >= PASS_SCORE };
}
