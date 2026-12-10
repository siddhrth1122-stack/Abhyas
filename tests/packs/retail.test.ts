import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PACKS } from "../../src/lib/businessTypes";
import { detectActions, detectBanned } from "../../src/lib/detection/detect";
import { type GuestReply, type GuestState, initialGuestState, nextGuestReply } from "../../src/lib/engine/scriptedGuest";
import { copyStarterPack } from "../../src/lib/server/db/seed";
import { retailPack } from "../../src/lib/seed/packs/retail";
import type { Line, Persona, Script, Situation, Text3 } from "../../src/lib/types";
import { createTestDb, type TestDb } from "../helpers/testDb";

// WP-G2 Retail/shop starter pack: AC-24 (count), AC-25, AC-28, AC-63 (content part). Spec 5.1, spec-clarifications 11.3.

const words = (s: string) => s.trim().split(/\s+/).length;
const FORMS = ["hi", "hinglish", "hinglishDeva", "en"] as const;
const AC33_FORBIDDEN = ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"];
const AC63_FORBIDDEN = ["guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"];

function scriptLines(s: Script): Line[] {
  const lines = [s.opening, ...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose, s.silenceNudge, s.unclear];
  return s.interrupt ? [...lines, s.interrupt] : lines;
}

function allTexts(s: Situation): Text3[] {
  const texts: Text3[] = [s.title, s.briefing, ...s.facts];
  for (const a of s.actions) texts.push(a.label, a.praise, a.miss, a.suggestedLine);
  for (const b of s.banned) texts.push(b.miss, b.suggestedLine);
  for (const p of s.personas) texts.push(p.description);
  return texts;
}

function allStrings(s: Situation): string[] {
  const out = allTexts(s).flatMap((t) => FORMS.map((f) => t[f]));
  for (const p of s.personas) {
    out.push(p.name, p.opening.roman, p.opening.deva ?? "");
    if (p.script) for (const l of scriptLines(p.script)) out.push(l.roman, l.deva ?? "");
  }
  for (const b of s.banned) out.push(b.phrase.roman, b.phrase.deva);
  return out;
}

describe("AC-24 count", () => {
  it("the retail pack has 6 starter situations, each with Easy, Medium and Hard personas", () => {
    expect(PACKS.retail).toBe(retailPack);
    expect(retailPack).toHaveLength(6);
    for (const s of retailPack) {
      expect(s.source).toBe("seed");
      expect(s.personas.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
    }
  });

  describe("a new retail business gets its own copy of the 6 situations", () => {
    let db: TestDb;
    beforeAll(async () => {
      db = await createTestDb({ seed: false });
    });
    afterAll(async () => {
      await db.close();
    });

    it("copyStarterPack inserts 6 situations and 18 personas in pack order", async () => {
      const at = new Date("2026-12-10T06:30:00Z");
      await db.sql.query(
        `insert into businesses (id, name, city, type, custom_type_name, plan, is_demo, demo_order, created_at)
         values ('biz_00000000000000aa', 'Test Shop', null, 'retail', null, 'lite', false, null, $1)`,
        [at],
      );
      await copyStarterPack(db.sql, "biz_00000000000000aa", "retail", at);
      const rows = await db.sql.query<{ id: string }>(
        "select id from situations where business_id = 'biz_00000000000000aa' order by sort_order",
      );
      expect(rows.map((r) => r.id)).toEqual(retailPack.map((s) => s.id));
      const n = await db.sql.query<{ n: number }>(
        "select count(*)::int as n from personas where business_id = 'biz_00000000000000aa'",
      );
      expect(n[0].n).toBe(18);
    });
  });
});

describe("pack shape (spec 5.1, architecture R2-5.2, spec-clarifications 11.3 rules)", () => {
  it("situation ids in spec 5.1 order, scripted one first", () => {
    expect(retailPack.map((s) => s.id)).toEqual([
      "sit-price-mismatch",
      "sit-return-no-bill",
      "sit-out-of-stock",
      "sit-card-payment-fails",
      "sit-exchange",
      "sit-discount-request",
    ]);
  });

  it("ids follow the starter id rules and are unique within the pack", () => {
    const pids = retailPack.flatMap((s) => s.personas.map((p) => p.id));
    expect(new Set(pids).size).toBe(pids.length);
    expect(new Set(retailPack.map((s) => s.id)).size).toBe(retailPack.length);
    for (const s of retailPack) {
      expect(s.id).toMatch(/^sit-[a-z]+(-[a-z]+)*$/);
      for (const a of s.actions) expect(a.id).toMatch(/^[a-z]+(_[a-z]+)*$/);
      for (const b of s.banned) expect(b.id).toMatch(/^[a-z]+(_[a-z]+)*$/);
      for (const p of s.personas) expect(p.id).toMatch(/^p-[a-z]+$/);
      const ownIds = [...s.actions.map((a) => a.id), ...s.banned.map((b) => b.id)];
      expect(new Set(ownIds).size).toBe(ownIds.length);
    }
  });

  it("personas: en easy, hi medium, hinglish hard; pushbacks, interrupt and voice per 11.3", () => {
    for (const s of retailPack) {
      const [e, m, h] = s.personas;
      expect([e.language, m.language, h.language]).toEqual(["en", "hi", "hinglish"]);
      expect([e.englishOnly, m.englishOnly, h.englishOnly]).toEqual([true, false, false]);
      expect([e.pushbacks, m.pushbacks, h.pushbacks]).toEqual([1, 2, 3]);
      expect([e.interruptAfterSec, m.interruptAfterSec, h.interruptAfterSec]).toEqual([null, null, 20]);
      for (const p of s.personas) {
        const v = p.gender === "male" ? { pitch: 0.75, rate: 1.05 } : { pitch: 1.3, rate: 0.95 };
        expect(p.voice).toEqual({ ...v, prefer: p.englishOnly ? "en-GB" : "hi-IN" });
        expect(p.description.hinglishDeva).toBe(p.description.hi);
        expect(words(p.opening.roman)).toBeLessThan(25);
        if (p.opening.deva !== null) expect(words(p.opening.deva)).toBeLessThan(25);
        expect(p.opening.deva === null).toBe(p.language === "en");
      }
    }
  });

  it("only Price mismatch is scripted; the others have script null", () => {
    expect(retailPack[0].personas.every((p) => p.script !== null)).toBe(true);
    for (const s of retailPack.slice(1)) expect(s.personas.every((p) => p.script === null)).toBe(true);
  });
});

describe("AC-25 scripted situation: Price mismatch", () => {
  const situation = retailPack[0];

  it("every script line has fewer than 25 words (also with the Hard interrupt prefix)", () => {
    for (const p of situation.personas) {
      const s = p.script!;
      for (const l of scriptLines(s)) {
        expect(words(l.roman)).toBeLessThan(25);
        if (l.deva !== null) expect(words(l.deva)).toBeLessThan(25);
      }
      if (s.interrupt) {
        for (const l of [...s.pushbacks, ...s.escalations, s.insist, s.acceptance, s.unhappyClose]) {
          expect(words(`${s.interrupt.roman} ${l.roman}`)).toBeLessThan(25);
          expect(words(`${s.interrupt.deva} ${l.deva}`)).toBeLessThan(25);
        }
      }
    }
  });

  it("scripts match their personas (opening, pushback count, deva only for non-English, interrupt only for Hard)", () => {
    for (const p of situation.personas) {
      const s = p.script!;
      expect(p.opening).toEqual(s.opening);
      expect(s.pushbacks).toHaveLength(p.pushbacks);
      for (const l of scriptLines(s)) expect(l.deva === null).toBe(p.language === "en");
      expect(s.interrupt !== null).toBe(p.difficulty === "hard");
    }
  });

  it("each action's better line, in every form, is detected as that action and as no banned phrase", () => {
    for (const a of situation.actions) {
      for (const f of FORMS) {
        expect(detectActions(a.suggestedLine[f], situation)).toContain(a.id);
        expect(detectBanned(a.suggestedLine[f], situation)).toEqual([]);
      }
    }
  });

  function run(p: Persona, texts: string[]): GuestReply[] {
    let state: GuestState = initialGuestState();
    return texts.map((t) => {
      const r = nextGuestReply(state, t, p, situation);
      state = r.newState;
      return r;
    });
  }

  it("all actions said, no banned phrase: Easy, Medium and Hard give exactly 1, 2 and 3 pushbacks, then acceptance", () => {
    const form = { en: "en", hi: "hi", hinglish: "hinglish" } as const;
    for (const p of situation.personas) {
      const allActions = situation.actions.map((a) => a.suggestedLine[form[p.language]]).join(" ");
      const filler = p.language === "en" ? "Yes, of course." : "Ji, bilkul.";
      const r = run(p, [allActions, ...Array(p.pushbacks).fill(filler)]);
      expect(r.map((x) => x.kind)).toEqual([...Array(p.pushbacks).fill("pushback"), "acceptance"]);
      expect(r.slice(0, p.pushbacks).map((x) => x.line)).toEqual(p.script!.pushbacks);
      expect(r[p.pushbacks].line).toEqual(p.script!.acceptance);
      expect(r[p.pushbacks].endReason).toBe("guest_closed");
      expect([...r[0].newState.actionsSeen].sort()).toEqual(situation.actions.map((a) => a.id).sort());
    }
  });

  it("the banned phrase gives an escalation and no pushback", () => {
    for (const p of situation.personas) {
      const r = run(p, [situation.banned[0].phrase.roman]);
      expect(r[0].kind).toBe("escalation");
      expect(r[0].line).toEqual(p.script!.escalations[0]);
      expect(r[0].newState.pushbacksDone).toBe(0);
    }
  });
});

describe("AC-28 content", () => {
  it("every situation has 1 to 6 actions and 0 to 5 banned phrases", () => {
    for (const s of retailPack) {
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(6);
      expect(s.banned.length).toBeGreaterThanOrEqual(0);
      expect(s.banned.length).toBeLessThanOrEqual(5);
    }
  });

  it("every text is non-empty in hi, hinglish, hinglishDeva and en; facts and keyword lists are non-empty", () => {
    for (const s of retailPack) {
      expect(s.facts.length).toBeGreaterThan(0);
      for (const t of allTexts(s)) for (const f of FORMS) expect(t[f].trim()).not.toBe("");
      for (const k of [...s.actions.map((a) => a.keywords), ...s.banned.map((b) => b.keywords)]) {
        expect(k.roman.length).toBeGreaterThan(0);
        expect(k.deva.length).toBeGreaterThan(0);
        for (const w of [...k.roman, ...k.deva]) expect(w).toBe(w.toLowerCase());
      }
    }
  });

  it("word budgets (11.3): praise at most 8, miss at most 12, better line at most 16 words", () => {
    for (const s of retailPack) {
      for (const f of FORMS) {
        for (const a of s.actions) {
          expect(words(a.praise[f])).toBeLessThanOrEqual(8);
          expect(words(a.miss[f])).toBeLessThanOrEqual(12);
          expect(words(a.suggestedLine[f])).toBeLessThanOrEqual(16);
        }
        for (const b of s.banned) {
          expect(words(b.miss[f])).toBeLessThanOrEqual(12);
          expect(words(b.suggestedLine[f])).toBeLessThanOrEqual(16);
        }
      }
    }
  });

  it("R1 AC-33 check: no accent, pronunciation, grammar or fluency words anywhere in the pack", () => {
    for (const s of retailPack) for (const str of allStrings(s)) for (const f of AC33_FORBIDDEN) expect(str.toLowerCase()).not.toContain(f);
  });
});

describe("AC-63 content part: customer wording", () => {
  it("no guest or hotel words anywhere in the pack", () => {
    for (const s of retailPack) for (const str of allStrings(s)) for (const f of AC63_FORBIDDEN) expect(str).not.toContain(f);
  });
});
