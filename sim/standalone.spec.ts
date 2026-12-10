// Standalone runtime check (QA B-1, M-1). Run with `npm run test:standalone`. The server binds 0.0.0.0 as in Docker,
// so request.url has host 0.0.0.0:3101 while the browser sends Host and Origin localhost:3101.

import { expect, test } from "@playwright/test";

test("a browser POST from http://localhost to the standalone server is not refused by the Origin check", async ({ page }) => {
  await page.goto("/signup");
  const res = await page.evaluate(async () => {
    const r = await fetch("/api/auth/signup/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "9811111111", email: "owner@example.com", consent: true, noticeVersion: "1" }),
    });
    return { status: r.status, body: await r.json() };
  });
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
});
