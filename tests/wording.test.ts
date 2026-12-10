import { describe, expect, it } from "vitest";
import { metadata } from "../src/app/layout";
import { BUSINESS_TYPES, wordingFor } from "../src/lib/businessTypes";
import { COPY, type CopyKey, customerCopy, t } from "../src/lib/copy";
import { buildFeedback } from "../src/lib/feedback/build";
import { customerTemplateA, customerTemplateB, templateA, templateAFor, templateB, templateBFor } from "../src/lib/feedback/templates";
import { seedDb } from "../src/lib/seed/seed";
import { CUSTOMER_WORDING_RULE } from "../src/lib/server/prompts/extraction";
import { buildGuestPrompt } from "../src/lib/server/prompts/guest";
import { buildScoringPrompt } from "../src/lib/server/prompts/scoring";
import type { Result, Situation } from "../src/lib/types";

const situation = seedDb.situations[0];
const persona = situation.personas[0];
const base = {
  situation,
  persona,
  turns: [],
  state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 },
  interrupted: false,
};

// WP-W bug: a business with no city gave "at Name, , India".
describe("guest prompt with no city", () => {
  it("hotel prompt omits the empty city part", () => {
    const { system } = buildGuestPrompt({ ...base, hotel: { id: "b1", name: "Kesar", city: "" } });
    expect(system).toContain("at Kesar, India.");
    expect(system).not.toContain(", ,");
  });
  it("customer prompt omits the empty city part", () => {
    const { system } = buildGuestPrompt({
      ...base,
      hotel: { id: "b1", name: "Swad", city: "" },
      business: { type: "restaurant", customTypeName: null },
    });
    expect(system).toContain("at Swad, India, a business of type");
    expect(system).not.toContain(", ,");
  });
});

// AC-63 (architecture R2-23.5): customer wording for every type except Hotel; Hotel keeps the round-1 text.
const AC63_WORDS = ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"];
const FORMS = ["hinglish", "hinglishDeva", "hi", "en"] as const;
const LANGS = ["hinglish", "hi", "en"] as const;
const NON_HOTEL = BUSINESS_TYPES.filter((ty) => ty !== "hotel");
const found = (text: string) => AC63_WORDS.filter((w) => text.includes(w));
const vars = { name: "A", difficulty: "x", n: 2 };

const tx = (en: string) => ({ hi: en, hinglish: en, hinglishDeva: en, en });
const neutral: Situation = {
  ...situation,
  title: tx("Order is late"),
  facts: [tx("Ready at 2 pm.")],
  briefing: tx("The order is late."),
  actions: situation.actions.map((a, i) => ({ ...a, label: tx(`Say sorry ${i}`), miss: tx("you did not say sorry"), suggestedLine: tx("Sorry for the wait."), praise: tx("You greeted well") })),
  banned: situation.banned.map((b) => ({ ...b, phrase: { roman: "pata nahi", deva: "पता नहीं" }, miss: tx("you said pata nahi"), suggestedLine: tx("Let me check.") })),
};
const missed: Result = { actions: neutral.actions.map((a) => ({ actionId: a.id, done: false, turnId: null, line: null })), banned: [], score: 0, passed: false };
const allDone: Result = { actions: neutral.actions.map((a) => ({ actionId: a.id, done: true, turnId: "t1", line: "x" })), banned: [], score: 100, passed: true };

describe("AC-63 customer wording", () => {
  for (const type of NON_HOTEL) {
    it(`${type}: customer wording, none of the round-1 words`, () => {
      const w = wordingFor(type);
      expect(w).toBe("customer");
      for (const key of Object.keys(customerCopy) as CopyKey[]) {
        for (const lang of LANGS) expect(found(t(key, lang, vars, w)), `${key} ${lang}`).toEqual([]);
        const deva = customerCopy[key]!.hinglishDeva;
        if (deva) expect(found(deva), `${key} deva`).toEqual([]);
      }
      for (const form of FORMS) {
        expect(found(customerTemplateA[form])).toEqual([]);
        expect(found(customerTemplateB[form])).toEqual([]);
      }
      for (const lang of LANGS) {
        for (const r of [missed, allDone]) {
          const fb = buildFeedback(r, neutral, lang, { wording: w });
          expect(found(fb.text)).toEqual([]);
          expect(found(fb.ttsText)).toEqual([]);
        }
      }
    });
  }

  it("Hotel text equals round-1 exactly", () => {
    expect(wordingFor("hotel")).toBe("hotel");
    for (const key of Object.keys(COPY) as CopyKey[]) {
      for (const lang of LANGS) expect(t(key, lang, vars, "hotel")).toBe(t(key, lang, vars));
    }
    expect(t("persona.title", "en", {}, "hotel")).toBe("Pick a guest");
    expect(templateAFor("hotel")).toBe(templateA);
    expect(templateBFor("hotel")).toBe(templateB);
    for (const lang of LANGS) {
      for (const r of [missed, allDone]) expect(buildFeedback(r, neutral, lang, { wording: "hotel" })).toEqual(buildFeedback(r, neutral, lang));
    }
  });

  it("customer variants use the design.md R2-2 text", () => {
    expect(t("persona.title", "en", {}, "customer")).toBe("Pick a customer");
    expect(t("persona.title", "hi", {}, "customer")).toBe("ग्राहक चुनिए");
    expect(customerTemplateA.hinglishDeva).toContain("अगले कस्टमर के लिए");
    expect(customerTemplateB.en).toContain("for the next customer");
  });

  it("scoring prompt has the wording rule for non-Hotel only", () => {
    const args = { situation: neutral, lang: "en" as const, counted: [] };
    expect(buildScoringPrompt({ ...args, wording: "customer" }).system).toContain(CUSTOMER_WORDING_RULE);
    expect(buildScoringPrompt({ ...args, wording: "hotel" }).system).not.toContain(CUSTOMER_WORDING_RULE);
    expect(buildScoringPrompt(args).system).not.toContain(CUSTOMER_WORDING_RULE);
  });

  it("page metadata description (OQ-44)", () => {
    expect(metadata.description).toBe("Voice practice for customer-facing staff of small businesses.");
  });
});
