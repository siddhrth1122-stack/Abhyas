// Wide-screen layout checks AC-B2 to AC-B5 (spec-clarifications 17.2, PM-91 to PM-94).
// Saves a screenshot of each screen at 1280x800 and 390x844 to test-results/layout/ for the user to review.

import { expect, test, type Page } from "@playwright/test";
import { t } from "../src/lib/copy";
import { PERSONAS } from "./personas";

const OUT = "test-results/layout";
const p = PERSONAS[0];
const WIDE = 1120;
const NARROW = 720;

// Same features.ownerFlow mock as the existing owner sim test.
async function ownerFlow(page: Page) {
  await page.route("**/api/config", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, features: { ...body.features, ownerFlow: true } } });
  });
}

async function check(page: Page, name: string, vp: { width: number; height: number }, wide: number | null) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}-${vp.width}x${vp.height}.png`, fullPage: true });
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `${name}: no horizontal scroll`).toBeLessThanOrEqual(innerWidth);
  const box = (await page.locator("main").first().boundingBox())!;
  if (vp.width === 1280 && wide !== null) {
    expect(Math.round(box.width), `${name}: container width`).toBe(wide);
    expect(Math.abs(box.x - (vp.width - box.x - box.width)), `${name}: centred`).toBeLessThanOrEqual(1);
  }
  if (vp.width === 390) expect({ x: box.x, width: box.width }, `${name}: phone container`).toEqual({ x: 0, width: 390 });
}

for (const vp of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`layout ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });
    const lg = vp.width >= 1024;

    test("staff flow, briefing, call screen and scorecard", async ({ page }) => {
      await page.goto("/");
      await check(page, "home", vp, NARROW);
      await page.getByRole("button", { name: /Staff/ }).click();
      await page.getByRole("button", { name: p.staff, exact: true }).waitFor();
      await check(page, "staff", vp, NARROW);
      await page.getByRole("button", { name: p.staff, exact: true }).click();
      await page.getByRole("button", { name: p.langButton, exact: true }).waitFor();
      await check(page, "staff-language", vp, NARROW);
      await page.getByRole("button", { name: p.langButton, exact: true }).click();
      const situation = page.getByRole("button", { name: /Early check-in/ });
      await situation.waitFor();
      await check(page, "staff-situations", vp, WIDE);
      if (lg) {
        // AC-B5: guest list to the right of the situation list.
        const left = (await situation.boundingBox())!;
        const right = (await page.getByRole("heading", { level: 2, name: t("persona.title", p.lang) }).boundingBox())!;
        expect(right.x).toBeGreaterThan(left.x + left.width);
      }
      await situation.click();
      await page.getByRole("button", { name: new RegExp(p.persona.replace(".", "\\.")) }).click();
      await page.waitForSelector('[data-testid="briefing-text"]');
      await check(page, "practice-briefing", vp, NARROW);
      await page.getByRole("button", { name: t("briefing.start", p.lang) }).click();
      const end = page.getByRole("button", { name: t("call.end", p.lang) });
      await end.waitFor();
      await check(page, "practice-call", vp, NARROW);
      await page.waitForSelector('[data-voice-state="speaking"]', { timeout: 20_000 });
      await end.click();
      await page.getByTestId("scorecard").waitFor({ timeout: 60_000 });
      await check(page, "practice-scorecard", vp, WIDE);
      if (lg) {
        // AC-B5: score rows in two columns.
        const rows = page.getByTestId("scorecard").locator("div.lg\\:grid").first().locator(":scope > :not(h2)");
        const a = (await rows.nth(0).boundingBox())!;
        const b = (await rows.nth(1).boundingBox())!;
        expect(b.x).toBeGreaterThan(a.x + a.width);
      }
    });

    test("owner screens", async ({ page }) => {
      await ownerFlow(page);
      await page.goto("/owner");
      const list = page.locator("main ul").first();
      await list.waitFor();
      await check(page, "owner", vp, WIDE);
      if (lg) {
        // AC-B5: actions to the right of the situation list.
        const left = (await list.boundingBox())!;
        const right = (await page.locator('main a[href="/owner/dashboard"]').boundingBox())!;
        expect(right.x).toBeGreaterThan(left.x + left.width);
      }
      await page.goto("/owner/dashboard");
      await check(page, "owner-dashboard", vp, WIDE);
      await page.goto("/owner/new");
      await check(page, "owner-new", vp, NARROW);
    });
  });
}
