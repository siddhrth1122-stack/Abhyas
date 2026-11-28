import { describe, expect, it } from "vitest";
import { shareMiss, shareUrl, whatsappSummary } from "../src/components/Scorecard";
import { createSeedDb } from "../src/lib/seed/seed";
import type { Result } from "../src/lib/types";

// AC-49 (share part): "WhatsApp par bhejiye" opens https://wa.me/?text= plus the URL-encoded 3.5 summary.

const situation = createSeedDb().situations[0];
const persona = situation.personas.find((p) => p.difficulty === "medium")!;
const allDone: Result = {
  actions: situation.actions.map((a) => ({ actionId: a.id, done: true, turnId: "t2", line: "x" })),
  banned: [],
  score: 100,
  passed: true,
};
const firstMissed: Result = {
  ...allDone,
  actions: allDone.actions.map((a, i) => (i === 0 ? { ...a, done: false, turnId: null, line: null } : a)),
  score: 60,
  passed: false,
};
const withBanned: Result = { ...firstMissed, banned: [{ bannedId: situation.banned[0].id, turnId: "t4", line: "pata nahi" }] };

describe("WhatsApp summary (3.5)", () => {
  it("Hinglish, with the first missed action as the miss", () => {
    const text = whatsappSummary({ staffName: "Ravi", situation, persona, result: firstMissed, lang: "hinglish" });
    expect(text).toBe(
      `Abhyaas report: Ravi, "${situation.title.hinglish}", guest ${persona.name} (Medium). Score 60/100, abhi pass nahi. Sabse badi kami: ${situation.actions[0].miss.hinglish}.`,
    );
  });

  it("Hindi, with the first banned hit as the miss", () => {
    const text = whatsappSummary({ staffName: "Ravi", situation, persona, result: withBanned, lang: "hi" });
    expect(text).toBe(
      `अभ्यास रिपोर्ट: Ravi, "${situation.title.hi}", मेहमान ${persona.name} (मध्यम)। स्कोर 60/100, अभी पास नहीं। सबसे बड़ी कमी: ${situation.banned[0].miss.hi}।`,
    );
  });

  it("English, passed, no miss gives none", () => {
    const text = whatsappSummary({ staffName: "Pooja", situation, persona, result: allDone, lang: "en" });
    expect(text).toBe(`Abhyaas report: Pooja, "${situation.title.en}", guest ${persona.name} (Medium). Score 100/100, passed. Biggest miss: none.`);
  });

  it("none in Hinglish and Hindi", () => {
    expect(shareMiss(allDone, situation, "hinglish")).toBe("koi nahi");
    expect(shareMiss(allDone, situation, "hi")).toBe("कोई नहीं");
  });

  it("URL is wa.me/?text= plus the URL-encoded summary, and decodes back", () => {
    const args = { staffName: "Ravi", situation, persona, result: withBanned, lang: "hi" as const };
    const url = shareUrl(args);
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const encoded = url.slice("https://wa.me/?text=".length);
    expect(encoded).toBe(encodeURIComponent(whatsappSummary(args)));
    expect(decodeURIComponent(encoded)).toBe(whatsappSummary(args));
  });
});
