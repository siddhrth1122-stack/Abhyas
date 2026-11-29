// Simulated user tests SIM-1 to SIM-5 (spec 4.15, D-42, AC-52). Run with `npm run test:sim`.
// The app is built with NEXT_PUBLIC_SIM_SPEECH=1, so `window.__abhyaasSim` (lib/voice/simFeed.ts) replaces the
// browser recogniser and speech synthesis. These runs check the flow; they are not tests with real staff (OQ-5).

import { expect, test, type Page } from "@playwright/test";
import { t } from "../src/lib/copy";
import { emmaScript, guptaScript, sharmaScript } from "../src/lib/seed/scripts";
import { PERSONAS, type SimPersona } from "./personas";

type SimEvent = { event: string; t: number; data: Record<string, unknown> };
type Attempt = {
  endReason: string;
  pushToTalkUsed: boolean;
  turns: { speaker: string; status: string }[];
  result: { score: number; passed: boolean };
  feedback: { text: string };
};

const SITUATION = { hi: "जल्दी चेक-इन, कमरा तैयार नहीं", hinglish: "Early check-in, room ready nahi", en: "Early check-in, room not ready" };

async function attempts(page: Page): Promise<Attempt[]> {
  const r = await page.request.get("/api/attempts");
  expect(r.ok()).toBe(true);
  return (await r.json()).attempts as Attempt[];
}

async function waitVs(page: Page, state: string, timeout = 20_000) {
  await page.waitForSelector(`[data-voice-state="${state}"]`, { timeout });
}

async function waitNotListening(page: Page, timeout = 10_000) {
  await page.waitForFunction(() => document.querySelector("[data-voice-state]")?.getAttribute("data-voice-state") !== "listening", null, {
    timeout,
  });
}

// Says `text` through the feed and returns how long the feed emitted, in ms. The voice state is "listening" before
// the call; the recogniser can start a few ms later, so a "mic_off" rejection is retried for up to 5 s.
async function say(page: Page, text: string, opts: { confidence?: number; wordMs?: number } = {}): Promise<number> {
  return page.evaluate(
    async ([text, opts]) => {
      const sim = (window as unknown as { __abhyaasSim: { say(t: string, o: object): Promise<void> } }).__abhyaasSim;
      const deadline = performance.now() + 5000;
      for (;;) {
        const t0 = performance.now();
        try {
          await sim.say(text, opts);
          return performance.now() - t0;
        } catch (e) {
          if ((e as Error).message !== "mic_off" || performance.now() > deadline) throw e;
          await new Promise((r) => setTimeout(r, 25));
        }
      }
    },
    [text, opts] as const,
  );
}

const guestCaptions = (page: Page) =>
  page.$$eval('[data-testid="bubble-guest"]', (els) => els.map((e) => e.querySelectorAll("span")[1]?.textContent ?? ""));

// The guest captions on the ended call screen, before the scorecard replaces it.
async function endedCaptions(page: Page): Promise<string[]> {
  await waitVs(page, "ended", 15_000);
  const captions = await guestCaptions(page);
  await page.waitForSelector('[data-testid="scorecard"]', { timeout: 20_000 });
  return captions;
}

const simState = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __abhyaasSim: { events: unknown[]; overlaps: number } }).__abhyaasSim;
    return { events: s.events as SimEvent[], overlaps: s.overlaps };
  });

type Timeline = { ev: "rec_start" | "rec_end" | "utt_start" | "utt_end"; t: number }[];

const timeline = (page: Page) =>
  page.evaluate(() => (window as unknown as { __abhyaasSim: { timeline: Timeline } }).__abhyaasSim.timeline);

// Page time (performance.now()) of a test click, for the AC-73 exemption.
const clickTime = (page: Page) => page.evaluate(() => performance.now());

// AC-73 (spec-clarifications.md 14.4): every recogniser start after app speech is 2,000 to 3,000 ms after the
// latest utterance end, except a start within 500 ms after a recorded test click.
async function gapCheck(page: Page, clicks: number[] = []) {
  const tl = await timeline(page);
  for (const r of tl) {
    if (r.ev !== "rec_start") continue;
    const ends = tl.filter((e) => e.ev === "utt_end" && e.t <= r.t).map((e) => e.t);
    if (ends.length === 0) continue;
    if (clicks.some((c) => r.t >= c && r.t - c <= 500)) continue;
    const gap = r.t - Math.max(...ends);
    expect(gap, `rec_start at ${Math.round(r.t)} ms: gap after the latest utt_end`).toBeGreaterThanOrEqual(2000);
    expect(gap, `rec_start at ${Math.round(r.t)} ms: gap after the latest utt_end`).toBeLessThanOrEqual(3000);
  }
}

// Taps for name, language, situation and persona (4.15).
async function openBriefing(page: Page, p: SimPersona) {
  await page.goto("/");
  await page.getByRole("button", { name: /Staff/ }).click();
  await page.getByRole("button", { name: p.staff, exact: true }).click();
  await page.getByRole("button", { name: p.langButton, exact: true }).click();
  await page.getByRole("button", { name: SITUATION[p.lang] }).click();
  await page.getByRole("button", { name: new RegExp(p.persona.replace(".", "\\.")) }).click();
  await page.waitForSelector('[data-testid="briefing-text"]');
}

// Common checks for every run (4.15).
async function commonChecks(page: Page, p: SimPersona, before: number, clicks: number[] = []): Promise<Attempt> {
  const list = await attempts(page);
  expect(list.length, "one new attempt").toBe(before + 1);
  const a = list[0];
  expect({ endReason: a.endReason, score: a.result.score, passed: a.result.passed }).toEqual(p.expect);

  const { events, overlaps } = await simState(page);
  const replies = events.filter((e) => e.event === "guest_audio_start");
  expect(replies.length).toBeGreaterThan(0);
  for (const g of replies) {
    const i = events.indexOf(g);
    const end = events
      .slice(0, i)
      .reverse()
      .find((e) => e.event === "turn_end" && e.data.callId === g.data.callId);
    // The opening has no staff turn before it; every reply has one.
    if (!end) {
      expect(events.slice(0, i).some((e) => e.event === "guest_audio_start" && e.data.callId === g.data.callId), "only the opening has no turn_end").toBe(false);
      continue;
    }
    expect(g.t - end.t, `guest_audio_start for turn ${String(g.data.turnIndex)}`).toBeLessThanOrEqual(2500);
  }
  expect(overlaps, "recogniser not running while a guest or app utterance was spoken").toBe(0);
  await gapCheck(page, clicks);
  expect(a.feedback.text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(75);
  return a;
}

async function runCall(page: Page, p: SimPersona) {
  for (const step of p.steps) {
    if (step.kind === "say") {
      await waitVs(page, "listening");
      await say(page, step.text, step);
      await waitNotListening(page);
    } else if (step.kind === "ptt") {
      await waitVs(page, "listening");
      const box = await page.getByTestId("ptt").boundingBox();
      if (!box) throw new Error("push-to-talk button not visible");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await say(page, step.text);
      await page.mouse.up();
      await waitNotListening(page);
    } else {
      await waitVs(page, "paused", 40_000);
      await page.getByRole("button", { name: t("paused.resume", p.lang) }).click();
    }
  }
}

const byId = Object.fromEntries(PERSONAS.map((p) => [p.id, p]));

async function sim1(page: Page, quirks?: { earlyEndMs: number; errorFirst: boolean }) {
  const p = byId["SIM-1"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  if (quirks) {
    await page.evaluate((q) => {
      (window as unknown as { __abhyaasSim: { quirks: object } }).__abhyaasSim.quirks = q;
    }, quirks);
  }
  await waitVs(page, "listening");
  await say(page, p.start);
  await runCall(page, p);
  const captions = await endedCaptions(page);
  const s = sharmaScript;
  expect(captions).toEqual([s.opening, ...s.pushbacks, s.acceptance].map((l) => l.roman));
  await commonChecks(page, p, before);
  await waitVs(page, "listening", 30_000);
  await say(page, p.onScorecard!);
  await expect(page.getByTestId("briefing-guest")).toHaveText(t("briefing.guest", p.lang, { name: "Emma", difficulty: t("difficulty.easy", p.lang) }));
  await gapCheck(page);
}

test("SIM-1 Careful Hinglish speaker", async ({ page }) => {
  await sim1(page);
});

// AC-75 SIM-6 Chrome quirks (spec-clarifications.md 14.4, reproduction of C-3): the SIM-1 run with each quirk.
test("SIM-6 Chrome quirk: onend 1,500 ms early", async ({ page }) => {
  await sim1(page, { earlyEndMs: 1500, errorFirst: false });
});

test("SIM-6 Chrome quirk: onerror before onstart", async ({ page }) => {
  await sim1(page, { earlyEndMs: 0, errorFirst: true });
});

test("SIM-2 Hindi speaker who says the banned phrase", async ({ page }) => {
  const p = byId["SIM-2"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  await waitVs(page, "listening");
  await say(page, p.start);
  await runCall(page, p);
  const captions = await endedCaptions(page);
  const g = guptaScript;
  expect(captions).toEqual(
    [g.opening.roman, "Pata nahi? Aise kaise? Hum bachchon ke saath hain, kuch toh bataiye.", ...g.pushbacks.map((l) => l.roman), g.acceptance.roman],
  );
  await expect(page.getByTestId("row-banned")).toHaveCount(1);
  await commonChecks(page, p, before);
  await waitVs(page, "listening", 30_000);
  await say(page, p.onScorecard!);
  await expect(page.getByTestId("briefing-guest")).toHaveText(
    t("briefing.guest", p.lang, { name: "Mrs. Gupta", difficulty: t("difficulty.medium", p.lang) }),
  );
  await gapCheck(page);
});

test("SIM-3 English speaker who forgets luggage and time", async ({ page }) => {
  const p = byId["SIM-3"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  await waitVs(page, "listening");
  await say(page, p.start);
  await runCall(page, p);
  const captions = await endedCaptions(page);
  const e = emmaScript;
  expect(captions).toEqual([e.opening, e.pushbacks[0], e.acceptance].map((l) => l.roman));
  const a = await commonChecks(page, p, before);
  const start = "You apologised well, but you did not offer to keep the luggage. Try saying: 'We can keep your luggage here for you.'";
  expect(a.feedback.text.startsWith(start)).toBe(true);
  await expect(page.getByTestId("feedback")).toHaveText(new RegExp("^" + start.replace(/[.?'()]/g, "\\$&")));
});

test("SIM-4 Noisy lobby", async ({ page }) => {
  const p = byId["SIM-4"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  await waitVs(page, "listening");
  await say(page, p.start);
  const unclear = sharmaScript.unclear.roman;
  expect(unclear).toBe("Sorry, aawaz clear nahi aayi, phir se boliye?");
  // Three unclear turns: each gives the unclear guest line and the call.bannerUnclear banner.
  for (let i = 0; i < 3; i++) {
    await waitVs(page, "listening");
    await expect(page.getByTestId("ptt")).toHaveCount(0);
    await say(page, "haan", { confidence: 0.3 });
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="bubble-guest"]').length === n, i + 2, { timeout: 10_000 });
    expect((await guestCaptions(page))[i + 1]).toBe(unclear);
    await expect(page.getByText(t("call.bannerUnclear", p.lang))).toHaveCount(1);
  }
  await waitVs(page, "listening");
  await expect(page.getByTestId("ptt")).toBeVisible();
  await runCall(page, { ...p, steps: p.steps.slice(3) });
  const captions = await endedCaptions(page);
  const s = sharmaScript;
  expect(captions).toEqual(
    [s.opening, s.unclear, s.unclear, s.unclear, ...s.pushbacks, s.acceptance].map((l) => l.roman),
  );
  const a = await commonChecks(page, p, before);
  expect(a.turns.filter((x) => x.status === "unclear")).toHaveLength(3);
  expect(a.pushToTalkUsed).toBe(true);
  // Unclear turns are not in the result: four counted rows, all done.
  await expect(page.getByTestId("row-done")).toHaveCount(4);
});

test("SIM-5 Long talker who then goes quiet", async ({ page }) => {
  const p = byId["SIM-5"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  await waitVs(page, "listening");
  await say(page, p.start);
  await waitVs(page, "listening");
  const [long, , quit] = p.steps as [{ text: string; wordMs: number }, unknown, { text: string }];
  expect(long.text.split(" ")).toHaveLength(44);
  const emitted = await say(page, long.text, { wordMs: long.wordMs });
  // Cut at 20 s (interruptAfterSec), before the 22 s line ends.
  expect(emitted).toBeGreaterThan(19_000);
  expect(emitted).toBeLessThan(21_500);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="bubble-guest"]').length === 2, null, { timeout: 10_000 });
  expect((await guestCaptions(page))[1].startsWith("Ek minute, ek minute. Ready nahi hai matlab?")).toBe(true);
  // Silence: the nudge after 8 s, then the paused overlay after 20 s.
  await waitVs(page, "listening");
  const quietFrom = Date.now();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="bubble-guest"]').length === 3, null, { timeout: 15_000 });
  const nudgeAfter = Date.now() - quietFrom;
  expect((await guestCaptions(page))[2]).toBe(sharmaScript.silenceNudge.roman);
  // AC-74 (PM-78): 2,000 ms guard plus 8,000 ms of silent listening.
  expect(nudgeAfter).toBeGreaterThan(9_000);
  expect(nudgeAfter).toBeLessThan(12_000);
  // "paused overlay after 20 s": checked as at least 20 s after the silence began (4.4 timings not in the G7 pack).
  await waitVs(page, "paused", 30_000);
  expect(Date.now() - quietFrom).toBeGreaterThanOrEqual(20_000);
  const resumeAt = await clickTime(page);
  await page.getByRole("button", { name: t("paused.resume", p.lang) }).click();
  await waitVs(page, "listening");
  await say(page, quit.text);
  await page.waitForSelector('[data-testid="scorecard"]', { timeout: 20_000 });
  const a = await commonChecks(page, p, before, [resumeAt]);
  expect(a.turns.find((x) => x.speaker === "staff")?.status).toBe("interrupted");
  const note = page.getByTestId("interruption-note");
  await expect(note).toContainText(t("result.interrupted", p.lang));
  await expect(note).toContainText("call khatam");
  await expect(note).toContainText(t("result.notScored", p.lang));
});

// AC-76 (spec-clarifications.md 14.4): O2 opens the mic 2,000 ms after the prompt has really finished.
test("O2 mic guard after the owner prompt", async ({ page }) => {
  await page.route("**/api/config", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, features: { ...body.features, ownerFlow: true } } });
  });
  await page.goto("/owner/new");
  await waitVs(page, "listening");
  await page.waitForFunction(() =>
    (window as unknown as { __abhyaasSim: { timeline: { ev: string }[] } }).__abhyaasSim.timeline.some((e) => e.ev === "rec_start"),
  );
  const tl = await timeline(page);
  const rec = tl.find((e) => e.ev === "rec_start")!;
  const ends = tl.filter((e) => e.ev === "utt_end" && e.t <= rec.t).map((e) => e.t);
  expect(ends.length).toBeGreaterThan(0);
  expect(rec.t - Math.max(...ends)).toBeGreaterThanOrEqual(2000);
  expect((await simState(page)).overlaps).toBe(0);
});
