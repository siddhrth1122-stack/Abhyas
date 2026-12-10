import { describe, expect, it } from "vitest";
import { BUSINESS_TYPES, TYPE_LABELS } from "../src/lib/businessTypes";
import { t } from "../src/lib/copy";
import { seedDb } from "../src/lib/seed/seed";
import { buildExtractionPrompt, CUSTOMER_WORDING_RULE, EXTRACTION_SYSTEM } from "../src/lib/server/prompts/extraction";
import { buildGuestPrompt } from "../src/lib/server/prompts/guest";
import { buildPersonasPrompt, PERSONAS_SYSTEM } from "../src/lib/server/prompts/personas";
import type { BusinessType, Draft, Situation } from "../src/lib/types";

// AC-30 (owner flow prompts name the business type, Custom included; owner.prompt unchanged) and the prompt part
// of AC-63 / architecture R2-23.4 (non-Hotel prompts say "customer" and "business"; Hotel keeps round-1 text).

const CUSTOM_NAME = "Mobile repair";
const business = (type: BusinessType) => ({ type, customTypeName: type === "custom" ? CUSTOM_NAME : null });
const typeName = (type: BusinessType) => (type === "custom" ? CUSTOM_NAME : TYPE_LABELS[type].en);
const NON_HOTEL = BUSINESS_TYPES.filter((ty) => ty !== "hotel");
const AC63_WORDS = ["guest", "Guest", "hotel", "Hotel", "GUEST", "मेहमान", "गेस्ट", "होटल"];

// Neutral content (owner-made text is not WP-H's to word): the seed situation with plain texts.
const tx = (en: string) => ({ hi: en, hinglish: en, hinglishDeva: en, en });
const seed = seedDb.situations[0];
const situation: Situation = {
  ...seed,
  title: tx("Order is late"),
  facts: [tx("The order is ready at 2 pm.")],
  briefing: tx("The order is late."),
  actions: seed.actions.map((a, i) => ({ ...a, label: tx(`Say sorry ${i}`) })),
  banned: seed.banned.map((b) => ({ ...b, phrase: { roman: "pata nahi", deva: "पता नहीं" } })),
  personas: seed.personas.map((p) => ({ ...p, description: tx("Calm, in a hurry") })),
};
const draft: Draft = {
  title: situation.title,
  facts: situation.facts,
  briefing: situation.briefing,
  actions: situation.actions,
  banned: situation.banned,
};
const extraction = (type?: BusinessType) =>
  buildExtractionPrompt({ lang: "hinglish", transcript: "x", previousDraft: null, correction: null, ...(type ? { business: business(type) } : {}) });
const personas = (type?: BusinessType) => (type ? buildPersonasPrompt(draft, business(type)) : buildPersonasPrompt(draft));
const guest = (type?: BusinessType) =>
  buildGuestPrompt({
    hotel: { id: "b1", name: "Shanti Point", city: "Pune" },
    situation,
    persona: situation.personas[0],
    turns: [
      { speaker: "guest", text: "Namaste." },
      { speaker: "staff", text: "Ji boliye." },
    ],
    state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 },
    interrupted: false,
    ...(type ? { business: business(type) } : {}),
  });

const withoutRule = (s: string) => s.split(CUSTOMER_WORDING_RULE).join("");

describe("AC-30: owner flow prompts name the business type", () => {
  for (const type of BUSINESS_TYPES) {
    it(`extraction and persona prompts contain the type name for ${type}`, () => {
      const name = typeName(type).toLowerCase();
      expect(extraction(type).system.toLowerCase()).toContain(name);
      expect(personas(type).system.toLowerCase()).toContain(name);
    });
  }

  it("uses the Custom type name, not the Custom label", () => {
    expect(extraction("custom").system).toContain(CUSTOM_NAME);
    expect(personas("custom").system).toContain(CUSTOM_NAME);
    expect(extraction("custom").system).not.toContain(TYPE_LABELS.custom.en);
  });

  it("leaves the spoken owner.prompt unchanged (spec OQ-27, R1 AC-47)", () => {
    expect(t("owner.prompt", "hinglish")).toBe("Bataiye, kaunsi situation hai aur staff ko kya karna chahiye?");
    expect(t("owner.prompt", "hi")).toBe("बताइए, कौन सी स्थिति है और स्टाफ़ को क्या करना चाहिए?");
    expect(t("owner.prompt", "en")).toBe("Tell me the situation and what staff should do.");
  });
});

describe("R2-23.4: Hotel prompts keep their round-1 text", () => {
  it("extraction and personas for Hotel equal the round-1 prompts, with or without the business", () => {
    expect(extraction("hotel").system).toBe(EXTRACTION_SYSTEM);
    expect(extraction().system).toBe(EXTRACTION_SYSTEM);
    expect(personas("hotel").system).toBe(PERSONAS_SYSTEM);
    expect(personas().system).toBe(PERSONAS_SYSTEM);
  });

  it("guest prompt for Hotel equals the prompt built without a business, and has no wording rule", () => {
    expect(guest("hotel")).toEqual(guest());
    expect(guest("hotel").system).toContain("You are playing a hotel guest");
    for (const p of [extraction("hotel"), personas("hotel"), guest("hotel")]) {
      expect(p.system).not.toContain(CUSTOMER_WORDING_RULE);
    }
  });
});

describe("R2-23.4: non-Hotel prompts say customer and business", () => {
  for (const type of NON_HOTEL) {
    it(`${type}: the wording rule is present and no other text uses the AC-63 words`, () => {
      for (const p of [extraction(type), personas(type), guest(type)]) {
        expect(p.system).toContain(CUSTOMER_WORDING_RULE);
        for (const w of AC63_WORDS) {
          expect(withoutRule(p.system)).not.toContain(w);
          expect(p.user).not.toContain(w);
        }
        expect(p.system).toContain("customer");
        expect(p.system).toContain("business");
      }
    });
  }

  it("the guest prompt names the type label or the Custom type name", () => {
    expect(guest("salon").system).toContain(TYPE_LABELS.salon.en);
    expect(guest("custom").system).toContain(CUSTOM_NAME);
  });

  it("the wording rule names customer (ग्राहक) and business (बिज़नेस)", () => {
    expect(CUSTOMER_WORDING_RULE).toContain('"customer"');
    expect(CUSTOMER_WORDING_RULE).toContain("ग्राहक");
    expect(CUSTOMER_WORDING_RULE).toContain('"business"');
    expect(CUSTOMER_WORDING_RULE).toContain("बिज़नेस");
  });
});
