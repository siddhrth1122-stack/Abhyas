import { describe, expect, it } from "vitest";
import { scoreAttempt } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import type { Turn } from "../src/lib/types";

// AC-34 (vectors in 4.11) and the unit part of AC-54 (score unchanged by an interruption, D-45).

const situation = seedDb.situations[0];

let n = 0;
function staff(text: string, status: Turn["status"] = "ok"): Turn {
  n += 1;
  return {
    id: `t${n}`, speaker: "staff", text, textDeva: null, status, kind: "staff", atMs: 0, durationMs: 1000,
    confidence: null, sttSource: "browser", replySource: null, ttsSource: null,
  };
}

const ACTION_TEXT: Record<string, string> = {
  apologise: "Sorry sir",
  offer_tea: "Chai lijiye",
  keep_luggage: "Saamaan hum rakh lete hain",
  exact_time: "Room 2 baje tak ready hoga",
};

function turnsFor(done: string[], hits: number): Turn[] {
  n = 0;
  const turns = done.map((id) => staff(ACTION_TEXT[id]));
  for (let i = 0; i < hits; i++) turns.push(staff("Pata nahi"));
  return turns;
}

const all = ["apologise", "offer_tea", "keep_luggage", "exact_time"];

describe("scoring vectors (4.11, AC-34)", () => {
  const vectors: { done: string[]; hits: number; score: number; passed: boolean }[] = [
    { done: all, hits: 0, score: 100, passed: true },
    { done: all.slice(0, 3), hits: 0, score: 75, passed: false },
    { done: all, hits: 1, score: 85, passed: true },
    { done: all, hits: 2, score: 70, passed: false },
    { done: [], hits: 2, score: 0, passed: false },
    { done: all.slice(0, 2), hits: 0, score: 50, passed: false },
  ];
  for (const v of vectors) {
    it(`${v.done.length} done, ${v.hits} banned -> ${v.score}`, () => {
      const r = scoreAttempt(turnsFor(v.done, v.hits), situation);
      expect(r.score).toBe(v.score);
      expect(r.passed).toBe(v.passed);
      expect(r.actions.filter((a) => a.done).length).toBe(v.done.length);
      expect(r.banned.length).toBe(v.hits);
    });
  }

  it("result.actions has one entry per action in situation order, with the first counted turn", () => {
    n = 0;
    const turns = [staff("Chai lijiye"), staff("Sorry, chai aur lijiye")];
    const r = scoreAttempt(turns, situation);
    expect(r.actions.map((a) => a.actionId)).toEqual(all);
    expect(r.actions[1]).toEqual({ actionId: "offer_tea", done: true, turnId: "t1", line: "Chai lijiye" });
    expect(r.actions[0].turnId).toBe("t2");
    expect(r.actions[2]).toEqual({ actionId: "keep_luggage", done: false, turnId: null, line: null });
  });

  it("the same phrase twice in one turn is one hit; unclear and guest turns never count", () => {
    n = 0;
    const turns = [staff("pata nahi, pata nahi"), staff("Sorry, chai, saamaan, 2 baje", "unclear")];
    turns.push({ ...staff("Pata nahi matlab?"), speaker: "guest", kind: "escalation" });
    const r = scoreAttempt(turns, situation);
    expect(r.banned).toEqual([{ bannedId: "pata_nahi", turnId: "t1", line: "pata nahi, pata nahi" }]);
    expect(r.actions.every((a) => !a.done)).toBe(true);
    expect(r.score).toBe(0);
  });

  it("no counted turns gives 0 and not passed", () => {
    n = 0;
    expect(scoreAttempt([staff("Sorry sir", "unclear")], situation)).toMatchObject({ score: 0, passed: false });
    expect(scoreAttempt([], situation)).toMatchObject({ score: 0, passed: false });
  });
});

describe("AC-54 interruption is not scored", () => {
  it("score is the same with and without the interruption", () => {
    const texts = ["Sorry sir", "Room 2 baje tak ready hoga", "Pata nahi"];
    n = 0;
    const plain = texts.map((t) => staff(t));
    n = 0;
    const interrupted = texts.map((t, i) => staff(t, i === 0 ? "interrupted" : "ok"));
    const a = scoreAttempt(plain, situation);
    const b = scoreAttempt(interrupted, situation);
    expect(b.score).toBe(a.score);
    expect(b.passed).toBe(a.passed);
    expect(b.actions).toEqual(a.actions);
  });
});
