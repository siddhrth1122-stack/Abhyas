import { describe, expect, it } from "vitest";
import { deniedPath, pinErrorKey, sendErrorKey, verifyErrorKey } from "../src/lib/client/authErrors";
import { COPY, t, type CopyKey } from "../src/lib/copy";
import type { Lang, Usage } from "../src/lib/types";
import { nextMonthName, usageBanner, usageBlockedText, usageLineText } from "../src/lib/usageText";

// WP-I: copy of design.md R2-1 and R2-3 (AC-64, AC-33, AC-35, AC-66 copy part) and the pure helpers of the step 1 screens.

const LANGS: Lang[] = ["hinglish", "hi", "en"];
const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

const WPI_KEYS = Object.keys(COPY).filter((k) => /^(start\.(demo|signup|login)|auth\.|otp\.|consent\.|signup\.|staffm\.|settings\.|smode\.|usage\.|plan\.)/.test(k)) as CopyKey[];

describe("WP-I copy", () => {
  it("has the block", () => {
    expect(WPI_KEYS.length).toBeGreaterThanOrEqual(90);
  });

  it("has text in all three languages for every key, with the same {slots}", () => {
    for (const key of WPI_KEYS) {
      const e = COPY[key];
      for (const lang of LANGS) expect(e[lang].trim(), `${key} ${lang}`).not.toBe("");
      expect(slots(e.hi), key).toBe(slots(e.en));
      expect(slots(e.hinglish), key).toBe(slots(e.en));
    }
  });

  it("AC-64: the privacy notice has p1 to p6, with the OQ-35 English text", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const key = `consent.p${n}` as CopyKey;
      expect(COPY[key]).toBeDefined();
      expect(COPY[key].hi).not.toBe(COPY[key].en);
      expect(COPY[key].hinglish).not.toBe(COPY[key].en);
    }
    expect(t("consent.p2", "en")).toBe(
      "Practice audio is never stored. To run a call, your speech and its text may be sent to speech and AI services (Sarvam and Anthropic).",
    );
    expect(t("consent.p4", "en")).toBe(
      "The business owner can see each staff member's practice results, including what they said in practice, and their certificates.",
    );
    expect(t("consent.p6", "en")).toBe(
      "If a staff member is removed, their past practice stays with the business until the owner deletes the business.",
    );
    expect(t("consent.version", "en")).toBe("Notice version 1");
  });

  it("keeps the labels quoted in ACs in English in every language (OQ-39)", () => {
    const fixed: [CopyKey, string][] = [
      ["start.demoTitle", "Try a demo"],
      ["start.signup", "Sign up"],
      ["start.login", "Log in"],
      ["owner.staffMode", "Staff mode"],
      ["smode.label", "Staff mode"],
      ["plan.lite", "Lite"],
      ["plan.starter", "Starter"],
      ["plan.growth", "Growth"],
    ];
    for (const [key, text] of fixed) for (const lang of LANGS) expect(t(key, lang), `${key} ${lang}`).toBe(text);
  });

  it("AC-33: plan texts show price, included minutes and the overage price", () => {
    for (const lang of LANGS) {
      expect(t("plan.liteSub", lang)).toBe("₹3,000/month, 150 minutes per month (₹20/min), extra minutes ₹24/min");
      expect(t("plan.starterSub", lang)).toBe("₹9,000/month, 500 minutes per month (₹18/min), extra minutes ₹24/min");
      expect(t("plan.growthSub", lang)).toBe("₹16,000/month, 1,000 minutes per month (₹16/min), extra minutes ₹24/min");
    }
  });

  it("AC-66: the demo login message is the OQ-41 text", () => {
    expect(t("auth.demoCannotLogin", "en")).toBe(
      "This number cannot log in here. New owners: Sign up. Staff without an email: use Staff mode on the owner's phone.",
    );
  });
});

describe("usage texts", () => {
  const usage: Usage = { used: 120, included: 150, pool: "business", warn: true, blocked: false, nextMonthStart: "2027-01-01" };

  it("names the next IST month in long form", () => {
    expect(nextMonthName("2027-01-01", "en")).toBe("January");
    expect(nextMonthName("2027-01-01", "hinglish")).toBe("January");
    expect(nextMonthName("2027-01-01", "hi")).toBe("जनवरी");
    expect(nextMonthName("2026-12-01", "en")).toBe("December");
  });

  it("fills usage.line, usage.demoLine and usage.blocked", () => {
    expect(usageLineText(usage, "en")).toBe("This month: 120 of 150 minutes");
    expect(usageLineText({ ...usage, pool: "demo", included: 300 }, "en")).toBe("All demos together, this month: 120 of 300 minutes");
    expect(usageBlockedText(usage, "en")).toBe("This month's practice minutes are used up. You can practise again from 1 January.");
  });

  it("AC-35: warn at 80%, blocked replaces warn at 100%", () => {
    expect(usageBanner({ ...usage, warn: false, blocked: false })).toBeNull();
    expect(usageBanner(usage)).toBe("warn");
    expect(usageBanner({ ...usage, warn: true, blocked: true })).toBe("blocked");
  });
});

describe("error key mapping", () => {
  it("maps send errors", () => {
    expect(sendErrorKey("otp_send_limit")).toBe("otp.tooMany");
    expect(sendErrorKey("otp_locked")).toBe("otp.locked");
    expect(sendErrorKey("otp_send_failed")).toBe("otp.sendFailed");
    expect(sendErrorKey("demo_cannot_login")).toBe("auth.demoCannotLogin");
    expect(sendErrorKey(null)).toBe("error.generic");
  });

  it("maps verify and PIN errors", () => {
    expect(verifyErrorKey("otp_wrong")).toBe("otp.wrong");
    expect(verifyErrorKey("otp_expired")).toBe("otp.expired");
    expect(verifyErrorKey("otp_locked")).toBe("otp.locked");
    expect(verifyErrorKey("phone_in_use")).toBe("auth.phoneInUse");
    expect(pinErrorKey("pin_wrong")).toBe("smode.pinWrong");
    expect(pinErrorKey("pin_locked")).toBe("smode.locked");
  });

  it("DD-4: 401 goes to login, 403 in Staff mode goes to M1, never on the demo path", () => {
    expect(deniedPath(401, false, false)).toBe("/login?ended=1");
    expect(deniedPath(403, true, false)).toBe("/staff-mode");
    expect(deniedPath(403, false, false)).toBeNull();
    expect(deniedPath(401, false, true)).toBeNull();
  });
});
