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
type Sit = (typeof seedDb.situations)[number];
const words = (s: string) => s.trim().split(/\s+/).length;

// spec-clarifications 11.7: the banned id (and action ids) of the situation under test.
function result(done: string[], hits: number, s: Sit = situation): Result {
  const sIds = s.actions.map((a) => a.id);
  const b = s.banned[0];
  const r: Result = {
    actions: sIds.map((id) => ({ actionId: id, done: done.includes(id), turnId: done.includes(id) ? "t1" : null, line: null })),
    banned: Array.from({ length: hits }, (_, i) => ({ bannedId: b.id, turnId: `t${i + 1}`, line: b.phrase.roman })),
    score: 0,
    passed: false,
  };
  r.score = Math.max(0, Math.round((done.length * 100) / sIds.length) - 15 * hits);
  r.passed = r.score >= 60;
  return r;
}

// Every subset of done actions, with 0, 1 and 2 banned hits.
function allCombos(s: Sit = situation): Result[] {
  const sIds = s.actions.map((a) => a.id);
  const out: Result[] = [];
  for (let mask = 0; mask < 1 << sIds.length; mask++) {
    const done = sIds.filter((_, i) => mask & (1 << i));
    for (const hits of [0, 1, 2]) out.push(result(done, hits, s));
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
      "Sorry achha bola, par time nahi bataya. Aise boliye: 'Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye.' Aapka score 75 hai. Aap pass ho gaye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
    );
    expect(fb.ttsText).toBe(
      "सॉरी अच्छा बोला, पर टाइम नहीं बताया। ऐसे बोलिए: 'सर, रूम दो बजे तक रेडी हो जाएगा, तब तक चाय लीजिए।' आपका स्कोर 75 है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।",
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

  // AC-31 (Round 2, spec 5.1, design.md R2-2): a failed attempt says 60 is needed to pass in all three languages.
  it("a failed attempt says 60 is needed to pass in all three languages", () => {
    const r = result(ids.slice(0, 2), 0);
    expect(r.score).toBe(50);
    expect(buildFeedback(r, situation, "hinglish").text).toContain(" Pass ke liye 60 chahiye. ");
    expect(buildFeedback(r, situation, "hinglish").ttsText).toContain(" पास के लिए 60 चाहिए। ");
    expect(buildFeedback(r, situation, "hi").text).toContain(" पास के लिए 60 चाहिए। ");
    expect(buildFeedback(r, situation, "en").text).toContain(" You need 60 to pass. ");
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

describe("AC-31 word limit (AC-58 a: every seed situation)", () => {
  for (const s of seedDb.situations) {
    it(`every template combination for ${s.id} is at most 75 words in all three languages`, () => {
      for (const r of allCombos(s)) {
        for (const lang of langs) {
          for (const noCountedTurns of [false, true]) {
            const fb = buildFeedback(r, s, lang, { noCountedTurns });
            expect(words(fb.text)).toBeLessThanOrEqual(75);
            expect(words(fb.ttsText)).toBeLessThanOrEqual(75);
          }
        }
      }
    });
  }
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
  // AC-58 b: every seed situation.
  for (const s of seedDb.situations) {
    it(`seed feedback strings (${s.id})`, () => {
      for (const a of s.actions) strings([a.label, a.praise, a.miss, a.suggestedLine]).forEach(clean);
      for (const b of s.banned) strings([b.phrase, b.miss, b.suggestedLine]).forEach(clean);
    });
    it(`persona descriptions, openings and guest script lines (${s.id})`, () => {
      for (const p of s.personas) strings([p.description, p.opening, p.script]).forEach(clean);
    });
    it(`composed feedback text (${s.id})`, () => {
      for (const r of allCombos(s))
        for (const lang of langs)
          for (const noCountedTurns of [false, true]) strings(buildFeedback(r, s, lang, { noCountedTurns })).forEach(clean);
    });
  }
});

// AC-58 c (spec-clarifications 11.7): feedback vectors for the additional seed situations.
describe("AC-58 feedback vectors", () => {
  const find = (id: string) => seedDb.situations.find((x) => x.id === id)!;
  const fb = (id: string, lang: Lang, texts: string[]) => {
    const s = find(id);
    const r = scoreAttempt(texts.map((t, i) => staff(`t${i + 1}`, t)), s);
    return { r, fb: buildFeedback(r, s, lang) };
  };

  it("FV-1 sit-refund-after-cancel, Hinglish", () => {
    const { r, fb: f } = fb("sit-refund-after-cancel", "hinglish", [
      "Sorry sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain",
    ]);
    expect(r.score).toBe(67);
    expect(f.text).toBe(
      "Sorry achha bola, par reference number nahi diya. Aise boliye: 'Sir, main aapko refund ka reference number abhi WhatsApp kar deta hoon.' Aapka score 67 hai. Aap pass ho gaye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.",
    );
    expect(f.ttsText).toBe(
      "सॉरी अच्छा बोला, पर रेफ़रेंस नंबर नहीं दिया। ऐसे बोलिए: 'सर, मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ।' आपका स्कोर 67 है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।",
    );
  });

  it("FV-2 sit-noise-complaint, English", () => {
    const { r, fb: f } = fb("sit-noise-complaint", "en", [
      "Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon",
      "माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए",
    ]);
    expect(r.score).toBe(35);
    expect(f.text).toBe(
      "You apologised well, but you asked the guest to 'adjust', which makes guests angrier. Try saying: 'Please do not worry, I will sort this out right now.' Your score is 35. You need 60 to pass. Say 'Phir se' to try again, or 'Agla' for the next guest.",
    );
  });

  it("FV-3 sit-walkin-full, Hindi", () => {
    const { r, fb: f } = fb("sit-walkin-full", "hi", ["कल के लिए हमारे पास कमरा है"]);
    expect(r.score).toBe(25);
    expect(f.text).toBe(
      "कल का कमरा देना अच्छा था, पर माफ़ी नहीं माँगी। ऐसे बोलिए: 'माफ़ कीजिए, आज रात हमारे सारे कमरे भरे हैं।' आपका स्कोर 25 है। पास के लिए 60 चाहिए। दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।",
    );
  });

  it("FV-4 sit-room-not-as-booked, English", () => {
    const { r, fb: f } = fb("sit-room-not-as-booked", "en", [
      "Sorry sir, main abhi aapki booking check kar leta hoon",
      "Aapka AC deluxe room 305 aadhe ghante mein ready ho jayega",
    ]);
    expect(r.score).toBe(100);
    expect(f.text).toBe(
      "Very good! You did everything: Apologise, Check the booking, Give the booked room, Give the waiting time. Your score is 100. You passed. Say 'Phir se' to try again, or 'Agla' for the next guest.",
    );
  });
});
