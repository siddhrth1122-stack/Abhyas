import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Difficulty, Draft, Persona, PersonaDraft } from "../../types";
import { wordingFor } from "../../businessTypes";
import { businessTypeName, CUSTOMER_WORDING_RULE, type PromptBusiness, T3_DEF, Text3Schema } from "./extraction";

// Flow 1 persona generation prompt, user message and response schema `personas` (spec 5.4), the server checks
// and the fields the server fills when personas are kept (2.9 PersonaDraft, 4.2 generated persona voices).

export const PERSONAS_SYSTEM = `Create three guest personas for a spoken front-desk training call at a small Indian hotel, one Easy, one Medium and one Hard, for the situation below.
Easy: polite, accepts after 1 objection. Medium: stressed, accepts after 2. Hard: impatient, accepts after 3.
Use realistic Indian or foreign guest names with a title where natural (for example "Mr. Verma", "Mrs. Khan", "John"). Vary gender and language: at least one speaks Hindi or Hinglish, and at most one is English only.
The opening line is what the guest says first, under 25 words, in the guest's language, in Roman script plus Devanagari (Devanagari null for English).
Descriptions are under 8 words in three versions.
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.`;

// Non-Hotel types (spec 5.1, AC-30; architecture R2-23.4).
function customerPersonasSystem(typeName: string): string {
  return `Create three customer personas for a spoken training call for customer-facing staff at a small Indian business (business type: ${typeName}), one Easy, one Medium and one Hard, for the situation below.
Easy: polite, accepts after 1 objection. Medium: stressed, accepts after 2. Hard: impatient, accepts after 3.
Use realistic Indian or foreign customer names with a title where natural (for example "Mr. Verma", "Mrs. Khan", "John"). Vary gender and language: at least one speaks Hindi or Hinglish, and at most one is English only.
The opening line is what the customer says first, under 25 words, in the customer's language, in Roman script plus Devanagari (Devanagari null for English).
Descriptions are under 8 words in three versions.
${CUSTOMER_WORDING_RULE}
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.`;
}

export const personasSchema = {
  type: "object",
  additionalProperties: false,
  required: ["personas"],
  properties: {
    personas: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "difficulty", "language", "english_only", "gender", "description", "opening_roman", "opening_devanagari"],
        properties: {
          name: { type: "string" },
          difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
          language: { type: "string", enum: ["hi", "hinglish", "en"] },
          english_only: { type: "boolean" },
          gender: { type: "string", enum: ["male", "female"] },
          description: { $ref: "#/$defs/T3" },
          opening_roman: { type: "string" },
          opening_devanagari: { type: ["string", "null"] },
        },
      },
    },
  },
  $defs: { T3: T3_DEF },
} as const;

// User message: the draft's title, facts and action labels in English (5.4).
export function buildPersonasPrompt(
  draft: Draft,
  business?: PromptBusiness,
): { system: string; user: string; schemaName: string; schema: object } {
  const facts = draft.facts.length > 0 ? draft.facts.map((f) => `- ${f.en}`).join("\n") : "- none";
  const actions = draft.actions.map((a) => `- ${a.label.en}`).join("\n");
  const user = `Situation: ${draft.title.en}
Facts:
${facts}
Staff must:
${actions}`;
  const system = business && wordingFor(business.type) === "customer" ? customerPersonasSystem(businessTypeName(business)) : PERSONAS_SYSTEM;
  return { system, user, schemaName: "personas", schema: personasSchema };
}

export const ORDER: Difficulty[] = ["easy", "medium", "hard"];
export const MAX_OPENING_WORDS = 25; // the opening must have fewer than 25 words

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const T3Out = z.object({ hi: z.string(), hinglish: z.string(), hinglish_devanagari: z.string(), en: z.string() });

// Server checks (5.4): exactly one persona per difficulty, opening under 25 words.
export const PersonasOut = z
  .object({
    personas: z
      .array(
        z.object({
          name: z.string().min(1),
          difficulty: z.enum(["easy", "medium", "hard"]),
          language: z.enum(["hi", "hinglish", "en"]),
          english_only: z.boolean(),
          gender: z.enum(["male", "female"]),
          description: T3Out,
          opening_roman: z.string().min(1),
          opening_devanagari: z.string().nullable(),
        }),
      )
      .length(3),
  })
  .refine((o) => ORDER.every((d) => o.personas.filter((p) => p.difficulty === d).length === 1), "One persona per difficulty.")
  .refine((o) => o.personas.every((p) => words(p.opening_roman) < MAX_OPENING_WORDS), "Opening too long.");

// Maps the output to PersonaDraft (2.9), sorted easy, medium, hard (2.5).
export function toPersonaDrafts(out: z.infer<typeof PersonasOut>): PersonaDraft[] {
  return out.personas
    .map((p) => ({
      name: p.name.trim(),
      description: { hi: p.description.hi, hinglish: p.description.hinglish, hinglishDeva: p.description.hinglish_devanagari, en: p.description.en },
      difficulty: p.difficulty,
      language: p.language,
      englishOnly: p.english_only,
      gender: p.gender,
      opening: { roman: p.opening_roman.trim(), deva: p.opening_devanagari },
    }))
    .sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty));
}

// PATCH /api/situations/:id body item (2.9 PersonaDraft).
export const PersonaDraftSchema = z.object({
  name: z.string().min(1),
  description: Text3Schema,
  difficulty: z.enum(["easy", "medium", "hard"]),
  language: z.enum(["hi", "hinglish", "en"]),
  englishOnly: z.boolean(),
  gender: z.enum(["male", "female"]),
  opening: z.object({ roman: z.string().min(1), deva: z.string().nullable() }),
});

const PUSHBACKS: Record<Difficulty, 1 | 2 | 3> = { easy: 1, medium: 2, hard: 3 };

// The server fills id (`p-` + random), script null, pushbacks by difficulty, interruptAfterSec (20 for hard)
// and voice per 4.2 (generated persona rows).
export function toPersona(d: PersonaDraft): Persona {
  const voice =
    d.gender === "male"
      ? { pitch: 0.75, rate: 1.05, prefer: d.englishOnly ? ("en-GB" as const) : ("hi-IN" as const) }
      : { pitch: 1.3, rate: 0.95, prefer: d.englishOnly ? ("en-GB" as const) : ("hi-IN" as const) };
  return {
    id: `p-${randomBytes(6).toString("hex")}`,
    name: d.name,
    description: d.description,
    difficulty: d.difficulty,
    language: d.language,
    englishOnly: d.englishOnly,
    gender: d.gender,
    pushbacks: PUSHBACKS[d.difficulty],
    interruptAfterSec: d.difficulty === "hard" ? 20 : null,
    voice,
    opening: d.opening,
    script: null,
  };
}
