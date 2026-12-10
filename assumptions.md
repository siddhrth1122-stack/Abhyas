# Abhyaas Round 2: developer assumptions (PLAN)

Written by the developer agent in PLAN mode on 9 December 2026. No code was written. The round-1 version of this file is in git history (commit a55d796 and earlier).

Sources read, not changed: `spec.md` (Round 2, approved, as of commit 9b17ffc with OQ-41, OQ-42 and AC-66), `design.md` (R2 part, as of commit 407ef59 with the OQ-24 to OQ-40 updates; its RQ-8 and RQ-9 are still marked open there but are answered by spec OQ-41 and OQ-42), `architecture.md` (Part R2, especially R2-22), `WORKFLOW.md`, `CLAUDE.md`, the code under `src/`, `tests/`, `sim/`, and `package.json`, `docker-compose.yml`, `Dockerfile`, `.env.example`, `next.config.mjs`, `vitest.config.ts`, `playwright.config.ts`.

Abbreviations: "spec x" = spec.md section; "arch x" = architecture.md section; "des x" = design.md section; WP-x = an architecture work package (arch R2-22.2). Writing style: no em-dashes, no emojis.

---

## 1. Environment facts (checked read-only in this session)

- E-1 Working branch `claude/inspiring-pascal-9q38l0` at commit 9b17ffc. Round-1 worktrees `g5` to `g21` and two `agent-*` worktrees exist under `.claude/worktrees/`.
- E-2 Default `node` is v22.23.5. Node 24 is at `/opt/node24/bin`. Every npm and npx command in BUILD runs with `PATH=/opt/node24/bin:$PATH` (Dockerfile uses `node:24-alpine`).
- E-3 npm registry reachable. Current versions seen: `pg` 8.23.1, `@electric-sql/pglite` 0.6.3, `@electric-sql/pglite-socket` 0.3.3, `web-push` 4.0.0. Each package pins the exact version it installs (arch R2-1).
- E-4 The Docker daemon is not running in this environment (`docker info` fails). No Postgres server binary is installed (only `psql`). Consequence: the "demo setup" checks (AC-1, AC-2 restart part, AC-26, AC-62 and the Docker header check of AC-18) cannot be run here; they are covered by PGlite tests plus a check on a machine with Docker (see Q-9).
- E-5 `/usr/bin/google-chrome` and `java` exist. Android SDK is not checked (WP-Q is deferred).
- E-6 Baseline `npm test` today: 26 of 27 files pass; `tests/copy.test.ts` fails 2 tests. Reproduction: `PATH=/opt/node24/bin:$PATH npx vitest run tests/copy.test.ts` gives "has exactly the spec 3.5 keys: expected 3 to be greater than 100" and "call.pttButton ... to deeply equal { en: 'Tap to talk' }". Cause: the test parses section "3.5 UI copy" of `spec.md`, which moved to `spec-round1.md` when the Round 2 spec replaced `spec.md`. Not a code bug; the fix is planned in WP-G0 (section 4) and needs Q-8.
- E-7 The Vercel cron docs reachable here do not state the Hobby plan's cron job count. WP-M checks it at build (spec OQ-36); see section 4, WP-M.

## 2. Assumptions

### 2.1 Precedence and scope

- A-1 spec.md (Round 2) is authoritative; spec-round1.md and spec-clarifications.md apply where Round 2 does not change them (spec 0). design.md and architecture.md are followed without deviation, except where section 6 lists a conflict with the spec; those wait for an answer (Q-1).
- A-2 Packages built now are only those that need no user input (main session instruction, arch R2-22.1 phases 0 to 2 plus WP-T and the code part of WP-S). Deferred: WP-R (Vercel and Neon), WP-Q (APK), and the live checks of WP-C (Brevo, AC-7 live), WP-N (production VAPID keys), WP-O (live Sarvam languages), WP-P (Sentry DSN, Web Analytics, Blob backups live), AC-38 on a device, AC-52, AC-59, AC-60, AC-65.
- A-3 Code paths for deferred services are built and tested with fakes where the architecture says so: Brevo sender with a fake `fetch` (WP-C), `web-push` fake and locally generated test keys (WP-N), Vercel Blob fake (WP-P backups), Sentry scrub as a pure unit test and initialisation only when `SENTRY_DSN` is set (WP-P). No real key is written anywhere.
- A-4 All seven business types are built (`SHIPPED_TYPES` has all 7). The cut order of spec 3 (Gym, then Clinic, then Salon) is applied only if the main session says time is short.
- A-5 The "Install Android app" link is not shown in this build: the APK is deferred, and spec 5.6, OQ-28 and AC-40 say the link is hidden when the APK is deferred. WP-Q adds the link on A1 and O1 (OQ-26) if and when the APK is built. README gets the iPhone steps now (WP-S).
- A-6 The Hobby plan (spec OQ-36) and the Neon/Vercel region (OQ-38) affect only `vercel.json` and project settings. `vercel.json` is written by WP-M with the three crons; the function region line is added by WP-R once the Neon region is known (needs the user).
- A-7 Tests are written only for acceptance criteria, plus the edits needed to keep existing round-1 tests passing (AC-57) after their routes change shape. `npm test` and `npm run build` (Node 24) must pass on every package branch before it is merged.
- A-8 No commits to `main`, no pushes, no deploys by developer instances. Each package works in its own git worktree and branch; the main session merges (Q-10).

### 2.2 Technical readings (each backed by a source)

- A-9 Migrations: one `0001_init` with every R2-2 table, written by WP-A (arch R2-5.1). A package that finds a schema gap adds `0002_*` and reports it. Only one package may add a migration per batch; the number is taken at merge time (section 5 merge rules).
- A-10 The hotel pack `src/lib/seed/packs/hotel.ts` re-exports the existing seed unchanged (arch R2-5.2). It is created by WP-A, because WP-A's seed needs it (deviation D-5).
- A-11 Every new API route uses the `route()` wrapper of `src/lib/server/http.ts` (arch R2-8.1) and adds its entries to the route registry used by the AC-15 to AC-17 tests.
- A-12 The route registry is one file per package, `tests/helpers/routes/<wp>.ts`, collected by `tests/helpers/routes.ts` (written by WP-A) with `import.meta.glob`, so parallel packages never edit the same registry file (deviation D-7).
- A-13 Rate limiting is called from the wrapper; WP-A writes `src/lib/server/rateLimit.ts` as a stub that always allows, with the final function signatures (section 3, C-2). WP-E replaces the body. This keeps B, C and E parallel.
- A-14 OTP email text is exactly spec 5.3 (OQ-24): subject `Abhyaas code: {code}`, body `Your Abhyaas login code is {code}. It expires in 5 minutes. If you did not ask for it, ignore this email.` This replaces the arch Q-R2-4 placeholder.
- A-15 POST /api/attempts over the AI limit saves and meters the attempt, scores with keywords and logs `rate_limited`, no 429 (spec OQ-34, AC-19). This closes arch Q-R2-1 "PENDING".
- A-16 Clinic content (WP-G5) follows spec 5.1 and OQ-11: no medicine name, dose or diagnosis; one required action per situation refers to the doctor or pharmacist. AC-29 gets a checklist test plus a listed item for manual review.
- A-17 Privacy notice: consent version stays "1" (OQ-35). The text p1 to p6 is in design.md R2-1 copy (commit 407ef59).
- A-18 Demo OTP mode login (spec OQ-41, AC-66): an unregistered number or a staff number with no email gets no code and one demo-only message; a registered number with email gets the on-screen code. Email mode keeps the generic `auth.loginSent` behaviour (OQ-31, des A3, A5). The message text exists in English only (spec OQ-41); its Hindi and Hinglish text is needed from the designer (Q-4).
- A-19 Certificate language (spec OQ-42, AC-66): drawn in the current UI language of whoever opens it (staff or owner). Nothing new is stored; GET /api/certificate needs no language field.
- A-20 Customer wording (spec 5.1, OQ-37, AC-63): the variant texts are in design.md R2-2 "Customer wording" (round-1 keys listed there plus the feedback template change). They apply on every screen with a business in context when the type is not Hotel; A1 keeps the round-1 text; copy keys and voice commands do not change (des RA-6, R2-2).

## 3. Contracts fixed before batch 1 starts (so parallel packages compile against them)

WP-A writes these signatures (bodies may be stubs where marked). Names are proposals inside WP-A's files; packages import, never redefine.

- C-1 `src/lib/server/auth/context.ts`: `getContext(request)` returning `{ kind: "demo" | "owner" | "staffMode" | "staff", businessId, business, user, sessionTokenHash }` per arch R2-7.1; and a permission helper taking the R2-7.6 matrix row.
- C-2 `src/lib/server/rateLimit.ts` (stub by A, body by E): `checkPaid(kind: "speech" | "ai", ip, businessId, now)` returning `{ ok: true } | { ok: false }`; `tryConsumeAiForScoring(ip, businessId, now)` returning boolean (OQ-34); `checkOtpIp(ip, now)` for the per-IP OTP send limit (OQ-25; needs Q-1 item 4).
- C-3 `src/lib/metering.ts` and `src/lib/server/db/usage.ts` (WP-F): `isMetered(turns)`, `minutesFor(turns, durationSec)`, `istMonth(date)`, `includedMinutes(plan)`, `DEMO_CAP`, `usageFlags(used, included)`, `getUsage(businessId, isDemo, plan, now)` returning `Usage` (arch R2-8.2). WP-F merges first in batch 1; WP-B and WP-C rebase onto it.
- C-4 `src/lib/server/db/users.ts` (WP-A): staff list, get by id, `findActiveUserByPhone(phone)`, owner PIN state read. `src/lib/server/db/businesses.ts` (WP-A): get, demo list, `createBusinessWithOwner(...)` (signup transaction including `copyStarterPack`).
- C-5 `src/lib/types.ts` (WP-A, written once): all Round 2 type changes, including `Attempt.customerLang`, `Result.passed` comment (60), STT and TTS `lang` unions with `ta-IN`, `te-IN`, `mr-IN`, `bn-IN`, `Usage`, `BusinessType`, `RoleKey`, `PlanKey`, `CustomerLang`. `Db` and `Storage` stay until WP-B deletes the storage code (D-1).
- C-6 `src/lib/validation.ts` (WP-A): shared zod fields of arch R2-9.2 and `PRIVACY_NOTICE_VERSION = "1"`.
- C-7 `src/lib/businessTypes.ts` (WP-A): type keys, role keys per type, labels (des R2-2), `SHIPPED_TYPES`, and the pack map `type -> Situation[]` importing `src/lib/seed/packs/*`. WP-A creates `packs/{restaurant,retail,salon,clinic,gym,custom}.ts` each exporting an empty list; each G package then owns and fills its file.

## 4. Batch plan

Rules for every batch:
- Each package runs in its own worktree and branch off the integration branch as it stands after the previous batch merged.
- A package edits only the files in its "Owns" column. Any other needed change is reported, not made.
- Before merging, the branch is rebased on the integration branch, then `npm test` and `npm run build` are re-run (Node 24).
- `src/lib/copy.ts`: each package appends one contiguous block of new keys, opened by a comment `// WP-x` (arch R2-22). Existing keys are changed only by the package named for that key below. Merge conflicts between blocks are resolved by keeping both blocks in merge order.
- `package.json` / `package-lock.json`: a package adds only its own dependencies or scripts. When merging a second package that changed them, take both `package.json` edits and regenerate the lock with `npm install` (Node 24); never hand-merge the lock.

### Batch 0 (parallel; no dependencies)

| Package | Owns (create, edit or delete) | Tests (AC) |
|---|---|---|
| WP-A DB and context foundation | add `pg`, `@types/pg`, `@electric-sql/pglite` to `package.json` and lock; `src/lib/server/db/client.ts`, `db/migrate.ts`, `db/migrations/index.ts`, `db/migrations/0001_init.ts`, `db/seed.ts` (`seedDemoIfMissing`, `copyStarterPack`, exported insert helpers), `db/businesses.ts` (C-4), `db/users.ts` (C-4), `db/auth.ts` (session lookup only); `src/lib/server/clock.ts`, `src/lib/time/ist.ts`, `src/lib/server/env.ts`, `src/lib/server/http.ts`, `src/lib/server/auth/context.ts`, `src/lib/server/rateLimit.ts` (stub, C-2); `src/lib/types.ts`, `src/lib/businessTypes.ts`, `src/lib/validation.ts`; `src/lib/seed/packs/hotel.ts` and the six empty pack files; `src/lib/server/config.ts` (`storage: "postgres"`, `auth`, `push`, `features.customerLanguages`); `src/instrumentation.ts` (migrate and seed); `docker-compose.yml`, `.env.example`; `tests/helpers/testDb.ts`, `tests/helpers/routes.ts` (glob collector), `tests/foundation.test.ts` (new); `tests/timeout.test.ts` only if the config change breaks it | AC-1 config and schema part (`/api/config` storage `postgres`, OTP mode `demo`), AC-2 seed contents and idempotent re-seed on PGlite, AC-21 schema part (no `bytea`), AC-44 data part (Pooja's 7 passing attempts seeded) |
| WP-G0 Pass mark 60 | `src/lib/scoring/score.ts`, `src/lib/feedback/templates.ts`, the existing key `result.passRule` in `src/lib/copy.ts`, `tests/scoring.test.ts`, `tests/feedback.test.ts`, `tests/copy.test.ts` (E-6 fix, Q-8) | AC-31 |
| WP-L PWA | `src/app/manifest.ts`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/sw.js` (install, activate, pass-through fetch, push and notificationclick handlers of arch R2-12), new `src/components/ServiceWorkerRegister.tsx`, `src/app/layout.tsx` (one line to render it) | AC-38 desktop part: a unit test that the manifest has the spec 5.6 fields; DevTools installability is a QA check |

Merge order: WP-A, WP-G0, WP-L (files are disjoint; order only for a predictable history). `src/lib/types.ts` comment "score >= 80" is changed by WP-A, not WP-G0.

### Batch 1 (parallel, after batch 0 merged; API and content, no UI except G7)

| Package | Owns | Tests (AC) |
|---|---|---|
| WP-F Plans and minutes | `src/lib/metering.ts`, `src/lib/server/db/usage.ts`, `src/app/api/calls/start/route.ts`, `tests/helpers/routes/f.ts`, `tests/metering.test.ts`, `tests/minutes.test.ts` | AC-33 server part (plan change applies at once, via `includedMinutes`), AC-34, AC-35, AC-36 server part (409 `minutes_used_up`, next month allowed), AC-37 |
| WP-E Rate limits, headers | `src/lib/server/rateLimit.ts` (body), `src/lib/server/db/rateLimit.ts`, `next.config.mjs` (headers, `/sw.js` headers), `tests/rateLimit.test.ts`, `tests/headers.test.ts`, `tests/secrets.test.ts`, `tests/routeMatrix.test.ts` (meta-test over the registry) | AC-18 (config part), AC-19 limiter part (the POST /api/attempts part is run after WP-B merges, same test file), AC-20, the per-IP OTP limit of AC-6 (limiter part), AC-15 to AC-17 table tests (they cover whatever routes are registered; re-run after every later merge) |
| WP-H Type-aware prompts | `src/lib/server/prompts/extraction.ts`, `prompts/personas.ts`, `prompts/guest.ts`, `tests/typePrompts.test.ts`; prompt-assertion lines only in `tests/flow1.test.ts` and `tests/llmGuest.test.ts` if the prompt change breaks them | AC-30 |
| WP-G7 Hotel pack wiring | delete `src/lib/seed/llmSeedIds.ts`; `src/app/staff/situations/page.tsx` (script-null rule only); `tests/seedSituations.test.ts` | AC-27 rule part, R1 PM-68 test kept |
| WP-G1 Restaurant | `src/lib/seed/packs/restaurant.ts` (and `packs/restaurant.*.ts` siblings if split), `tests/packs/restaurant.test.ts` | AC-24 count, AC-25, AC-28, AC-63 content part for this pack |
| WP-G2 Retail | same pattern, `retail` | same |
| WP-G3 Salon | same pattern, `salon` | same |
| WP-G4 Clinic | same pattern, `clinic` | same plus AC-29 |
| WP-G5 Gym | same pattern, `gym` | same |
| WP-G6 Custom | same pattern, `custom` | same |
| WP-M Jobs | `src/lib/server/jobs/{runJob,demoReset,reminders,backup,cleanup}.ts` (`reminders` and `backup` as no-op bodies with the final signature, filled by WP-N and WP-P), `src/lib/server/db/jobs.ts`, `src/app/api/cron/{demo-reset,reminders,backup}/route.ts`, `src/instrumentation.ts` (ticker block only), `vercel.json` (three crons; one daily route instead if the Hobby limit is below 3, OQ-36), `tests/helpers/routes/m.ts`, `tests/jobs.test.ts` | AC-32 |
| WP-D Staff, audit, business settings | `src/app/api/staff/route.ts` (GET rewrite and POST; deviation D-2), `src/app/api/staff/[id]/route.ts`, `src/app/api/business/plan/route.ts`, `src/app/api/business/delete/route.ts`, `src/lib/server/db/audit.ts`, `db/users.ts` (add and remove functions only), `db/businesses.ts` (plan change and delete functions only), `tests/helpers/routes/d.ts`, `tests/staff.test.ts`, `tests/businessDelete.test.ts` | AC-11 staff part, AC-12, AC-22, AC-33 API part (PATCH plan) |
| WP-C Auth and OTP | `src/lib/server/auth/otp.ts`, `auth/otpSender.ts`, `auth/cookies.ts` (new), `db/auth.ts` (everything except session lookup; also the owner PIN-state writes, deviation D-3), `src/app/api/auth/**`, `src/app/api/me/route.ts`, `src/app/api/consent/route.ts`, `src/app/api/owner/email/**`, `src/app/api/session/**`, `tests/helpers/routes/c.ts`, `tests/otp.test.ts`, `tests/auth.test.ts`, `tests/staffMode.test.ts` | AC-5 API part, AC-6, AC-7 (fake Brevo: recipient, exact subject and body, no code in responses or logs, strict body), AC-8, AC-9, AC-10, AC-11 signup part (after the code, OQ-32), AC-13 API part (same status and body, OQ-31), AC-14 API part (incl. Staff-mode consent, OQ-33), AC-66 API part (demo mode, OQ-41) |
| WP-B Round-1 routes on Postgres | `src/app/api/{health,situations,attempts,dashboard,guest,stt,tts}/**`, `src/app/api/owner/extract/route.ts`, `src/app/api/owner/personas/route.ts`, new `src/app/api/demo-businesses/route.ts` (deviation D-6), `src/lib/server/db/situations.ts`, `db/attempts.ts`, `src/lib/client/api.ts`; delete `src/lib/server/db.ts`, `src/lib/server/storage/*`, `tests/db.test.ts`, `tests/storage.test.ts`, and the `Db` and `Storage` types in `src/lib/types.ts` (deviation D-1); route-calling parts of `tests/attemptsRoute.test.ts`, `tests/dashboard.test.ts`, `tests/flow1.test.ts`, `tests/llmGuest.test.ts`, `tests/premium.test.ts`, `tests/providerFallback.test.ts`; `tests/helpers/routes/b.ts`, `tests/health.test.ts` | AC-1 health part, AC-15 data for these routes, AC-21 STT part (no fs or db write spies), AC-47 server part of the existing dashboard filters (`staffId`, `situationId`, dates), AC-48 server part (`usage`, `lastPracticeAt`), R1 tests kept (AC-57) |

Merge order in batch 1 (shared files in brackets):
1. WP-F (B and C import C-3).
2. WP-E (`rateLimit.ts` body; B and C only call the A signatures).
3. WP-H (before B, because both may touch `tests/flow1.test.ts` and `tests/llmGuest.test.ts`).
4. WP-G7 (`tests/seedSituations.test.ts`, `staff/situations/page.tsx`).
5. WP-G1 to WP-G6 in any order (disjoint files).
6. WP-M (`instrumentation.ts`, after A's block).
7. WP-D (`db/users.ts`, `db/businesses.ts` additions).
8. WP-C (`db/auth.ts`).
9. WP-B (rebases on all of the above; deletes the old storage code last, when nothing imports it).
Then WP-E re-runs its AC-15 to AC-17 and AC-19 attempts tests on the merged tree (no new files).

### Batch 2 (parallel, after batch 1 merged and design.md is final; UI and step 5 to 8 server work)

| Package | Owns | Tests (AC) |
|---|---|---|
| WP-I Step 1 UI (including the OQ-33 Staff-mode A7 and the OQ-41 demo login message) | `src/app/page.tsx` (A1), new `src/app/{demo,signup,login,consent,staff-mode}/**`, `src/app/owner/page.tsx`, new `src/app/owner/{staff,settings}/**`, `src/app/staff/page.tsx`, `src/app/staff/language/page.tsx`, `src/app/staff/situations/page.tsx` (step 1 changes), `src/app/practice/page.tsx` (S5 `minutes_used_up` and calling POST /api/calls/start), new components (`PlanPicker`, `UsageLine`, `PhoneField`, `CodeEntry`, `ConsentNotice`, `PinOverlay`), `copy.ts` block `// WP-I` (des R2-1 and R2-3 copy) | AC-3, AC-4, AC-5 UI, AC-13 UI, AC-14 UI, AC-66 login UI, AC-33 UI, AC-35 UI, AC-36 UI, AC-64 (copy test of p1 to p6 in three languages); UI flows checked by QA in the browser |
| WP-J Progress and certificate | `src/app/api/progress/route.ts`, `src/app/api/certificate/route.ts`, `src/lib/server/db/progress.ts` (new, deviation D-4), `src/lib/certificate.ts` (rule, pure), new `src/app/progress/**`, `src/app/certificate/**`, `src/components/CertificateCanvas.tsx`, one-line link insertions in `src/app/staff/situations/page.tsx` and `src/app/owner/page.tsx`, `copy.ts` block `// WP-J`, `tests/helpers/routes/j.ts`, `tests/progress.test.ts`, `tests/certificate.test.ts` | AC-41, AC-42, AC-43 (share-or-download logic as a unit with a stubbed `navigator`; owner entry on P1 per OQ-30), AC-44, AC-66 certificate part (drawn in the viewer's UI language, OQ-42) |
| WP-K Dashboard and export | `src/app/owner/dashboard/page.tsx`, `src/components/DashboardTable.tsx` (only if needed), new `src/components/{DashboardFilters,StaffLastPractice,WhatsAppButton}.tsx`, `src/app/api/export/route.ts`, `src/lib/csv.ts`, `copy.ts` block `// WP-K`, `tests/helpers/routes/k.ts`, `tests/csv.test.ts`, `tests/whatsapp.test.ts` | AC-46, AC-47, AC-48, AC-49 |
| WP-N Web push and reminders | add `web-push`, `@types/web-push`; `src/lib/server/push.ts`, `src/lib/server/db/push.ts`, `src/app/api/push/subscribe/route.ts`, `src/lib/server/jobs/reminders.ts` (body), new `src/components/ReminderBox.tsx`, one-line insertion in `src/app/staff/situations/page.tsx`, `copy.ts` block `// WP-N`, `tests/helpers/routes/n.ts`, `tests/reminders.test.ts` | AC-45 (fake web-push, fake clock, locally generated test keys) |
| WP-O Customer languages | `src/lib/server/providers/stt/sarvam.ts`, `providers/tts/sarvam.ts`, `src/lib/server/prompts/scoring.ts`, `src/lib/server/llmScoring.ts`, `customerLang` lines in `src/app/api/attempts/route.ts`, `src/app/api/guest/reply/route.ts`, `src/app/api/stt/route.ts`, `src/app/api/tts/route.ts`, S5 select part of `src/app/practice/page.tsx`, `copy.ts` block `// WP-O`, `tests/customerLang.test.ts`; existing assertions in `tests/llmScoring.test.ts` only if changed prompts break them | AC-50, AC-51 with mocked providers; Sarvam language codes checked against Sarvam docs (spec AS-4) or reported |
| WP-P Analytics, Sentry, backups | add `@sentry/nextjs`, `@vercel/analytics`, `tsx`; `src/app/layout.tsx` (Analytics only when `VERCEL` is set), `src/instrumentation.ts` (Sentry block), `src/lib/server/sentryScrub.ts`, `src/lib/server/jobs/backup.ts` (body), `src/lib/server/db/backup.ts`, `src/lib/server/backup/restore.ts`, `scripts/restore-backup.ts`, `tests/sentryScrub.test.ts`, `tests/backup.test.ts` | AC-53 scrub and "not initialised when empty" parts, AC-54 with a fake Blob and PGlite restore; AC-52 Docker part (Analytics not rendered without `VERCEL`) |

Merge order in batch 2 (shared files in brackets):
1. WP-I (`staff/situations/page.tsx`, `practice/page.tsx`, `owner/page.tsx`, `copy.ts`).
2. WP-J (`staff/situations/page.tsx`, `owner/page.tsx` link lines, `copy.ts`).
3. WP-N (`staff/situations/page.tsx` line, `copy.ts`, `package.json`).
4. WP-K (`copy.ts`).
5. WP-O (`practice/page.tsx`, `api/attempts/route.ts`, `copy.ts`).
6. WP-P (`layout.tsx`, `instrumentation.ts`, `package.json`; lock regenerated).

WP-J, WP-N, WP-K and WP-O may start their server parts at once, but their edits to pages owned by WP-I are made on top of WP-I's merged pages (rebase before merge), as one-line insertions or a separate component.

### Batch 3 (after batch 2 merged)

| Package | Owns | Tests (AC) |
|---|---|---|
| WP-W "customer" wording (spec 5.1, OQ-37, des R2-2) | `src/lib/copy.ts` block `// WP-W` (customer variants of the des R2-2 keys) and a type-aware lookup next to `t()`, `src/lib/feedback/templates.ts` (customer variants of both templates, selected by type), `src/lib/feedback/build.ts` and `src/lib/server/llmScoring.ts` only to pass the type to the template, and the lines in the pages that call `t()` for those keys (`staff/situations`, `practice`, `owner/page`, `owner/new`, `demo`; all merged by then); `tests/wording.test.ts`. Exact mechanism needs Q-3 | AC-63 |
| WP-T Sim tests | add `@electric-sql/pglite-socket`; `package.json` `test:sim` script, `playwright.config.ts`, `sim/sim.spec.ts`, `sim/personas.ts`, new `sim/types.spec.ts` (or added to `sim.spec.ts`) | AC-61, AC-26 through the sim runs, AC-62 as a sim run if Docker is not available (Q-9) |
| WP-S README (code-independent part) | `README.md` (two-container quick start, demo-mode sign-up, iPhone Add to Home Screen steps, env table, backup restore steps; Neon restore and live-link details marked for WP-R) | AC-56, AC-58 checks |

Merge order: WP-W, WP-T (its sim runs must see the final wording), WP-S. Then release checks AC-55, AC-56, AC-57, AC-58 on the merged tree.

### Deferred (need the user; not built now)

| Item | Waits for |
|---|---|
| WP-R Vercel and Neon: Neon integration, region (OQ-38) and `vercel.json` function region, env vars, preview database, Web Analytics switch, production deploy | Neon account, region, Vercel settings, the user's OK for production |
| WP-Q Android APK, `assetlinks.json`, Install link on A1 and O1 | Android toolchain on the user's side, keystore custody (OQ-28) |
| Live checks: AC-7 (Brevo, Gmail sender), AC-45 live push (VAPID keys), AC-51 live (Sarvam), AC-52, AC-53 live event, AC-54 live upload, AC-38 device, AC-39, AC-40, AC-59, AC-60, AC-65 | the matching keys and settings |

## 5. How packages are tested

- `npm test` (Vitest, Node 24) with PGlite per test file via `tests/helpers/testDb.ts` and the fake clock of `clock.ts` (arch R2-20, AD-R2-17, AD-R2-18). No Docker and no network.
- Route tests call the handlers directly with `Request` objects, as `tests/attemptsRoute.test.ts` does today.
- Each package runs the full `npm test` and `npm run build` before merge, and the main session re-runs both after each merge.
- Outside services are fakes injected through their adapters: Brevo (`fetch`), web-push, Vercel Blob, Sentry, LLM, Sarvam.
- UI acceptance (AC-3, AC-4, AC-13, AC-14, AC-36 UI, AC-62) is checked by QA in Chrome against `npm run build && npm start` with a Postgres reached through `DATABASE_URL` or the WP-T PGlite socket server, and through the sim runs.

## 6. Conflicts between architecture.md and the approved spec (OQ-24 to OQ-40)

architecture.md was written before the PM decisions OQ-24 to OQ-42 and has not been updated (design.md has, commit 407ef59). These server-side places differ. The spec and the updated design win (A-1), but BUILD may not deviate from architecture.md without an answer (Q-1).

1. Login start (arch R2-7.3, R2-8.3): 404 `no_account` and 409 `staff_no_email`. Spec OQ-31 and AC-13: in `email` mode, one generic message, same status and body for unknown numbers, staff without email and registered numbers. design.md A3 and A5 are updated (`auth.loginSent`). Demo mode is now spec OQ-41 (A-18): the API needs a distinct demo-only response for "cannot log in here" (code and status not designed in arch). Affects WP-C and WP-I.
2. Signup start (arch R2-7.3): checks `phone_in_use` before sending the code. Spec OQ-32, AC-11 and des A3: the check runs only after the code is verified, so verify (not start) returns 409 `phone_in_use`. Affects WP-C, WP-I.
3. Same rate limits for unregistered numbers (spec 5.3, OQ-31): arch counts sends by `otp_challenges` rows, which do not exist for numbers that get no code. A way to count them is needed (for example a row with no recipient that sends nothing). Affects WP-C.
4. Per-IP OTP send limit 10 per hour (spec OQ-25, AC-6): not designed in arch (Q-R2-5 left it open). The limiter has only 60-second windows and no `ip:<ip>:otp` bucket. Affects WP-E, WP-C.
5. POST /api/attempts and the AI limit (arch R2-8.2, R2-9.1 PENDING Q-R2-1): answered by OQ-34 (A-15). No conflict in substance; listed so BUILD may proceed.
6. Consent in Staff mode (spec OQ-33, AC-14): arch R2-7.6 says POST /api/consent is "no" in staff mode, and the consent gate covers only the staff context. Needed: POST /api/consent accepting a `staffId` in staff mode, and a server rule that refuses POST /api/calls/start (and POST /api/attempts?) for a picked staff member without consent, with an error code. design.md A7 and M1 are updated (A7 after the name tap). Affects WP-C, WP-F, WP-I.
7. Owner certificate (spec OQ-30, OQ-42, AC-43, AC-66): arch already allows GET /api/certificate for the owner, and des P1 now shows `cert.view` under each staff table. No conflict; listed as resolved.
8. Privacy notice p6 and the changed p2, p4 (OQ-35): design.md updated. Resolved.
9. "guest" wording for non-Hotel types (spec 5.1, OQ-37, AC-63): design.md R2-2 now gives the texts (A-20), but arch R2-22 has no package and no mechanism (how each client screen gets the business type, how `t()` picks the variant, how server-built keyword feedback in `llmScoring.ts` and `feedback/build.ts` gets the type). Planned as WP-W in batch 3 (Q-3).
10. Install Android app (OQ-26, OQ-28): arch and des place it on A1 only; spec adds O1 and hides it while the APK is deferred. Handled by A-5; no build change now.
11. Vercel region (OQ-38) and Hobby crons (OQ-36): only WP-M (`vercel.json`) and WP-R; handled by A-6 and the WP-M rule.

## 7. Deviations from arch R2-22 file lists (need approval)

- D-1 WP-A does not delete `src/lib/server/db.ts`, `src/lib/server/storage/*`, `tests/db.test.ts`, `tests/storage.test.ts` or the `Db` and `Storage` types. Reason: every round-1 route imports `db.ts` until WP-B rewrites them, so deleting them in WP-A breaks `npm run build` and `npm test` between batch 0 and the end of batch 1. WP-B deletes them as its last step.
- D-2 `src/app/api/staff/route.ts` holds GET (arch: WP-B) and POST (arch: WP-D). The whole file goes to WP-D so two parallel packages never edit it.
- D-3 Owner PIN-state writes (failed count, lock) go in `db/auth.ts` (WP-C) instead of `db/users.ts` (arch R2-6), because WP-D edits `db/users.ts` in the same batch.
- D-4 Progress and certificate queries go in a new `db/progress.ts` (WP-J) instead of `db/attempts.ts` (arch R2-6, owned by WP-B), so WP-J does not edit a WP-B file.
- D-5 `src/lib/seed/packs/hotel.ts` is created by WP-A (its seed needs it), not WP-G7. WP-G7 keeps the `LLM_SEED_SITUATION_IDS` removal and the S4 rule.
- D-6 GET /api/demo-businesses (arch R2-8.3) has no package in R2-22; assigned to WP-B.
- D-7 Route registry split into `tests/helpers/routes/<wp>.ts` files (A-12).
- D-8 `resetDemo` lives in `jobs/demoReset.ts` (WP-M) using WP-A's exported seed helpers, instead of `db/seed.ts` (arch R2-6), so WP-M does not edit a WP-A file in batch 1.
- D-9 `tests/copy.test.ts` (E-6) is assigned to WP-G0, the first package to change an existing copy key.
- D-10 WP-W (customer wording) is a new package not in arch R2-22 (see section 6 item 9).
- D-11 Sentry v11 removed `sendDefaultPii`; WP-P sets `dataCollection` off instead (including `databaseQueryData` and `stackFrameVariables`) (arch R2-14.2 intent unchanged)

## 8. Questions (answer before BUILD; the packages each one blocks are named)

- Q-1 (blocks WP-C, WP-E OTP part, WP-F consent rule, WP-I) Section 6 items 1 to 4 and 6: will the architect update architecture.md for OQ-24 to OQ-40 before BUILD, or may BUILD follow the spec directly with the designs stated there? Items 3, 4 and 6 need a concrete design (where unregistered-number sends are counted; the OTP IP bucket and window; the staff-mode consent API, gate and error code).
- Q-2 (blocks batch 2 UI packages) design.md R2 was updated for OQ-24 to OQ-40 (commit 407ef59), but RQ-8 and RQ-9 there are still "open" although spec OQ-41 and OQ-42 answer them. Confirm that the designer will mark them answered and add the OQ-41 message (Q-4) before batch 2, and that batches 0 and 1 may start now.
- Q-3 (blocks WP-W) The design gives the customer texts, but not the mechanism: how each screen learns the business type (GET /api/me on every business screen, or the type passed in situation and config responses), how keyword feedback built on the server (`llmScoring.ts`, `feedback/build.ts`) gets the type, and whether the LLM guest and scoring prompts (`prompts/guest.ts`, `prompts/scoring.ts`) must say "customer" for non-Hotel types (AC-63 covers "feedback shown"; LLM feedback text cannot be checked word by word). Needs an architect decision or approval of the WP-W file list in section 4.
- Q-4 (blocks WP-C and WP-I login part) Spec OQ-41 gives the demo-only "cannot log in here" message in English only. Need its Hinglish and Hindi text (designer) and its copy key, plus the API response for it (status and error code; not in architecture.md).
- Q-5 (blocks batch 0 start) Approve the deviations D-1 to D-9 in section 7.
- Q-6 (blocks nothing now) `.dockerignore` lacks `.env.local` (N2-4); reported, not fixed (spec OQ-40).
- Q-7 (blocks BUILD of every package) `qa-report.md` and `review.md` in the repo root are round-1 files (no failures, APPROVED). The developer BUILD rule says "If qa-report.md or review.md exist, fix only the issues listed there." Confirm that Round 2 BUILD ignores these round-1 files (or that the main session moves them aside, as it did with `spec-round1.md`).
- Q-8 (blocks WP-G0) `tests/copy.test.ts` (E-6): change it to read section 3.5 from `spec-round1.md`, to check that every round-1 key is present and equal except the keys Round 2 changes (`result.passRule`, and the WP-W keys), instead of "exactly the spec 3.5 keys"? Without this the AC-55 run cannot pass. Note the customer variants (WP-W) must not change the round-1 entries themselves, so the round-1 comparison stays valid for Hotel.
- Q-9 (affects QA, not BUILD) Docker is not available here (E-4). Who runs the demo-setup checks AC-1, AC-2 restart, AC-18 Docker headers, AC-26 and AC-62 in Docker: the user on their machine, or another environment?
- Q-10 (blocks batch 0 start) Which integration branch do package branches start from and merge into (the current `claude/inspiring-pascal-9q38l0`, or `ready-for-live` as in round 1), and does the main session do the merges in the orders of section 4?
