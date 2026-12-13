import "server-only";
import type { CustomerLang, Lang, Situation, Turn } from "../../types";
import type { Wording } from "../../businessTypes";
import { CUSTOMER_WORDING_RULE } from "./extraction";
import { CUSTOMER_LANGUAGE_NAME } from "./guest";

// Scoring prompt, user message and response schema `call_score` from spec 5.2.

const FEEDBACK_LANGUAGE_RULE: Record<Lang, string> = {
  hinglish: "Hinglish in Roman script, and give a Devanagari transliteration in the *_devanagari fields",
  hi: "Hindi in Devanagari script, and repeat the same text in the *_devanagari fields",
  en: "simple English, and set the *_devanagari fields to null",
};

const nullableString = { type: ["string", "null"] } as const;

export const callScoreSchema = {
  type: "object",
  additionalProperties: false,
  required: ["guest_resolved", "attitude", "actions", "banned", "feedback"],
  properties: {
    guest_resolved: { type: "boolean" },
    attitude: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["turn_id", "evidence", "reason"],
        properties: { turn_id: { type: "string" }, evidence: { type: "string" }, reason: { type: "string" } },
      },
    },
    actions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "done", "turn_id", "evidence"],
        properties: {
          id: { type: "string" },
          done: { type: "boolean" },
          turn_id: nullableString,
          evidence: nullableString,
        },
      },
    },
    banned: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "turn_id", "evidence"],
        properties: {
          id: { type: "string" },
          turn_id: { type: "string" },
          evidence: { type: "string" },
        },
      },
    },
    feedback: {
      type: "object",
      additionalProperties: false,
      required: ["well_done", "biggest_miss", "better_line", "well_done_devanagari", "biggest_miss_devanagari", "better_line_devanagari"],
      properties: {
        well_done: { type: "string" },
        biggest_miss: { type: "string" },
        better_line: { type: "string" },
        well_done_devanagari: nullableString,
        biggest_miss_devanagari: nullableString,
        better_line_devanagari: nullableString,
      },
    },
  },
} as const;

// `counted` = the counted staff turns (4.11): only these are sent.
export function buildScoringPrompt(input: { situation: Situation; lang: Lang; counted: Turn[]; customerLang?: CustomerLang | null; wording?: Wording; conversation?: Turn[]; guestGender?: "male" | "female" | null }): {
  system: string;
  user: string;
  schemaName: string;
  schema: object;
} {
  const { situation } = input;
  // WP-O (spec 5.9): feedback in the customer language, in its own script; the *_devanagari fields are null.
  const feedbackRule = input.customerLang
    ? `${CUSTOMER_LANGUAGE_NAME[input.customerLang]}, and set the *_devanagari fields to null`
    : FEEDBACK_LANGUAGE_RULE[input.lang];
  const staffLanguageLine = input.customerLang
    ? `\nThe staff member speaks ${CUSTOMER_LANGUAGE_NAME[input.customerLang]} in this call: judge meaning in that language, and treat a banned phrase in that language the same way.`
    : "";
  const system = `You score a spoken training call between a hotel front-desk staff member and a guest.
Judge only whether the staff member did each required action and whether they used a banned phrase, based on what they said.
Accept Hindi, English, Hinglish and Devanagari or Roman script. Judge meaning, not exact words: "maaf kijiye" and "sorry" are both an apology.${staffLanguageLine}
A banned phrase counts if the staff member said it or a direct equivalent in another language (for example "I don't know" for "pata nahi").
Also set guest_resolved: true only if the guest's own last replies show that the guest accepted a solution or is satisfied. Set it false if the guest is still unhappy or unconvinced, refused, left unhappy, or the call ended with no solution. Judge this only from what the guest said.
Also list in attitude every staff line that is rude, dismissive, curt, refuses to help, blames the guest, or is chat unrelated to the guest's problem (for example sports or gossip). Use the exact words as evidence and a short reason. A polite line that gives a limit or says no with a reason is not an attitude problem. If there is none, attitude is an empty array.
${input.guestGender === "female" ? "The guest is a woman: address her as Madam, never Sir, in better_line.\n" : input.guestGender === "male" ? "The guest is a man: address him as Sir in better_line.\n" : ""}Never comment on or score accent, pronunciation, grammar or fluency.
Evidence must be copied exactly from the staff turn text.
Write the feedback fields in ${feedbackRule}. Each feedback field is short: well_done under 8 words, biggest_miss under 12 words, better_line under 20 words and is a line the staff member could say to this guest.
If there is no miss, biggest_miss and better_line are empty strings. If guest_resolved is false and no other miss is bigger, biggest_miss says that the guest's problem was not solved, and better_line is a line toward a solution that uses only the situation facts.
Use only the situation facts given below for any time, price, rule or policy in better_line. Never invent one.
${input.wording === "customer" ? `${CUSTOMER_WORDING_RULE}\n` : ""}Return JSON only, matching the schema.`;

  const actions = situation.actions.map((a) => `- id: ${a.id}: ${a.label.en}`).join("\n");
  const banned = situation.banned.map((b) => `- id: ${b.id}: ${b.phrase.roman} / ${b.phrase.deva}`).join("\n");
  const facts = situation.facts.map((f) => `- ${f.en}`).join("\n");
  const turns = input.counted.map((t) => `- turn_id: ${t.id}: ${t.text}`).join("\n");
  const countedIds = new Set(input.counted.map((t) => t.id));
  // OQ-63: the call in order, the counted staff turns plus the guest's replies, so the guest's outcome can be judged.
  const conversation = (input.conversation ?? [])
    .filter((t) => (t.speaker === "staff" ? countedIds.has(t.id) : t.text.trim() !== ""))
    .map((t) => (t.speaker === "staff" ? `- staff (${t.id}): ${t.text}` : `- guest: ${t.text}`))
    .join("\n");
  const user = `Situation: ${situation.title.en}
Required actions:
${actions}
Banned phrases:
${banned}
Situation facts:
${facts}
Staff turns (only these count):
${turns}${conversation ? `\nThe call in order (to judge guest_resolved):\n${conversation}` : ""}`;

  return { system, user, schemaName: "call_score", schema: callScoreSchema };
}
