# Abhyaas Round 2: QA report (round 1 of Round 2 QA)

Date: 10 December 2026. Commit verified: `5676f42` on `claude/inspiring-pascal-9q38l0` (same tree as `ready-for-live`). WP-Q (APK) and WP-R (live setup) are not built and are reported DEFERRED. The round-1 QA report is in `qa-report-round1.md` (not edited).

## Verdict: FAIL

One blocker: in the Docker runtime (the "demo setup" of spec section 11), every browser POST is refused with 403 "Origin not allowed", so no one can sign up, log in or save a practice call in Docker. Everything else that can be checked here passes.

Counts (66 criteria): PASS 47, FAIL 4, DEFERRED 12, NOT TESTABLE HERE 3.

## Environment and commands

| Check | Result |
|---|---|
| `npx vitest run` | 59 files, 766 tests passed (101.6 s) |
| `npx tsc --noEmit` | exit 0. `git status` afterwards showed only `M tsconfig.tsbuildinfo`, which was reverted |
| `npm run test:sim` | 30 passed (15.3 min), exit 0: SIM-1 to SIM-6, AC-85/87/88, O2, AC-A7, 18 type runs (6 types x 3 personas), AC-62 |
| `npx next build` | exit 0, no warnings or errors in the output. Run with every secret variable set to `test-secret-123` (AC-20) |
| Host run | `next start -p 3200` against a file-backed PGlite socket server (Postgres 16 `initdb` could not run: the scratch directory is not reachable by the `postgres` user). I also ran a copy of `.next/standalone` with `node server.js` and `HOSTNAME=0.0.0.0` on port 3300. This is the Dockerfile run command |
| Docker | `docker info` fails: the daemon is not running. The Docker-only parts are marked NOT TESTABLE HERE, or emulated as described |
| Repo state after all runs | `git status --short` is empty. Only `tsconfig.tsbuildinfo` was touched by tsc, and it was reverted |

## Findings by severity

### Blocker

**B-1 The Origin check compares against `request.url`, so in Docker every browser POST gets 403.**
- `src/lib/server/http.ts:51-58` (the comparison is at line 56) checks `new URL(origin).host === new URL(request.url).host`.
- In the standalone server the Dockerfile runs (`Dockerfile:13` sets `HOSTNAME=0.0.0.0`, `CMD ["node", "server.js"]`), `request.url` has host `0.0.0.0:3000`, whatever the `Host` header says.
- Chrome sends `Origin: http://localhost:3000` on POST. So signup, login, consent, staff mode, `POST /api/attempts`, `/api/calls/start` and `/api/log` all return `403 {"error":{"code":"forbidden","message":"Origin not allowed."}}`.
- Under `next start` the same check passes only for `http://localhost:<port>`. It fails for `127.0.0.1` or a LAN IP, for example a phone on the same Wi-Fi.
- The sim did not catch this because Playwright starts the app with `next start` at `localhost:3100` (`playwright.config.ts`).
- Architecture R2-8.1 says "differs from the request host", which the implementation does not follow when the server's own URL is not the host the browser used.

Reproduction:
1. `PATH=/opt/node24/bin:$PATH npx next build`
2. `cp -r .next/standalone/. /x/ && cp -r .next/static /x/.next/static && cp -r public /x/public`
3. Start Postgres (or `sim/run.mjs`-style PGlite) and run `cd /x && DATABASE_URL=... NODE_ENV=production PORT=3300 HOSTNAME=0.0.0.0 node server.js`
4. `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3300/api/auth/logout -H 'host: localhost:3300' -H 'origin: http://localhost:3300' -H 'content-type: application/json' -d '{}'` returns `403`. With `origin: http://0.0.0.0:3300` it returns `401`, so the check compares against `0.0.0.0`.
5. In Chromium at `http://localhost:3300/signup`, enter phone 9811111111, an email, tick consent and press "Aage badhiye". `POST /api/auth/signup/start` returns 403 "Origin not allowed." and the screen shows "Dobara koshish karein." A `fetch('/api/attempts?biz=hotel-kesar', {method:'POST', ...})` from the page also returns 403.
6. Control: the same browser steps against `next start` at `http://localhost:3200` return 200 (`demoCode`) and 400 `bad_request` (the empty body reached validation). Against `http://127.0.0.1:3200` they return 403.

Affects: AC-2, AC-26, AC-62, AC-57 (round-1 Docker path) and, in Docker, every flow behind AC-4, AC-5 and AC-10 to AC-14.

### Major

**M-1 No automated test runs the shipped runtime.** `playwright.config.ts` `webServer.command` is `npm run build && npm run start` (`next start`). Next prints `"next start" does not work with "output: standalone" configuration`. The Dockerfile runs `node server.js`. AC-26 and AC-61 are meant to stand for the demo setup, but they exercise a different server, which is how B-1 got through. Not a criterion by itself. Reported so the fix for B-1 gets a regression check (for example a test of `originAllowed` with `request.url` host `0.0.0.0:3000` and Origin `http://localhost:3000`).

### Minor

- **m-1** With `SENTRY_DSN=test-secret-123` (invalid), the Sentry SDK prints `Invalid Sentry Dsn: test-secret-123` to stdout on start (seen in the server log). This is not part of R1 AC-4/AC-20, but it writes a configured secret value to the log (S-8). It only happens for a malformed DSN. Location: `src/lib/server/sentryScrub.ts:91-97` (init path).
- **m-2** AC-34 lists "owner situation creation count 0" as a unit test. No test asserts it. The code satisfies it: the only `usage_ledger` insert is in `src/lib/server/db/attempts.ts:89`.
- **m-3** AC-17: `GET /api/attempts` has a query schema (`src/app/api/attempts/route.ts:123`, `z.object` of optional free strings), but its registry entry has `invalid: null` (`tests/helpers/routes/b.ts:78`). Because the schema accepts any string, no input gives 400.
- **m-4** D-1 is not fully done. The `Db` type is still in `src/lib/types.ts:124` and used by `src/lib/seed/seed.ts:1,201,213`. Architecture R2-22.2 says WP-B deletes it. There is no functional effect.
- **m-5** The README API table (`README.md:182-196`) lists only round-1 routes. None of the Round 2 routes are listed.
- **m-6** Informational: `docker-compose.yml` pins `postgres:17.12-alpine`, while architecture IR2-7 says `postgres:17-alpine` (same major). `Dockerfile:19` still creates `/app/data`, left over from round-1 file storage. The known N2-4 (`.dockerignore` lacks `.env.local`) is still open, as accepted in OQ-40.

### Built but not asked for

Nothing found. Every API route maps to architecture R2-8.2/R2-8.3. The schema in `src/lib/server/db/migrations/0001_init.ts` has exactly the tables and columns of architecture R2-2 (I compared them with a script). No Install Android link and no APK are present.

## Assumptions deviations D-1 to D-11

- D-1 to D-10 are accepted in architecture R2-22.4 (`architecture.md:919-933`).
- D-1 is carried out except for the leftover `Db` type (m-4). `db.ts`, `storage/*`, `tests/db.test.ts` and `tests/storage.test.ts` are gone.
- D-2 to D-8 match the file layout: `api/staff/route.ts`; `db/auth.ts`; `db/progress.ts`; `packs/hotel.ts`; `api/demo-businesses`; `tests/helpers/routes/<wp>.ts`; `jobs/demoReset.ts`.
- D-9 and D-10 match: `tests/copy.test.ts` (OQ-43) and the WP-W wording.
- D-11 (Sentry v11 `dataCollection` in place of `sendDefaultPii`) is not in the R2-22.4 verdict table. It is recorded as a known note in `HANDOFF.md` and keeps the intent of R2-14.2. Within plan.

## Acceptance criteria

| AC | Status | Evidence |
|---|---|---|
| AC-1 | NOT TESTABLE HERE | Docker daemon not running. Host parts pass: GET / 200; `/api/health` `{"status":"ok","db":"ok"}`; `/api/config` `storage:"postgres"`, `auth.otpMode:"demo"`. `docker-compose.yml` defines 2 services (db, app) with named volume `abhyaas-pg` |
| AC-2 | FAIL | Seed part passes: `tests/foundation.test.ts` "AC-2 seed contents"; on a fresh DB the log shows 7 businesses `demo_seeded`. Restart part (emulated: an attempt was POSTed without an Origin header, then the app and the DB process were restarted on the same data dir) passes: the attempt is still listed and there was no re-seed. In the demo setup, an attempt cannot be saved from the browser (B-1) |
| AC-3 | PASS | A1 shows "Try a demo", 7 cards (Hotel Kesar, Jaipur ... Mobile Repair Centre, Agra), "Sign up", "Log in". Card tap goes to `/demo?biz=sharma-general-store` with Owner and Staff |
| AC-4 | PASS | Browser (`next start`): Continue disabled before consent; phone 5123456789 gives "10 digit ka mobile number daaliye jo 6, 7, 8 ya 9 se shuru ho." Full signup (Restaurant, Lite, PIN) opens O1 with the 6 restaurant situations. `tests/auth.test.ts` AC-4/AC-11. In Docker this is broken by B-1 |
| AC-5 | PASS | Login screen showed "Demo code: NNNNNN"; entering it went to `/owner`. `tests/auth.test.ts` AC-5. In Docker this is broken by B-1 |
| AC-6 | PASS | `tests/otp.test.ts` "AC-6 OTP rules (fake clock)", `tests/rateLimit.test.ts:155`, `tests/auth.test.ts:408` |
| AC-7 | DEFERRED | Live Brevo is WP-R. Code and test part passes: `tests/otp.test.ts:231` checks recipient, exact subject and body, no code in response or logs, and that the strict body rejects `email` with 400. Subject and body are in `src/lib/server/auth/otpSender.ts:10-12`; `otp.checkSpam` copy exists |
| AC-8 | PASS | `tests/auth.test.ts:291`; `src/lib/server/env.ts:45-50` (demo on VERCEL means sign-in off) |
| AC-9 | PASS | Browser cookie `abhyaas_session`: HttpOnly, SameSite Lax, Path /, expires in 30 days, not Secure on http. `Secure` when https/VERCEL: `src/lib/server/auth/cookies.ts:18-27`. After logout, `/api/me` returned 401. `tests/auth.test.ts:315` |
| AC-10 | PASS | `tests/auth.test.ts:362` |
| AC-11 | PASS | `tests/auth.test.ts:105`, `tests/staff.test.ts:92` |
| AC-12 | PASS | `tests/staff.test.ts:52,107` (401 after removal, attempts kept, audit rows) |
| AC-13 | PASS | `tests/auth.test.ts:222` (same status and body in email mode; only the registered number with email gets a code) |
| AC-14 | PASS | `tests/staffMode.test.ts:66`; sim AC-62 (staff-mode consent, PIN exit) |
| AC-15 | PASS | `tests/scopedRoutes.test.ts:144`, `tests/routeMatrix.test.ts:160` |
| AC-16 | PASS | `tests/routeMatrix.test.ts:123,131` (generated per registered route; the meta-test enforces that every route is registered) |
| AC-17 | PASS | `tests/routeMatrix.test.ts:151`. See m-3 |
| AC-18 | DEFERRED | Host GET / returns CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: microphone=(self), ...`; `tests/headers.test.ts`. HSTS is added only with VERCEL (`next.config.mjs:27-29`); the live check is WP-R |
| AC-19 | PASS | `tests/rateLimit.test.ts:28,87`, `tests/attemptsRoute.test.ts:142` |
| AC-20 | PASS | Built and ran with every provider key and every section-7 secret set to `test-secret-123`: 0 hits in `/api/config`, `.next/static`, `.next/server/app`, and in the HTML of /, /owner, /signup. See m-1 |
| AC-21 | PASS | `tests/foundation.test.ts:161` (schema), `tests/scopedRoutes.test.ts:230` (STT no fs or db write) |
| AC-22 | PASS | `tests/businessDelete.test.ts:111`. Host: `POST /api/business/delete?biz=hotel-kesar` returns 403. Demo O1 has no Settings link |
| AC-23 | PASS | A4 lists exactly Hotel, Restaurant/cafe, Dukaan/retail, Salon aur spa, Clinic aur pharmacy, Gym aur fitness, Custom; `tests/auth.test.ts` signup validation |
| AC-24 | PASS | `tests/packs/*.test.ts` "AC-24"; a new Restaurant business showed 6 situations, each with 3 personas |
| AC-25 | PASS | `tests/packs/*.test.ts` "AC-25 scripted situation" |
| AC-26 | FAIL | `npm run test:sim` 18 type runs plus Hotel SIM-1 to SIM-3 pass under `next start`. In the demo setup (Docker runtime) the attempt save is refused (B-1) |
| AC-27 | NOT TESTABLE HERE | Keyless part passes: on S4, Swad "Wrong order served" personas show "key not set" and are `[DISABLED]`. The keyed part needs a live LLM key (AC-60) |
| AC-28 | PASS | `tests/packs/*.test.ts` "AC-28" plus the R1 AC-33 word check |
| AC-29 | PASS | `tests/packs/clinic.test.ts:208` (referral action in all four texts; medicine, dose and diagnosis term list). Manual grep of `src/lib/seed/packs/clinic.ts`: only "dose" in a code comment |
| AC-30 | PASS | `tests/typePrompts.test.ts:57,72` |
| AC-31 | PASS | `tests/scoring.test.ts` (59/60, vectors), `tests/feedback.test.ts` |
| AC-32 | PASS | `tests/jobs.test.ts:58`; `vercel.json` demo-reset `30 21 * * *` UTC = 03:00 IST |
| AC-33 | PASS | A4 and O6 show Lite, Starter, Growth with the exact 5.5 texts. No payment step. `tests/minutes.test.ts:146`, `tests/businessPlan.test.ts` |
| AC-34 | PASS | `tests/metering.test.ts:31` (metered sources, 61 s = 2 and 60 s = 1, 18:29:59/18:30:00 UTC month), `tests/attemptsRoute.test.ts:119`. See m-2 |
| AC-35 | PASS | `tests/metering.test.ts:74`, `tests/stepOneUi.test.ts:92` |
| AC-36 | PASS | `tests/minutes.test.ts:134`, `tests/attemptsRoute.test.ts:134` |
| AC-37 | PASS | `tests/minutes.test.ts:96`. Demo O1 and O3 show "Sab demo milakar, is mahine: 0 / 300 minute" |
| AC-38 | NOT TESTABLE HERE | Desktop part passes: the CDP `Page.getInstallabilityErrors` list is empty, there are no manifest errors, and the service worker is active (scope /). The manifest has name Abhyaas, standalone, start_url /, icons 192/512. Android install needs a real device |
| AC-39 | DEFERRED | WP-Q not built (BLOCKED per spec). No keystore, `.jks` or `.apk` in `git ls-files` |
| AC-40 | PASS | APK deferred: no "Install Android app" text in `src/` or on A1, demo O1 or signed-in O1. README has the iPhone steps (`README.md:47-54`) |
| AC-41 | PASS | `tests/progress.test.ts:85`. P1 for Hotel demo shows Pooja's best score per IST week |
| AC-42 | PASS | `tests/certificate.test.ts:16,41` |
| AC-43 | PASS | `tests/certificate.test.ts:121`. C1 PNG viewed: name, "Hotel Kesar (Hotel)", date, 7 situations passed, in Hinglish; Download button (headless has no file share) |
| AC-44 | DEFERRED | Demo part passes: Pooja's certificate renders on host; `tests/certificate.test.ts:109`, `tests/foundation.test.ts:168`. The live part is WP-R |
| AC-45 | DEFERRED | Production keys are WP-R. The test part passes: `tests/reminders.test.ts:116,144,172` (fake clock, language at subscription). With empty VAPID, `/api/config` push `enabled:false`, and `src/components/ReminderBox.tsx:33` hides the box |
| AC-46 | PASS | `tests/whatsapp.test.ts`; `src/components/WhatsAppButton.tsx:7` |
| AC-47 | PASS | `tests/dashboard.test.ts:115` |
| AC-48 | PASS | `tests/dashboard.test.ts:157`. O3 shows the usage line and "Aakhri practice: 10 Dec 2026" / "Abhi tak koi practice nahi" |
| AC-49 | PASS | `tests/csv.test.ts:44`. Host `/api/export` gives `text/csv; charset=utf-8` with header `staff,situation,persona,score,pass,date,duration_sec` |
| AC-50 | PASS | Demo S5 briefing shows no Customer language select; `tests/customerLang.test.ts:55` (all three active vs any inactive) |
| AC-51 | DEFERRED | Mock tests pass (`tests/customerLang.test.ts:83,118,153`). Live Sarvam checks OQ-45 to OQ-47 are WP-R |
| AC-52 | DEFERRED | Docker part passes: `tests/backup.test.ts:146`; `src/app/layout.tsx:17` renders Analytics only with VERCEL. The live part is WP-R |
| AC-53 | DEFERRED | Scrub and init tests pass (`tests/sentryScrub.test.ts:34,61`). Live Sentry is WP-R. See m-1 |
| AC-54 | DEFERRED | `tests/backup.test.ts:64,84` (AES-256-GCM, 7-day delete, restore counts, off without key or token). Private access and prefix-only deletes: `src/lib/server/jobs/backup.ts:19-31`. README Neon restore at `README.md:230`. Live Blob is WP-R |
| AC-55 | PASS | `npx vitest run`: 766/766 |
| AC-56 | PASS | Node scan of 193 files in `src/` and README.md for U+2014 and `\p{Extended_Pictographic}`/U+FE0F: 0 hits. The non-ASCII characters present are Devanagari, Tamil, Telugu, Bengali script names and the rupee sign |
| AC-57 | FAIL | Round-1 unit tests and SIM-1 to SIM-6 / AC-85/87/88 / O2 / AC-A7 pass. The round-1 Docker path (practice call saved, dashboard) is broken by B-1. Voice and device items that `qa-report-round1.md` marked UNVERIFIABLE remain so |
| AC-58 | PASS | `.env.example` lists all section-7 variables plus the round-1 ones, all with empty values or the documented defaults. Regex scan of tracked files for real key formats (Anthropic, OpenAI, Brevo, Blob, Sentry DSN, AWS, private keys, JWT): 0 hits; only obvious test values |
| AC-59 | DEFERRED | Live Blob is WP-R. Code check: the backup job only lists and deletes under `abhyaas/backups/` (`src/lib/server/jobs/backup.ts:19`), and the app no longer references `db.json` |
| AC-60 | DEFERRED | Live jury path is WP-R |
| AC-61 | PASS | `npm run test:sim`: 30 passed, exit 0 |
| AC-62 | FAIL | The sim "AC-62 sign up, add staff, keyless call in Staff mode, dashboard" passes under `next start`. In the demo setup (Docker runtime) signup start returns 403 (B-1) |
| AC-63 | PASS | `tests/wording.test.ts:61`, `tests/packs/*` AC-63; `src/app/layout.tsx:9` description exact. Host: Retail D1 tagline "Customer se baat ki practice", Restaurant O1 "3 customer", Hotel "3 guest" |
| AC-64 | PASS | `tests/stepOneUi.test.ts:28` (English OQ-35 text). A2 shows p1 to p6 in Hinglish; Hindi keys `consent.p1` to `p6` exist (`src/lib/copy.ts:175-180`) |
| AC-65 | DEFERRED | WP-R. `vercel.json` has no `regions` yet. Architecture line 785 allows `vercel.json` or project settings |
| AC-66 | PASS | Host: unregistered number on A5 shows the OQ-41 Hinglish message and no code; registered owner gets the on-screen code. `tests/auth.test.ts:195` (staff without email), `tests/certificate.test.ts:149` (Hindi certificate) |

## Issues a developer must fix

1. B-1 (blocker): make the Origin check in `src/lib/server/http.ts:51-58` compare against the host the browser used (the `Host`, or `X-Forwarded-Host` behind a proxy), not `request.url`. Add a regression test for the standalone runtime case. Then re-run the B-1 reproduction above, `npm test`, `npm run test:sim`, and the Docker demo-setup checks for AC-1, AC-2, AC-26 and AC-62 on a machine with Docker.
2. M-1 (major): give the sim or an integration test a run against `node .next/standalone/server.js` with `HOSTNAME=0.0.0.0`, so the shipped runtime is covered.
3. Minor, at the developer's discretion with PM approval: m-1 to m-5.

## Round 2

Date: 10 December 2026. Commit verified: `8d6832a` on `claude/inspiring-pascal-9q38l0` (= `ready-for-live`). Scope: the fix diff `git diff 5676f42..8d6832a` (B-1, M-1, m-2, m-4), the criteria B-1 affected, and the full test runs. Round 1 above is unchanged.

### Verdict: FAIL

B-1 is fixed and verified in Docker. The demo setup now works end to end in Chromium (AC-1, AC-2, AC-26, AC-62). The verdict is still FAIL because of one major issue: `npm run test:sim` exits 1, so AC-61 fails (M-2 below). M-2 also happens at `5676f42`, so 8d6832a did not cause it. Round 1 got 30 of 30 in a single run and did not catch it.

Counts (66 criteria): PASS 50, FAIL 2 (AC-57, AC-61, both from M-2 only), DEFERRED 12, NOT TESTABLE HERE 2.

### Commands

| Check | Result |
|---|---|
| `npx vitest run` | 60 files, 770 tests passed (93.8 s) |
| `npx tsc --noEmit` | exit 0. `tsconfig.tsbuildinfo` was reverted afterwards |
| `npx next build` | exit 0, no warnings or errors |
| `npm run test:standalone` | 1 passed, exit 0 (`sim/standalone.spec.ts:6`) |
| `npm run test:sim` | 29 passed, 1 failed (SIM-6 "onend 1,500 ms early"), exit 1, 14.9 min. See M-2 |
| Docker | `dockerd` started. `docker compose up --build` ran from a clean `git archive 8d6832a`. A clean archive was needed because the build context of the working folder is over 19 GB: it includes local `.claude/worktrees/*/node_modules`, see n-2. The repo `Dockerfile` failed at `npm ci` with `SELF_SIGNED_CERT_IN_CHAIN`, because the sandbox egress proxy CA is not trusted inside the container. I therefore built with a scratch-only `Dockerfile.qa`. It differs only in the `deps` stage (proxy CA via `NODE_EXTRA_CA_CERTS`, proxy build args, `network: host`). The `build` and `run` stages are byte-identical to the repo `Dockerfile`, so the runtime is the shipped one (`node server.js`, `HOSTNAME=0.0.0.0`). Afterwards I ran `docker compose down -v`, removed the image and stopped `dockerd` by PID |
| Repo state after all runs | `git status --short` is empty |

### B-1 re-verification: FIXED

`src/lib/server/http.ts:60` now compares the Origin host with the `Host` header, and uses `request.url` only if `Host` is missing.

- Docker (compose, port 3000, `POST /api/auth/logout`, body `{}`):
  - Origin `http://localhost:3000` gives 401: the request gets past the Origin check, and the session check refuses it.
  - Origin `http://127.0.0.1:3000` with Host `localhost:3000` gives 403.
  - Origin `http://evil.example` gives 403. Origin `http://0.0.0.0:3000` gives 403. Origin `null` gives 403.
  - No Origin gives 401, the same as before the fix.
  - `X-Forwarded-Host: evil.example` with Origin evil gives 403, so `X-Forwarded-Host` is not trusted.
- Chromium against Docker, `fetch('/api/auth/signup/start')` from the page:
  - At `http://localhost:3000`: 200 `{"ok":true,"demoCode":...}`.
  - At `http://127.0.0.1:3000`: 200. In round 1, `next start` refused this with 403.
- CSRF assessment: protection is not weakened for browsers.
  - A cross-site page cannot set `Host`. The browser sets `Host` from the URL it requests, and `Origin` from the page, so a cross-site POST still has Origin different from Host and gets 403.
  - Missing-Origin behaviour is unchanged.
  - Only a non-browser client can make the two headers match (`Host: evil.example` with Origin evil gives 401 above). That is not CSRF, because such a client could simply omit Origin.
  - Informational: a DNS-rebinding page (attacker domain resolved to the server) would now pass the check (Origin equals Host). Under `next start` the old code would have refused it. On Vercel the result is the same as before. It gains nothing: session cookies are scoped to the real host (`src/lib/server/auth/cookies.ts:26`, HttpOnly, SameSite=Lax), so no session is sent. No action needed.
- Regression test: `tests/origin.test.ts` builds a request with URL host `0.0.0.0:3000` and Origin/Host `localhost:3000`, and expects 200. The old code would return 403 here, so the test guards B-1. It also covers the cross-site case (403) and the missing-Origin case (200).

### Status changes

| AC | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| AC-1 | NOT TESTABLE HERE | PASS | Compose started 2 containers (db healthy, app) with no error lines in the app log. GET / 200. `/api/health` `{"status":"ok","db":"ok"}`. `/api/config` `"storage":"postgres"`, `"otpMode":"demo"` |
| AC-2 | FAIL | PASS | First start logs `demo_seeded` with the 7 businesses. 3 restaurant attempts were saved from Chromium (`att_8b7a9e670656e89f`, `att_e9ca9242d34039aa`, `att_cc625f4038dbd1bb`). After `docker compose down` (no `-v`, volume kept) and `up -d`, all 3 are still listed, and there is no second `demo_seeded` |
| AC-26 | FAIL | PASS | In Docker, Chromium: the 3 restaurant persona runs of `sim/types.spec.ts` (Anna en, Mrs. Srivastava hi, Kabir hinglish) passed. Each reached the scorecard and saved exactly one attempt. The image has no sim build flag, so the app's own `src/lib/voice/simFeed.ts`, bundled with esbuild, was injected through `page.addInitScript` (scratch only). The other 5 types passed in `npm run test:sim` |
| AC-57 | FAIL | FAIL | The Docker path now works (practice call saved, dashboard: see AC-26 and AC-62). Still FAIL only because R1 AC-75 (SIM-6 "onend 1,500 ms early") fails intermittently (M-2) |
| AC-61 | PASS | FAIL | `npm run test:sim` exit 1 (M-2) |
| AC-62 | FAIL | PASS | In Docker, Chromium (same injection as AC-26): the "AC-62 sign up, add staff, keyless call in Staff mode, dashboard" test passed. It covers on-screen demo code, staff added, call in Staff mode, PIN exit, and the dashboard row with the staff name and situation |
| AC-34 | PASS | PASS | m-2 resolved: `tests/flow1.test.ts:330` asserts 0 `usage_ledger` rows after owner extract, save and personas PATCH |

Round 1 findings: B-1 fixed. M-1 fixed (`npm run test:standalone` runs `node .next/standalone/server.js` with `HOSTNAME=0.0.0.0` at `localhost:3101`, and it would have caught B-1). m-2 fixed. m-4 fixed (`Db` removed from `src/lib/types.ts`, and `seed.ts` now relies on inference; tsc passes). m-1, m-3, m-5 and m-6 are unchanged, as intended.

### New findings

**Major**

**M-2 SIM-6 "onend 1,500 ms early" fails intermittently, so `npm run test:sim` exits 1 (AC-61, AC-57 via R1 AC-75). It is not caused by 8d6832a.**
- Failure: `sim/sim.spec.ts:166`, `expect(list.length, "one new attempt").toBe(before + 1)`. Two results seen: "Expected: 9, Received: 8" in the full run, and "Expected: 10, Received: 8" in the repeats.
- The call itself completed. The page snapshot shows the scorecard, 100/100 Pass, and the server log has `attempt_saved` for that run (`att_5fb065f598df8e12`, 22:04:43.666Z).
- Failing runs take 25.9 s against about 27.7 s for passing runs. So the test reads `GET /api/attempts?biz=hotel-kesar` early, close to the save.
- Unexplained: the count read was lower than `before`. With `?biz=` the context is always demo (`src/lib/server/auth/context.ts:44-47`), and nothing deletes attempts outside `src/lib/server/jobs/demoReset.ts`. A read during the save transaction on the multiplexed single-session PGlite socket server (`sim/run.mjs`) is a possible cause. I have not confirmed it.
- Product impact not shown: in Docker/Postgres every "+1 attempt" check passed (AC-26 runs).

Reproduction:
1. `PATH=/opt/node24/bin:$PATH npm run test:sim -- -g "SIM-6 Chrome quirk: onend" --repeat-each 4`
2. Result: repetition 3 fails with "Expected: 10, Received: 8". This happened in 2 of 2 invocations. The full `npm run test:sim` also failed it, once, as its 2nd test, while a Docker build was running. In total there were 3 failures in 11 repetitions.
3. Same result on `5676f42`: a clean `git archive 5676f42` with `--repeat-each 6` failed repetition 3 the same way, so the problem predates the fix.

**Minor / informational**
- **n-1** README gained a line for `npm run test:standalone` (`README.md:205`). It was not requested, but it documents the requested M-1 check. Harmless.
- **n-2** Informational: `.dockerignore` excludes only the root `node_modules` and `.next`, not `.claude`. In this working folder the local agent worktrees (`.claude/worktrees/*`, git-excluded via `.git/info/exclude`) made the build context larger than 19 GB. A fresh clone does not have them, so users are not affected.

### Fix diff review

The diff touches only what the four fixes need:
- `src/lib/server/http.ts`: 1 line changed and a comment.
- `tests/origin.test.ts`: new.
- `playwright.standalone.config.ts`, `sim/standalone.mjs`, `sim/standalone.spec.ts`, `package.json` (`test:standalone` script): new or added for M-1.
- `src/lib/types.ts`, `src/lib/seed/seed.ts`: for m-4.
- `tests/flow1.test.ts`: for m-2.
- `README.md`: one line (n-1).

There are no other source changes and no regressions: 770 unit tests, tsc, build and standalone all pass, and M-2 reproduces on the pre-fix commit. `sim/standalone.mjs` copies `.next/static` and `public` into `.next/standalone` (build output only, git-ignored).

### Issues a developer must fix (round 2)

1. M-2 (major): make SIM-6 "onend 1,500 ms early" pass reliably. Find out why the attempt count read right after the scorecard can be lower than before the call: check the PGlite multiplexer in `sim/run.mjs`, and the timing of the scorecard against the save. Re-run with `npm run test:sim -- -g "SIM-6 Chrome quirk: onend" --repeat-each 6`, then the full `npm run test:sim`.

## Round 3

Commit `db36833` (= `ready-for-live`), checked against `7a581ad`. The only change is `sim/run.mjs` (+11 lines). No app code or test changed.

### Fix review (M-2)

- Correct. `sim/run.mjs:24-30` applies `0001_init` and records it in `schema_migrations`, using the same table definition and columns as `src/lib/server/db/migrate.ts:17,24`. It then inserts a `job_runs` row `('demo-reset', istDate(now), status 'ok')`. `runJob` uses the key `istDate(now)` (`src/lib/server/jobs/runJob.ts:31-32`), and `claimJobRun` re-claims a row only if its status is `failed`, or `running` and stale (`src/lib/server/db/jobs.ts:19`). So the ticker skips the reset for the rest of that IST day. A run that crosses IST midnight is also safe, because the ticker only resets after 03:00 IST (`runJob.ts:61`).
- Minimal and safe. It runs only in the in-memory PGlite branch (no `DATABASE_URL`). No test was skipped, loosened or edited, and the "+1 attempt" assertion is unchanged. App behaviour does not change.
- Coupling: the sim launcher now depends on migration `0001` and on the `job_runs` / run-key format. The developer's comment in the code documents this. Nothing further to flag.

### Runs

| Check | Result |
|---|---|
| `npm run test:sim -- -g "SIM-6 Chrome quirk: onend" --repeat-each 6` | 6 passed (2.9 min). Round 2 failed repetition 3 in 2 of 2 runs |
| `npm run test:sim` | 30 passed, exit 0, 14.9 min |
| `npx vitest run` | 60 files, 770 tests passed |
| `npx tsc --noEmit` | exit 0 (`tsconfig.tsbuildinfo` restored, tree clean) |
| `npm run test:standalone` | 1 passed |

### Status changes

| AC | Round 2 | Round 3 | Evidence |
|---|---|---|---|
| AC-57 | FAIL | PASS | R1 AC-75 (SIM-6 "onend 1,500 ms early") passed 6/6 in repeats and in the full run. The Docker path was already verified in round 2 |
| AC-61 | FAIL | PASS | `npm run test:sim` 30/30, exit 0 |

Counts (66 criteria): PASS 52, FAIL 0, DEFERRED 12, NOT TESTABLE HERE 2.

M-2 is fixed. The cause was the Docker minute ticker's daily demo reset, not the PGlite multiplexer suspected in round 2.

### New findings

- No blocker, major or minor findings.
- **n-3** Informational: on startup, `npm run test:sim` now prints a Node `MODULE_TYPELESS_PACKAGE_JSON` warning, because `sim/run.mjs:24` imports `0001_init.ts` and `package.json` has no `"type"`. It is harmless and only affects log noise.

### Verdict

**PASS.** No blocker or major issue remains among the criteria testable here. The deferred live and APK criteria do not block.
