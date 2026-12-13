import { describe, expect, it } from "vitest";
import { scoreAttempt } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import type { Turn } from "../src/lib/types";

// AC-34 (vectors in 4.11) and the unit part of AC-54 (score unchanged by an interruption, D-45).
// Round 2 AC-31: pass mark 60 (spec 5.1), so 75 and 70 now pass.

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
    { done: all.slice(0, 3), hits: 0, score: 75, passed: true },
    { done: all, hits: 1, score: 85, passed: true },
    { done: all, hits: 2, score: 70, passed: true },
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

  // AC-31: 59 fails and 60 passes. A situation with n actions, each found by its own keyword.
  function nActions(count: number): typeof situation {
    const actions = Array.from({ length: count }, (_, i) => ({
      ...situation.actions[0],
      id: `a${i}`,
      keywords: { roman: [`kw${i}`], deva: [] },
    }));
    return { ...situation, actions, banned: [] };
  }

  it("60 passes (3 of 5 actions)", () => {
    n = 0;
    const r = scoreAttempt([staff("kw0 kw1 kw2")], nActions(5));
    expect(r.score).toBe(60);
    expect(r.passed).toBe(true);
  });

  it("59 fails (10 of 17 actions)", () => {
    n = 0;
    const said = Array.from({ length: 10 }, (_, i) => `kw${i}`).join(" ");
    const r = scoreAttempt([staff(said)], nActions(17));
    expect(r.score).toBe(59);
    expect(r.passed).toBe(false);
  });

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

// AC-57 (spec-clarifications 11.7): scoring vectors for the six additional seed situations.
describe("AC-57 scoring vectors (spec-clarifications 11.7)", () => {
  const vectors: { situation: string; turns: string[]; done: number; hits: number; score: number; passed: boolean }[] = [
    {
      situation: "sit-noise-complaint",
      turns: [
        "Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon",
        "Aap chahein toh room 108 mein shift kar dete hain",
        "मैं दस मिनट में आपको कॉल करके बताता हूँ",
      ],
      done: 4, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-noise-complaint",
      turns: ["Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon", "माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए"],
      done: 2, hits: 1, score: 35, passed: false,
    },
    {
      situation: "sit-room-not-as-booked",
      turns: ["Sorry sir, main abhi aapki booking check kar leta hoon", "Aapka AC deluxe room 305 aadhe ghante mein ready ho jayega"],
      done: 4, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-room-not-as-booked",
      turns: ["I am sorry. Your deluxe room will be ready in 30 minutes.", "हमारी गलती नहीं है, वेबसाइट ने गलत दिखाया"],
      done: 3, hits: 1, score: 60, passed: true,
    },
    {
      situation: "sit-billing-dispute",
      turns: ["Sorry sir, main abhi restaurant register check karta hoon", "Agar breakfast nahi hua toh 400 rupaye bill se hata dunga"],
      done: 3, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-billing-dispute",
      turns: ["I am sorry, let me check the records and remove the charge.", "Aapko pay karna padega, sorry"],
      done: 3, hits: 1, score: 85, passed: true,
    },
    {
      situation: "sit-billing-dispute",
      turns: ["मैं रजिस्टर देखता हूँ, गलत हुआ तो चार्ज हटा देंगे"],
      done: 2, hits: 0, score: 67, passed: true,
    },
    {
      situation: "sit-late-no-booking",
      turns: [
        "Sorry sir, apna booking ID ya confirmation message dikhaiye",
        "Chinta mat kijiye, aaj raat ke liye ek room khaali hai",
        "Check-in ke liye Aadhaar ya koi photo ID dijiye",
      ],
      done: 4, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-late-no-booking",
      turns: ["I am sorry. Could you show me your booking ID? One room is available for tonight."],
      done: 3, hits: 0, score: 75, passed: true,
    },
    {
      situation: "sit-late-no-booking",
      turns: ["Booking nahi hai, kahin aur dekh lijiye"],
      done: 0, hits: 1, score: 0, passed: false,
    },
    {
      situation: "sit-refund-after-cancel",
      turns: ["I am sorry. It takes 5 to 7 working days. I will share the UTR number."],
      done: 3, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-refund-after-cancel",
      turns: [
        "Sorry sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain",
        "Yeh bank se poochiye, hamara kaam nahi",
      ],
      done: 2, hits: 1, score: 52, passed: false,
    },
    {
      situation: "sit-refund-after-cancel",
      turns: ["Main aapko reference number abhi WhatsApp kar deta hoon"],
      done: 1, hits: 0, score: 33, passed: false,
    },
    {
      situation: "sit-walkin-full",
      turns: [
        "Sorry sir, aaj raat saare room full hain",
        "5 minute door ek achha guesthouse hai, main unhe call karke room confirm karta hoon",
        "कल के लिए हमारे पास कमरा है",
      ],
      done: 4, hits: 0, score: 100, passed: true,
    },
    {
      situation: "sit-walkin-full",
      turns: ["I am sorry, we are full. There is a guesthouse nearby, I will call them for you."],
      done: 3, hits: 0, score: 75, passed: true,
    },
    {
      situation: "sit-walkin-full",
      turns: ["Sorry, nothing we can do. Try tomorrow."],
      done: 2, hits: 1, score: 35, passed: false,
    },
  ];
  for (const v of vectors) {
    it(`${v.situation}: ${v.done} done, ${v.hits} banned -> ${v.score}`, () => {
      const s = seedDb.situations.find((x) => x.id === v.situation);
      expect(s).toBeDefined();
      n = 0;
      const r = scoreAttempt(v.turns.map((t) => staff(t)), s!);
      expect(r.score).toBe(v.score);
      expect(r.passed).toBe(v.passed);
      expect(r.actions.filter((a) => a.done).length).toBe(v.done);
      expect(r.banned.length).toBe(v.hits);
    });
  }
});

describe("outcome scoring (spec OQ-63)", () => {
  const all = ["apologise", "offer_tea", "keep_luggage", "exact_time"];
  it("all four actions with the guest not helped is capped at 59 and does not pass", () => {
    const r = scoreAttempt(turnsFor(all, 0), situation, false);
    expect(r.score).toBe(59);
    expect(r.passed).toBe(false);
    expect(r.resolved).toBe(false);
  });
  it("a lower action score is not raised by the cap", () => {
    const r = scoreAttempt(turnsFor(["apologise"], 0), situation, false);
    expect(r.score).toBe(25);
  });
  it("all four actions with the guest helped scores 100", () => {
    const r = scoreAttempt(turnsFor(all, 0), situation, true);
    expect(r.score).toBe(100);
    expect(r.passed).toBe(true);
  });
  it("without a judgement the score is the old action score", () => {
    const r = scoreAttempt(turnsFor(all, 0), situation);
    expect(r.score).toBe(100);
    expect("resolved" in r).toBe(false);
  });
  it("feedback names the unsolved problem instead of saying everything was done", async () => {
    const { buildFeedback } = await import("../src/lib/feedback/build");
    const r = scoreAttempt(turnsFor(all, 0), situation, false);
    const text = buildFeedback(r, situation, "en").text;
    expect(text).toContain("the guest's problem was not solved");
    expect(text).not.toContain("You did everything");
  });
});
