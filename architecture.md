# Abhyaas: architecture

This file has two parts. Part R2 (Round 2, 9 December 2026) comes first and is authoritative where it differs from Part R1. Part R1 (round 1, 28 November 2026) follows unchanged; the R1 items that Round 2 replaces are listed in R2-0.5. Writing style: no em-dashes, no emojis. No code is written here.

# Part R2. Round 2 architecture

Sources: `spec.md` (Round 2, approved 9 December 2026, authoritative), `spec-round1.md`, `spec-clarifications.md`, `design.md` sections R2-0 to R2-9 (read after the designer finished, for R2-21 only), the code under `src/`, `tests/`, `sim/`, and `package.json`, `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore`, `.env.example`, `next.config.mjs`, `vitest.config.ts`. In this part "spec" means `spec.md` Round 2 and "R1" means `spec-round1.md`.

---

## R2-0. Read this first

### R2-0.1 IRREVERSIBLE decisions (Round 2)

Each item is hard to reverse once production data exists, keys are issued, an APK is installed or users have the link. Fixed by: "spec" = spec.md; "AD" = architect decision in R2-0.4 (needs the user's approval like round 1).

| Id | Decision | Fixed by | Why it is hard to reverse |
|---|---|---|---|
| IR2-1 | **IRREVERSIBLE** Postgres as the only store; the app stops reading and writing `abhyaas/db.json`. The round-1 file and Blob adapters are deleted. Round-1 data (Docker volume `abhyaas-data`, Blob `abhyaas/db.json`, `abhyaas/db-final.json`) is not migrated and the Blob files are never deleted | spec 4, 7, AC-59 | Old data stays behind; nothing reads it again |
| IR2-2 | **IRREVERSIBLE** Table names, column names and stored enum values in R2-2 (business type keys, role keys, plan keys, `source`, customer language codes, audit actions, OTP purposes) | AD-R2-1, AD-R2-3 | Production rows and backups use them; renames need a migration and break restore of older backups |
| IR2-3 | **IRREVERSIBLE** Situations and personas are keyed per business: primary keys `(business_id, id)` and `(business_id, situation_id, id)`. Starter ids such as `sit-early-checkin` repeat in every business | AD-R2-2 | Attempts, URLs (`situation=`, `persona=`) and the sim tests rely on it |
| IR2-4 | **IRREVERSIBLE** Id formats: business `biz_` + 16 hex, user `usr_` + 16 hex, attempt `att_` + 16 hex (R1 IR-10), owner situation `sit-` + hex and owner persona `p-` + hex (R1 IR-10, AD-1); fixed demo ids in R2-5.3 (`hotel-kesar` and `staff-ravi`, `staff-pooja` keep their R1 values) | AD-R2-2, R1 IR-2 | Stored and used in URLs |
| IR2-5 | **IRREVERSIBLE** Phone stored as the 10-digit national number (no +91); unique among users not removed | spec 5.3, AD-R2-4 | The uniqueness rule and WhatsApp links depend on it |
| IR2-6 | **IRREVERSIBLE** PIN and OTP hash format (scrypt, per-row salt, parameters in R2-7.2). PINs cannot be re-hashed later without the plain PIN | spec S-1, AD-R2-5 | Changing the format forces every owner to reset the PIN, and there is no reset UI |
| IR2-7 | **IRREVERSIBLE** Neon project region (Mumbai if the free tier offers it, else Singapore `aws-ap-southeast-1`; Vercel function region `bom1` or `sin1` next to it) and Postgres major version 17 (Neon and the Docker image `postgres:17-alpine`), Docker volume name `abhyaas-pg` | spec 7, OQ-38, AD-R2-6 | Moving region or major version needs a dump and restore; renaming the volume orphans local data |
| IR2-8 | **IRREVERSIBLE** Business deletion is a hard delete of every row of the business | spec 5.11 | Only an encrypted backup (7 days) can bring it back, by hand |
| IR2-9 | **IRREVERSIBLE** Nightly demo reset deletes all demo staff, situations and attempts (including owner-made demo situations) and re-seeds | spec 5.2 | Anything a jury member made in a demo business is gone each night |
| IR2-10 | **IRREVERSIBLE** Backup file format (R2-14.3), Blob prefix `abhyaas/backups/` and `BACKUP_ENCRYPTION_KEY`. Losing the key makes every backup unreadable | spec 5.10, AD-R2-14 | Old backups can only be read with the key they were written with |
| IR2-11 | **IRREVERSIBLE** Android package id `in.abhyaas.app`, the URL it opens `https://abhyaas-sidprak.vercel.app`, the self-signed signing key of the APK (kept outside the repo, handed to the user), and the matching `/.well-known/assetlinks.json` fingerprint | spec 5.6, OQ-28 | An installed APK can only be updated with the same id and key; a lost key forces every user to uninstall |
| IR2-12 | **IRREVERSIBLE** VAPID key pair | spec 5.7 | Changing it invalidates every push subscription |
| IR2-13 | **IRREVERSIBLE** OTP emails come from the user's Gmail address via Brevo | spec OQ-3 | Every person who signs up (with any email) sees that Gmail address as the sender; it cannot be taken back |
| IR2-14 | **IRREVERSIBLE** Usage ledger month key `YYYY-MM` in IST, taken from the server time the attempt was saved | AD-R2-9 | Past months' usage is stored with that key |
| IR2-15 | **IRREVERSIBLE** Production deployment and production data (R1 IR-12 still applies), and the public repo (R1 IR-11) | WORKFLOW.md | As round 1 |

### R2-0.2 Questions for the user

All six are answered in spec.md section 9 (update of 9 December 2026): Q-R2-1 by OQ-34 (option a), Q-R2-2 by OQ-38, Q-R2-3 by OQ-28, Q-R2-4 by OQ-24, Q-R2-5 by OQ-25 (10 code sends per IP per hour), Q-R2-6 by OQ-36 (Hobby). The sections below are updated to those answers; the original questions are kept for the record. No question is open.

- **Q-R2-1 LLM scoring and the AI rate limit.** Spec S-5 lists "LLM scoring" as a paid endpoint, but LLM scoring runs inside POST /api/attempts (R1 D-33). If that request gets 429, the attempt is not saved and its minutes are not metered. Options: (a) when the AI limit is reached, POST /api/attempts still saves the attempt and scores it with keywords, and logs `rate_limited`, with no 429 (recommended); (b) POST /api/attempts returns 429 and the attempt is lost (R1 D-33 client fallback shows a client score). PENDING in R2-9.1 and WP-E.
- **Q-R2-2 Neon region** (IR2-7) and the matching Vercel function region. Recommended: the Neon region closest to India that the free tier offers, and the Vercel function region next to it. Needed for WP-R only.
- **Q-R2-3 APK** (IR2-11): Android package id (proposal `in.abhyaas.app`), where the keystore and its passwords are kept (never in the repo), the production URL the APK opens, and whether this machine has an Android toolchain (JDK 17 and Android SDK; spec AS-5). Needed for WP-Q only.
- **Q-R2-4 OTP email text.** design.md has no subject or body for the OTP email. Proposal (English only, plain text): subject "Abhyaas code: {code}", body "Your Abhyaas code is {code}. It is valid for 5 minutes. If you did not ask for it, ignore this email." Needed for WP-C live sending only; WP-C builds with this text as a placeholder constant until approved.
- **Q-R2-5 (not blocking, risk only)** Sign-up sends a code to any email typed in. With 4 codes per phone per 15 minutes and any number of phones, one person can use up Brevo's 300 emails per day (spec AS-2) and block real logins. The spec has no limit for this. Say if you want a per-IP limit on code sends (for example 10 per hour); nothing is designed for it now.
- **Q-R2-6 Vercel plan.** Cron jobs (3 per day), function duration (35 s for Flow 1, R1 2.12) and the Hobby "any time within the hour" rule (spec AS-3) depend on the plan. Needed for WP-R.

### R2-0.3 Assumptions

- RA2-1 spec.md Round 2 is authoritative; R1 and spec-clarifications.md apply wherever Round 2 does not change them (spec section 0).
- RA2-2 Existing stack, from `package.json` and `Dockerfile`: Next.js 16.4.6 (App Router, `output: "standalone"`), React 19.3.1, TypeScript 7.0.2 strict, Tailwind 4.3.5, zod 4.6.7, Vitest 5.1.2, Playwright 1.63.0, `@vercel/blob` 2.9.0, Node 24 (`node:24-alpine`). It stays; R2-1 lists only additions.
- RA2-3 All data access today goes through `src/lib/server/db.ts` and `src/lib/server/storage/*` (one JSON document). Spec 7 replaces this with Postgres, so these files are replaced, not extended.
- RA2-4 design.md R2-0.3 proposes routes and leaves the demo parameter name to the architect (R2-0.3, RA-4). R2-21 fixes them.
- RA2-5 Library and service facts (pg, PGlite, pglite-socket, web-push, Sentry for Next.js, `@vercel/analytics`, Bubblewrap, Vercel cron and its `CRON_SECRET` header, the Neon integration variable names, Brevo's send endpoint, Next.js forwarding of the client IP) were not checked against current docs by this agent. Each package checks them against the official docs at build time, cites the page in a code comment (as R1 D-44), and stops and reports if a fact differs, instead of guessing.
- RA2-6 India has no daylight saving time, so IST is always UTC+05:30.

### R2-0.4 Architect decisions (need the user's approval, like round 1)

Each fills a technical gap the spec leaves open.

- **AD-R2-1 Hybrid schema.** Scalar fields that are filtered, joined or constrained are columns. The nested, immutable training content (Text3 trees, actions, banned phrases, persona details, scripts, turns, result, feedback) is stored as `jsonb` in the shape of `src/lib/types.ts`. Reason: situations are immutable after save (R1 IR-7) and attempts are append-only, so normalising them gives no benefit and costs build time.
- **AD-R2-2 Per-business keys for content.** See IR2-3 and IR2-4. Keeps every round-1 situation id, persona id, URL and sim test valid inside the Hotel demo business, and makes cross-business ids impossible to join (S-3).
- **AD-R2-3 Enum keys.** Business type keys `hotel`, `restaurant`, `retail`, `salon`, `clinic`, `gym`, `custom`. Role keys `front_desk`, `waiter`, `counter_staff`, `cashier`, `floor_stock`, `receptionist`, `stylist_therapist`, `pharmacy_counter`, `trainer`, `staff`. Plan keys `lite`, `starter`, `growth`. Customer language codes `ta`, `te`, `mr`, `bn` (mapped to `ta-IN`, `te-IN`, `mr-IN`, `bn-IN` for Sarvam). Labels come from design.md R2-2.
- **AD-R2-4 Removed staff stay as rows** with `removed_at` set (their attempts are kept, spec 5.4). Phone uniqueness applies only to users not removed, so "remove and re-add" (spec 4) works and creates a new user id.
- **AD-R2-5 Hashing.** OTP codes and PINs: scrypt from `node:crypto` with a 16-byte random salt per row. Session tokens: 32 random bytes, sent in the cookie as base64url; the table stores only the SHA-256 hash.
- **AD-R2-6 Driver and migrations.** `pg` (node-postgres) in Docker and on Vercel. Migrations are TypeScript modules exporting SQL text (no runtime file reads, so the standalone build needs no file tracing), applied in order by a small in-house runner that records them in `schema_migrations`, inside one transaction guarded by `pg_advisory_xact_lock`. Only transaction-level advisory locks are used anywhere, because Neon's pooled URL runs PgBouncer in transaction mode.
- **AD-R2-7 Demo context in the URL.** The demo business is passed as the query parameter `biz` on every page and every API call of the demo path (spec section 0, D-39 kept). The server accepts it only for businesses with `is_demo = true`; any other value gives 404.
- **AD-R2-8 Who can save practice.** POST /api/calls/start and POST /api/attempts are allowed for: the demo path (any active staff of that demo business), an owner session in staff mode (any active staff of the business, picked on M1), and a staff session (only its own id). An owner session not in staff mode gets 403. design.md F5 has owners practise only through Staff mode.
- **AD-R2-9 Metering clock.** The IST month of a metered attempt is taken from the server time the attempt is saved (not the client's `startedAt`, which a client could set to any date). Dashboard, CSV, progress weeks and the certificate date use `startedAt`. Each metered attempt writes one row in `usage_ledger` in the same transaction, so demo usage survives the nightly reset (spec OQ-15).
- **AD-R2-10 `minutes_used_up` is HTTP 409** (client switches on the code; 403 and 429 already mean other things).
- **AD-R2-11 Signup in two server steps.** A verified code creates a short-lived signup ticket (httpOnly cookie, 30 minutes). The final step creates the business, owner, consent, starter situations and session in one transaction. Nothing is created before the final step (AC-11).
- **AD-R2-12 Server-only Sentry.** Sentry runs only on the server, so `SENTRY_DSN` never reaches the browser (S-8, AC-20). Browser errors are not sent to Sentry.
- **AD-R2-13 Certificate PNG drawn in the browser** on a canvas from JSON returned by the server, because the browser shapes Devanagari correctly (design.md C1 "must render Devanagari"); server-side image libraries may not.
- **AD-R2-14 Backups are a logical JSON export** of every app table (no `pg_dump`, which does not exist in a Vercel function), gzipped, then AES-256-GCM encrypted. `BACKUP_ENCRYPTION_KEY` is 32 bytes encoded as base64.
- **AD-R2-15 One scheduler per host.** Vercel Cron calls three protected routes. Docker runs an in-process minute ticker started from `instrumentation.ts` (only when `VERCEL` is unset), because spec 7 allows only two containers. A `job_runs` table makes each job run at most once per IST day on either host.
- **AD-R2-16 Push only for signed-in staff.** A push subscription needs a staff session (staff with their own login). Demo and Staff-mode devices cannot subscribe (design.md R2-5 shows the box only to signed-in staff).
- **AD-R2-17 Injectable clock.** Every time-based rule (OTP, locks, rate limits, metering month, reminders, jobs, demo seed times) takes "now" from `src/lib/server/clock.ts` and passes it to SQL as a parameter (never SQL `now()` in rule logic), so tests use a fake clock (AC-6, AC-19, AC-34, AC-45).
- **AD-R2-18 Integration tests use PGlite** (Postgres compiled to WASM, in process, dev dependency) behind the same small `Sql` interface as `pg`, so `npm test` needs no Docker and no network. The sim run (`npm run test:sim`) needs a real wire-protocol server: it uses `DATABASE_URL` if set, else starts a PGlite socket server (dev dependency) for the run.
- **AD-R2-19 Logout is owner-only in staff mode** (403), so a staff member cannot leave Staff mode without the PIN by logging out.
- **AD-R2-20 Daily cleanup** of expired sessions, OTP rows, signup tickets and old rate-limit rows runs as the last step of the 3 AM demo-reset job (keeps the cron count at 3).

AD-R2-1 to AD-R2-20 are accepted (spec OQ-40). The decisions below implement the PM decisions OQ-24 to OQ-42 and answer the developer's assumptions.md Q-1, Q-3 and the API part of Q-4:

- **AD-R2-21 Login start does not reveal accounts in `email` mode** (spec 5.3, OQ-31, AC-13). For every valid phone that passes the limits, POST /api/auth/login/start returns HTTP 200 with exactly `{ "ok": true }`, and it does the same database writes in every case: one `otp_challenges` row. For a registered number with an email the row holds the code hash and target email, and the email is sent after the response through `afterResponse()` (a wrapper in `src/lib/server/http.ts` around Next.js `after()`; tests swap it for an inline call). For any other number (unregistered, removed staff, staff without email) the row is "silent": no code hash, no recipient, nothing sent. Because sending happens after the response, a Brevo failure in login cannot change the status or the timing. It is logged as `provider_fallback` kind `otp_email`, and the user can ask for a new code. The same applies to POST /api/auth/login/resend. At login verify a silent row behaves like a real row in every way except that no code matches it: if the newest row for the phone is expired, the answer is 400 `otp_expired` (not counted); otherwise any code is 400 `otp_wrong` and counts toward the lock. So verify also gives the same answers for registered and unregistered numbers until the right code is entered.
- **AD-R2-22 Demo mode "cannot log in here"** (spec OQ-41, AC-66). In `demo` OTP mode, login start or resend for an unregistered number, a removed staff number or a staff number without email returns HTTP 409 `{ "error": { "code": "demo_cannot_login", "message": ... } }`. The response is the same for every such case. No row is written and no send is counted. The client shows `auth.demoCannotLogin` under the phone field (design.md A5). The limit checks (IP limit, phone lock, send limit) run first, so a limited number gets 429 as in email mode.
- **AD-R2-23 Phone-in-use check after the code at signup** (spec OQ-32, AC-11). POST /api/auth/signup/start no longer checks the phone. It only validates, applies the limits and sends the code to the typed email. POST /api/auth/signup/verify, after the right code (the code is then used and the wrong-code count resets), returns 409 `phone_in_use` if an active user has the phone, and creates no ticket. Complete checks again inside its transaction.
- **AD-R2-24 Per-IP OTP limit** (spec 5.3, OQ-25, AC-6): bucket `ip:<ip>:otp`, sliding window 3600 seconds, limit 10. One hit is recorded for each code issue: signup start and resend, login start and resend (including silent rows in email mode, so registered and unregistered numbers count alike), on-screen codes in demo mode, and owner email change start. Refused requests are not recorded (400, 429, 503 `signin_off`, 409 `demo_cannot_login`). Over the limit: 429 `otp_send_limit`, the same code as the per-phone limit (design.md shows `otp.tooMany` for both). The order of checks in every send route is: zod, sign-in on, IP limit, phone lock, per-phone send limit, then the route's own logic.
- **AD-R2-25 Consent in Staff mode** (spec 5.4, OQ-33, S-10, AC-14). POST /api/consent accepts `{ noticeVersion, staffId }` in the staff-mode context, where `staffId` is required and must be an active staff member of the business. In the staff context `staffId` must be absent or equal to the caller's own id. The consent row is stored for that staff user, so later picks and their own logins skip it. Gate: in the staff-mode context, POST /api/calls/start and POST /api/attempts for a `staffId` with no consent row return 403 `consent_required`. GET /api/staff in the owner and staff-mode contexts adds `consented: boolean` to each item, so M1 knows whether to open A7.
- **AD-R2-26 Business wording** (spec 5.1, OQ-37, AC-63): see R2-23.
- **AD-R2-27 Install link flag** (spec 5.6, OQ-26, OQ-28): a client constant `APK_AVAILABLE` in `src/lib/apk.ts`, `false` until WP-Q commits `public/abhyaas.apk` and sets it to `true`. A1 and O1 show "Install Android app" only when it is `true`.

### R2-0.5 Round-1 items replaced by Part R2

| R1 item | Status in Round 2 |
|---|---|
| R1 IR-1 (Db document v1), IR-3 (copy-once seed), IR-4 (`data/db.json`, volume `abhyaas-data`), IR-5 (Blob pathname), IR-6 (Blob stores), AD-12 | Replaced by Postgres (IR2-1). The Blob files stay and are never deleted (AC-59) |
| R1 IR-8 (API paths) | Kept: every R1 path still exists, but now needs a business context (demo `biz` or a session) |
| R1 IR-9 (env names) | Kept, except `STORAGE` and `BLOB_DB_PATHNAME`, which are no longer read |
| R1 sections 2, 3, 4, 7 (entities, diagram, constraints, migration) | Replaced by R2-2 to R2-5. The nested content shapes (Situation, Persona, Script, Turn, Result) are unchanged and are now stored as jsonb |
| R1 5.1, 5.2 (API) | Extended by R2-8; R1 AD-1 to AD-11 still apply. AD-2 now also checks that ids belong to the context business |
| R1 6 (no auth) | Replaced by R2-7 |
| R1 8, 9, 10 (env, services, hosting) | Extended by R2-16 to R2-18 |
| R1 0.5 N-1, N-2 (open data and open keys on the live link) | Resolved by sessions, scoping (S-3) and rate limits (S-5). Demo businesses stay public by design |
| Pass mark 80 (R1 D-9, `Result.passed` comment) | 60 (spec 5.1) |

### R2-0.6 Notes for the user (risks, no change made)

- N2-1 Minutes are computed from the turn sources and `durationSec` that the client sends (spec 5.5). A modified client can under-report. The server does not track paid calls per practice call. Accepted for this round.
- N2-2 Closed by spec OQ-33: staff picked in Staff mode now give consent at first pick (AD-R2-25). N2-1, N2-3 and N2-5 are accepted for this round (spec OQ-40).
- N2-3 A removed staff member's name and phone stay stored (needed to show their past attempts, spec 5.4) until the business is deleted.
- N2-4 Unrelated (R1 N-3, still open): `.dockerignore` does not list `.env.local`.
- N2-5 Demo OTP mode in Docker shows the code on screen, so anyone using a Docker instance can log in as any account on that instance. This is the spec (5.3) and is why Vercel refuses demo mode.

---

## R2-1. Tech stack (additions only)

The stack in RA2-2 stays. Additions, each pinned to an exact version in `package.json` by the package that adds it, and named in its commit message (R1 2.2):

| Package | Runtime or dev | Used for | Added by |
|---|---|---|---|
| `pg`, `@types/pg` | runtime, dev | Postgres driver (AD-R2-6) | WP-A |
| `@electric-sql/pglite` | dev | in-process Postgres for `npm test` (AD-R2-18) | WP-A |
| `@electric-sql/pglite-socket` | dev | Postgres server for `npm run test:sim` without Docker (AD-R2-18) | WP-T |
| `web-push`, `@types/web-push` | runtime, dev | VAPID web push (spec 5.7) | WP-N |
| `@sentry/nextjs` | runtime | server-side Sentry (AD-R2-12) | WP-P |
| `@vercel/analytics` | runtime | Vercel Web Analytics page views (spec 5.10) | WP-P |
| `tsx` | dev | runs the backup restore script | WP-P |
| `@bubblewrap/cli` | not in package.json, run with npx on the build machine | Trusted Web Activity APK (R2-13.2) | WP-Q |

Postgres 17: Docker image `postgres:17-alpine` (pinned digest or exact tag chosen by WP-A); Neon project on Postgres 17.

No ORM. Brevo is called with `fetch` (no SDK). `@vercel/blob` stays, now only for backups.

---

## R2-2. Entities

All timestamps are `timestamptz` (UTC). "jsonb: X" means the column holds the type X from `src/lib/types.ts`. Demo businesses have no owner user.

**businesses**

| Column | Type | Notes |
|---|---|---|
| id | text PK | `biz_` + hex, or a fixed demo id |
| name | text not null | 1 to 80 chars, trimmed at signup |
| city | text null | demo businesses only (signup does not ask for a city) |
| type | text not null | type key (AD-R2-3) |
| custom_type_name | text null | required when type is `custom`, else null; 1 to 40 chars |
| plan | text null | plan key; null for demo businesses |
| is_demo | boolean not null default false | |
| demo_order | integer null | order on A1 (spec 5.1 order); demo only |
| created_at | timestamptz not null | |

**users** (owners and staff; one row per person per business)

| Column | Type | Notes |
|---|---|---|
| id | text PK | `usr_` + hex, or a fixed demo staff id |
| business_id | text not null FK businesses ON DELETE CASCADE | |
| role | text not null | `owner` or `staff` |
| name | text null | staff: 1 to 60 chars, required; owner: null (signup does not ask) |
| role_key | text null | staff: role key of the business type; owner: null |
| phone | text null | 10 digits `^[6-9][0-9]{9}$`; null only for demo staff |
| email | text null | lower-cased, trimmed, max 254; required for owners; optional for staff |
| pin_hash | text null | owner only (AD-R2-5) |
| pin_failed_count | integer not null default 0 | owner only |
| pin_locked_until | timestamptz null | owner only |
| last_reminded_at | timestamptz null | staff only (spec 5.7) |
| removed_at | timestamptz null | staff only (AD-R2-4) |
| created_at | timestamptz not null | staff list order is `created_at`, then `id` |

**consents**: id bigserial PK; user_id text FK users ON DELETE CASCADE; notice_version text not null (design.md `consent.version`: "1"); consented_at timestamptz not null.

**sessions**: token_hash text PK (SHA-256 hex); user_id text FK users ON DELETE CASCADE; business_id text FK businesses ON DELETE CASCADE; staff_mode boolean not null default false; created_at; expires_at (created_at + 30 days).

**otp_challenges**: id bigserial PK; phone text not null; purpose text not null (`signup`, `login`, `email_change`); target_email text null (where the code went; null only for a silent login row, AD-R2-21); user_id text null FK users ON DELETE CASCADE (login and email change); notice_version text null and consented_at timestamptz null (signup only); code_hash text null (null only for a silent login row, which no code can match); check: `code_hash` and `target_email` are both null or both not null, and both null only when purpose is `login`; created_at; expires_at (created_at + 5 minutes); used_at timestamptz null; replaced_at timestamptz null (set when a newer code for the same phone and purpose is sent).

**otp_phone_state**: phone text PK; failed_count integer not null default 0; locked_until timestamptz null.

**signup_tickets**: token_hash text PK; phone; email; notice_version; consented_at; created_at; expires_at (created_at + 30 minutes).

**situations**

| Column | Type | Notes |
|---|---|---|
| business_id | text FK businesses ON DELETE CASCADE | PK part |
| id | text | PK part |
| source | text not null | `seed` (starter copy) or `owner` |
| content | jsonb not null | Situation minus `id`, `personas`, `source`, `createdAt` (the R1 `Draft` shape) |
| sort_order | integer not null | starter order, then owner situations by creation |
| created_at | timestamptz not null | |

**personas**: business_id, situation_id, id (PK all three); FK (business_id, situation_id) to situations ON DELETE CASCADE; difficulty text not null; content jsonb not null (Persona minus `id` and `difficulty`, including `script` or null); unique (business_id, situation_id, difficulty).

**attempts**

| Column | Type | Notes |
|---|---|---|
| id | text PK | `att_` + hex |
| business_id | text not null FK businesses ON DELETE CASCADE | |
| staff_id | text not null | FK (business_id, staff_id) to users (business_id, id) ON DELETE CASCADE |
| situation_id, persona_id | text not null | FK (business_id, situation_id, persona_id) to personas ON DELETE CASCADE |
| lang | text not null | `hi`, `hinglish`, `en` |
| customer_lang | text null | `ta`, `te`, `mr`, `bn` or null (spec 5.9) |
| mode | text not null | `demo` or `keyed` |
| started_at, ended_at | timestamptz not null | from the client (R1 2.5) |
| duration_sec | integer not null | rounded from the client value |
| end_reason | text not null | R1 values |
| push_to_talk_used | boolean not null | |
| turns | jsonb not null | Turn[]: transcripts only, never audio (S-9) |
| result | jsonb not null | Result |
| score | integer not null | copy of result.score, 0 to 100 |
| passed | boolean not null | score >= 60 |
| feedback | jsonb not null | `{ text, lang }`; `lang` may be a customer language code |
| scoring_source | text not null | `keyword` or `llm` |
| metered | boolean not null | spec 5.5 |
| minutes | integer not null | 0 when not metered |
| created_at | timestamptz not null | server save time (AD-R2-9) |

**usage_ledger**: id bigserial PK; pool text not null (`demo` for every demo business, else the business id); business_id FK businesses ON DELETE CASCADE; attempt_id text null FK attempts ON DELETE SET NULL; month text not null (`YYYY-MM`, IST); minutes integer not null (> 0); created_at.

**audit_log**: id bigserial PK; business_id FK businesses ON DELETE CASCADE; actor_user_id text not null; action text not null (`staff_add`, `staff_remove`); staff_id text not null; created_at. Not shown in the UI (spec OQ-16).

**push_subscriptions**: id bigserial PK; business_id FK ON DELETE CASCADE; user_id FK users ON DELETE CASCADE; endpoint text unique not null; p256dh text; auth text; lang text not null (UI language when allowed, design.md RQ-5); created_at.

**rate_limit_hits**: id bigserial PK; bucket text not null (`ip:<ip>:speech`, `ip:<ip>:ai`, `biz:<businessId>:paid`); at timestamptz not null.

**job_runs**: job text; run_key text (IST date `YYYY-MM-DD`); PK (job, run_key); started_at; finished_at null; status text (`running`, `ok`, `failed`); details jsonb (counts only, no personal data).

**schema_migrations**: version text PK; applied_at.

No table or column holds audio (S-9, AC-21).

---

## R2-3. Relationships

```mermaid
erDiagram
    BUSINESSES ||--o{ USERS : "has owner (0 or 1) and staff"
    BUSINESSES ||--o{ SITUATIONS : owns
    SITUATIONS ||--o{ PERSONAS : "0 to 3, one per difficulty"
    BUSINESSES ||--o{ ATTEMPTS : owns
    USERS ||--o{ ATTEMPTS : "staff_id"
    PERSONAS ||--o{ ATTEMPTS : "situation_id + persona_id"
    USERS ||--o{ CONSENTS : gives
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ PUSH_SUBSCRIPTIONS : has
    USERS |o--o{ OTP_CHALLENGES : "login and email change"
    BUSINESSES ||--o{ USAGE_LEDGER : meters
    ATTEMPTS |o--o| USAGE_LEDGER : "SET NULL on reset"
    BUSINESSES ||--o{ AUDIT_LOG : records

    BUSINESSES {
        text id PK
        text name
        text city "demo only"
        text type
        text custom_type_name "custom only"
        text plan "null for demo"
        boolean is_demo
        int demo_order
        timestamptz created_at
    }
    USERS {
        text id PK
        text business_id FK
        text role "owner or staff"
        text name
        text role_key
        text phone "unique while not removed"
        text email
        text pin_hash "owner"
        int pin_failed_count
        timestamptz pin_locked_until
        timestamptz last_reminded_at
        timestamptz removed_at
        timestamptz created_at
    }
    SITUATIONS {
        text business_id PK
        text id PK
        text source "seed or owner"
        jsonb content
        int sort_order
        timestamptz created_at
    }
    PERSONAS {
        text business_id PK
        text situation_id PK
        text id PK
        text difficulty
        jsonb content "script or null"
    }
    ATTEMPTS {
        text id PK
        text business_id FK
        text staff_id FK
        text situation_id FK
        text persona_id FK
        text lang
        text customer_lang
        text mode
        timestamptz started_at
        timestamptz ended_at
        int duration_sec
        text end_reason
        boolean push_to_talk_used
        jsonb turns
        jsonb result
        int score
        boolean passed "score >= 60"
        jsonb feedback
        text scoring_source
        boolean metered
        int minutes
        timestamptz created_at
    }
    CONSENTS {
        bigint id PK
        text user_id FK
        text notice_version
        timestamptz consented_at
    }
    SESSIONS {
        text token_hash PK
        text user_id FK
        text business_id FK
        boolean staff_mode
        timestamptz expires_at
    }
    OTP_CHALLENGES {
        bigint id PK
        text phone
        text purpose
        text target_email
        text user_id FK
        text code_hash
        timestamptz expires_at
        timestamptz used_at
        timestamptz replaced_at
    }
    USAGE_LEDGER {
        bigint id PK
        text pool "demo or business id"
        text business_id FK
        text attempt_id FK
        text month "YYYY-MM IST"
        int minutes
    }
    AUDIT_LOG {
        bigint id PK
        text business_id FK
        text actor_user_id
        text action
        text staff_id
        timestamptz created_at
    }
    PUSH_SUBSCRIPTIONS {
        bigint id PK
        text user_id FK
        text endpoint
        text lang
    }
```

Tables with no foreign keys (keyed by phone, bucket or job): `otp_phone_state`, `signup_tickets`, `rate_limit_hits`, `job_runs`, `schema_migrations`. Business deletion removes their rows of that business explicitly (R2-7.7).

---

## R2-4. Constraints and indexes

### R2-4.1 Constraints (in the database unless marked "app")

| Rule | Basis |
|---|---|
| `businesses.type` in the 7 type keys; `custom_type_name` not null exactly when type is `custom` | spec 5.1, AD-R2-3 |
| `businesses.plan` in plan keys when `is_demo` is false; null when true | spec 5.5 |
| `users.role` in (`owner`, `staff`); owner rows have phone, email and pin_hash not null; staff rows have name and role_key not null | spec 5.3, 5.4 |
| At most one owner per business: unique partial index on `users(business_id)` where role = `owner` | spec 5.3 |
| Phone format check `^[6-9][0-9]{9}$` | spec 5.3 |
| Unique partial index on `users(phone)` where `removed_at is null` and phone is not null (one number, one business, AC-11) | spec 5.3, AD-R2-4 |
| `role_key` belongs to the business type (app: zod plus a lookup table in `src/lib/businessTypes.ts`) | spec 5.1 |
| Unique `users(business_id, id)` (target of the attempts FK) | S-3 |
| Persona unique per difficulty within a situation | R1 AD-3 |
| Attempt references (staff, situation, persona) all belong to the attempt's business: composite FKs | S-3 |
| `attempts.score` 0 to 100; `passed = (score >= 60)` | spec 5.1, AC-31 |
| `attempts.minutes >= 0`; `minutes = 0` when not metered | spec 5.5 |
| `usage_ledger.minutes > 0`; `month ~ '^[0-9]{4}-[0-9]{2}$'` | AD-R2-9 |
| `audit_log.action` in (`staff_add`, `staff_remove`) | spec 5.4 |
| `otp_challenges.purpose` in (`signup`, `login`, `email_change`) | spec 5.3 |
| Situations immutable after save; personas added once (R1 AD-3); attempts append-only (app: no update routes) | R1 IR-7 |
| Demo businesses: no staff add or remove, no delete, no plan change (app: 403) | spec 5.2, AC-22 |

### R2-4.2 Indexes

| Index | Serves |
|---|---|
| `attempts(business_id, started_at)` | dashboard, CSV, progress |
| `attempts(business_id, staff_id, started_at)` | progress, last practice, certificate |
| `attempts(business_id, situation_id)` | dashboard filter |
| `attempts(staff_id, created_at)` | reminder job ("no attempt in 3 days") |
| `users(business_id, created_at)` | staff lists |
| `sessions(user_id)`, `sessions(expires_at)` | remove staff, cleanup |
| `otp_challenges(phone, created_at)` | send limit, verify |
| `usage_ledger(pool, month)` | usage sum |
| `rate_limit_hits(bucket, at)` | sliding window count |
| `push_subscriptions(user_id)` | reminders, cleanup |
| `audit_log(business_id)` | delete |

---

## R2-5. Migration plan and seed

### R2-5.1 Migrations

- Files: `src/lib/server/db/migrations/0001_init.ts` and later `000N_*.ts`, each exporting a version string and SQL text; an index file lists them in order. WP-A writes `0001_init` with every table in R2-2 (including those used only by later steps), so later packages never need a migration and do not overlap. A package that finds a schema gap adds the next numbered file and reports it.
- Runner `ensureSchema()` (memoised per process): one transaction, `pg_advisory_xact_lock` on a fixed key, read `schema_migrations`, apply missing versions in order, insert their rows. Called from `instrumentation.ts` at server start (Node runtime, both Docker and Vercel) and awaited by the first data access, so a cold Vercel instance is safe even if instrumentation has not finished.
- Migrations only add. A destructive change needs the user's OK (IR2-2) and a backup first.
- Docker: if the database is not reachable at start, the runner retries every 2 seconds for up to 60 seconds; meanwhile /api/health returns `db: "error"`. `depends_on` with `condition: service_healthy` normally avoids this.
- Vercel: runs on the first cold start after a deploy against the Neon database of that environment. Preview deployments must not use the production database (R2-18.2, needs the user).

### R2-5.2 Seed

- `seedDemoIfMissing()` runs after `ensureSchema()` in the same start-up path: in one transaction with an advisory lock, for every demo business of a shipped type (R2-5.3) that does not exist, insert the business, its staff, its starter situations and personas, and (Hotel only) Pooja's certified attempts. Existing rows are never touched. This gives AC-1 and AC-2 on a fresh volume and keeps data after `docker compose down` without `-v`.
- `resetDemo()` (used by the 3 AM job, AC-32): one transaction per demo business: delete its attempts (ledger rows keep their minutes, `attempt_id` becomes null), personas, situations and staff, then insert the seed again. `businesses` rows and `usage_ledger` are not touched.
- New business at signup: copies the current starter pack of its type (spec 5.1) inside the signup transaction.
- Starter packs are code: `src/lib/seed/packs/<type>.ts`, each exporting the ordered Situation list (scripted one first). `packs/hotel.ts` re-exports the existing seed situation and `extraSituations` unchanged (spec 5.1: "the existing 7"). `src/lib/businessTypes.ts` holds type keys, role keys per type, and `SHIPPED_TYPES` (spec 3 cut order: remove `gym`, then `clinic`, then `salon`). Signup offers only shipped types (AC-23); demo businesses are seeded only for shipped types.
- Starter id rules for new packs (IRREVERSIBLE with IR2-4): situation ids `sit-` + lower-case words joined by `-`, unique within the pack; action and banned ids lower-case words joined by `_`; persona ids `p-` + lower-case name, unique within the pack. Every id contains a letter outside `a` to `f`, so it cannot equal a random owner id (spec-clarifications 11.3).
- The "needs LLM" rule (design.md R2-2, AC-27) becomes "persona `script` is null", replacing the id list `LLM_SEED_SITUATION_IDS`.

### R2-5.3 Demo seed values (spec OQ-6, OQ-7)

| Business id | Name | City | Type | Staff ids, names, role keys |
|---|---|---|---|---|
| hotel-kesar | Hotel Kesar | Jaipur | hotel | staff-ravi Ravi front_desk; staff-pooja Pooja front_desk |
| swad-restaurant | Swad Restaurant | Lucknow | restaurant | staff-arjun Arjun waiter; staff-neha Neha counter_staff |
| sharma-general-store | Sharma General Store | Kanpur | retail | staff-imran Imran cashier; staff-kavita Kavita floor_stock |
| roop-salon | Roop Salon | Bhopal | salon | staff-sana Sana receptionist; staff-rohit Rohit stylist_therapist |
| sehat-clinic | Sehat Clinic | Nagpur | clinic | staff-meena Meena receptionist; staff-vikas Vikas pharmacy_counter |
| fit-zone-gym | Fit Zone Gym | Patna | gym | staff-karan Karan front_desk; staff-priya Priya trainer |
| mobile-repair-centre | Mobile Repair Centre | Agra | custom, type name "Mobile repair" | staff-amit Amit staff; staff-sunita Sunita staff |

- Demo staff have no phone and no email (they cannot log in).
- Pooja's certified set: one attempt per Hotel starter situation (7), easy persona, `mode` `demo`, `scoringSource` `keyword`, `score` 100, `passed` true, every action done, staff turns holding each action's English `suggestedLine`. Ids `att_seed_pooja_1` to `att_seed_pooja_7`. `startedAt` is the seed time minus 7, 6, ... 1 days at 11:00 IST, so the certificate date is yesterday in IST and progress shows weeks (AC-44). `metered` false, so no ledger rows.

---

## R2-6. Data-access layer

Replaces `src/lib/server/db.ts` and `src/lib/server/storage/*` (deleted with `tests/db.test.ts` and `tests/storage.test.ts`, whose R1 criteria AC-5, AC-6 and AC-51 are replaced by AC-1, AC-2).

| File | Owns |
|---|---|
| `src/lib/server/db/client.ts` | `Sql` interface: `query<T>(text, params)` returning rows, and `tx(fn)` running fn with a transaction-bound `Sql`. Implementations: `pg` Pool (from `DATABASE_URL`; on Vercel `max` 3 and short idle timeout) and PGlite (tests). `setSqlForTests()`. All counts are cast `::int` in SQL so both drivers return numbers |
| `src/lib/server/db/migrate.ts`, `db/migrations/*` | R2-5.1 |
| `src/lib/server/db/seed.ts` | `seedDemoIfMissing`, `copyStarterPack`, and the exported insert helpers that `resetDemo` reuses |
| `src/lib/server/jobs/demoReset.ts` | `resetDemo` (assumptions.md D-8), built only from the `db/seed.ts` insert helpers so seeding and resetting cannot drift (AC-32) |
| `src/lib/server/db/businesses.ts` | get, create (signup transaction), plan change, delete (R2-7.7), demo list |
| `src/lib/server/db/users.ts` | staff list (with `consented`), add, remove, lookup by phone, PIN state read |
| `src/lib/server/db/situations.ts` | list, get with personas, create owner situation, add personas (R1 AD-3) |
| `src/lib/server/db/attempts.ts` | insert (with ledger row), list, dashboard rows, CSV rows |
| `src/lib/server/db/progress.ts` | progress and certificate queries (assumptions.md D-4) |
| `src/lib/server/db/usage.ts` | usage sum for a pool and month |
| `src/lib/server/db/auth.ts` | sessions, OTP challenges (including silent rows), phone state, signup tickets, consents, owner PIN-state writes (assumptions.md D-3) |
| `src/lib/server/db/rateLimit.ts`, `audit.ts`, `push.ts`, `jobs.ts`, `backup.ts` | as named |

Rules:
- Every function that reads or writes business data takes `businessId` as its first argument and puts it in the `WHERE` clause or the composite key. No function looks up content by id alone (S-3). A row of another business is "not found", which routes turn into 404.
- Row-to-type mapping lives in these files; routes receive the R1 shapes (`Situation`, `Attempt`, ...) plus new fields, so the client and the shared libraries (engine, scoring, feedback) do not change shape.
- Only `src/lib/server/db/*` imports `pg` or PGlite. Every file starts with `import "server-only";`.
- Any database error is logged as `db_error` with operation name and error code only (never the message, which can hold data; R1 PM-59) and the route returns 500 `internal`.

---

## R2-7. Authentication and permission model

### R2-7.1 Business context

`getContext(request)` in `src/lib/server/auth/context.ts` runs first in every route except /api/health, /api/config, /api/demo-businesses, /api/log, /api/auth/* and /api/cron/*. It returns one of:

| Context | How it is found | Acts as |
|---|---|---|
| demo | query `biz` is present and names a business with `is_demo` true (else 404 `not_found`). A session cookie, if any, is ignored for this request | an owner of that demo business, minus the demo restrictions (spec 5.2) |
| owner | valid session cookie, user role owner, `staff_mode` false | owner |
| staff mode | valid session cookie, user role owner, `staff_mode` true | staff of the business (any active staff picked on M1) |
| staff | valid session cookie, user role staff, not removed | that staff member only |
| none | no `biz`, and no valid session | route returns 401 `unauthorized` |

A session is valid when its row exists, `expires_at` is after now, the user is not removed and the business exists. Removing staff or deleting a business deletes their session rows in the same transaction (S-2), so the next request is 401 (AC-12).

Consent gate (S-10, AC-13): a staff context with no `consents` row gets 403 `consent_required` on every route except GET /api/me, POST /api/consent and POST /api/auth/logout. In the staff-mode context the gate applies per picked staff member to POST /api/calls/start and POST /api/attempts (AD-R2-25, AC-14).

### R2-7.2 OTP

- Module `src/lib/server/auth/otp.ts` with sender adapters in `src/lib/server/auth/otpSender.ts`: `demo` (sends nothing; the route returns `demoCode`) and `email` (Brevo, R2-17). Interface: `send({ to, code, purpose }, signal)`, 8 s timeout (`withTimeout`).
- Mode resolution (`src/lib/server/env.ts`, the only reader of the Round 2 variables): `OTP_MODE` in (`demo`, `email`), default `demo`, unknown value logs `config_invalid_value` and uses `demo`. Sign-in is on unless: `VERCEL` is set and mode is `demo` (spec OQ-13), or mode is `email` and `BREVO_API_KEY` or `OTP_EMAIL_FROM` is empty (AC-8). When off, every /api/auth start, verify and complete route returns 503 `signin_off`. Existing sessions keep working.
- Code: 6 digits from `crypto.randomInt`, stored as scrypt hash, valid 5 minutes, single use (`used_at`). Sending a new code for the same phone and purpose sets `replaced_at` on the earlier unused ones, so only the newest code works.
- Send limit (spec OQ-22, AC-6): before sending, count `otp_challenges` rows for the phone with `created_at` in the last 15 minutes (any purpose, silent login rows included, AD-R2-21). At 4, refuse with 429 `otp_send_limit`. Signup start and email change send synchronously: if the provider send fails, the row is deleted (it does not count) and the route returns 502 `otp_send_failed`. Login sends after the response (AD-R2-21): the row stays and the failure is only logged.
- Per-IP limit (spec OQ-25, AC-6): AD-R2-24.
- Email text (spec 5.3, OQ-24, AC-7): subject `Abhyaas code: {code}`; plain-text body `Your Abhyaas login code is {code}. It expires in 5 minutes. If you did not ask for it, ignore this email.` One constant in `otpSender.ts`, used for every purpose.
- Lock (AC-6): a submitted code that does not match the newest valid code for that phone and purpose (or there is none) increments `otp_phone_state.failed_count`. At 5, `locked_until` = now + 15 minutes and `failed_count` resets to 0. While locked, every send and verify for the phone returns 429 `otp_locked`, even with the right code. A correct code resets `failed_count` to 0. Expired codes return 400 `otp_expired` and do not count as wrong.
- No code, phone or email appears in any log line or in any response in `email` mode (AC-7).

### R2-7.3 Signup, login, email change, consent

- Signup (AD-R2-11, AD-R2-23): start (phone, email, `consent: true`, `noticeVersion`) checks the phone format but not whether the phone is in use, then sends the code to the typed email. Verify, after the right code, returns 409 `phone_in_use` if an active user has the phone; otherwise it creates a `signup_tickets` row and sets cookie `abhyaas_signup` (httpOnly, SameSite=Lax, Path=/api/auth/signup, Secure on https, Max-Age 1800). Complete (business name, type, custom type name, plan, PIN) re-checks the phone inside the transaction (AC-11), creates business, owner, consent row (time and version from the start step), starter copy and session, deletes the ticket, clears `abhyaas_signup` and sets the session cookie.
- Login: start takes only `{ phone }` (zod strict object: an `email` field gives 400, AC-7). "Can log in" means an active (not removed) user with an email. `email` mode: AD-R2-21 (always 200 `{ "ok": true }`, same body and status for every number, AC-13; only a number that can log in gets a code, sent to the saved email). `demo` mode: a number that can log in gets 200 `{ "ok": true, "demoCode": "<6 digits>" }`; any other number gets 409 `demo_cannot_login` (AD-R2-22, AC-66). Verify: any code against a silent row (or no row) is `otp_wrong` and counts toward the lock; the right code creates the session and returns `{ role, consentRequired }`.
- Email change (owner, not demo, not staff mode): start `{ email }` sends a code to the new address (purpose `email_change`, phone = owner phone, so the same send limit and lock apply); verify saves the email only on the right code (AC-10).
- Consent: POST /api/consent `{ noticeVersion, staffId? }` inserts a row for the staff user: the caller in the staff context, or the picked staff member in the staff-mode context (AD-R2-25). The current notice version is the constant `PRIVACY_NOTICE_VERSION = "1"` (design.md `consent.version`), shared by client and server.

### R2-7.4 Sessions

- Cookie `abhyaas_session`: base64url of 32 random bytes; `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=2592000`, `Secure` when the request is https (URL protocol or `x-forwarded-proto: https`; always on Vercel) (spec 5.3, AC-9). The row stores the SHA-256 hash (AD-R2-5). Lifetime is fixed from creation (not rolling).
- Logout deletes the row and clears the cookie. A new login on the same device deletes the previous session from its cookie first.

### R2-7.5 Staff mode and PIN

- Enter: POST /api/session/staff-mode (owner context) sets `staff_mode` true on the session.
- Exit: POST /api/session/staff-mode/exit `{ pin }` (staff-mode context). Locked: 429 `pin_locked`. Wrong: 400 `pin_wrong`, increment `pin_failed_count`; at 5, `pin_locked_until` = now + 15 minutes and the count resets (spec OQ-14, AC-14). Right: count reset, `staff_mode` false. Lock state is on the owner user, so a new session does not clear it.
- The PIN is set at signup only (spec has no PIN change).

### R2-7.6 Permission matrix

"Yes" = allowed; "own" = only the caller's own staff id (other ids: 403 `forbidden`); "no" = 403 `forbidden`; none = 401 for every row. Demo restrictions return 403 `forbidden` (AC-22).

| Route group | demo | owner | staff mode | staff |
|---|---|---|---|---|
| GET /api/me, POST /api/auth/logout | yes | yes | me: yes, logout: no (AD-R2-19) | yes |
| GET /api/staff | yes (names, roles) | yes (plus phone, hasEmail) | yes (names, roles) | no |
| POST /api/staff, DELETE /api/staff/:id | no | yes | no | no |
| GET /api/situations, GET /api/situations/:id | yes | yes | yes | yes |
| POST /api/situations, PATCH /api/situations/:id, POST /api/owner/extract, POST /api/owner/personas | yes | yes | no | no |
| POST /api/calls/start, POST /api/attempts | yes | no (AD-R2-8) | yes | own |
| GET /api/attempts | yes | yes | no | own (no `staffId` means own) |
| POST /api/stt, POST /api/tts, POST /api/guest/reply | yes | yes | yes | yes |
| GET /api/dashboard, GET /api/export | yes | yes | no | no |
| GET /api/progress | yes | yes (all, or one `staffId`) | one `staffId` required | own |
| GET /api/certificate | yes | yes | yes | own |
| PATCH /api/business/plan, POST /api/business/delete, POST /api/owner/email/start, POST /api/owner/email/verify | no | yes | no | no |
| POST /api/session/staff-mode | no | yes | no | no |
| POST /api/session/staff-mode/exit | no | no | yes | no |
| POST /api/consent | no | no | yes (`staffId` required, AD-R2-25) | yes (own) |
| POST, DELETE /api/push/subscribe | no | no | no | yes |

/api/tts is allowed for the owner because O2 (owner voice flow) speaks with it.

### R2-7.7 Business deletion (spec 5.11, AC-22)

POST /api/business/delete `{ confirmName }`; exact string equality with the stored name (design.md O6: "case and spaces included"), else 400 `bad_request`. One transaction: collect every phone of the business's users (including removed staff); delete `otp_challenges`, `otp_phone_state` and `signup_tickets` rows for those phones; delete `rate_limit_hits` with bucket prefix `biz:<id>:`; delete the business row (cascade removes users, consents, sessions, situations, personas, attempts, usage_ledger, audit_log, push_subscriptions). Then clear the cookie. The phone can sign up again at once.

### R2-7.8 Secrets boundary (S-8)

As R1 section 6: secrets are read only in `src/lib/server/config.ts` (provider keys) and `src/lib/server/env.ts` (Round 2 variables); never in a `NEXT_PUBLIC_` variable, a response, a log line or `.next/static`. The only Round 2 value sent to the browser is `VAPID_PUBLIC_KEY` (public by design). /api/config never touches the database, so AC-20 holds even when `DATABASE_URL` is a dummy value.

---

## R2-8. API

### R2-8.1 Common rules

- R1 5.1 rules stay (Node runtime, `force-dynamic`, error envelope `{ error: { code, message } }`).
- One wrapper `route(handler, options)` in `src/lib/server/http.ts` does, in order: Origin check (non-GET with an `Origin` header whose host differs from the request host: 403 `forbidden`), context and permission (R2-7), zod validation of query and body (400 `bad_request`, S-6), rate limit (R2-9.1, paid routes only), the handler, and error mapping (unexpected errors: 500 `internal`, reported to Sentry when on).
- Demo context: every business-scoped route accepts the query parameter `biz`, including POST and PATCH.
- New error codes: `unauthorized` 401, `forbidden` 403, `consent_required` 403, `signin_off` 503, `demo_cannot_login` 409 (demo OTP mode only, AD-R2-22), `phone_in_use` 409, `otp_wrong` 400, `otp_expired` 400, `otp_locked` 429, `otp_send_limit` 429, `otp_send_failed` 502, `pin_wrong` 400, `pin_locked` 429, `minutes_used_up` 409, `rate_limited` 429. R1 codes stay.
- Ids in a body that belong to another business, or are unknown, give 400 `bad_request` (R1 AD-2); ids in a path give 404 (S-3, AC-15).

### R2-8.2 Changed round-1 routes

| Route | Change |
|---|---|
| GET /api/health | `db` is `ok` when `select 1` works and the schema is at the latest version; else HTTP 500 with `db: "error"` (R1 AA-5 kept) |
| GET /api/config | `storage` is `"postgres"`. New fields: `auth: { otpMode: "demo" or "email", signIn: boolean }`, `push: { enabled: boolean, publicKey: string or null }` (enabled when both VAPID keys are set and valid), `features.customerLanguages` (Sarvam STT active and Sarvam TTS active and LLM active, spec 5.9). No database access |
| GET /api/staff | Scoped. Each item `{ id, name, roleKey }`; owner context adds `phone`, `hasEmail`; owner and staff-mode contexts add `consented` (AD-R2-25). Active staff only, in `created_at` order |
| GET /api/situations, GET /api/situations/:id | Scoped; same shapes as R1 |
| POST /api/situations, PATCH /api/situations/:id | Scoped; R1 AD-1, AD-3, AD-4 rules |
| POST /api/attempts | Scoped. Body adds `customerLang` (`ta`, `te`, `mr`, `bn` or null). Server computes `metered` and `minutes` (R2-10) and writes the ledger row in the same transaction. `passed` uses 60. Never refused for minutes (AC-36). Staff mode: 403 `consent_required` for a staff member without consent (AD-R2-25). Rate limit (spec OQ-34, AC-19): when the LLM is active, LLM scoring takes one hit from `ip:<ip>:ai` and `biz:<id>:paid`; if either is full, the attempt is still saved and metered with keyword scoring (`scoringSource` "keyword"), `rate_limited` is logged, and the response is 200 |
| GET /api/attempts | Scoped; staff context forced to own id. Shape as R1 plus `customerLang` |
| GET /api/dashboard | Scoped, owner. Query `staffId`, `situationId`, `from`, `to` (all optional; dates `YYYY-MM-DD` as IST days, inclusive, on `startedAt`). Response `{ rows (R1 shape, rows for removed staff included with staffName and removed true), staff: [{ id, name, roleKey, phone, lastPracticeAt (ISO or null) }], usage: Usage }`. `staff` ignores filters (design.md R2-6) |
| POST /api/guest/reply | Scoped; body adds `customerLang`; rate limit AI |
| POST /api/stt | Scoped; `lang` also accepts `ta-IN`, `te-IN`, `mr-IN`, `bn-IN` (only when `features.customerLanguages`, else 400); rate limit speech; audio is never written anywhere (AC-21) |
| POST /api/tts | As /api/stt for `lang` |
| POST /api/owner/extract, POST /api/owner/personas | Scoped, owner; the prompts receive the business type label (or the Custom type name) (AC-30); rate limit AI |
| POST /api/log | Unchanged, no context |

`Usage` = `{ used: number, included: number, pool: "business" or "demo", warn: boolean, blocked: boolean, nextMonthStart: "YYYY-MM-DD" }` with `warn` = `used * 100 >= included * 80` and `blocked` = `used >= included` (AC-35, integer maths).

### R2-8.3 New routes

| Method and path | Request | Response 200 | Errors |
|---|---|---|---|
| GET /api/demo-businesses | none | `{ businesses: [{ id, name, city, type, customTypeName }] }` in `demo_order`, shipped types only | 500 |
| POST /api/auth/signup/start | `{ phone, email, consent: true, noticeVersion }` | `{ ok: true, demoCode?: string }` (`demoCode` only in demo mode) | 400, 429 `otp_send_limit` (per phone or per IP) or `otp_locked`, 502 `otp_send_failed`, 503 `signin_off`. No phone-in-use check here (AD-R2-23) |
| POST /api/auth/signup/verify | `{ phone, code }` | `{ ok: true }` and `abhyaas_signup` cookie | 400 `otp_wrong` or `otp_expired`, 409 `phone_in_use` (only after the right code, AD-R2-23), 429 `otp_locked`, 503 |
| POST /api/auth/signup/resend, POST /api/auth/login/resend | `{ phone }` | as start | as start |
| POST /api/auth/signup/complete | `{ businessName, type, customTypeName: string or null, plan, pin }` | `{ business, user }` and session cookie | 400, 401 (no or expired ticket), 409 `phone_in_use`, 503 |
| POST /api/auth/login/start | `{ phone }` strict | `email` mode: exactly `{ ok: true }` for every valid phone (AD-R2-21). `demo` mode: `{ ok: true, demoCode }` for a number that can log in | 400, 409 `demo_cannot_login` (demo mode only, AD-R2-22), 429 `otp_send_limit` or `otp_locked`, 503. Never 404 or 502 |
| POST /api/auth/login/verify | `{ phone, code }` | `{ role: "owner" or "staff", consentRequired: boolean }` and session cookie | 400 `otp_wrong` or `otp_expired`, 429 `otp_locked`, 503 |
| POST /api/auth/logout | none | `{ ok: true }`, cookie cleared | 401, 403 in staff mode |
| GET /api/me | `biz` optional | `{ context: "demo" or "owner" or "staffMode" or "staff", user: { id, role, name, roleKey } or null, business: { id, name, type, customTypeName, plan, isDemo, ownerEmail (owner context only) }, consentRequired: boolean, usage: Usage }` | 401, 404 |
| POST /api/consent | `{ noticeVersion, staffId? }` (`staffId` required in staff mode, AD-R2-25) | `{ ok: true }` | 400, 401, 403, 404 (`staffId` not an active staff member of the business) |
| POST /api/owner/email/start | `{ email }` | `{ ok: true, demoCode?: string }` | 400, 403, 429, 502 |
| POST /api/owner/email/verify | `{ code }` | `{ ok: true, email }` | 400 `otp_wrong` or `otp_expired`, 403, 429 |
| POST /api/session/staff-mode | none | `{ ok: true }` | 401, 403 |
| POST /api/session/staff-mode/exit | `{ pin }` | `{ ok: true }` | 400 `pin_wrong`, 403, 429 `pin_locked` |
| POST /api/staff | `{ name, phone, email: string or null, roleKey }` | `{ staff }`; writes audit `staff_add` | 400, 403, 409 `phone_in_use` |
| DELETE /api/staff/:id | none | `{ ok: true }`; sets `removed_at`, deletes the staff member's sessions and push subscriptions, writes audit `staff_remove` | 403, 404 |
| PATCH /api/business/plan | `{ plan }` | `{ business, usage }` | 400, 403 |
| POST /api/business/delete | `{ confirmName }` | `{ ok: true }`, cookie cleared | 400, 403 |
| POST /api/calls/start | `{ staffId, situationId, personaId }` | `{ ok: true, usage }` | 400, 403 (`forbidden`, or `consent_required` in staff mode, AD-R2-25), 409 `minutes_used_up` with `usage` in the body |
| GET /api/progress | `staffId` optional | `{ staff: [{ staffId, name, weeks: ["YYYY-MM-DD" Monday, oldest first], rows: [{ situationId, title: Text3, best: { "<week>": number } }] }] }`; rows only for situations with attempts (design.md P1) | 400, 403, 404 |
| GET /api/certificate | `staffId` (staff context may omit) | `{ earned: boolean, done: number, total: number, staffName, businessName, type, customTypeName, dateEarned: "YYYY-MM-DD" or null, situations: [{ id, title: Text3 }] }` | 400, 403, 404 |
| GET /api/export | `from`, `to` (`YYYY-MM-DD`, both required) | `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="abhyaas-<from>-<to>.csv"` (R2-8.4) | 400, 403 |
| POST /api/push/subscribe | `{ endpoint, keys: { p256dh, auth }, lang }` | `{ ok: true }` (upsert by endpoint) | 400, 403, 409 `key_not_set` when push is off |
| DELETE /api/push/subscribe | `{ endpoint }` | `{ ok: true }` | 400, 403 |
| GET /api/cron/demo-reset, GET /api/cron/reminders, GET /api/cron/backup | header `Authorization: Bearer <CRON_SECRET>` | `{ ok: true, skipped?: string, counts }` | 401 when `CRON_SECRET` is empty or does not match (compared in constant time) |

### R2-8.4 Derived values

- Progress (spec 5.7, OQ-18, AC-41): week = Monday 00:00 IST of `startedAt`; best = max score in that week, per staff and situation.
- Certificate (AC-42): starter set = situations with `source = 'seed'` in the business. Earned when every one has at least one attempt by that staff member with `passed` true. `dateEarned` = IST date of `startedAt` of the attempt that completed the set (walk the staff member's passing attempts by `startedAt`; the date when the last missing starter situation first passed). `situations` = the starter set in sort order.
- CSV (spec 5.8, OQ-20, AC-49): header exactly `staff,situation,persona,score,pass,date,duration_sec`; one row per attempt of the business with `startedAt` in the IST date range inclusive, ordered by `startedAt`; `situation` = English title; `persona` = persona name; `pass` = `true` or `false`; `date` = `startedAt` as ISO 8601 in IST with `+05:30`; RFC 4180 quoting (quote fields with comma, quote, CR or LF; double inner quotes); CRLF line ends; UTF-8 without BOM.
- WhatsApp link (AC-46) is built on the client from `phone` in GET /api/dashboard `staff`.

---

## R2-9. Rate limits, validation, security headers

### R2-9.1 Rate limits (S-5, AC-19)

- Module `src/lib/server/rateLimit.ts` over `db/rateLimit.ts`. Sliding window per bucket (60 seconds for the paid buckets, 3600 seconds for `ip:<ip>:otp`, AD-R2-24); the window length and limit are arguments: in one transaction, `pg_advisory_xact_lock(hashtext(bucket))`, count hits with `at > now - 60 s`, refuse if the count is at the limit, else insert a hit. Refused requests are not recorded. Old hits of the same bucket are deleted in the same statement batch; the daily cleanup removes the rest (AD-R2-20).
- Buckets and limits: `ip:<ip>:speech` 30 per 60 s (POST /api/stt, POST /api/tts); `ip:<ip>:ai` 20 per 60 s (POST /api/guest/reply, POST /api/owner/extract, POST /api/owner/personas, and LLM scoring in POST /api/attempts); `biz:<businessId>:paid` 120 per 60 s for all of them; `ip:<ip>:otp` 10 per 3600 s for code issues (AD-R2-24). A paid request is checked against its IP bucket and its business bucket; over either gives 429 `rate_limited`, except LLM scoring, which falls back to keyword scoring with no 429 (spec OQ-34, R2-8.2).
- Every request to a paid route counts once validation passes, whether or not a provider is then called.
- Client IP: first entry of `x-forwarded-for` (set by Vercel; in Docker, whether the Next.js standalone server sets it must be checked at build, RA2-5); if absent, `unknown`.
- The daily cleanup (AD-R2-20) deletes hits older than 1 hour (the longest window).

### R2-9.2 Validation (S-6, AC-17)

zod schemas for every body and every query, defined next to each route. Strict objects for auth bodies. Shared field schemas in `src/lib/validation.ts` (client-safe): phone `^[6-9][0-9]{9}$`, email (zod email, max 254, lower-cased), PIN `^[0-9]{4}$`, code `^[0-9]{6}$`, IST date `YYYY-MM-DD`, type key, role key, plan key, customer language.

### R2-9.3 Security headers (S-7, AC-18)

Set for every path in `next.config.mjs` `headers()` (applies to pages, API routes and static files):
- `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'unsafe-inline'` (plus `'unsafe-eval'` only when `NODE_ENV` is `development`); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `media-src 'self' blob:`; `connect-src 'self'` (plus `ws:` in development); `worker-src 'self'`; `manifest-src 'self'`; `font-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`. `'unsafe-inline'` scripts are needed by Next.js without per-request nonces; nonces would force dynamic rendering of every page, which is not needed here. Vercel Web Analytics loads from the same origin (`/_vercel/insights/*`), so `'self'` covers it (checked in WP-P).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` only when the build runs with `VERCEL` set.
- `/sw.js`: also `Cache-Control: no-cache` and `Service-Worker-Allowed: /`.

---

## R2-10. Minute metering (spec 5.5, AC-33 to AC-37)

- Pure functions in `src/lib/metering.ts` (client-safe, unit-tested): `isMetered(turns)` = some turn has `sttSource` `sarvam`, `ttsSource` `sarvam` or `replySource` `llm`; `minutesFor(turns, durationSec)` = `ceil(durationSec / 60)` when metered, else 0; `istMonth(date)` = `YYYY-MM` of date + 5:30 (AC-34: `2026-12-31T18:29:59Z` gives `2026-12`, `2026-12-31T18:30:00Z` gives `2027-01`); `includedMinutes(plan)` = lite 150, starter 500, growth 1000; `DEMO_CAP = 300`; `usageFlags(used, included)`.
- POST /api/attempts writes `metered`, `minutes` and, when minutes > 0, one `usage_ledger` row (pool `demo` for demo businesses, else the business id; month from the server save time, AD-R2-9).
- Usage = sum of ledger minutes for the pool and the current IST month. A plan change applies at once because `included` is read from the current plan.
- POST /api/calls/start refuses with 409 `minutes_used_up` when `blocked`. The client calls it when S5 Start is tapped or "shuru karo" is said (design.md R2-3); a call already running is not checked again.
- Owner situation creation calls (extract, personas) are not metered (spec 5.5).

---

## R2-11. Daily jobs

| Job | IST time | Vercel cron (UTC) | Docker | Off when |
|---|---|---|---|---|
| demo-reset (then cleanup, AD-R2-20) | 03:00 | `30 21 * * *` | in-process ticker | never |
| reminders | 10:00 | `30 4 * * *` | in-process ticker (does nothing, VAPID not passed by compose) | VAPID keys empty or invalid |
| backup | 02:00 | `30 20 * * *` | not scheduled (spec 5.10) | `BACKUP_ENCRYPTION_KEY` or `BLOB_READ_WRITE_TOKEN` empty or invalid |

- Job functions live in `src/lib/server/jobs/{demoReset,reminders,backup,cleanup}.ts` and take `now`. Routes `/api/cron/<job>` and the Docker ticker both call `runJob(name, now)`.
- `runJob`: insert `job_runs (job, IST date)` with status `running`; if the row exists with status `ok` or `running` started less than 15 minutes ago, return `skipped: "already_ran"`; on finish set `ok` or `failed` (a failed run can be retried the same day). This makes Vercel retries and duplicate cron calls harmless.
- Vercel: `vercel.json` `crons` with the three paths and schedules. Vercel sends `Authorization: Bearer <CRON_SECRET>` when the project has `CRON_SECRET` set (RA2-5). The project is on the Hobby plan (spec OQ-36); a job may run any time within its hour (spec AS-3). Cron jobs run on production deployments only. If the Vercel docs show that Hobby allows fewer than 3 cron jobs, spec OQ-36 says the jobs run from one daily route. That route's time is not fixed by the spec, because the reset (3 AM) and reminders (10 AM) need different times, so WP-M stops and reports instead of choosing one.
- Docker ticker: started in `instrumentation.ts` when `NEXT_RUNTIME` is `nodejs` and `VERCEL` is unset; every 60 seconds it checks the IST clock and calls `runJob("demo-reset")` once the IST time is at or after 03:00, and `runJob("reminders")` at or after 10:00. If the container was down at 03:00, the reset runs at the next start that day.
- Reminders (spec 5.7, OQ-19, AC-45): for each active staff user with at least one push subscription, no attempt with `created_at` in the last 3 days and `last_reminded_at` null or older than 3 days: send one push to each subscription (title `app.name`, body `push.body` in the subscription's `lang`, data URL `/`), then set `last_reminded_at` = now. A 404 or 410 from the push service deletes that subscription. Push payloads go through `web-push` with TTL 1 day.

---

## R2-12. Web push

- Server: `src/lib/server/push.ts` wraps `web-push`: `setVapidDetails(subject, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)` once; if the keys are empty or rejected, push is off (logged once as `push_disabled` with reason) and /api/config reports `push.enabled` false (AC-45). Subject: `https://` + the production host from Vercel's `VERCEL_PROJECT_PRODUCTION_URL` system variable (no personal email is sent to push services); checked against Vercel docs in WP-N.
- Client: subscribe with `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })` after the staff member taps `remind.allow`, then POST /api/push/subscribe with the UI language.
- Service worker `public/sw.js` (owned by WP-L) contains the `push` handler (show notification with title and body from the payload) and `notificationclick` (focus or open the payload URL).

---

## R2-13. Phone app

### R2-13.1 PWA (spec 5.6, AC-38)

- Manifest from `src/app/manifest.ts`: `name` and `short_name` "Abhyaas", `start_url` "/", `display` "standalone", `background_color` white and `theme_color` teal-700 `#0f766e` (spec OQ-58, design.md R2-4), icons `/icons/icon-192.png` and `/icons/icon-512.png` (PNG, design.md R2-4 look; one also marked `purpose: "maskable"` if the art allows).
- `public/sw.js`: `install` (skipWaiting), `activate` (clients.claim), a pass-through `fetch` handler that never caches (offline use is a non-goal; cached API data would be wrong), plus R2-12 handlers. Registered from the root layout's client component on every page with scope `/`.

### R2-13.2 Android APK (spec 5.6, AC-39, AC-40)

- Trusted Web Activity built with Bubblewrap from the live link's manifest. Reason: the app relies on Chrome's SpeechRecognition, which an Android WebView does not provide; a TWA runs in the installed Chrome, so the mic and speech work as on the live link.
- Full screen needs Digital Asset Links: `public/.well-known/assetlinks.json` with the package id and the SHA-256 fingerprint of the self-signed key. Without it the TWA shows a URL bar but still works.
- Output `public/abhyaas.apk` (committed binary, no secrets in it), served at `/abhyaas.apk` (spec OQ-17). The keystore and its passwords are never committed; `.gitignore` gains `*.keystore` and `*.jks`.
- Fixed by spec OQ-28: package id `in.abhyaas.app`, URL `https://abhyaas-sidprak.vercel.app`, keystore and passwords outside the repo and handed to the user. Bubblewrap is tried first with its own JDK and Android SDK download. If that fails, the APK is deferred: AC-39 and AC-40 are reported BLOCKED, and `APK_AVAILABLE` stays `false`, so the Install link is hidden on A1 and O1 (AD-R2-27).

---

## R2-14. Analytics, Sentry, backups

### R2-14.1 Vercel Web Analytics (AC-52)

`<Analytics />` from `@vercel/analytics/next` in `src/app/layout.tsx`, rendered only when the build has `VERCEL` set (the Docker build does not). No custom events (page views only). Web Analytics must be enabled in the Vercel project (user setting).

### R2-14.2 Sentry (AC-53)

- `@sentry/nextjs` initialised only in the Node runtime from `instrumentation.ts` `register()` when `SENTRY_DSN` is non-empty; `onRequestError` exported from `instrumentation.ts` reports route errors. No client config, no build wrapper, no source-map upload (AD-R2-12). With the DSN empty, Sentry is never imported (dynamic import), so it is not initialised.
- `sendDefaultPii: false`; `beforeSend` and `beforeBreadcrumb` use `scrubEvent()` in `src/lib/server/sentryScrub.ts` (pure, unit-tested): drop request body, cookies, headers except `user-agent`, query string, `extra` and `contexts` other than runtime and os; in every remaining string replace phone numbers (10 digits starting 6 to 9, with or without +91 or 91), email addresses, 4 to 6 digit runs (codes and PINs) and any value under keys named `text`, `transcript`, `turns`, `code`, `pin`, `phone`, `email` with `[scrubbed]`.

### R2-14.3 Backups (spec 5.10, AC-54)

- Job: read every app table (all R2-2 tables except `schema_migrations`) in FK order into `{ format: "abhyaas-backup", version: 1, schemaVersion, createdAt, tables: { <name>: rows[] } }`, JSON, gzip (`node:zlib`), then AES-256-GCM with a random 12-byte IV. File = ASCII `ABK1` + IV + ciphertext + 16-byte tag.
- Upload with `@vercel/blob` `put` to `abhyaas/backups/abhyaas-<YYYYMMDDTHHmmssZ>.bak`, `access: "private"` (the most restrictive mode, as R1 uses), no random suffix, token `BLOB_READ_WRITE_TOKEN`.
- Retention: `list({ prefix: "abhyaas/backups/" })`, delete blobs uploaded more than 7 days before now. The code refuses to delete any pathname outside that prefix (AC-59 keeps `abhyaas/db.json` and `abhyaas/db-final.json`).
- Restore: `src/lib/server/backup/restore.ts` (decrypt, gunzip, insert in FK order into an empty, migrated database; refuses if any app table has rows) and `scripts/restore-backup.ts` (run with `tsx`, reads a local file path, `DATABASE_URL` and `BACKUP_ENCRYPTION_KEY` from the environment). The AC-54 test restores into a fresh PGlite and compares row counts per table.
- README describes Neon's built-in restore and the backup restore steps.

---

## R2-15. Customer languages (server side, spec 5.9)

- `features.customerLanguages` per R2-8.2. Sarvam STT and TTS accept `ta-IN`, `te-IN`, `mr-IN`, `bn-IN` (spec AS-4, checked in WP-O against Sarvam docs; speakers per language chosen there).
- POST /api/guest/reply with `customerLang` tells the guest prompt to speak that language (no Devanagari field; `deva` null).
- LLM scoring receives `customerLang` and returns the feedback text in that language; `feedback.lang` stores the code. When LLM scoring fails, keyword feedback is used in the interface language (the only templates that exist; spec AS-6).
- Coach TTS for the feedback uses the customer language code.

---

## R2-16. Environment variables

Names only. Read only by the module named. "Secret" means it must never reach the browser or logs (AC-20 sets these to `test-secret-123`).

| Name | Secret | Read by | Docker (docker-compose.yml) | Vercel |
|---|---|---|---|---|
| DATABASE_URL | yes | db/client.ts via env.ts | fixed to the `db` service | set by the Neon integration (name checked in WP-R) |
| OTP_MODE | no | env.ts | fixed `demo` | `email` (user sets) |
| BREVO_API_KEY | yes | env.ts | not passed | user sets |
| OTP_EMAIL_FROM | yes (personal email) | env.ts | not passed | user sets |
| VAPID_PUBLIC_KEY | no (sent to browsers) | env.ts | not passed | user sets |
| VAPID_PRIVATE_KEY | yes | env.ts | not passed | user sets |
| CRON_SECRET | yes | env.ts | not passed | user sets |
| BACKUP_ENCRYPTION_KEY | yes | env.ts | not passed | user sets (32 bytes, base64) |
| SENTRY_DSN | yes (AD-R2-12) | env.ts | not passed | user sets (optional) |
| BLOB_READ_WRITE_TOKEN | yes | env.ts (backups only) | not passed | from the connected Blob store |
| VERCEL, VERCEL_PROJECT_PRODUCTION_URL | no | env.ts, next.config.mjs, layout | unset | set by Vercel |
| R1 provider variables (STT_PROVIDER ... ELEVENLABS_VOICE_IDS) | as R1 | config.ts | as R1 | as R1 |
| NEXT_PUBLIC_SIM_SPEECH | no | as R1 | never | never |
| STORAGE, BLOB_DB_PATHNAME | n/a | no longer read; removed from docker-compose.yml, .env.example and README | removed | may be deleted from the project by the user |

`.env.example` lists every section 7 variable with an empty value (AC-58), keeps the R1 provider lines, and drops `STORAGE` and `BLOB_DB_PATHNAME`.

---

## R2-17. External services (new or changed)

| Service | Used for | Called from | Data sent | Failure handling |
|---|---|---|---|---|
| Neon (Postgres) | live-link database | server | all app data | /api/health `db: "error"`, 500 `internal`, `db_error` log |
| Postgres container | Docker database | server | all app data | as above |
| Brevo transactional email | OTP codes in `email` mode | server, `fetch` to Brevo's send-email endpoint with the `api-key` header (endpoint checked in WP-C) | recipient email, code, sender `OTP_EMAIL_FROM` | 8 s timeout; 502 `otp_send_failed`; `provider_fallback` kind `otp_email` |
| Web push services (FCM for Chrome) | reminders | server via `web-push` | encrypted payload (staff name, reminder text) | 404 or 410 delete subscription; other errors logged |
| Sentry | server error monitoring | server | scrubbed events (R2-14.2) | ignored |
| Vercel Web Analytics | page views | browser, same origin | page URL | ignored |
| Vercel Blob | encrypted backups only | server | encrypted file | job `failed`, retried next day |
| Vercel Cron | triggers the 3 jobs | Vercel | none | job_runs |
| WhatsApp (`wa.me`) | owner reminder link | browser link | staff name and app link | none |
| Sarvam | adds ta-IN, te-IN, mr-IN, bn-IN | server | as R1 | as R1 |

---

## R2-18. Hosting

### R2-18.1 Docker (AC-1, AC-2)

- Two services, as spec 7:
  - `db`: image `postgres:17-alpine`; `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` fixed to `abhyaas` (a local, not published credential; the port is not published to the host); named volume `abhyaas-pg` at `/var/lib/postgresql/data`; healthcheck `pg_isready`; `restart: unless-stopped`.
  - `app`: as today, plus `DATABASE_URL` fixed to the `db` service, `OTP_MODE: demo`, `depends_on: db: condition: service_healthy`; R1 provider variables from optional .env as today; `STORAGE` and the `abhyaas-data` volume removed. No Round 2 optional variable is passed, so push, backups, Brevo and Sentry are off.
- Dockerfile: unchanged stages; the `/app/data` directory is no longer needed but removing it is not required (leave as is, rule 4).
- `docker compose up --build` with no .env starts both containers; the app migrates and seeds on start.

### R2-18.2 Vercel (live link)

Checked in WP-R against Vercel and Neon docs; needs the user for every item marked (U).
1. Neon integration connected to the project (U); variable name confirmed; Neon region Mumbai if the free tier offers it, else Singapore `aws-ap-southeast-1`; Vercel function region `bom1` or `sin1` to match, set in `vercel.json` `regions` or the project settings (spec OQ-38, AC-65). Preview deployments use a separate Neon branch or database, never production (U; mirrors R1 Q-A2).
2. Environment variables per R2-16 (U): `OTP_MODE=email`, `BREVO_API_KEY`, `OTP_EMAIL_FROM` (Gmail verified as a Brevo single sender), VAPID keys, `CRON_SECRET`, `BACKUP_ENCRYPTION_KEY`, `SENTRY_DSN`, Blob store connected for backups, R1 provider keys.
3. `vercel.json` with the three crons (R2-11); Hobby plan (spec OQ-36), limits checked at build.
4. Web Analytics enabled (U).
5. Node 24 and function durations as R1 10.3.
6. The Blob files `abhyaas/db.json` and `abhyaas/db-final.json` are not touched (AC-59).
7. Production deploy only with the user's explicit OK (R1 IR-12).

---

## R2-19. Logging (additions to R1 2.10)

Never logged: phone, email, OTP code, PIN, session token, transcript text, API keys (D-24, S-8).

| Event | Level | Data |
|---|---|---|
| db_error | error | operation, code |
| db_migrated | info | versions |
| demo_seeded | info | businesses |
| otp_sent | info | purpose, mode |
| otp_rejected | warn | purpose, reason (`wrong`, `expired`, `locked`, `send_limit`, `ip_limit`, `demo_cannot_login`) |
| otp_silent | info | purpose (`login`); written for a login start that sends nothing (AD-R2-21). It carries no phone, so the log does not show which numbers are registered |
| login_ok | info | role |
| staff_added, staff_removed | info | businessId, staffId |
| business_deleted | info | businessId |
| rate_limited | warn | kind (`speech`, `ai`, `paid`) |
| minutes_blocked | info | pool |
| job_run | info or error | job, status, counts |
| push_disabled | warn | reason |
| backup_done | info | bytes, deleted |
| provider_fallback | warn | adds kind `otp_email` |

---

## R2-20. Test approach

- `npm test` (Vitest) runs unit tests and integration tests with no Docker and no network.
  - Unit: business wording (AC-63, R2-23.5), metering (AC-34, AC-35), scoring with pass mark 60 (AC-31), starter packs (AC-25, AC-28; AC-29 has a checklist test for the "refer to doctor or pharmacist" action plus a manual review), prompts with type name (AC-30), certificate rule (AC-42), CSV encoder, Sentry scrub (AC-53), backup encrypt and decrypt, IST helpers.
  - Integration: `tests/helpers/testDb.ts` creates a fresh in-memory PGlite per test file, runs `ensureSchema()` and `seedDemoIfMissing()`, and installs it with `setSqlForTests()`. A fake clock via `clock.ts`. Route handlers are called directly with `Request` objects (the pattern of `tests/attemptsRoute.test.ts`).
  - `tests/helpers/routes.ts` is a registry of every API route with a sample valid request, a sample invalid request, its ids and its allowed contexts. A meta-test globs `src/app/api/**/route.ts` and fails if a route file is missing from the registry. Table-driven tests then cover AC-15 (businesses A and B: B's ids give 404, lists give only A's rows), AC-16 (401 with no session, 403 for staff on owner routes), AC-17 (400 `bad_request` per route with a body or query) and AC-14 (403 in staff mode).
  - AC-13 email-mode test: login start for an unregistered number, a staff number without email and a registered number with email returns byte-identical status and body; only the last writes a row with a code hash and calls the fake sender (after the response, via the inline `afterResponse()` test double). AC-66 demo-mode test: the first two get 409 `demo_cannot_login`, the third gets `demoCode`. AC-11: signup verify with the right code for a used phone gives 409 and creates no ticket. AC-6 IP part: the 11th code issue from one IP within 3600 s gives 429 `otp_send_limit`. AC-14 consent part: in staff mode, calls/start and attempts for an unconsented staff member give 403 `consent_required` until POST /api/consent with that `staffId`.
  - AC-6, AC-19, AC-45, AC-32, AC-22, AC-54 run against PGlite with the fake clock; Brevo, web-push, Vercel Blob and Sentry are fakes injected through their adapters.
  - AC-9, AC-18: cookie attributes from the auth routes; headers from the `next.config.mjs` `headers()` result plus a Docker check in QA.
  - AC-21: a test that the schema has no `bytea` column and that POST /api/stt never calls `fs` write functions or the database (spies).
- `npm run test:sim` (AC-61): uses `DATABASE_URL` if set, else starts a PGlite socket server on a free port for the run; builds with `NEXT_PUBLIC_SIM_SPEECH=1`, starts on port 3100 (fresh database each run instead of deleting `data/db.json`). SIM-1 to SIM-5 enter through A1, the Hotel Kesar demo card and D1, and read attempts with `GET /api/attempts?biz=hotel-kesar`; one run per persona of every other shipped type's scripted situation.
- Manual or QA checks with the real services, once keys exist: AC-7 (Brevo), AC-38 to AC-40 (devices), AC-52, AC-53 live event, AC-60.

---

## R2-21. Screen to route mapping

Routes from design.md R2-0.3 are adopted unchanged (RA-4). Round-1 routes and their query names stay (R1 IR-8). On the demo path every route also carries `biz=<demo business id>` (AD-R2-7). In Staff mode and on the demo path the staff id stays in `staff=` as in round 1; for signed-in staff it comes from the session and `staff=` is not used (design.md S3 changes).

| Screen | Route and query | API calls | Contexts |
|---|---|---|---|
| A1 Start | `/` | GET /api/config, GET /api/demo-businesses, GET /api/me (to redirect signed-in users, design.md DD-1; 401 means stay on A1) | all |
| D1 Demo business start | `/demo?biz=` | GET /api/me?biz= (business heading; 404 gives N4) | demo |
| A2, A3, A4 Sign up | `/signup` (phases) | POST /api/auth/signup/start, /resend, /verify, /complete; GET /api/config (`auth.signIn`, types and plans are client constants) | signed out |
| A5, A3 Log in | `/login` (phases) | POST /api/auth/login/start, /resend, /verify. Email mode: every valid number goes to A3 with `auth.loginSent`. Demo mode: 409 `demo_cannot_login` keeps A5 with `auth.demoCannotLogin` | signed out |
| A7 Consent | `/consent` (signed-in staff); `/consent?staff=` (Staff mode, after an M1 tap on a staff member whose `consented` is false) | POST /api/consent (with `staffId` in Staff mode), POST /api/auth/logout (signed-in staff only) | staff with consent missing; staff mode |
| O1 Owner home | `/owner` (demo: `/owner?biz=`) | GET /api/me (business, usage), GET /api/situations, GET /api/config, POST /api/session/staff-mode | demo, owner |
| O2 New situation | `/owner/new` (demo: `?biz=`) | as R1 (scoped) | demo, owner |
| O3 Dashboard | `/owner/dashboard` (demo: `?biz=`) | GET /api/dashboard with filters, GET /api/export | demo, owner |
| O4 Staff list | `/owner/staff` | GET /api/staff, POST /api/staff, DELETE /api/staff/:id | owner |
| O6 Settings | `/owner/settings` | GET /api/me, POST /api/owner/email/start, /verify, PATCH /api/business/plan, POST /api/auth/logout, POST /api/business/delete | owner |
| M1 Staff mode picker, M2 PIN | `/staff-mode` | GET /api/staff (`consented` decides A7 or S3), POST /api/session/staff-mode/exit | staff mode |
| S2 Staff picker | `/staff?biz=` | GET /api/staff | demo |
| S3 Language | `/staff/language?staff=` (demo adds `biz`; signed-in staff no query) | GET /api/staff (demo, staff mode) or GET /api/me (staff), POST /api/auth/logout (staff) | demo, staff mode, staff |
| S4 Situation and persona | `/staff/situations?staff=&lang=` (same rules) | GET /api/situations, GET /api/config, POST /api/push/subscribe (signed-in staff reminder box) | demo, staff mode, staff |
| S5 to S7 Practice | `/practice?staff=&lang=&situation=&persona=` (same rules) | GET /api/situations/:id, GET /api/config, POST /api/calls/start (S5 Start), POST /api/guest/reply, POST /api/stt, POST /api/tts, POST /api/attempts, POST /api/log | demo, staff mode, staff |
| P1 Progress | `/progress` with optional `staff=` (owner: none shows all; staff mode and demo staff view: `staff=` required; signed-in staff: none) plus `biz` on demo | GET /api/progress | all four |
| C1 Certificate | `/certificate?staff=` (signed-in staff: none) plus `biz` on demo; the owner opens it from each staff table on P1 (spec OQ-30) | GET /api/certificate; drawn in the viewer's current UI language (spec OQ-42) | demo, owner, staff mode, staff |
| Install Android app link | on A1 and O1 (spec OQ-26), shown only when `APK_AVAILABLE` (AD-R2-27); target `/abhyaas.apk` (static file) | none | all |
| N1 to N4 overlays | as R1 | as R1 | all |

Client rule: `src/lib/client/api.ts` appends `biz` from the page URL to every API call when present, and on 401 or 403 follows design.md DD-4. A 403 `consent_required` in Staff mode opens `/consent?staff=` for that staff member instead of M1.

Business wording (R2-23): every screen with a business in context (D1, O1, O2, O3, O4, O6, M1, S2, S3, S4, S5 to S7, P1, C1) gets the business type from GET /api/me through the shared client hook. A1, A2 to A5 and A7 have no business in context and use the round-1 text.

design.md RQ-1 to RQ-9 are answered by spec OQ-26, OQ-27, OQ-35, OQ-39, OQ-29, OQ-30, OQ-31, OQ-41 and OQ-42. Their API effects are covered above: owner certificate access (already in R2-7.6), the generic login (AD-R2-21), the demo-only refusal (AD-R2-22) and the push `lang` per subscription.

---

## R2-22. Parallel build plan

Rules for all packages: follow the five shared rules; touch only the files listed for the package; if a file owned by another package needs a change, report it instead. `src/lib/copy.ts` is shared by UI packages: each package adds its keys as one contiguous block with a comment naming the package, and never edits other blocks. `src/lib/types.ts`, `src/lib/businessTypes.ts`, `src/lib/validation.ts` and the schema are written once by WP-A so others only import them.

### R2-22.1 Order

1. **Phase 0 (one developer, first, blocks everything):** WP-A.
2. **Phase 1 (in parallel after WP-A merges; all "no user input needed"):** WP-B, WP-C, WP-D, WP-E, WP-F, WP-G1 to WP-G7, WP-H, WP-L, WP-M.
3. **Phase 2 (in parallel; each needs the API packages it names):** WP-I (needs B, C, D contracts), WP-J (needs B), WP-K (needs B, F), WP-N (needs C, L, M), WP-O (needs B), WP-P (needs M), WP-T (needs B, I, G packs).
4. **Phase 3 (needs user input):** WP-R (Vercel and Neon set-up, keys), then live checks of C, N, O, P; WP-Q (APK, needs the production URL from WP-R).
5. **Last:** WP-W (business wording, after the pages, prompts and scoring files it touches have merged), then WP-T (its sim runs see the final wording), then WP-S (README), then release checks AC-55 to AC-66.

Everything in phases 0 to 2 can be built and tested with no user input; packages that talk to outside services use fakes in tests and are only switched on live in phase 3.

### R2-22.2 Work packages

| WP | Content | Main files (owned) | Depends on | User input |
|---|---|---|---|---|
| WP-A DB and context foundation | `pg` and PGlite deps; `db/client.ts`, `db/migrate.ts`, `db/migrations/0001_init.ts` (all R2-2 tables), `db/seed.ts` (demo businesses with the hotel pack; other packs start as empty lists), `db/businesses.ts`, `db/users.ts` (read), `db/auth.ts` (session lookup only); `clock.ts`, `src/lib/time/ist.ts`, `env.ts`, `http.ts` (route wrapper, errors, Origin check), `auth/context.ts`, permission helper; types, `businessTypes.ts`, `validation.ts`, pass-mark constant only in types; `config.ts` (`storage: "postgres"`, `auth`, `push`, `features.customerLanguages`); `instrumentation.ts` (migrate and seed); `src/lib/seed/packs/hotel.ts` and the six empty pack files (D-5); `docker-compose.yml`, `.env.example`; `tests/helpers/testDb.ts`, `tests/helpers/routes.ts` (collector of `tests/helpers/routes/<wp>.ts`, D-7). The old `db.ts`, `storage/*` and their tests stay until WP-B (D-1) | listed | none | no user input needed |
| WP-B Round-1 routes on Postgres | rewrite every existing API route except `api/staff` (D-2) to use context and `db/*`: health, situations, situations/[id], attempts (with metering hook from WP-F as a single call), dashboard (filters, staff list, usage), guest/reply, stt, tts, owner/extract, owner/personas; new GET /api/demo-businesses (D-6); `db/situations.ts`, `db/attempts.ts`; `src/lib/client/api.ts` (`biz` param); last step: delete `db.ts`, `storage/*`, `tests/db.test.ts`, `tests/storage.test.ts`, the `Db` and `Storage` types (D-1) | `src/app/api/{health,situations,attempts,dashboard,demo-businesses,guest,stt,tts,owner/extract,owner/personas}/**`, `db/situations.ts`, `db/attempts.ts`, `client/api.ts` | A | no user input needed |
| WP-C Auth and OTP | `auth/otp.ts`, `auth/otpSender.ts` (demo and Brevo with a fake fetch in tests), `auth/cookies.ts`, `db/auth.ts` (rest, including owner PIN-state writes, D-3), `afterResponse()` in `http.ts` (one function, coordinated with WP-A), routes `api/auth/**`, `api/me`, `api/consent`, `api/owner/email/**`, `api/session/**`; AC-5 to AC-10, AC-11 signup part, AC-13, AC-14, AC-66 API tests (AD-R2-21 to AD-R2-25) | listed | A, E (OTP IP bucket) | no user input to build; live check of AC-7 needs the Brevo key and a verified Gmail sender |
| WP-D Staff, audit, business settings | `api/staff` GET rewrite (with `consented`) and POST (D-2), `api/staff/[id]` DELETE, `db/audit.ts`, `api/business/plan`, `api/business/delete`, `db/users.ts` (writes), `db/businesses.ts` (delete); AC-11, AC-12, AC-22 tests | listed | A | no user input needed |
| WP-E Rate limits, headers, validation tests | `rateLimit.ts` (paid buckets, the OQ-34 scoring fallback check, and the `ip:<ip>:otp` bucket of AD-R2-24), `db/rateLimit.ts`, `next.config.mjs` headers; AC-15 to AC-19 table-driven tests over `tests/helpers/routes.ts`, AC-6 IP part | listed | A; the AC-15 to AC-17 run and the POST /api/attempts part of AC-19 are completed after B, C, D merge | no user input needed |
| WP-F Plans and minutes | `src/lib/metering.ts`, `db/usage.ts`, `api/calls/start`, usage in /api/me; AC-33 to AC-37 tests | listed | A | no user input needed |
| WP-G0 Pass mark 60 | `src/lib/scoring/score.ts`, `src/lib/feedback/templates.ts`, pass copy in `copy.ts` (design.md R2-2); AC-31 | listed | none (can start with A) | no user input needed |
| WP-G1 to WP-G6 Starter packs | one developer per type: `src/lib/seed/packs/{restaurant,retail,salon,clinic,gym,custom}.ts` plus scripts and keyword lists in the same file or a sibling file named after the type; tests AC-25, AC-28, AC-29 per pack | one pack file set each | A (pack interface) | no user input needed (user review of content if time allows, spec 5.1) |
| WP-G7 Hotel pack wiring | `src/lib/seed/packs/hotel.ts` re-export, remove `LLM_SEED_SITUATION_IDS` use (script null rule), S4 rule in `src/app/staff/situations/page.tsx` | listed | A | no user input needed |
| WP-H Type-aware owner flow prompts | `src/lib/server/prompts/{extraction,personas,guest}.ts`: business type name (AC-30) and the R2-23.4 wording lines; AC-30 | listed | A | no user input needed |
| WP-I Step 1 UI | design.md R2-1 screens: A1, D1, A2 to A5, A7, O1 changes, O4, O6, M1, M2, S2 to S4 changes, PlanPicker (R2-3), usage line and banners, S5 `minutes_used_up` handling; new pages `/demo`, `/signup`, `/login`, `/consent`, `/owner/staff`, `/owner/settings`, `/staff-mode`; copy block | `src/app/{page,demo,signup,login,consent,staff-mode}/**`, `src/app/owner/{page,staff,settings}/**`, `src/app/staff/**`, new components | B, C, D, F contracts | no user input needed |
| WP-J Progress and certificate | `api/progress`, `api/certificate`, `db/progress.ts` (D-4), `/progress`, `/certificate` pages, canvas PNG and share (owner too, spec OQ-30; viewer's UI language, OQ-42); AC-41 to AC-44, AC-66 certificate part | listed | B | no user input needed |
| WP-K Dashboard and export | O3 changes (filters, staff list, WhatsApp button), `api/export`, CSV encoder; AC-46 to AC-49 | `src/app/owner/dashboard/**`, `api/export`, `src/lib/csv.ts` | B, F | no user input needed |
| WP-L PWA | `src/app/manifest.ts`, `public/icons/*`, `public/sw.js` (with push handlers), service worker registration in the root layout client component; AC-38 (desktop DevTools check) | listed | none | no user input needed |
| WP-M Jobs | `jobs/*` (including `resetDemo` in `jobs/demoReset.ts`, D-8), `db/jobs.ts`, `api/cron/*`, Docker ticker in `instrumentation.ts` (after WP-A), `vercel.json`; demo reset and cleanup; AC-32 | listed | A | no user input to build; the `CRON_SECRET` value is set by the user in WP-R |
| WP-N Web push and reminders | `push.ts`, `db/push.ts`, `api/push/subscribe`, reminder job body, S4 reminder box; AC-45 with a fake web-push and locally generated test keys | listed | C, L, M | no user input to build; production VAPID keys need the user |
| WP-O Customer languages | Sarvam language codes, guest and scoring prompt changes, S5 select; AC-50, AC-51 with mocks | `providers/stt/sarvam.ts`, `providers/tts/sarvam.ts`, `prompts/scoring.ts`, `llmScoring.ts`, S5 part of `src/app/practice/page.tsx` | B, H | no user input to build; live check needs Sarvam and LLM keys (already on the live link per spec) |
| WP-P Analytics, Sentry, backups | `@vercel/analytics` in layout, Sentry init and `sentryScrub.ts`, backup job, `backup/restore.ts`, `scripts/restore-backup.ts`; AC-53 scrub test, AC-54 with fake Blob | listed | M | no user input to build; live needs Sentry DSN, Web Analytics enabled, `BACKUP_ENCRYPTION_KEY` and the Blob store |
| WP-Q Android APK | Bubblewrap TWA, `public/.well-known/assetlinks.json`, `public/abhyaas.apk`, `src/lib/apk.ts` set to `true`, Install link on A1 and O1, `.gitignore` keystore lines; AC-39, AC-40 | listed | L; the live URL `https://abhyaas-sidprak.vercel.app` must serve the manifest and `assetlinks.json` (WP-R) | the id and URL are fixed (OQ-28); keystore handover to the user; deferred (BLOCKED) if Bubblewrap cannot get a toolchain |
| WP-W Business wording (assumptions.md D-10) | R2-23: `copy.ts` block `// WP-W` (customer variants) and the wording-aware lookup, `src/lib/client/business.ts` hook, `feedback/templates.ts` customer variants, `feedback/build.ts` and `llmScoring.ts` parameter plumbing, wording argument at the call sites in the pages, scoring prompt wording line; `tests/wording.test.ts` | listed | I, J, K, O, H merged | no user input needed |
| WP-R Vercel and Neon | R2-18.2 items 1 to 7, preview deploy, then production with explicit OK | Vercel settings, `vercel.json` (crons from WP-M) | all code packages | needs user input (Neon connection and region, Brevo key, Gmail sender, VAPID keys, Sentry DSN, Vercel plan, cron, env vars, Web Analytics) |
| WP-S README | quick start (two containers), sign-up in demo mode, live link, Install Android app link and iPhone Add to Home Screen steps, Neon restore and backup restore, env table | `README.md` | all | no user input needed (APK link text waits for WP-Q) |
| WP-T Sim tests | `test:sim` script (PGlite socket or `DATABASE_URL`), `sim/sim.spec.ts` through A1 and D1 with `biz=hotel-kesar`, new runs per type; AC-61 | `sim/**`, `playwright.config.ts`, `package.json` script | B, I, G packs | no user input needed |

### R2-22.3 Overlap watch list

- `instrumentation.ts`: WP-A first (migrate and seed), then WP-M (ticker), then WP-P (Sentry). Sequential small edits.
- `src/app/api/attempts/route.ts`: WP-B owns it; WP-F supplies a function and WP-B calls it; WP-O adds `customerLang` handling after WP-B merges; the OQ-34 scoring fallback (R2-8.2) calls WP-E's check; WP-W adds the `wording` argument last.
- `src/app/practice/page.tsx`: WP-I (S5 `minutes_used_up`), then WP-O (customer language select).
- `src/app/staff/situations/page.tsx`: WP-G7 (script null rule), WP-I (step 1 changes), WP-J (`progress.mine` link), WP-N (reminder box), in that order.
- `src/app/layout.tsx`: WP-L (service worker registration), then WP-P (Analytics).
- `package.json`: each package adds only its own dependencies and scripts.

### R2-22.4 Verdicts on the developer's deviations (assumptions.md section 7)

| Id | Verdict | Reason |
|---|---|---|
| D-1 Old storage code is deleted by WP-B, not WP-A | Accept | Deleting it in WP-A breaks `npm run build` and `npm test` until every route is rewritten. WP-B deletes it last, when nothing imports it. The R2-22.2 rows are updated |
| D-2 `api/staff/route.ts` (GET and POST) goes to WP-D | Accept | One file, one owner. WP-D also adds `consented` (AD-R2-25) |
| D-3 Owner PIN-state writes go in `db/auth.ts` (WP-C) | Accept | Avoids two packages editing `db/users.ts` in one batch. PIN reads stay in `db/users.ts` (WP-A). R2-6 is updated |
| D-4 Progress and certificate queries go in a new `db/progress.ts` (WP-J) | Accept | Keeps WP-J out of WP-B's file. The S-3 rule of R2-6 (every query scoped by `businessId`) applies to it too |
| D-5 `packs/hotel.ts` is created by WP-A | Accept | WP-A's seed needs it. It must re-export the existing seed unchanged (R2-5.2) |
| D-6 GET /api/demo-businesses goes to WP-B | Accept | It was missing from R2-22 |
| D-7 Route registry split into `tests/helpers/routes/<wp>.ts`, collected by glob | Accept | Avoids conflicts on one file. The meta-test of R2-20 must still fail when a `route.ts` has no registry entry in any of the files |
| D-8 `resetDemo` lives in `jobs/demoReset.ts` (WP-M) | Accept, with a condition | It must insert only through the helpers exported by `db/seed.ts`, so a seed change also changes the reset (AC-32). Any missing helper is reported to WP-A, not copied |
| D-9 `tests/copy.test.ts` fix assigned to WP-G0 | Accept | It is the first package to change an existing copy key. How the test changes (assumptions.md Q-8) is a test-scope question for the main session, not an architecture one. If the main session approves Q-8, the round-1 comparison stays valid only because WP-W adds customer variants beside the round-1 entries and never edits them (R2-23.2) |
| D-10 New package WP-W for business wording | Accept | The mechanism is R2-23; the row is added to R2-22.2. Prompt wording is done in WP-H, and pack content wording by each WP-G pack (R2-23.4, R2-23.5) |

---

## R2-23. Business wording (spec 5.1, OQ-37, AC-63)

### R2-23.1 Rule

`wordingFor(type)` in `src/lib/businessTypes.ts` (client-safe) returns `"hotel"` for type `hotel` and `"customer"` for every other type. With `"hotel"`, everything is the round-1 text. With `"customer"`, the design.md R2-2 "Customer wording" texts are used. Screens with no business in context use `"hotel"` (round-1 text, design.md RA-6).

### R2-23.2 Client copy

- `src/lib/copy.ts` keeps every round-1 entry unchanged and adds a separate map `customerCopy` (block `// WP-W`) holding only the design.md R2-2 keys, with the variant `hi`, `hinglish`, `en` and, where given, `hinglishDeva` text. Where design.md marks a language "(round-1)", the round-1 text is copied into the variant.
- `t(key, lang, vars, wording = "hotel")`: when `wording` is `"customer"` and `customerCopy` has the key, it returns the variant; otherwise the round-1 entry. The added argument is optional, so existing calls keep the round-1 text. Copy keys and voice commands do not change.
- How screens learn the type: one client hook `useBusiness()` in `src/lib/client/business.ts` calls GET /api/me once per page load (with `biz` on the demo path) and returns `{ type, customTypeName, wording, ... }`. GET /api/me already returns `business.type` in every context, including staff without consent, so no API change is needed. Until it answers, pages render their existing loading state, so no wrong wording appears. If the call fails, the page's own error state applies.

### R2-23.3 Server-built feedback

- `src/lib/feedback/templates.ts` gets the customer variants of the miss line and the all-done line (design.md R2-2), beside the round-1 ones.
- `buildFeedback(result, situation, lang, wording = "hotel")` picks the template set. `scoreOnServer(..., { wording })` in `llmScoring.ts` passes it for the keyword path.
- POST /api/attempts takes `wording` from `wordingFor(context.business.type)`; it never comes from the client. The client fallback of R1 D-33 (practice page) passes `useBusiness().wording`.

### R2-23.4 LLM prompts

Yes, for every type except Hotel the LLM prompts must say "customer" and "business". AC-63 covers "feedback shown", and LLM feedback is shown on S7. Guest captions and owner-made situation text are shown too.
- Scoring prompt (`prompts/scoring.ts`, WP-W adds one line): call the other person "customer" (Hindi ग्राहक) and the place "business"; never use the words in AC-63.
- Guest prompt (`prompts/guest.ts`, WP-H): the guest is a customer of a business of the given type (type label or Custom type name).
- Extraction and persona prompts (`prompts/extraction.ts`, `prompts/personas.ts`, WP-H): same wording rule for the draft and persona text, plus the type name (AC-30). The spoken `owner.prompt` is unchanged (spec OQ-27).
- For Hotel, all prompts keep their round-1 text.
- The LLM output cannot be checked word by word, so AC-63 tests the prompt text (the rule line is present for non-Hotel types and absent for Hotel), not the model's answer. No server-side filter is added.

### R2-23.5 Tests (AC-63)

- `tests/wording.test.ts` (WP-W): for each non-Hotel type and each UI language, every `customerCopy` key resolved through `t(..., "customer")` and both feedback templates contain none of "guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल". For Hotel, `t()` and `buildFeedback` return the round-1 text exactly. The prompt-line checks of R2-23.4 are included.
- Each WP-G pack test applies the same word check to every text of its pack (titles, facts, briefings, action and banned texts, suggested lines, praise, miss, persona descriptions, openings, script lines), because briefings are pack content.

---

# Part R1. Round 1 architecture (28 November 2026, kept; see R2-0.5 for what Round 2 replaces)

Sources: spec.md (approved 28 November 2026), spec-clarifications.md (PM answers and one user decision that amends spec 4.3), design.md. None of these files is changed by this document. Spec sections 2 and 3 are binding (spec 1.5); this document records them in one place for the build, and only fills technical gaps the spec leaves open. Every gap it fills is listed in 0.4 as an architect decision (AD-n). The user approved all of them (spec-clarifications.md section 4). Writing style: no em-dashes, no emojis. No code is written here.

---

## 0. Read this first

### 0.1 Questions for the user

None open. Q-A1 and Q-A2 were decided by the user (spec-clarifications.md section 4):
- Q-A1: Docker and Vercel use Node 24.
- Q-A2: preview and production each have their own Blob store and token.

Questions carried over from design.md 0.0, now decided by the user (spec-clarifications.md section 4):
- U-1 and U-3 have no storage or API impact beyond what is written below. U-1: a GET /api/config failure on S4 and O1 shows a Banner with `error.load` and `common.retry` (see 5.3). U-3 is accepted as is: an owner situation saved without personas stays in the database for good. The API in section 5 has no route that can delete it or add personas later except the single PATCH (AD-3).
- U-2 (an owner persona opened straight from a `/practice` URL while the LLM is inactive) is decided by the user (spec-clarifications.md section 4): there is no server-side block, and the call is allowed to proceed. GET /api/situations/:id and POST /api/attempts accept owner situations whatever the LLM state.

### 0.2 IRREVERSIBLE decisions

Each of these is hard to reverse once data exists, links are shared or the repo is public. Every item except IR-10 is fixed by the spec. IR-10 is an architect decision (AD-1). The user approved IR-1 to IR-12 (spec-clarifications.md section 4).

| Id | Decision | Fixed by | Why it is hard to reverse |
|---|---|---|---|
| IR-1 | **IRREVERSIBLE** Database document shape `Db` version 1 and every field name in spec 2.5 (one JSON document holding hotel, staff, situations and attempts) | spec 2.5, D-25, D-43 | Stored attempts on Docker volumes and in Blob depend on it. D-30 measures adoption from `startedAt` and `endedAt`. The sim tests read attempts through GET /api/attempts |
| IR-2 | **IRREVERSIBLE** Seed ids: `hotel-kesar`, `staff-ravi`, `staff-pooja`, `sit-early-checkin`, `p-emma`, `p-gupta`, `p-sharma`, action ids `apologise`, `offer_tea`, `keep_luggage`, `exact_time`, banned id `pata_nahi` | spec 2.5, 4.9, AC-5 | Stored attempts and URLs (D-39) reference them |
| IR-3 | **IRREVERSIBLE** Seed content is copied into the store on first start or first read. After that the app reads situations, personas and scripts only from the store, never from `lib/seed`. A later change to the seed does not reach an existing store unless it is reset | spec 2.5 (scripts in `Persona.script`), 2.9 (GET /api/situations/:id "including scripts"), D-26 | Volumes and the Blob keep the old seed. Reset means data loss (section 7) |
| IR-4 | **IRREVERSIBLE** File storage path `data/db.json` under the working directory (`/app/data/db.json` in the container), and the Docker named volume `abhyaas-data` | D-25, 2.11 | Renaming the volume or the path orphans every saved attempt on judges' and users' machines |
| IR-5 | **IRREVERSIBLE** Blob pathname `abhyaas/db.json`, one document overwritten on every write | D-43 | Live-link data lives only there. There are no transactions and no history |
| IR-6 | **IRREVERSIBLE** Separate Blob stores for preview and production, each with its own `BLOB_READ_WRITE_TOKEN` (Q-A2), and the access mode chosen in T20 | D-43, Q-A2 (user decision) | Mixed preview and production data cannot be separated afterwards. Anything written while access is public may already have been read or cached; that exposure cannot be undone |
| IR-7 | **IRREVERSIBLE** Situations are immutable after save. Personas are added once, by PATCH, after save (AD-3). Attempts are append-only. Nothing is deleted through the app | spec 1.4, D-20 | Mistakes in saved owner situations cannot be fixed through the app (see U-3) |
| IR-8 | **IRREVERSIBLE** API paths, query names and response field names in spec 2.9, and page routes and query names in spec 3.2 and D-39 | spec 2.9, 3.2, D-39 | The client, the sim tests (4.15) and shared links depend on them |
| IR-9 | **IRREVERSIBLE** Environment variable names in spec 2.8 | spec 2.8, 2.11, 2.12 | .env files, docker-compose.yml and the Vercel project settings use them |
| IR-10 | **IRREVERSIBLE** Generated id formats: attempt `att_` + random (spec 2.5), owner persona `p-` + random (spec 5.4), owner situation `sit-` + random (AD-1) | spec 2.5, 5.4, AD-1 | Stored and used in URLs |
| IR-11 | **IRREVERSIBLE** The public GitHub repo. A key committed once is exposed for good, even after it is removed | AC-7, T23 | Git history is public |
| IR-12 | **IRREVERSIBLE** Production deployment and production data on Vercel | D-41, /deploy | Production changes happen only with the user's explicit OK for that action (WORKFLOW.md) |

### 0.3 Assumptions

Each assumption is backed by the named source. No assumption here is a guess.

- AA-1 No app code exists. The repo holds only Markdown files, `.claude/` and `.git/` (checked with Glob). The existing stack is therefore the one the approved spec fixes (D-32, 2.2). No new stack is proposed (see 1).
- AA-2 Spec sections 2 and 3 are binding (spec 1.5). Where this document repeats them, the spec wins if the two ever differ.
- AA-3 spec-clarifications.md 0.3 (user decision, Q-6 option (a)) amends only the spec 4.3 TAP_UNDO guard. It changes no stored field, endpoint or variable. Undone turns are still absent from the saved attempt (D-16).
- AA-4 The PM decisions PM-1 to PM-15 are approved by the user (spec-clarifications.md section 4). Only PM-7 and PM-9 touch the API: they use GET /api/staff, GET /api/situations and GET /api/situations/:id, which already exist. No PM decision needs a new route or field.
- AA-5 GET /api/health on storage failure keeps its normal body with `"db": "error"` and HTTP 500, not the general error envelope. This is the literal reading of the spec 2.9 health row. `status` describes the server process and `db` describes the storage. Approved by the user (spec-clarifications.md section 4).
- AA-6 The `features` flags in /api/config follow from spec 1.3, 2.7 and D-20: `ownerFlow`, `llmGuest` and `llmScoring` equal `llm.active`; `premiumStt` equals `stt.active`; `premiumTts` equals `tts.active`.
- AA-7 The remote repo is named `Abhyas` (from .git/config). This matters only for the README note in 0.5.

### 0.4 Architect decisions (approved by the user)

Each one fills a technical gap the spec leaves open (spec 1.5 allows this) and reuses a pattern the spec already defines. The user approved AD-1 to AD-12 without change (spec-clarifications.md section 4).

- **AD-1 Owner situation id.** POST /api/situations creates the id `sit-` + random. This mirrors the persona rule `p-` + random (spec 5.4) and the seed `sit-early-checkin`. Random values come from Node's built-in crypto module. This decision is also **IRREVERSIBLE** (IR-10).
- **AD-2 Bad references in request bodies.** If a request body names an unknown `staffId` or `situationId`, or a `personaId` that is not in that situation, the response is 400 `bad_request`. Unknown ids in the URL path (`/api/situations/:id`) are 404 `not_found` (spec 2.9, clarifications Q-4). This applies to POST /api/attempts and POST /api/guest/reply.
- **AD-3 PATCH /api/situations/:id rules.** PATCH is accepted only when the situation has `source: "owner"` and `personas` is empty. The body must hold 1 to 3 personas with at most one per difficulty. The server sets `personas` to the kept list and fills the fields in spec 5.4. Otherwise the response is 400 `bad_request` (404 if the id is unknown). This rule keeps the seed situation unchanged (AC-46) and keeps the non-goal "no editing after saving" (1.4).
  - Known limit: if a PATCH succeeds but its response is lost, the `common.retry` on `owner.error` gets 400. The situation already has its personas, so going back to O1 shows the right state.
  - Not chosen: replacing personas on every PATCH, which would be editing after saving.
- **AD-4 POST /api/situations validation.** zod checks the Draft: facts 0 to 5, actions 1 to 6, banned 0 to 5 (spec 2.5, 5.3), action ids unique within the draft, banned ids unique within the draft. A failure returns 400 `bad_request`. The server sets `id` (AD-1), `personas: []`, `source: "owner"` and `createdAt` (now, ISO UTC). The route does not check whether the LLM is active, because spec 2.9 lists no 409 for it.
- **AD-5 Owner LLM routes when the LLM is inactive.** POST /api/owner/extract and POST /api/owner/personas return 409 `key_not_set`, the same as POST /api/guest/reply (spec 2.9).
- **AD-6 D-34 guard response.** When the D-34 guard rejects an LLM `accept`, POST /api/guest/reply returns 502 `provider_failed` and logs `provider_fallback` with reason `guard`. The client then uses the keyless line (spec 2.9: "502 or 504 on failure (client falls back)").
- **AD-7 TTS role with no ElevenLabs voice id.** POST /api/tts returns 409 `key_not_set` for that role, and the client uses browser speech (spec 2.8: "a role without a voice id uses browser speech"). This is not logged as `provider_fallback`, because nothing failed.
- **AD-8 GET /api/attempts order and filters.** "Newest first" means the reverse of the order attempts were saved, which is the order the server sees. The client's `endedAt` is not used for sorting. The filters `staffId` and `situationId` match exactly. An unknown value returns an empty list, not 404.
- **AD-9 /api/config reason order.** When LLM_PROVIDER is set and both the key and LLM_MODEL are empty, `reason` is "key not set". When only LLM_MODEL is empty, it is "LLM_MODEL not set". If a variable has an unknown value, `requested` shows the default the server falls back to, and the raw value appears only in the `config_invalid_value` log line (spec 2.7).
- **AD-10 POST /api/log limits.** More than 50 events, or a malformed event, returns 400 `bad_request` and nothing is logged. Events are copied to stdout with `source: "client"` (spec 2.10). They are never stored in the database.
- **AD-11 Dashboard row order (P2).** Rows follow staff in database order, then situations in database order.
- **AD-12 Blob read-after-write.** The `vercel-blob` adapter's `read()` must return the most recent completed `write()`, not a cached copy. Without this, one person's second call can read a stale document and overwrite the first attempt. That would break AC-37 and AC-48, and it is not the concurrent last-write-wins case that D-43 accepts. How to achieve it (SDK option, access mode or another documented mechanism) is checked against the Vercel Blob docs in T20. If the docs offer no way, T20 stops and reports instead of guessing.

### 0.5 Notes for the user (risks and unrelated problems, no change made)

- N-1 Live-link data is readable by anyone with the URL, whatever the Blob access mode. There is no login (spec 1.4), so GET /api/attempts returns every attempt, including staff transcripts. If you run your real-staff tests (OQ-5) on the live link, their transcripts are exposed this way. Docker on a local machine does not have this problem.
- N-2 If provider keys are set on the Vercel project, anyone with the live link can use them (no auth and no rate limit, both non-goals). Spec 2.12 says keys are optional on Vercel. Leaving them unset keeps the live link in demo mode.
- N-3 Unrelated, spec 2.11 (binding): `.dockerignore` lists `.env` but not `.env.local`. A developer's local `.env.local` would be sent in the Docker build context, and Next.js reads it at build time. Fresh clones are not affected, because `.gitignore` excludes `.env.local`. Reported only.
- N-4 Unrelated, spec 8 README: Quick start says `cd abhyaas`, but the remote repo is named `Abhyas`, so `git clone` creates a folder named `Abhyas`. T13 may update the README only if a command differs (spec T13). Reported only.

---

## 1. Tech stack

The stack is fixed by the approved spec (D-32, 2.2). No alternative is proposed, so this is not raised as a stack question. The one change is the user's Q-A1 decision: Node 24 instead of Node 20, which amends spec 2.1, 2.2 and 2.11 (spec-clarifications.md section 4). The T1 and T20 checks still apply: if the latest Next.js or Vercel does not support Node 24, the task stops and reports.

| Part | Choice | Source |
|---|---|---|
| Runtime | Node 24, `node:24-alpine` image (Q-A1) | 2.1, 2.2, 2.11 as amended by spec-clarifications.md section 4 |
| Framework | Next.js, latest stable major on 28 November 2026, App Router, `output: "standalone"` | D-32 |
| UI | React (version required by that Next.js), Tailwind CSS latest stable | D-32 |
| Language | TypeScript, strict mode | D-32 |
| Validation | zod, on every request body and every LLM output | 2.9, 5 |
| Unit tests | Vitest | D-32 |
| Simulated user tests | `@playwright/test` (dev only), headless Chromium | 2.2, D-42 |
| Storage SDK | `@vercel/blob` (runtime, used only by the `vercel-blob` adapter) | 2.2, D-43 |
| Package manager | npm, exact versions pinned, package-lock.json committed | D-32 |
| Database | none. One JSON document behind a storage interface | D-25, D-43 |

Versions are chosen and pinned in T1 (Next.js, React, Tailwind, zod, Vitest), T20 (`@vercel/blob`) and T24 (`@playwright/test`). No other runtime dependency is added unless a task needs it, and each one is named in that task's commit message (2.2).

---

## 2. Entities

All shapes are the TypeScript types in `src/lib/types.ts`, exactly as in spec 2.5, which is normative for field names. Everything is stored in one document. "Embedded" means the entity is stored inside its parent and has no separate collection.

### 2.1 Value types (used inside entities)

| Type | Fields and types |
|---|---|
| Lang | one of `hi`, `hinglish`, `en` |
| Difficulty | one of `easy`, `medium`, `hard` |
| Text3 | `hi` string, `hinglish` string, `hinglishDeva` string, `en` string |
| Line | `roman` string, `deva` string or null |
| KeywordSet | `roman` string list, `deva` string list |

### 2.2 Stored entities

**Db** (the root document, one per store)

| Field | Type |
|---|---|
| version | the number 1 |
| hotel | Hotel |
| staff | Staff list |
| situations | Situation list |
| attempts | Attempt list |

**Hotel** (exactly one)

| Field | Type |
|---|---|
| id | string |
| name | string |
| city | string |

**Staff**

| Field | Type |
|---|---|
| id | string |
| name | string |

**Situation**

| Field | Type |
|---|---|
| id | string |
| title | Text3 |
| facts | Text3 list |
| briefing | Text3 |
| actions | Action list (embedded) |
| banned | Banned list (embedded) |
| personas | Persona list (embedded) |
| source | `seed` or `owner` |
| createdAt | string, ISO 8601 UTC |

**Action** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| label | Text3 |
| keywords | KeywordSet |
| suggestedLine | Text3 |
| praise | Text3 |
| miss | Text3 |

**Banned** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| phrase | object: `roman` string, `deva` string |
| keywords | KeywordSet |
| suggestedLine | Text3 |
| miss | Text3 |

**Persona** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| name | string |
| description | Text3 |
| difficulty | Difficulty |
| language | Lang |
| englishOnly | boolean |
| gender | `male` or `female` |
| pushbacks | 1, 2 or 3 |
| interruptAfterSec | number or null |
| voice | object: `pitch` number, `rate` number, `prefer` one of `hi-IN`, `en-GB`, `en-IN` |
| opening | Line |
| script | Script or null |

**Script** (embedded in Persona, seed personas only)

| Field | Type |
|---|---|
| opening | Line |
| pushbacks | Line list |
| escalations | exactly 2 Lines |
| insist | Line |
| acceptance | Line |
| unhappyClose | Line |
| silenceNudge | Line |
| unclear | Line |
| interrupt | Line or null |

**Attempt**

| Field | Type |
|---|---|
| id | string |
| staffId | string |
| situationId | string |
| personaId | string |
| lang | Lang |
| mode | `demo` or `keyed` |
| startedAt | string, ISO 8601 UTC |
| endedAt | string, ISO 8601 UTC |
| durationSec | number (excludes paused time) |
| endReason | one of `guest_closed`, `guest_unhappy`, `staff_command`, `end_button`, `timeout` |
| pushToTalkUsed | boolean |
| turns | Turn list (embedded) |
| result | Result (embedded) |
| feedback | object: `text` string, `lang` Lang |
| scoringSource | `keyword` or `llm` |

**Turn** (embedded in Attempt)

| Field | Type |
|---|---|
| id | string (`t1`, `t2`, ...) |
| speaker | `staff` or `guest` |
| text | string |
| textDeva | string or null (guest only) |
| status | `ok`, `unclear`, `interrupted` (staff) or `ok`, `cut` (guest) |
| kind | one of `staff`, `opening`, `pushback`, `escalation`, `insist`, `acceptance`, `unhappy_close`, `nudge`, `unclear`, `fallback`, `llm` |
| atMs | number (offset from call start) |
| durationMs | number |
| confidence | number or null (staff only) |
| sttSource | one of `browser`, `wispr`, `sarvam`, `elevenlabs`, `openai`, or null |
| replySource | one of `script`, `llm`, `fallback`, or null (guest only) |
| ttsSource | one of `browser`, `sarvam`, `elevenlabs`, or null (guest only) |

**Result** (embedded in Attempt)

| Field | Type |
|---|---|
| actions | list of ResultAction |
| banned | list of ResultBanned |
| score | integer 0 to 100 |
| passed | boolean |

**ResultAction**: `actionId` string, `done` boolean, `turnId` string or null, `line` string or null.

**ResultBanned**: `bannedId` string, `turnId` string, `line` string.

### 2.3 Transient shapes (sent over the API, never stored as such)

| Shape | Fields | Source |
|---|---|---|
| Draft | Situation without `id`, `personas`, `source`, `createdAt` | spec 2.9 |
| PersonaDraft | Persona without `id`, `script`, `pushbacks`, `interruptAfterSec`, `voice` | spec 2.9 |
| Guest engine state (in /api/guest/reply) | `pushbacksDone` number, `escalationsUsed` number, `insistsUsed` number | spec 2.9 |
| Config | see 5.2 | spec 2.9 |
| Client log event | `event` string, `t` number, `data` object | spec 2.9, 2.10 |

---

## 3. Relationships

References between entities are by id inside the one document. There are no database-enforced foreign keys; the API checks them (section 4).

```mermaid
erDiagram
    DB ||--|| HOTEL : "has one"
    DB ||--|{ STAFF : lists
    DB ||--|{ SITUATION : lists
    DB ||--o{ ATTEMPT : lists
    SITUATION ||--|{ ACTION : "requires 1 to 6"
    SITUATION ||--o{ BANNED : "forbids 0 to 5"
    SITUATION ||--o{ PERSONA : "has 0 to 3"
    PERSONA ||--o| SCRIPT : "seed personas only"
    STAFF ||--o{ ATTEMPT : "staffId"
    SITUATION ||--o{ ATTEMPT : "situationId"
    PERSONA ||--o{ ATTEMPT : "personaId"
    ATTEMPT ||--o{ TURN : contains
    ATTEMPT ||--|| RESULT : has
    ATTEMPT ||--|| FEEDBACK : has
    RESULT ||--|{ RESULT_ACTION : "one per action"
    RESULT ||--o{ RESULT_BANNED : "one per hit"
    ACTION ||--o{ RESULT_ACTION : "actionId"
    BANNED ||--o{ RESULT_BANNED : "bannedId"
    TURN |o--o{ RESULT_ACTION : "turnId, nullable"
    TURN ||--o{ RESULT_BANNED : "turnId"

    DB {
        number version "always 1"
    }
    HOTEL {
        string id PK
        string name
        string city
    }
    STAFF {
        string id PK
        string name
    }
    SITUATION {
        string id PK
        Text3 title
        Text3 facts "list"
        Text3 briefing
        string source "seed or owner"
        string createdAt "ISO UTC"
    }
    ACTION {
        string id PK "unique within situation"
        Text3 label
        KeywordSet keywords
        Text3 suggestedLine
        Text3 praise
        Text3 miss
    }
    BANNED {
        string id PK "unique within situation"
        string phraseRoman
        string phraseDeva
        KeywordSet keywords
        Text3 suggestedLine
        Text3 miss
    }
    PERSONA {
        string id PK "unique within situation"
        string name
        Text3 description
        string difficulty
        string language
        boolean englishOnly
        string gender
        number pushbacks
        number interruptAfterSec "nullable"
        number voicePitch
        number voiceRate
        string voicePrefer
        Line opening
    }
    SCRIPT {
        Line opening
        Line pushbacks "list"
        Line escalations "exactly 2"
        Line insist
        Line acceptance
        Line unhappyClose
        Line silenceNudge
        Line unclear
        Line interrupt "nullable"
    }
    ATTEMPT {
        string id PK "att_ + random"
        string staffId FK
        string situationId FK
        string personaId FK "persona of that situation"
        string lang
        string mode
        string startedAt "ISO UTC"
        string endedAt "ISO UTC"
        number durationSec
        string endReason
        boolean pushToTalkUsed
        string scoringSource
    }
    TURN {
        string id PK "unique within attempt"
        string speaker
        string text
        string textDeva "nullable"
        string status
        string kind
        number atMs
        number durationMs
        number confidence "nullable"
        string sttSource "nullable"
        string replySource "nullable"
        string ttsSource "nullable"
    }
    RESULT {
        number score "0 to 100"
        boolean passed "score >= 80"
    }
    RESULT_ACTION {
        string actionId FK
        boolean done
        string turnId FK "nullable"
        string line "nullable"
    }
    RESULT_BANNED {
        string bannedId FK
        string turnId FK
        string line
    }
    FEEDBACK {
        string text
        string lang
    }
```

In the diagram, Banned `phrase` is shown as `phraseRoman` and `phraseDeva`, and Persona `voice` as `voicePitch`, `voiceRate` and `voicePrefer`, because Mermaid has no nested attributes. The stored field names are those in 2.2 and spec 2.5.

---

## 4. Constraints and indexes

### 4.1 Constraints

Rules marked "spec" are fixed by spec.md. Rules marked "AD-n" are architect decisions (0.4). "Checked by" names where a rule is enforced.

| Rule | Basis | Checked by |
|---|---|---|
| `version` is 1 | spec 2.5 | seed |
| Exactly one hotel: Hotel Kesar, Jaipur | spec 1.4, 2.5 | seed, no write route |
| Staff list is fixed (Ravi, Pooja); no add, edit or delete | spec 1.4 | no write route exists |
| Situation ids unique in the db | spec 2.5, AD-1 | generated server-side |
| Situation has 1 to 6 actions, 0 to 5 banned, 0 to 5 facts (owner) | spec 2.5, 5.3 | zod on POST /api/situations (AD-4) |
| Action ids unique within a situation; banned ids unique within a situation | needed by Result references; AD-4 | zod on POST /api/situations |
| Personas: 0 to 3 per situation, at most one per difficulty, ids unique within the situation | spec 4.13 step 7, 5.4, AD-3 | PATCH check |
| `pushbacks` is 1, 2, 3 for easy, medium, hard; `interruptAfterSec` is 20 for hard, else null | spec 2.5, 5.4 | server fills on PATCH; seed |
| `script` is non-null only for seed personas | spec 2.5, 5.4 | server sets `script: null` on PATCH |
| Seed situation is never changed | spec AC-46, 1.4 | PATCH rejects `source: "seed"` (AD-3) |
| Owner situation: saved once, personas added once, then immutable | spec D-20, 1.4, AD-3 | no other write route |
| Staff screens show only situations with at least one persona | spec D-20, 2.9 | client filter (GET returns all) |
| Attempts are append-only; never edited or deleted | spec 1.4, 2.9 (no route) | no route exists |
| Attempt `staffId` exists; `situationId` exists; `personaId` is in that situation | AD-2 | POST /api/attempts |
| Attempt turns: undone turns absent; unclear turns kept with status `unclear` | spec D-16, 4.5, clarifications 0.3 | client builds `turns`; server stores as sent |
| Turn ids unique within the attempt | spec 2.5 (`t1`, `t2`, ...) | zod refine on POST /api/attempts |
| `result`, `feedback`, `scoringSource` are computed by the server, never taken from the client | spec 2.9, D-33 | POST /api/attempts: the request schema has no such fields, so any sent by a client are dropped by validation |
| `result.actions` has one entry per situation action, in situation order | spec 2.5, 4.11 | scoring module |
| Only staff turns with status `ok` or `interrupted` are scored | spec D-9 | scoring module |
| `score` integer 0 to 100; `passed` is `score >= 80` | spec D-9 | scoring module |
| All times ISO 8601 UTC | spec D-25 | server sets `createdAt`; zod checks `startedAt`, `endedAt` format |
| No API key, audio or transcript text in logs | spec D-24 | log module |
| No key in any response or in `.next/static` | spec 2.9, AC-4 | only `lib/server/config.ts` reads keys; `server-only` imports |

### 4.2 Indexes

None. The store is one JSON document read whole (D-25, D-43). Every lookup is a linear scan over small lists: 2 staff, a handful of situations, and attempts in the hundreds at most for one hotel. No index is designed, because the spec needs none.

### 4.3 Concurrency

- File adapter: one in-process lock serialises every `updateDb(fn)` (read, change, write). Writes are atomic: a temp file in the same directory, then rename (D-25, AS-4). Reads do not take the lock.
- Vercel Blob adapter: the same lock runs inside each serverless instance only. Instances do not share it, so concurrent writes are last-write-wins, which spec D-43 accepts for the demo link. Sequential writes must not lose data (AD-12).

---

## 5. API

### 5.1 Common rules (spec 2.9)

- Every route exports `runtime = "nodejs"` and `dynamic = "force-dynamic"`. All bodies are JSON except POST /api/stt (multipart) and the POST /api/tts response (audio bytes).
- Request bodies are validated with zod. Errors are an HTTP status plus `{ "error": { "code", "message" } }`, with these codes: `bad_request` 400, `not_found` 404, `key_not_set` 409, `provider_failed` 502, `provider_timeout` 504, `internal` 500.
- A storage failure in any route except /api/health returns 500 `internal` and logs `storage_error` (2.10). The client shows N4 `error.load` on loads and the banner `error.save` on save (spec 6).
- Provider timeouts on the server: 8 s for guest reply, STT, TTS and scoring; 30 s for Flow 1 (D-21). Client aborts are at 9 s and 31 s (4.4). Every provider failure or timeout logs `provider_fallback` with kind, provider, reason and ms (2.10).
- Flow 1 routes export `maxDuration = 35` (D-43, 2.12).
- No route needs authentication (section 6).

### 5.2 Endpoints

| Method and path | Pri | Request | Response 200 | Errors | Storage |
|---|---|---|---|---|---|
| GET /api/health | P0 | none | `{ status: "ok", db: "ok", time: ISO }` | storage cannot read: HTTP 500 with `{ status: "ok", db: "error", time }` (AA-5), and `storage_error` is logged | read (seeds lazily if missing, D-26) |
| GET /api/config | P0 | none | see below | none (reads env only) | none |
| GET /api/staff | P0 | none | `{ staff: Staff[] }` in db order | 500 | read |
| GET /api/situations | P0 | none | `{ situations: Situation[] }`, all situations, personas without `script` | 500 | read |
| GET /api/situations/:id | P0 | none | `{ situation: Situation }` including scripts | 404 `not_found`, 500 | read |
| POST /api/situations | P1 | `{ draft: Draft }` | `{ situation: Situation }` with `personas: []`, `source: "owner"` | 400 (AD-4), 500 | update |
| PATCH /api/situations/:id | P1 | `{ personas: PersonaDraft[] }` (1 to 3) | `{ situation: Situation }` | 400 (AD-3), 404, 500 | update |
| POST /api/attempts | P0 | `{ staffId, situationId, personaId, lang, mode, startedAt, endedAt, durationSec, endReason, pushToTalkUsed, turns: Turn[] }` | `{ attempt: Attempt }` with server `result`, `feedback`, `scoringSource`; logs `attempt_saved` | 400 (zod, AD-2), 500. LLM scoring failure is not an error: keyword fallback plus `provider_fallback` kind `llm_scoring` | read situation, then update |
| GET /api/attempts | P0 | query `staffId`, `situationId`, both optional | `{ attempts: Attempt[] }` newest first (AD-8) | 500 | read |
| POST /api/guest/reply | P1 | `{ situationId, personaId, lang, turns: {speaker, text}[], state: { pushbacksDone, escalationsUsed, insistsUsed } }` | `{ text, deva: string or null, kind: "pushback" or "escalate" or "insist" or "accept" or "unhappy_close" or "other", source: "llm" }` | 400 (AD-2), 409 if LLM inactive, 502 (http_status, invalid_json, guard per AD-6), 504 | read |
| POST /api/stt | P1 | multipart: `audio` (webm or ogg), `lang` (`hi-IN` or `en-IN`) | `{ text, confidence: number or null, source: "wispr" or "sarvam" or "elevenlabs" or "openai" }` | 400, 409 if STT inactive, 502, 504 | none |
| POST /api/tts | P1 | `{ text, lang: "hi-IN" or "en-IN", role: TtsRole }` | audio bytes, `Content-Type` from the provider | 400, 409 if TTS inactive or no voice for the role (AD-7), 502, 504 | none |
| POST /api/owner/extract | P1 | `{ transcript, lang, previousDraft: Draft or null, correction: string or null }` | `{ draft: Draft, readBack: { text, tts }, changes: Text3[], unclear: boolean }` | 400, 409 (AD-5), 502, 504 (30 s) | none (the 5.3 prompt uses only the request fields) |
| POST /api/owner/personas | P1 | `{ draft: Draft }` | `{ personas: PersonaDraft[] }`, exactly 3: easy, medium, hard | 400, 409 (AD-5), 502, 504 (30 s) | none |
| GET /api/dashboard | P2 | none | `{ rows: [ { staffId, staffName, situationId, situationTitle: Text3, bestScore, passed, attempts } ] }`, one row per staff and situation pair with at least one attempt; `passed` is true if any attempt passed (AC-49); order per AD-11 | 500 | read |
| POST /api/log | P0 | `{ events: { event, t, data }[] }`, at most 50 | `{ ok: true }` | 400 (AD-10) | none |

/api/config response fields (spec 2.9): `mode` (`demo` or `keyed`); `stt`, `tts` and `llm`, each with `provider`, `requested`, `active` and `reason` (`llm` also has `model`, string or null); `storage` (`file` or `vercel-blob`); `features` with `ownerFlow`, `llmGuest`, `llmScoring`, `premiumStt` and `premiumTts` (AA-6). Provider resolution follows spec 2.7, with reason order per AD-9. The response never contains a key or any part of one (AC-4).

### 5.3 What the screens in design.md need from the API

| Screen (design.md) | Routes | Fields used | On failure |
|---|---|---|---|
| Header, all screens | GET /api/config | `mode`, provider names for the badge | no badge (PM-6) |
| S1 Start | GET /api/config | as header | as header |
| S2 Staff picker | GET /api/staff | `staff` in db order | `error.load` with `common.retry` |
| S3 Language | GET /api/staff | `staff[].id` to check `?staff=` (PM-9) | N4 `error.load` |
| S4 Situation and persona | GET /api/staff, GET /api/situations, GET /api/config | situations with at least one persona (client filter); `source`; `llm.active` to disable owner persona cards (D-20) | GET /api/config failure: a Banner at the top of the content with `error.load` and `common.retry`, not N4. Lists stay visible; owner persona cards show `KeyNotSetBadge` and are disabled; `common.retry` calls GET /api/config again (U-1, user decision). Other load failures: N4 `error.load` (PM-7, PM-9) |
| /practice load (S5) | GET /api/staff, GET /api/situations/:id, GET /api/config | full situation with scripts; `persona` must be in `personas` (PM-9); `mode` and `features` for the call | 404 or other failure: N4 `error.load` |
| S6 Call, demo mode | POST /api/log | `turn_end`, `guest_audio_start` and the other client events | logging failures are ignored by the UI |
| S6 Call, keyed mode | POST /api/guest/reply, POST /api/stt, POST /api/tts | as 5.2 | per-turn fallback to keyless (D-21) |
| S7 Result | POST /api/attempts; POST /api/tts for the coach voice in keyed mode | `attempt.result`, `attempt.feedback` | client keyword scoring, banner `error.save`, `attempt_save_failed` (D-33) |
| O1 Owner home | GET /api/situations, GET /api/config | all situations including those with 0 personas; `features.ownerFlow` for the `owner.new` badge | GET /api/config failure: a Banner at the top of the content with `error.load` and `common.retry`, not N4. The list stays visible; `owner.new` is disabled with `KeyNotSetBadge`; `common.retry` calls GET /api/config again (U-1, user decision). Other load failures: N4 `error.load` |
| O2 New situation | POST /api/owner/extract, POST /api/situations, POST /api/owner/personas, PATCH /api/situations/:id | as 5.2 | `owner.error` with `common.retry` (D-21) |
| O3 Dashboard | GET /api/dashboard | `rows` | N4 `error.load` |
| SIM-1 to SIM-5 (4.15) | GET /api/attempts | `endReason`, `result.score`, `result.passed`, `pushToTalkUsed`, `turns[].status` | test fails |

---

## 6. Authentication and permission model

- There is none, by design (spec 1.4: no login, accounts, passwords or roles).
  - Owner and Staff are buttons on S1, not roles.
  - The staff member is identified only by the `staff` query parameter (D-39).
  - There are no cookies, sessions or tokens for app users.
- Every page and every /api route is open to anyone who can reach the server: localhost in Docker, the public URL on Vercel. Notes N-1 and N-2 in 0.5 describe what this means on the live link.
- The only enforced boundary is the secret boundary:
  - Provider keys and the Blob token exist only in server environment variables.
  - Only `src/lib/server/config.ts` reads the key variables (2.4). The Blob adapter reads the Blob token.
  - Every file under `src/lib/server/` starts with `import "server-only";` and is never imported by a client component (2.3).
  - No secret uses the `NEXT_PUBLIC_` prefix. The only `NEXT_PUBLIC_` variable is the sim flag.
  - The browser never calls a provider directly, and Wispr client-side tokens are not used (D-44).
  - Keys never appear in responses, logs, `.next/static` or the repo (AC-4, AC-7, D-24).
- Write protection is by route design only. There is no route to edit staff or the hotel, to delete anything, or to edit attempts. The single PATCH has the guard in AD-3.

---

## 7. Migration plan

1. There is no existing data or schema; the first release creates `Db` version 1 (IR-1).
2. Docker and local development (`file` adapter):
   - `instrumentation.ts` (Node runtime only) seeds `data/db.json` at server start if it is missing.
   - Any read seeds again lazily if the file is missing (D-26).
   - Seeding never overwrites an existing file.
   - The file lives in the `abhyaas-data` volume. It survives `docker compose down` and `up` (AC-6) and is removed only by `docker compose down -v`.
3. Live link (`vercel-blob` adapter):
   - No seeding at server start.
   - The first read that finds no blob at `abhyaas/db.json` writes the seed (D-26).
   - Preview and production each have their own Blob store and token (Q-A2), so each one is seeded separately on its own first read.
4. Seed changes during the build: a store that already exists keeps the old seed (IR-3). Developers reset with `docker compose down -v`. `npm run test:sim` deletes `./data/db.json` itself (4.15). Resetting the live-link blob is a production data action and needs the user's explicit OK (IR-12).
5. No data is copied between the `file` and `vercel-blob` stores. They are independent.
6. Task order: T3 builds the storage interface, the `file` adapter, `db.ts` and seeding (P0). T20 adds the `vercel-blob` adapter behind the same interface (P1). Nothing above the interface changes in T20 (D-43).
7. Later schema changes are not planned. If one is ever needed, it needs a version bump and a migration step in `db.ts`; none is designed now because the spec needs none.

---

## 8. Environment variables

Names only. Allowed values and defaults are in spec 2.8, and `.env.example` content is fixed there. No value appears in this document.

| Name | Secret | Read when | Read by | Set in Docker | Set on Vercel |
|---|---|---|---|---|---|
| STT_PROVIDER | no | runtime | lib/server/config.ts | docker-compose.yml from .env or default | optional |
| TTS_PROVIDER | no | runtime | lib/server/config.ts | as above | optional |
| LLM_PROVIDER | no | runtime | lib/server/config.ts | as above | optional |
| LLM_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| WISPR_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| OPENAI_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| ANTHROPIC_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| SARVAM_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| ELEVENLABS_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| STT_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| TTS_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| SARVAM_TTS_SPEAKERS | no | runtime | lib/server/config.ts | as above | optional |
| ELEVENLABS_VOICE_IDS | no | runtime | lib/server/config.ts | as above | optional |
| STORAGE | no | runtime | lib/server/storage/index.ts via config.ts | fixed by docker-compose.yml to the file adapter | required, set to the vercel-blob adapter |
| BLOB_READ_WRITE_TOKEN | yes | runtime | lib/server/storage/vercelBlob.ts | not set | required; set by Vercel when a Blob store is connected (name confirmed in T20); preview and production each have their own store and token (Q-A2) |
| NEXT_PUBLIC_SIM_SPEECH | no | build time (inlined) | lib/voice/simFeed.ts selection | never set | never set (2.12) |

Docker passes no build-time variables. `NEXT_PUBLIC_SIM_SPEECH` is set only by `npm run test:sim` (D-42), so `window.__abhyaasSim` is undefined in the Docker build and on Vercel (AC-52).

---

## 9. External services

| Service | Used for | Mode | Called from | Data sent | Failure handling |
|---|---|---|---|---|---|
| Google speech service (through Chrome Web Speech API) | browser speech-to-text | demo and keyed (captions and turn timing) | browser only | staff and owner audio, by Chrome (AS-2) | recogniser errors per 4.1; `network` shows N4 |
| Browser speechSynthesis voices | browser text-to-speech | demo and keyed fallback | browser only | line text, handled by the browser | no-Hindi fallback per 4.2 |
| OpenAI | LLM (guest, scoring, Flow 1); STT | keyed, optional | server only | transcripts and situation text (LLM); turn audio (STT) | 8 s or 30 s timeout, fallback, `provider_fallback` |
| Anthropic | LLM (guest, scoring, Flow 1) | keyed, optional | server only | transcripts and situation text | as above |
| Sarvam | STT and TTS | keyed, optional | server only | turn audio; line text | as above |
| ElevenLabs | STT and TTS | keyed, optional | server only | turn audio; line text | as above |
| Wispr | STT only | keyed, optional | server only, server-side key | turn audio | as above. Endpoint, auth, request format, language codes and model come from the official Wispr docs in T17; if the docs cannot be reached, T17 stops for Wispr (D-44) |
| Vercel (hosting) | live link | P1 | n/a | the deployed app | /deploy workflow |
| Vercel Blob | live-link storage | live link only | server only, `@vercel/blob` | the whole db document | `storage_error`; health `db: "error"`; N4 or `error.save` (spec 6) |
| WhatsApp (`wa.me` link) | share summary (P2) | any | browser link only, no API call | the 3.5 summary text in the URL | none |
| GitHub | public repo for judges; source for Vercel builds | n/a | n/a | source code | n/a |
| Docker Hub, npm registry | base image and packages at build time | build | Docker build | none | build fails |

Adapter default model and speaker names (spec 2.8) are checked against provider docs in T16 and T17. If a provider rejects a default, the adapter fails, the fallback applies, and the README tells users to set STT_MODEL or TTS_MODEL.

No audio is recorded or stored by the app in any mode. In keyed mode with premium STT, turn audio is sent to the provider and not kept (D-11, D-27, 1.4).

---

## 10. Hosting targets and what they need

### 10.1 Docker (reference for judges, P0)

- Exactly as spec 2.11: one service `app`, one container, a multi-stage `node:24-alpine` build (Q-A1, amends spec 2.11), standalone output, `node server.js` as the non-root `node` user, port 3000, named volume `abhyaas-data` mounted at `/app/data`, `restart: unless-stopped`, healthcheck with `wget` on /api/health.
- The working directory is `/app`, so the `file` adapter path resolves to `/app/data/db.json` (D-25). The image creates `/app/data` owned by `node` before the volume is mounted, so a new volume is writable.
- `STORAGE` is fixed to the file adapter in docker-compose.yml. Every other variable comes from an optional .env with defaults, so `docker compose up --build` works with no .env (AC-1, AC-3).
- The host needs Docker with Compose, internet at build time (base image, `npm ci`) and at runtime for Chrome's speech service, port 3000 free, and desktop Chrome on `http://localhost:3000` (AS-1, D-37).

### 10.2 Local development and simulated tests

- `npm run dev` uses `./data/db.json` with the `file` adapter.
- `npm run test:sim` deletes `./data/db.json`, builds with `NEXT_PUBLIC_SIM_SPEECH=1`, starts on port 3100 and runs Playwright in headless Chromium (4.15).

### 10.3 Vercel (live link, P1)

Requirements, all checked in T20 against Vercel docs. This agent has not verified them.

1. A Vercel project building this repo with `npm run build`. No code differs from Docker except the adapter chosen by STORAGE (2.12).
2. Environment variables: STORAGE set to the vercel-blob adapter, and the Blob token from a connected Blob store (variable name confirmed in T20). Preview and production each have their own Blob store and their own token (Q-A2). Provider keys are optional (N-2). `NEXT_PUBLIC_SIM_SPEECH` is never set.
3. Blob store access: the most restrictive mode the SDK offers. If only public access exists, the README states that live-link data is demo data (D-43). Reads must reflect the latest write (AD-12).
4. Node version: Node 24 (Q-A1). If Vercel does not support Node 24, T20 stops and reports.
5. Function duration: the plan must allow `maxDuration = 35` for the two Flow 1 routes (D-43, 2.12).
6. Request body size: the Vercel request size limit must allow one turn of webm or ogg audio for POST /api/stt (P1). This is checked in T20; no limit is set in the app.
7. The Vercel function filesystem is not used. If STORAGE is missing on Vercel, the `file` adapter cannot persist data and /api/health reports `db: "error"`, so STORAGE is required there.
8. HTTPS is provided by Vercel, so the mic works on desktop and Android and the insecure-context notice does not show (2.12).
9. Preview first, production only with the user's explicit OK (/deploy, IR-12). T20 checks whether preview deployments are behind Vercel login protection. If they are, testing a preview on Android Chrome needs either a logged-in browser or a decision from the user; T20 asks rather than changing protection settings.
10. Logs: the JSON lines on stdout appear in Vercel's runtime logs. Nothing extra is needed.
