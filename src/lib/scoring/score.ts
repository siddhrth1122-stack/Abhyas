import { detectActions, detectBanned } from "../detection/detect";
import type { Result, Situation, Turn } from "../types";

// Keyword scoring from spec 4.11 and D-9.

export const PASS_SCORE = 60;
export const BANNED_PENALTY = 15;

// Counted turns: staff turns with status "ok" or "interrupted".
export function countedTurns(turns: Turn[]): Turn[] {
  return turns.filter((t) => t.speaker === "staff" && (t.status === "ok" || t.status === "interrupted"));
}

// OQ-63: the score is the action score. When the guest's problem was judged not solved (`resolved` false) it is
// capped just below the pass mark, so the call cannot pass. Solved or not judged (true, null) leave it unchanged.
export function scoreFrom(done: number, n: number, bannedCount: number, resolved: boolean | null): number {
  const score = Math.max(0, Math.round(done * (100 / n)) - BANNED_PENALTY * bannedCount);
  return resolved === false ? Math.min(score, PASS_SCORE - 1) : score;
}

export function scoreAttempt(turns: Turn[], situation: Situation, resolved: boolean | null = null): Result {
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

  const score = scoreFrom(actions.filter((a) => a.done).length, n, banned.length, resolved);
  return { actions, banned, score, passed: score >= PASS_SCORE, ...(resolved === null ? {} : { resolved }) };
}
