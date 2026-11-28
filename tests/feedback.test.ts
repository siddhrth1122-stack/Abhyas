import { describe, expect, it } from "vitest";
import { buildFeedback } from "../src/lib/feedback/build";
import * as templates from "../src/lib/feedback/templates";
import { scoreAttempt } from "../src/lib/scoring/score";
import { seedDb } from "../src/lib/seed/seed";
import type { Lang, Result, Turn } from "../src/lib/types";

// AC-31 (word limit), AC-32 (selection), AC-33 (no accent, pronunciation, grammar or fluency words).

const situation = seedDb.situations[0];
const langs: Lang[] = ["hinglish", "hi", "en"];
const ids = situation.actions.map((a) => a.id);
const words = (s: string) => s.trim().split(/\s+/).length;

function result(done: string[], hits: number): Result {
  const r: Result = {
    actions: ids.map((id) => ({ actionId: id, done: done.includes(id), turnId: done.includes(id) ? "t1" : null, line: null })),
    banned: Array.from({ length: hits }, (_, i) => ({ bannedId: "pata_nahi", turnId: `t${i + 1}`, line: "pata nahi" })),
    score: 0,
    passed: false,
  };
  r.score = Math.max(0, Math.round((done.length * 100) / ids.length) - 15 * hits);
  r.passed = r.score >= 80;
  return r;
}

// Every subset of done actions, with 0, 1 and 2 banned hits.
function allCombos(): Result[] {
  const out: Result[] = [];
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    const done = ids.filter((_, i) => mask & (1 << i));
    for (const hits of [0, 1, 2]) out.push(result(done, hits));
  }
  return out;
}

function staff(id: string, text: string): Turn {
  return {
    id, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 1000,
    confidence: null, sttSource: "browser", replySource: null, ttsSource: null,
  };
}

describe("AC-32 selection (4.12)", () => {
  it("apologise, tea and luggage but no time: Hinglish template A with the exact_time miss", () => {
    const turns = [staff("t1", "Sorry sir"), staff("t2", "Chai lijiye"), staff("t3", "Saamaan hum rakh lete hain")];
    const r = scoreAttempt(turns, situation);
    const fb = buildFeedback(r, situation, "hinglish");
    expect(fb.text.startsWith(
      "Sorry achha bola, par time nahi bataya. Aise boliye: 'Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye.'",
    )).toBe(true);
    expect(fb.text).toBe(
      "Sorry achha bola, par time nahi bataya. Aise boliye: 'Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye.' Aapka score 75 hai. Pass ke liye 80 chahiye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
    );
    expect(fb.ttsText).toBe(
      "सॉरी अच्छा बोला, पर टाइम नहीं बताया। ऐसे बोलिए: 'सर, रूम दो बजे तक रेडी हो जाएगा, तब तक चाय लीजिए।' आपका स्कोर 75 है। पास के लिए 80 चाहिए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।",
    );
  });

  it("a banned hit takes the miss and line from the first hit's banned entry, even when all actions are done", () => {
    const fb = buildFeedback(result(ids, 1), situation, "en");
    expect(fb.text).toBe(
      "You apologised well, but you said 'pata nahi' or 'I don't know', which makes guests angrier. Try saying: 'Let me check that for you right away.' Your score is 85. You passed. Say 'Phir se' to try again, or 'Agla' for the next guest.",
    );
    expect(fb.ttsText).toBe(fb.text);
  });

  it("no done action uses the generic praise", () => {
    expect(buildFeedback(result([], 0), situation, "hinglish").text.startsWith("Aapne call ki koshish ki, par sorry nahi bola.")).toBe(true);
    expect(buildFeedback(result([], 0), situation, "hi").text.startsWith("आपने कॉल की कोशिश की, पर माफ़ी नहीं माँगी।")).toBe(true);
  });

  it("all done and no banned uses template B with the labels", () => {
    expect(buildFeedback(result(ids, 0), situation, "hinglish").text).toBe(
      "Bahut badhiya! Aapne sab kuch kiya: Sorry bolna, Chai offer karna, Saamaan rakhna, Exact time batana. Aapka score 100 hai. Aap pass ho gaye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
    );
    expect(buildFeedback(result(ids, 0), situation, "hinglish").ttsText).toContain(
      "सॉरी बोलना, चाय ऑफ़र करना, सामान रखना, एग्ज़ैक्ट टाइम बताना",
    );
    expect(buildFeedback(result(ids, 0), situation, "hi").text).toBe(
      "बहुत बढ़िया! आपने सब कुछ किया: माफ़ी माँगना, चाय पूछना, सामान रखना, सही समय बताना। आपका स्कोर 100 है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।",
    );
  });

  it("no counted staff turns uses template C", () => {
    const r = scoreAttempt([{ ...staff("t1", "Sorry"), status: "unclear" }], situation);
    for (const lang of langs) {
      const fb = buildFeedback(r, situation, lang, { noCountedTurns: true });
      expect(fb.text).toBe(templates.templateC[lang]);
    }
    expect(buildFeedback(r, situation, "hinglish", { noCountedTurns: true }).ttsText).toBe(templates.templateC.hinglishDeva);
  });
});

describe("AC-31 word limit", () => {
  it("every template combination for the seed situation is at most 75 words in all three languages", () => {
    for (const r of allCombos()) {
      for (const lang of langs) {
        for (const noCountedTurns of [false, true]) {
          const fb = buildFeedback(r, situation, lang, { noCountedTurns });
          expect(words(fb.text)).toBeLessThanOrEqual(75);
          expect(words(fb.ttsText)).toBeLessThanOrEqual(75);
        }
      }
    }
  });
});

describe("AC-33 no accent, pronunciation, grammar or fluency words", () => {
  const forbidden = ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"];
  const clean = (s: string) => {
    for (const f of forbidden) expect(s.toLowerCase()).not.toContain(f);
  };
  const strings = (v: unknown): string[] =>
    typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

  it("templates", () => {
    for (const v of Object.values(templates)) strings(v).forEach(clean);
  });
  it("seed feedback strings", () => {
    for (const a of situation.actions) strings([a.label, a.praise, a.miss, a.suggestedLine]).forEach(clean);
    for (const b of situation.banned) strings([b.phrase, b.miss, b.suggestedLine]).forEach(clean);
  });
  it("guest script lines", () => {
    for (const p of situation.personas) strings(p.script).forEach(clean);
  });
  it("composed feedback text", () => {
    for (const r of allCombos())
      for (const lang of langs)
        for (const noCountedTurns of [false, true]) strings(buildFeedback(r, situation, lang, { noCountedTurns })).forEach(clean);
  });
});
