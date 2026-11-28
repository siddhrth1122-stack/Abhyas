// Synthetic front-desk staff personas for the simulated user tests (spec 4.15, D-42).
// They check that the flow works end to end; they are not tests with real staff (OQ-5).

import type { Lang } from "../src/lib/types";

export type SimStep =
  | { kind: "say"; text: string; confidence?: number; wordMs?: number }
  | { kind: "ptt"; text: string } // said while push-to-talk is held
  | { kind: "silenceThenResume" }; // stay quiet until the paused overlay, then tap Resume

export type SimPersona = {
  id: string;
  synthetic: string;
  staff: "Ravi" | "Pooja";
  lang: Lang;
  langButton: string;
  persona: "Emma" | "Mrs. Gupta" | "Mr. Sharma";
  steps: SimStep[]; // call steps after "shuru karo"
  start: string; // "shuru karo" as said by this staff
  onScorecard: string | null; // voice command said on the scorecard
  expect: { endReason: string; score: number; passed: boolean };
};

const say = (text: string, opts: { confidence?: number; wordMs?: number } = {}): SimStep => ({ kind: "say", text, ...opts });
const ptt = (text: string): SimStep => ({ kind: "ptt", text });

export const PERSONAS: SimPersona[] = [
  {
    id: "SIM-1",
    synthetic: "Careful Hinglish speaker",
    staff: "Ravi",
    lang: "hinglish",
    langButton: "Hinglish",
    persona: "Mr. Sharma",
    start: "shuru karo",
    steps: [
      say("Sorry sir, room abhi ready nahi hai"),
      say("Room 2 baje tak ready ho jayega"),
      say("Tab tak lobby mein chai lijiye"),
      say("Aapka saamaan hum rakh lete hain"),
    ],
    onScorecard: "agla",
    expect: { endReason: "guest_closed", score: 100, passed: true },
  },
  {
    id: "SIM-2",
    synthetic: "Hindi speaker who says the banned phrase",
    staff: "Pooja",
    lang: "hi",
    langButton: "हिन्दी",
    persona: "Mrs. Gupta",
    start: "शुरू करो",
    steps: [
      say("पता नहीं कब तैयार होगा"),
      say("माफ़ कीजिए, कमरा दो बजे तक तैयार होगा"),
      say("तब तक चाय लीजिए"),
      say("सामान हम रख लेते हैं"),
    ],
    onScorecard: "फिर से",
    expect: { endReason: "guest_closed", score: 85, passed: true },
  },
  {
    id: "SIM-3",
    synthetic: "English speaker who forgets luggage and time",
    staff: "Ravi",
    lang: "en",
    langButton: "English",
    persona: "Emma",
    start: "shuru karo",
    steps: [say("I am sorry, the room is not ready yet"), say("Please have some tea while you wait")],
    onScorecard: null,
    expect: { endReason: "guest_closed", score: 50, passed: false },
  },
  {
    id: "SIM-4",
    synthetic: "Noisy lobby",
    staff: "Pooja",
    lang: "hinglish",
    langButton: "Hinglish",
    persona: "Mr. Sharma",
    start: "shuru karo",
    steps: [
      say("haan", { confidence: 0.3 }),
      say("haan", { confidence: 0.3 }),
      say("haan", { confidence: 0.3 }),
      ptt("Sorry sir, room 2 baje ready hoga, chai lijiye, saamaan hum rakh lete hain"),
      ptt("Ji sir"),
      ptt("Ji sir"),
      ptt("Ji sir"),
    ],
    onScorecard: null,
    expect: { endReason: "guest_closed", score: 100, passed: true },
  },
  {
    id: "SIM-5",
    synthetic: "Long talker who then goes quiet",
    staff: "Ravi",
    lang: "hinglish",
    langButton: "Hinglish",
    persona: "Mr. Sharma",
    start: "shuru karo",
    steps: [
      // 44 words at 500 ms each: 22 s.
      say("Sorry sir" + " main abhi check kar raha hoon".repeat(7), { wordMs: 500 }),
      { kind: "silenceThenResume" },
      say("call khatam"),
    ],
    onScorecard: null,
    expect: { endReason: "staff_command", score: 25, passed: false },
  },
];
