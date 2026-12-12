// Simulated user tests per business type and the demo-mode sign-up run (AC-26, AC-61, AC-62). Run with `npm run test:sim`.
// Keyless: sim/run.mjs and playwright.config.ts give the app no provider keys, so only scripted situations can run (LLM off).
// Like sim.spec.ts, the app is built with NEXT_PUBLIC_SIM_SPEECH=1 and `window.__abhyaasSim` replaces the browser recogniser.
// These runs check the flow end to end (taps, call, scorecard, saved attempt); scores are not asserted.

import { expect, test, type Page } from "@playwright/test";
import { t } from "../src/lib/copy";
import { clinicPack } from "../src/lib/seed/packs/clinic";
import { customPack } from "../src/lib/seed/packs/custom";
import { gymPack } from "../src/lib/seed/packs/gym";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { restaurantPack } from "../src/lib/seed/packs/restaurant";
import { retailPack } from "../src/lib/seed/packs/retail";
import { salonPack } from "../src/lib/seed/packs/salon";
import type { Lang, Situation } from "../src/lib/types";

// Every shipped type other than hotel (hotel is SIM-1 to SIM-5 in sim.spec.ts). Business names and first staff are the
// demo businesses of src/lib/server/db/seed.ts (DEMO_BUSINESSES); a name that no longer matches fails at the first tap.
const TYPES: { type: string; bizId: string; card: RegExp; staff: string; pack: Situation[] }[] = [
  { type: "restaurant", bizId: "swad-restaurant", card: /Swad Restaurant/, staff: "Arjun", pack: restaurantPack },
  { type: "retail", bizId: "sharma-general-store", card: /Sharma General Store/, staff: "Imran", pack: retailPack },
  { type: "salon", bizId: "roop-salon", card: /Roop Salon/, staff: "Sana", pack: salonPack },
  { type: "clinic", bizId: "sehat-clinic", card: /Sehat Clinic/, staff: "Meena", pack: clinicPack },
  { type: "gym", bizId: "fit-zone-gym", card: /Fit Zone Gym/, staff: "Karan", pack: gymPack },
  { type: "custom", bizId: "mobile-repair-centre", card: /Mobile Repair Centre/, staff: "Amit", pack: customPack },
];

const LANG_BUTTON: Record<Lang, string> = { hi: "हिन्दी", hinglish: "Hinglish", en: "English" };

// One neutral, polite line per language: no banned phrase, so every scripted guest keeps its normal course.
const LINE: Record<Lang, string> = {
  en: "I am sorry about this, please wait a moment, we will help you right away",
  hinglish: "Sorry sir, thoda wait kijiye, hum abhi aapki madad karte hain",
  hi: "माफ़ कीजिए, थोड़ा इंतज़ार कीजिए, हम अभी आपकी मदद करते हैं",
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Attempt = { situationId: string; personaId: string; endReason: string; result: { score: number; passed: boolean }; turns: unknown[] };

async function attempts(page: Page, biz: string): Promise<Attempt[]> {
  const r = await page.request.get(`/api/attempts?biz=${biz}`);
  expect(r.ok()).toBe(true);
  return (await r.json()).attempts as Attempt[];
}

async function say(page: Page, text: string): Promise<void> {
  await page.evaluate(async (text) => {
    const sim = (window as unknown as { __abhyaasSim: { say(t: string, o: object): Promise<void> } }).__abhyaasSim;
    const deadline = performance.now() + 5000;
    for (;;) {
      try {
        await sim.say(text, {});
        return;
      } catch (e) {
        if ((e as Error).message !== "mic_off" || performance.now() > deadline) throw e;
        await new Promise((r) => setTimeout(r, 25));
      }
    }
  }, text);
}

// One staff turn with push-to-talk: wait until `ptt` is enabled, click, say, click again if still recording.
async function staffSay(page: Page, text: string) {
  const ptt = page.getByTestId("ptt");
  await expect(ptt).toBeEnabled({ timeout: 30_000 });
  const n = await page.evaluate(() => (window as unknown as { __abhyaasSim: { timeline: { ev: string }[] } }).__abhyaasSim.timeline.filter((e) => e.ev === "rec_start").length);
  await ptt.click();
  await page.waitForFunction(
    (n) => (window as unknown as { __abhyaasSim: { timeline: { ev: string }[] } }).__abhyaasSim.timeline.filter((e) => e.ev === "rec_start").length > n,
    n,
    { timeout: 5000 },
  );
  await say(page, text);
  if ((await ptt.getAttribute("aria-pressed")) === "true") await ptt.click();
}

// Starts the call from the briefing and says `LINE[lang]` each time it is the staff member's turn, until the scorecard.
async function callToScorecard(page: Page, lang: Lang) {
  await page.getByRole("button", { name: t("briefing.start", lang), exact: true }).click();
  for (let turn = 0; turn < 10; turn++) {
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="scorecard"]') !== null ||
        document.querySelector("[data-voice-state]")?.getAttribute("data-voice-state") === "listening",
      null,
      { timeout: 60_000 },
    );
    if ((await page.getByTestId("scorecard").count()) > 0) break;
    await staffSay(page, LINE[lang]);
    await page.waitForFunction(
      () => document.querySelector("[data-voice-state]")?.getAttribute("data-voice-state") !== "listening",
      null,
      { timeout: 10_000 },
    );
  }
  await expect(page.getByTestId("scorecard")).toBeVisible({ timeout: 30_000 });
}

// S3 language, S4 situation and persona, as in sim.spec.ts `openBriefing`.
async function pickToBriefing(page: Page, lang: Lang, situationTitle: string, personaName: string) {
  await page.getByRole("button", { name: LANG_BUTTON[lang], exact: true }).click();
  await page.getByRole("button", { name: situationTitle }).first().click();
  await page.getByRole("button", { name: new RegExp("^" + escape(personaName)) }).click();
  await page.waitForSelector('[data-testid="briefing-text"]');
}

// AC-26 and AC-61: for each other shipped type, one keyless call per persona of its scripted situation.
for (const ty of TYPES) {
  const sit = ty.pack.find((s) => s.personas.some((p) => p.script !== null));
  if (!sit) throw new Error(`${ty.type}: no scripted situation in the starter pack`);
  for (const p of sit.personas.filter((x) => x.script !== null)) {
    test(`${ty.type}: ${sit.id} with ${p.name} (${p.language})`, async ({ page }) => {
      const before = (await attempts(page, ty.bizId)).length;
      await page.goto("/");
      await page.getByRole("button", { name: /^Try a demo/ }).click(); // A1 main view (OQ-59)
      await page.getByRole("button", { name: ty.card }).click(); // A1 demo view
      await page.waitForURL(new RegExp(`/demo\\?biz=${ty.bizId}`)); // D1
      await page.getByRole("button", { name: /^Staff/ }).click();
      await page.getByRole("button", { name: new RegExp(`^${ty.staff}`) }).click();
      await pickToBriefing(page, p.language, sit.title[p.language], p.name);
      await callToScorecard(page, p.language);
      const list = await attempts(page, ty.bizId);
      expect(list.length, "one new attempt").toBe(before + 1);
      expect(list[0].situationId).toBe(sit.id);
      expect(list[0].personaId).toBe(p.id);
      expect(list[0].turns.length).toBeGreaterThan(0);
      expect(typeof list[0].result.score).toBe("number");
    });
  }
}

// AC-62 (demo setup): sign up as a new owner with the on-screen code, add a staff member, complete a keyless call in
// Staff mode, and see it on the dashboard. Copy is read in Hinglish, the default language of a fresh browser.
test("AC-62 sign up, add staff, keyless call in Staff mode, dashboard", async ({ page }) => {
  const L: Lang = "hinglish";
  const PIN = "4321";
  const staffName = "Simran Staff";
  const sit = hotelPack[0]; // a new Hotel business is seeded with the hotel starter pack; its first situation is scripted
  const persona = sit.personas.find((p) => p.script !== null && p.language === "en")!;

  // A1 -> A2 -> A3 -> A4
  await page.goto("/");
  await page.getByRole("button", { name: /^Sign up/ }).click();
  await page.fill("#phone", "9876543210");
  await page.fill("#email", "sim.owner@example.com");
  await page.getByTestId("consent-check").check();
  await page.getByRole("button", { name: t("auth.continue", L), exact: true }).click();
  const banner = await page.getByText(/^Demo code: \d{6}$/).textContent();
  const code = /(\d{6})/.exec(banner ?? "")![1];
  await page.getByLabel(t("otp.label", L)).fill(code);
  await page.getByRole("button", { name: t("otp.verify", L), exact: true }).click();
  await page.fill("#bizName", "Sim Hotel");
  await page.getByRole("button", { name: /^Hotel/ }).click();
  await page.fill("#pin", PIN);
  await page.getByRole("button", { name: t("signup.create", L), exact: true }).click();
  await page.waitForURL("**/owner");

  // O4: add a staff member
  await page.getByRole("link", { name: t("owner.staffLink", L) }).click();
  await page.fill("#staffName", staffName);
  await page.fill("#staffPhone", "9876500011");
  await page.getByRole("button", { name: t("staffm.add", L), exact: true }).click();
  await expect(page.getByText(t("staffm.added", L, { name: staffName }))).toBeVisible();
  await page.getByRole("link", { name: t("common.back", L) }).click();

  // O1 -> M1 -> A7 consent -> S3 -> S4 -> call -> scorecard
  await page.getByRole("button", { name: /^Staff mode/ }).click();
  await page.getByRole("button", { name: new RegExp(`^${staffName}`) }).click();
  await page.getByTestId("consent-check").check();
  await page.getByRole("button", { name: t("auth.continue", L), exact: true }).click();
  await pickToBriefing(page, persona.language, sit.title[persona.language], persona.name);
  await callToScorecard(page, persona.language);

  // Leave Staff mode with the PIN, then the owner dashboard shows the call.
  // The language tapped on S3 is now the app language.
  const P = persona.language;
  await page.goto("/staff-mode");
  await page.getByRole("button", { name: t("smode.exit", P) }).click();
  await page.locator('input[inputmode="numeric"]').fill(PIN);
  await page.getByRole("button", { name: t("auth.continue", P), exact: true }).click();
  await page.waitForURL("**/owner");
  await page.goto("/owner/dashboard");
  const row = page.getByTestId("dashboard-table").getByRole("row").filter({ hasText: staffName });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(sit.title[P]);
});
