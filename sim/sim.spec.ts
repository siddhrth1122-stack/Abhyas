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
  const r = await page.request.get("/api/attempts?biz=hotel-kesar");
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

// Test clicks on `ptt` or `common.micOn` and test Space presses, in page time (spec-clarifications.md 15.8).
const mark = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __testClicks?: number[] };
    (w.__testClicks ??= []).push(performance.now());
  });

const testClicks = (page: Page) => page.evaluate(() => (window as unknown as { __testClicks?: number[] }).__testClicks ?? []);

async function markedClick(page: Page, name: string) {
  await mark(page);
  await page.getByRole("button", { name, exact: true }).click();
}

// AC-83 (spec-clarifications.md 15.8, reproduction for rule 5): every `rec_start` on S5, S6 and S7 is within
// 500 ms after a test click on `ptt` or `common.micOn`, or a test Space press.
async function micCheck(page: Page) {
  const tl = await timeline(page);
  const clicks = await testClicks(page);
  for (const r of tl) {
    if (r.ev !== "rec_start") continue;
    expect(clicks.some((c) => r.t >= c && r.t - c <= 500), `rec_start at ${Math.round(r.t)} ms without a test click`).toBe(true);
  }
}

const recStarts = async (page: Page) => (await timeline(page)).filter((e) => e.ev === "rec_start").length;

const waitRecCount = (page: Page, ev: "rec_start" | "rec_end", n: number) =>
  page.waitForFunction(
    ([ev, n]) => (window as unknown as { __abhyaasSim: { timeline: Timeline } }).__abhyaasSim.timeline.filter((e) => e.ev === ev).length > (n as number),
    [ev, n] as const,
    { timeout: 5000 },
  );

// S6 staff turn (15.8): wait until `ptt` is enabled, click it, wait for `rec_start`, say, click it again (only
// if still recording: a Hard interruption can end the turn first). Returns how long the feed emitted.
async function staffSay(page: Page, text: string, opts: { confidence?: number; wordMs?: number } = {}): Promise<number> {
  const ptt = page.getByTestId("ptt");
  await expect(ptt).toBeEnabled({ timeout: 20_000 });
  const n = await recStarts(page);
  await mark(page);
  await ptt.click();
  await waitRecCount(page, "rec_start", n);
  const emitted = text === "" ? 0 : await say(page, text, opts);
  if ((await ptt.getAttribute("aria-pressed")) === "true") {
    await mark(page);
    await ptt.click();
  }
  return emitted;
}

// AC-73 (spec-clarifications.md 14.4, upper bound removed by 15.7): every recogniser start after app speech is
// at least 2,000 ms after the latest utterance end, except a start within 500 ms after a recorded test click.
async function gapCheck(page: Page, clicks: number[] = []) {
  const tl = await timeline(page);
  clicks = [...clicks, ...(await testClicks(page))];
  for (const r of tl) {
    if (r.ev !== "rec_start") continue;
    const ends = tl.filter((e) => e.ev === "utt_end" && e.t <= r.t).map((e) => e.t);
    if (ends.length === 0) continue;
    if (clicks.some((c) => r.t >= c && r.t - c <= 500)) continue;
    const gap = r.t - Math.max(...ends);
    expect(gap, `rec_start at ${Math.round(r.t)} ms: gap after the latest utt_end`).toBeGreaterThanOrEqual(2000);
  }
}

// Taps for the demo business (A1, D1 with biz=hotel-kesar), name, language, situation and persona (4.15, AC-61).
async function openBriefing(page: Page, p: SimPersona) {
  await page.goto("/");
  await page.getByRole("button", { name: /^Try a demo/ }).click(); // OQ-59
  await page.getByRole("button", { name: /Hotel Kesar/ }).click();
  await page.waitForURL(/\/demo\?biz=hotel-kesar/);
  await page.getByRole("button", { name: /^Staff/ }).click();
  await page.getByRole("button", { name: new RegExp(`^${p.staff}`) }).click();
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
  await micCheck(page);
  expect(a.feedback.text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(75);
  return a;
}

async function runCall(page: Page, p: SimPersona) {
  for (const step of p.steps) {
    if (step.kind === "say" || step.kind === "ptt") {
      await waitVs(page, "listening");
      await staffSay(page, step.text, step.kind === "say" ? step : {});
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
  // AC-84: after the briefing the mic stays closed; the start command is heard only after a common.micOn tap.
  await idleAfterSpeech(page, !quirks);
  await markedClick(page, t("common.micOn", p.lang));
  await say(page, p.start);
  await runCall(page, p);
  const captions = await endedCaptions(page);
  const s = sharmaScript;
  expect(captions).toEqual([s.opening, ...s.pushbacks, s.acceptance].map((l) => l.roman));
  await commonChecks(page, p, before);
  // AC-84 on S7: idle after the coach feedback, no voice hint while idle.
  await idleAfterSpeech(page, !quirks, 30_000);
  await expect(page.getByText(t("result.voiceHint", p.lang))).toHaveCount(0);
  await markedClick(page, t("common.micOn", p.lang));
  await say(page, p.onScorecard!);
  await expect(page.getByTestId("briefing-guest")).toHaveText(t("briefing.guest", p.lang, { name: "Emma", difficulty: t("difficulty.easy", p.lang) }));
  await gapCheck(page);
  await micCheck(page);
}

// AC-84: after app or coach speech the voice state is idle within 500 ms of the last utt_end, and (when `strict`)
// no rec_start follows for 5,000 ms.
async function idleAfterSpeech(page: Page, strict: boolean, timeout = 20_000) {
  await waitVs(page, "speaking", timeout);
  const idleAt = (await (
    await page.waitForFunction(
      () => document.querySelector("[data-voice-state]")?.getAttribute("data-voice-state") === "idle" && performance.now(),
      null,
      { timeout: 60_000, polling: 20 },
    )
  ).jsonValue()) as number;
  if (!strict) return;
  const tl = await timeline(page);
  const ends = tl.filter((e) => e.ev === "utt_end" && e.t <= idleAt).map((e) => e.t);
  expect(idleAt - Math.max(...ends), "idle within 500 ms after the last utt_end").toBeLessThanOrEqual(500);
  const n = await recStarts(page);
  await page.waitForTimeout(5000);
  expect(await recStarts(page), "no rec_start in the 5,000 ms after the speech").toBe(n);
  await expect(page.locator('[data-voice-state="idle"]')).toHaveCount(1);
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
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
  await runCall(page, p);
  const captions = await endedCaptions(page);
  const g = guptaScript;
  expect(captions).toEqual(
    [g.opening.roman, "Pata nahi? Aise kaise? Hum bachchon ke saath hain, kuch toh bataiye.", ...g.pushbacks.map((l) => l.roman), g.acceptance.roman],
  );
  await expect(page.getByTestId("row-banned")).toHaveCount(1);
  await commonChecks(page, p, before);
  await page.getByRole("button", { name: t("result.retry", p.lang), exact: true }).click();
  await expect(page.getByTestId("briefing-guest")).toHaveText(
    t("briefing.guest", p.lang, { name: "Mrs. Gupta", difficulty: t("difficulty.medium", p.lang) }),
  );
  await gapCheck(page);
});

test("SIM-3 English speaker who forgets luggage and time", async ({ page }) => {
  const p = byId["SIM-3"];
  const before = (await attempts(page)).length;
  await openBriefing(page, p);
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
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
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
  const unclear = sharmaScript.unclear.roman;
  expect(unclear).toBe("Sorry, aawaz clear nahi aayi, phir se boliye?");
  // Three unclear turns: each gives the unclear guest line and the call.bannerUnclear banner.
  for (let i = 0; i < 3; i++) {
    await waitVs(page, "listening");
    await staffSay(page, "haan", { confidence: 0.3 });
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
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
  await waitVs(page, "listening");
  const [long, , quit] = p.steps as [{ text: string; wordMs: number }, unknown, { text: string }];
  expect(long.text.split(" ")).toHaveLength(44);
  const emitted = await staffSay(page, long.text, { wordMs: long.wordMs });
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
  await staffSay(page, quit.text);
  await page.waitForSelector('[data-testid="scorecard"]', { timeout: 20_000 });
  const a = await commonChecks(page, p, before, [resumeAt]);
  expect(a.turns.find((x) => x.speaker === "staff")?.status).toBe("interrupted");
  const note = page.getByTestId("interruption-note");
  await expect(note).toContainText(t("result.interrupted", p.lang));
  await expect(note).toContainText("call khatam");
  await expect(note).toContainText(t("result.notScored", p.lang));
});

// Last utt_end in page time.
const lastUttEnd = async (page: Page) => Math.max(...(await timeline(page)).filter((e) => e.ev === "utt_end").map((e) => e.t));

// Page time when `ptt` becomes enabled.
const enabledAt = async (page: Page) =>
  (await (
    await page.waitForFunction(
      () => {
        const b = document.querySelector('[data-testid="ptt"]') as HTMLButtonElement | null;
        return b !== null && !b.disabled && performance.now();
      },
      null,
      { timeout: 20_000, polling: 20 },
    )
  ).jsonValue()) as number;

// AC-85 and AC-87 (spec-clarifications.md 15.8): push-to-talk button states and the Space key.
test("AC-85 and AC-87 push-to-talk button states and Space", async ({ page }) => {
  const p = byId["SIM-3"];
  const first = p.steps.find((x) => x.kind === "say") as { text: string };
  await openBriefing(page, p);
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
  const ptt = page.getByTestId("ptt");
  // Opening line: disabled while speaking and for at least 2,000 ms after its last utt_end.
  await waitVs(page, "speaking");
  await expect(ptt).toBeDisabled();
  let at = await enabledAt(page);
  expect(at - (await lastUttEnd(page))).toBeGreaterThanOrEqual(2000);
  await expect(ptt).toHaveAttribute("aria-pressed", "false");
  await expect(ptt).toHaveText(t("call.pttButton", p.lang));
  // AC-87: Space with focus on the button toggles once per press.
  await ptt.focus();
  let n = await recStarts(page);
  await mark(page);
  await page.keyboard.press("Space");
  await waitRecCount(page, "rec_start", n);
  await page.waitForTimeout(300);
  expect(await recStarts(page)).toBe(n + 1);
  // AC-85 recording state.
  await expect(ptt).toHaveAttribute("aria-pressed", "true");
  await expect(ptt).toHaveText(t("call.pttStop" as Parameters<typeof t>[0], p.lang)); // new key (15.6)
  await say(page, first.text);
  const ends = (await timeline(page)).filter((e) => e.ev === "rec_end").length;
  await page.keyboard.press("Space");
  await waitRecCount(page, "rec_end", ends);
  // After the second toggle: disabled until the guest reply starts, and while it is spoken.
  await expect(ptt).toBeDisabled();
  await waitVs(page, "speaking");
  await expect(ptt).toBeDisabled();
  at = await enabledAt(page);
  expect(at - (await lastUttEnd(page))).toBeGreaterThanOrEqual(2000);
  // AC-87: holding Space (auto-repeat) gives one toggle.
  n = await recStarts(page);
  await mark(page);
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await waitRecCount(page, "rec_start", n);
  await page.waitForTimeout(300);
  expect(await recStarts(page)).toBe(n + 1);
  await expect(ptt).toHaveAttribute("aria-pressed", "true");
  // AC-87: Space with focus on End does not end the call (it toggles push-to-talk instead).
  await page.getByRole("button", { name: t("call.end", p.lang), exact: true }).focus();
  await mark(page);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-voice-state="ended"]')).toHaveCount(0);
  await expect(page.getByText(t("ended.title", p.lang))).toHaveCount(0);
  await micCheck(page);
  expect((await simState(page)).overlaps).toBe(0);
});

// AC-88 (spec-clarifications.md 15.8): three empty turns in a row show no call.pttNotice; the call continues.
test("AC-88 no push-to-talk notice after 3 empty turns", async ({ page }) => {
  const p = byId["SIM-3"];
  await openBriefing(page, p);
  await page.getByRole("button", { name: t("briefing.start", p.lang), exact: true }).click();
  for (let i = 0; i < 3; i++) {
    await waitVs(page, "listening");
    await staffSay(page, "");
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid="bubble-guest"]').length === n, i + 2, { timeout: 10_000 });
    await expect(page.getByText(t("call.bannerUnclear", p.lang))).toHaveCount(1);
  }
  await expect(page.getByText(t("call.pttNotice", p.lang))).toHaveCount(0);
  await waitVs(page, "listening");
  await expect(page.getByTestId("ptt")).toBeEnabled({ timeout: 10_000 });
  await expect(page.getByText(t("call.pttNotice", p.lang))).toHaveCount(0);
  await micCheck(page);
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

// AC-A7 (spec-clarifications.md 17.1, PM-87): keep Easy and Medium only. The sim server has no LLM, so the two
// LLM routes (extract, personas) are mocked with a seed situation's data; POST and PATCH /api/situations are real.
test("AC-A7 owner keeps Easy and Medium only", async ({ page }) => {
  await page.route("**/api/config", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, features: { ...body.features, ownerFlow: true } } });
  });
  const seed = (await (await page.request.get("/api/situations/sit-early-checkin?biz=hotel-kesar")).json()).situation;
  const { id: _id, personas: seedPersonas, source: _source, createdAt: _createdAt, ...draft } = seed;
  const personas = (seedPersonas as Record<string, unknown>[]).map((p) => {
    const { id: _pid, script: _s, pushbacks: _pb, interruptAfterSec: _i, voice: _v, ...rest } = p;
    return rest;
  });
  expect(personas.map((p) => p.difficulty).sort()).toEqual(["easy", "hard", "medium"]);
  await page.route("**/api/owner/extract*", (route) =>
    route.fulfill({ json: { draft, readBack: { text: "Theek hai?", tts: "ठीक है?" }, changes: [], unclear: false } }),
  );
  await page.route("**/api/owner/personas*", (route) => route.fulfill({ json: { personas } }));

  await page.goto("/owner/new?biz=hotel-kesar");
  await waitVs(page, "listening");
  await say(page, "Early check-in, kamra taiyaar nahi");
  await waitNotListening(page, 20_000);
  await waitVs(page, "listening");
  await say(page, "haan");

  const confirm = page.getByTestId("persona-keep-confirm").getByRole("button");
  await expect(confirm).toHaveText(t("owner.keepAll", "hinglish"), { timeout: 20_000 });
  for (const d of ["easy", "medium", "hard"]) await expect(page.getByTestId(`persona-keep-${d}`)).toBeChecked();
  await page.getByTestId("persona-keep-hard").uncheck();
  await expect(confirm).toHaveText(t("owner.keepSelected", "hinglish"));

  const patchReq = page.waitForRequest((r) => r.method() === "PATCH" && r.url().includes("/api/situations/"));
  const patchRes = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/api/situations/"));
  await confirm.click();
  const body = (await patchReq).postDataJSON() as { personas: { difficulty: string; name: string }[] };
  expect(body.personas.map((p) => p.difficulty)).toEqual(["easy", "medium"]);
  const res = await patchRes;
  expect(res.status()).toBe(200);
  await expect(page.getByText(t("owner.saved", "hinglish"))).toBeVisible({ timeout: 10_000 });

  const id = decodeURIComponent(new URL(res.url()).pathname.split("/").pop()!);
  const saved = (await (await page.request.get(`/api/situations/${encodeURIComponent(id)}?biz=hotel-kesar`)).json()).situation;
  expect(saved.personas.map((p: { difficulty: string }) => p.difficulty)).toEqual(["easy", "medium"]);
});
