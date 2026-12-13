import type { Situation, Text3 } from "./types";

// Spec OQ-68: the packs write suggested lines and feedback as for a male guest ("Sir", "साहब"). For a female persona
// the form of address is switched to "Madam" / "मैडम" when the text is shown or scored.
const FEMALE: [RegExp, string][] = [
  [/\bSir\b/g, "Madam"],
  [/\bsir\b/g, "madam"],
  [/साहब/g, "मैडम"],
];

export function addressText(text: string, gender: "male" | "female"): string {
  return gender === "female" ? FEMALE.reduce((s, [re, to]) => s.replace(re, to), text) : text;
}

const text3 = (t: Text3, gender: "male" | "female"): Text3 => ({
  hi: addressText(t.hi, gender),
  hinglish: addressText(t.hinglish, gender),
  hinglishDeva: addressText(t.hinglishDeva, gender),
  en: addressText(t.en, gender),
});

// The situation with praise, miss and suggested lines addressed to the persona's gender.
export function addressFor(situation: Situation, personaId: string): Situation {
  const gender = situation.personas.find((p) => p.id === personaId)?.gender ?? "male";
  if (gender === "male") return situation;
  return {
    ...situation,
    actions: situation.actions.map((a) => ({ ...a, praise: text3(a.praise, gender), miss: text3(a.miss, gender), suggestedLine: text3(a.suggestedLine, gender) })),
    banned: situation.banned.map((b) => ({ ...b, miss: text3(b.miss, gender), suggestedLine: text3(b.suggestedLine, gender) })),
  };
}
