import "server-only";
import { z } from "zod";
import { TYPE_LABELS, wordingFor } from "../../businessTypes";
import type { BusinessType, Draft, Lang, Text3 } from "../../types";

// Flow 1 extraction prompt, user message and response schema `situation_draft` (spec 5.3), the mapping from
// the snake_case output to the 2.5 types, the read-back texts (4.13 steps 4 and 5) and the Draft check used by
// POST /api/situations (arch AD-4).

export const EXTRACTION_SYSTEM = `You turn a hotel owner's spoken instructions into a training situation for front-desk staff at a small Indian hotel.
The owner speaks Hindi, Hinglish or English; the transcript may mix Devanagari and Roman script and may contain recognition errors.
Extract only what the owner said. Do not invent rules, times or facts.
- facts: things staff should know (for example the time the room is ready). Up to 5.
- actions: things staff must do or say. 1 to 6. Merge duplicates. If the owner gives more than 6, keep the 6 most important and keep the owner's order.
- banned: exact phrases staff must never say. 0 to 5.
For every action and banned phrase, give keyword lists that a simple matcher can find in a staff member's speech: common Roman spellings and Devanagari forms, including English words written in Devanagari (for example "sorry", "maaf kijiye", "सॉरी", "माफ़ कीजिए"). 3 to 15 keywords each, lower case, no punctuation.
Write every text in three versions: hi (Hindi, Devanagari), hinglish (Hinglish, Roman), hinglish_devanagari (the Hinglish text in Devanagari), en (simple English).
praise is a short phrase for doing the action well, like "Sorry achha bola". miss is a short phrase for not doing it, like "time nahi bataya". suggested_line is one line the staff member could say to the guest.
briefing: 2 or 3 short sentences that tell staff what the guest wants and the key fact, ending with "Taiyaar ho toh 'shuru karo' boliye." in hinglish and the matching sentence in the other versions.
If a previous draft and a correction are given, apply only the correction and list each change in "changes" as a short sentence in the three versions. Otherwise "changes" is empty.
If the transcript does not describe a guest situation, set "unclear" to true and return empty lists.
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.`;

// Business type in the owner flow and guest prompts (spec 5.1, AC-30; architecture R2-23.4). Hotel, or no
// business given, keeps the round-1 prompts; every other type gets the customer prompts with this rule line.
export type PromptBusiness = { type: BusinessType; customTypeName: string | null };

export const CUSTOMER_WORDING_RULE = `Wording: call the other person "customer" (Hindi ग्राहक) and the place "business" (Hindi बिज़नेस) in every text. Never use the words "guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट" or "होटल".`;

// The type label (English) or, for Custom, the name the owner typed.
export function businessTypeName(b: PromptBusiness): string {
  return b.type === "custom" && b.customTypeName ? b.customTypeName : TYPE_LABELS[b.type].en;
}

function customerExtractionSystem(typeName: string): string {
  return `You turn a business owner's spoken instructions into a training situation for customer-facing staff at a small Indian business. Business type: ${typeName}.
The owner speaks Hindi, Hinglish or English; the transcript may mix Devanagari and Roman script and may contain recognition errors.
Extract only what the owner said. Do not invent rules, times or facts.
- facts: things staff should know (for example the time an order is ready). Up to 5.
- actions: things staff must do or say. 1 to 6. Merge duplicates. If the owner gives more than 6, keep the 6 most important and keep the owner's order.
- banned: exact phrases staff must never say. 0 to 5.
For every action and banned phrase, give keyword lists that a simple matcher can find in a staff member's speech: common Roman spellings and Devanagari forms, including English words written in Devanagari (for example "sorry", "maaf kijiye", "सॉरी", "माफ़ कीजिए"). 3 to 15 keywords each, lower case, no punctuation.
Write every text in three versions: hi (Hindi, Devanagari), hinglish (Hinglish, Roman), hinglish_devanagari (the Hinglish text in Devanagari), en (simple English).
praise is a short phrase for doing the action well, like "Sorry achha bola". miss is a short phrase for not doing it, like "time nahi bataya". suggested_line is one line the staff member could say to the customer.
briefing: 2 or 3 short sentences that tell staff what the customer wants and the key fact, ending with "Taiyaar ho toh 'shuru karo' boliye." in hinglish and the matching sentence in the other versions.
If a previous draft and a correction are given, apply only the correction and list each change in "changes" as a short sentence in the three versions. Otherwise "changes" is empty.
If the transcript does not describe a customer situation, set "unclear" to true and return empty lists.
${CUSTOMER_WORDING_RULE}
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.`;
}

export const T3_DEF = {
  type: "object",
  additionalProperties: false,
  required: ["hi", "hinglish", "hinglish_devanagari", "en"],
  properties: {
    hi: { type: "string" },
    hinglish: { type: "string" },
    hinglish_devanagari: { type: "string" },
    en: { type: "string" },
  },
} as const;

const T3_REF = { $ref: "#/$defs/T3" } as const;

export const situationDraftSchema = {
  type: "object",
  additionalProperties: false,
  required: ["unclear", "title", "facts", "briefing", "actions", "banned", "changes"],
  properties: {
    unclear: { type: "boolean" },
    title: T3_REF,
    facts: { type: "array", maxItems: 5, items: T3_REF },
    briefing: T3_REF,
    actions: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "label", "keywords_roman", "keywords_devanagari", "suggested_line", "praise", "miss"],
        properties: {
          id: { type: "string", description: "snake_case, unique" },
          label: T3_REF,
          keywords_roman: { type: "array", items: { type: "string" } },
          keywords_devanagari: { type: "array", items: { type: "string" } },
          suggested_line: T3_REF,
          praise: T3_REF,
          miss: T3_REF,
        },
      },
    },
    banned: {
      type: "array",
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "phrase_roman", "phrase_devanagari", "keywords_roman", "keywords_devanagari", "suggested_line", "miss"],
        properties: {
          id: { type: "string" },
          phrase_roman: { type: "string" },
          phrase_devanagari: { type: "string" },
          keywords_roman: { type: "array", items: { type: "string" } },
          keywords_devanagari: { type: "array", items: { type: "string" } },
          suggested_line: T3_REF,
          miss: T3_REF,
        },
      },
    },
    changes: { type: "array", items: T3_REF },
  },
  $defs: { T3: T3_DEF },
} as const;

export function buildExtractionPrompt(input: {
  lang: Lang;
  transcript: string;
  previousDraft: Draft | null;
  correction: string | null;
  business?: PromptBusiness;
}): { system: string; user: string; schemaName: string; schema: object } {
  const user = `Owner language: ${input.lang}
Transcript: ${input.transcript}
Previous draft: ${input.previousDraft ? JSON.stringify(input.previousDraft) : "none"}
Correction: ${input.correction ?? "none"}`;
  const b = input.business;
  const system = b && wordingFor(b.type) === "customer" ? customerExtractionSystem(businessTypeName(b)) : EXTRACTION_SYSTEM;
  return { system, user, schemaName: "situation_draft", schema: situationDraftSchema };
}

// zod for the 2.5 shapes (requests) -------------------------------------------------------------------------

export const Text3Schema = z.object({ hi: z.string(), hinglish: z.string(), hinglishDeva: z.string(), en: z.string() });
const KeywordSetSchema = z.object({ roman: z.array(z.string()), deva: z.array(z.string()) });

const unique = (ids: string[]) => new Set(ids).size === ids.length;

// AD-4: facts 0 to 5, actions 1 to 6, banned 0 to 5, action ids and banned ids unique within the draft.
export const DraftSchema = z
  .object({
    title: Text3Schema,
    facts: z.array(Text3Schema).max(5),
    briefing: Text3Schema,
    actions: z
      .array(
        z.object({
          id: z.string().min(1),
          label: Text3Schema,
          keywords: KeywordSetSchema,
          suggestedLine: Text3Schema,
          praise: Text3Schema,
          miss: Text3Schema,
        }),
      )
      .min(1)
      .max(6),
    banned: z
      .array(
        z.object({
          id: z.string().min(1),
          phrase: z.object({ roman: z.string(), deva: z.string() }),
          keywords: KeywordSetSchema,
          suggestedLine: Text3Schema,
          miss: Text3Schema,
        }),
      )
      .max(5),
  })
  .refine((d) => unique(d.actions.map((a) => a.id)), "Action ids must be unique.")
  .refine((d) => unique(d.banned.map((b) => b.id)), "Banned ids must be unique.");

// zod for the LLM output (5.3 schema) -----------------------------------------------------------------------

const T3Out = z.object({ hi: z.string(), hinglish: z.string(), hinglish_devanagari: z.string(), en: z.string() });

// Actions are not limited here: the server trims them to 6 (5.3). An output that is not unclear must have at
// least one action, because a situation has 1 to 6 (2.5).
export const DraftOut = z
  .object({
    unclear: z.boolean(),
    title: T3Out,
    facts: z.array(T3Out).max(5),
    briefing: T3Out,
    actions: z.array(
      z.object({
        id: z.string().min(1),
        label: T3Out,
        keywords_roman: z.array(z.string()),
        keywords_devanagari: z.array(z.string()),
        suggested_line: T3Out,
        praise: T3Out,
        miss: T3Out,
      }),
    ),
    banned: z
      .array(
        z.object({
          id: z.string().min(1),
          phrase_roman: z.string(),
          phrase_devanagari: z.string(),
          keywords_roman: z.array(z.string()),
          keywords_devanagari: z.array(z.string()),
          suggested_line: T3Out,
          miss: T3Out,
        }),
      )
      .max(5),
    changes: z.array(T3Out),
  })
  .refine((d) => d.unclear || d.actions.length > 0, "An output that is not unclear needs an action.")
  .refine((d) => unique(d.actions.slice(0, 6).map((a) => a.id)), "Action ids must be unique.")
  .refine((d) => unique(d.banned.map((b) => b.id)), "Banned ids must be unique.");

type T3OutT = z.infer<typeof T3Out>;
const text3 = (t: T3OutT): Text3 => ({ hi: t.hi, hinglish: t.hinglish, hinglishDeva: t.hinglish_devanagari, en: t.en });

// Maps snake_case to the 2.5 types and trims actions to 6 (5.3).
export function toDraft(out: z.infer<typeof DraftOut>): { draft: Draft; changes: Text3[]; unclear: boolean } {
  const draft: Draft = {
    title: text3(out.title),
    facts: out.facts.map(text3),
    briefing: text3(out.briefing),
    actions: out.actions.slice(0, 6).map((a) => ({
      id: a.id,
      label: text3(a.label),
      keywords: { roman: a.keywords_roman, deva: a.keywords_devanagari },
      suggestedLine: text3(a.suggested_line),
      praise: text3(a.praise),
      miss: text3(a.miss),
    })),
    banned: out.banned.map((b) => ({
      id: b.id,
      phrase: { roman: b.phrase_roman, deva: b.phrase_devanagari },
      keywords: { roman: b.keywords_roman, deva: b.keywords_devanagari },
      suggestedLine: text3(b.suggested_line),
      miss: text3(b.miss),
    })),
  };
  return { draft, changes: out.changes.map(text3), unclear: out.unclear };
}

// Read-backs (4.13) ------------------------------------------------------------------------------------------

// `text` is shown and spoken by an English voice; `tts` is spoken by a Hindi voice (Devanagari for Hinglish).
export type ReadBack = { text: string; tts: string };

// 4.13 step 4: action labels, then the banned phrases, then the question.
export function fullReadBack(draft: Draft, lang: Lang): ReadBack {
  const labels = (k: keyof Text3) => draft.actions.map((a) => a.label[k]).join(", ");
  const roman = draft.banned.map((b) => b.phrase.roman).join("', '");
  const deva = draft.banned.map((b) => b.phrase.deva).join("', '");
  const has = draft.banned.length > 0;
  if (lang === "hinglish") {
    return {
      text: has ? `${labels("hinglish")}, '${roman}' nahi bolna. Sahi hai?` : `${labels("hinglish")}. Sahi hai?`,
      tts: has ? `${labels("hinglishDeva")}, '${deva}' नहीं बोलना। सही है?` : `${labels("hinglishDeva")}। सही है?`,
    };
  }
  if (lang === "hi") {
    const text = has ? `${labels("hi")}, '${deva}' नहीं बोलना। सही है?` : `${labels("hi")}। सही है?`;
    return { text, tts: text };
  }
  const text = has ? `${labels("en")}, never say '${roman}'. Is that right?` : `${labels("en")}. Is that right?`;
  return { text, tts: text };
}

// 4.13 step 5: only the changes after a correction.
export function changesReadBack(changes: Text3[], lang: Lang): ReadBack {
  const join = (k: keyof Text3) => changes.map((c) => c[k]).join("; ");
  if (lang === "hinglish") return { text: `Badlaav: ${join("hinglish")}. Sahi hai?`, tts: `बदलाव: ${join("hinglishDeva")}। सही है?` };
  if (lang === "hi") {
    const text = `बदलाव: ${join("hi")}। सही है?`;
    return { text, tts: text };
  }
  const text = `Change: ${join("en")}. Is that right?`;
  return { text, tts: text };
}
