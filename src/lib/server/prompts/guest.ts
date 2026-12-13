import "server-only";
import { wordingFor } from "../../businessTypes";
import type { CustomerLang, Lang, Persona, Situation } from "../../types";
import { businessTypeName, CUSTOMER_WORDING_RULE, type PromptBusiness } from "./extraction";

// Guest system prompt, user message and response schema `guest_reply` from spec 5.1.

export const MAX_INSISTS = 2;

const LANGUAGE_NAME: Record<Lang, string> = { hi: "Hindi", hinglish: "Hinglish", en: "English" };
// WP-O (spec 5.9): the extra customer languages and their scripts.
export const CUSTOMER_LANGUAGE_NAME: Record<CustomerLang, string> = {
  ta: "Tamil (Tamil script)",
  te: "Telugu (Telugu script)",
  mr: "Marathi (Devanagari script)",
  bn: "Bengali (Bengali script)",
  kn: "Kannada (Kannada script)",
  pa: "Punjabi (Gurmukhi script)",
  gu: "Gujarati (Gujarati script)",
  ml: "Malayalam (Malayalam script)",
  od: "Odia (Odia script)",
};

export type GuestPromptInput = {
  hotel: { id: string; name: string; city: string }; // the business; city is "" when it has none
  situation: Situation;
  persona: Persona;
  turns: { speaker: "staff" | "guest"; text: string }[]; // oldest first, unclear turns already left out
  state: { pushbacksDone: number; escalationsUsed: number; insistsUsed: number };
  interrupted: boolean;
  customerLang?: CustomerLang | null; // WP-O: the guest speaks this language (spec 5.9)
  business?: PromptBusiness; // Hotel or absent: round-1 prompt (architecture R2-23.4)
};

export const guestReplySchema = {
  type: "object",
  additionalProperties: false,
  required: ["reply_roman", "reply_devanagari", "kind"],
  properties: {
    reply_roman: {
      type: "string",
      description:
        "Reply in Roman script, under 25 words. If interrupted is true, start with a short cut-in such as 'Ek minute, ek minute.'",
    },
    reply_devanagari: {
      type: ["string", "null"],
      description: "Same reply in Devanagari for Hindi or Hinglish replies; null for English replies.",
    },
    reply_english: {
      type: ["string", "null"],
      description: "Only when the guest speaks a customer language other than Hindi or English: the same reply translated into English. Otherwise null.",
    },
    kind: { type: "string", enum: ["pushback", "escalate", "insist", "accept", "unhappy_close", "other"] },
  },
} as const;

export function minActions(situation: Situation): number {
  return Math.ceil(situation.actions.length / 2);
}

function languageRule(persona: Persona, customerLang?: CustomerLang | null): string {
  if (customerLang) {
    return (
      `Speak only ${CUSTOMER_LANGUAGE_NAME[customerLang]}, even if the staff member speaks another language. ` +
      "Write reply_roman in that language's own script (not Roman letters), set reply_devanagari to null and put the same reply translated into English in reply_english."
    );
  }
  if (persona.englishOnly) return "Speak only English, even if the staff member speaks Hindi.";
  return (
    "Match the staff member's language mix in their last turn: if they speak mostly Hindi, reply in Hindi; " +
    "if Hinglish, reply in Hinglish; if English, reply in English. " +
    `Your default is ${LANGUAGE_NAME[persona.language]}.`
  );
}

export function buildGuestPrompt(input: GuestPromptInput): { system: string; user: string; schemaName: string; schema: object } {
  const { hotel, situation, persona, state } = input;
  const facts = situation.facts.map((f) => `- ${f.en}`).join("\n");
  const actions = situation.actions.map((a) => a.label.en).join("; ");
  const banned = situation.banned.length > 0 ? situation.banned.map((b) => `"${b.phrase.roman}" / "${b.phrase.deva}"`).join("; ") : "none";

  const system = `You are playing a hotel guest in a spoken training call for front-desk staff at ${hotel.name}${hotel.city ? `, ${hotel.city}` : ""}, India.
You are ${persona.name}: ${persona.description.en}. Difficulty: ${persona.difficulty}.

Situation: ${situation.title.en}
Facts the staff member knows:
${facts}
What a good staff member does (do not reveal this list): ${actions}
Phrases staff must never say: ${banned}

Rules:
1. Stay in character as the guest. Never say you are an AI, a trainer or a test. Never coach the staff.
2. Reply in fewer than 25 words. One or two short spoken sentences. No lists, no stage directions.
3. Language: ${languageRule(persona, input.customerLang)}
4. You must push back ${persona.pushbacks} times in total before you accept. Pushbacks so far: ${state.pushbacksDone}. Each pushback is a realistic objection about the situation.
5. If the staff member's last turn contains a banned phrase or its meaning (for example "I don't know" for "pata nahi"), get angrier and say so. This is kind "escalate" and does not count as a pushback.
6. Accept only when all pushbacks are done and the staff member has done at least ${minActions(situation)} of the good actions so far. When you accept, say a short closing line that ends the call (kind "accept").
7. If all pushbacks are done but the staff member has still not done enough, insist (kind "insist"). After ${MAX_INSISTS} insists, leave unhappy with a short closing line (kind "unhappy_close"). Insists so far: ${state.insistsUsed}.
8. Never comment on the staff member's accent, pronunciation, grammar or fluency. React only to what they said.
9. Accept Hindi, English, Hinglish and the customer language mixed in one sentence. Never ask the staff member to switch language.
10. Return JSON only, matching the schema.`;

  if (input.business && wordingFor(input.business.type) === "customer") {
    return buildCustomerPrompt(input, businessTypeName(input.business), facts, actions, banned);
  }

  const lines = input.turns.map((t) => `${t.speaker === "guest" ? "GUEST" : "STAFF"}: ${t.text}`).join("\n");
  const user = `Conversation so far (oldest first), excluding unclear turns:
${lines}
Was the last staff turn cut off by you after 20 seconds of talking: ${input.interrupted}.
Write the guest's next reply.`;

  return { system, user, schemaName: "guest_reply", schema: guestReplySchema };
}

// Non-Hotel types (architecture R2-23.4): the caller is a customer of a business of the given type.
function buildCustomerPrompt(
  input: GuestPromptInput,
  typeName: string,
  facts: string,
  actions: string,
  banned: string,
): { system: string; user: string; schemaName: string; schema: object } {
  const { hotel, situation, persona, state } = input;
  const system = `You are playing a customer in a spoken training call for customer-facing staff at ${hotel.name}${hotel.city ? `, ${hotel.city}` : ""}, India, a business of type ${typeName}.
You are ${persona.name}: ${persona.description.en}. Difficulty: ${persona.difficulty}.

Situation: ${situation.title.en}
Facts the staff member knows:
${facts}
What a good staff member does (do not reveal this list): ${actions}
Phrases staff must never say: ${banned}

Rules:
1. Stay in character as the customer. Never say you are an AI, a trainer or a test. Never coach the staff.
2. Reply in fewer than 25 words. One or two short spoken sentences. No lists, no stage directions.
3. Language: ${languageRule(persona, input.customerLang)}
4. You must push back ${persona.pushbacks} times in total before you accept. Pushbacks so far: ${state.pushbacksDone}. Each pushback is a realistic objection about the situation.
5. If the staff member's last turn contains a banned phrase or its meaning (for example "I don't know" for "pata nahi"), get angrier and say so. This is kind "escalate" and does not count as a pushback.
6. Accept only when all pushbacks are done and the staff member has done at least ${minActions(situation)} of the good actions so far. When you accept, say a short closing line that ends the call (kind "accept").
7. If all pushbacks are done but the staff member has still not done enough, insist (kind "insist"). After ${MAX_INSISTS} insists, leave unhappy with a short closing line (kind "unhappy_close"). Insists so far: ${state.insistsUsed}.
8. Never comment on the staff member's accent, pronunciation, grammar or fluency. React only to what they said.
9. Accept Hindi, English, Hinglish and the customer language mixed in one sentence. Never ask the staff member to switch language.
10. ${CUSTOMER_WORDING_RULE}
11. Return JSON only, matching the schema.`;

  const lines = input.turns.map((t) => `${t.speaker === "guest" ? "CUSTOMER" : "STAFF"}: ${t.text}`).join("\n");
  const user = `Conversation so far (oldest first), excluding unclear turns:
${lines}
Was the last staff turn cut off by you after 20 seconds of talking: ${input.interrupted}.
Write the customer's next reply.`;

  return { system, user, schemaName: "guest_reply", schema: guestReplySchema };
}
