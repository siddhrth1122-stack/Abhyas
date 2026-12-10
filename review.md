# Code review, Round 2 build, review round 1

- Branch `claude/inspiring-pascal-9q38l0` at `c5bc7a0` (= `ready-for-live`), compared with `origin/main` (`git diff origin/main...HEAD`).
- Read: the code diff under `src/`, `next.config.mjs`, `vercel.json`, `public/sw.js`, `scripts/restore-backup.ts`, `docker-compose.yml`, `.env.example`, `package.json`, plus the sections of spec.md, architecture.md (R2-5.1, R2-7.6, R2-10, AD-R2-21 to AD-R2-24, R2-7.2 lock rule) and assumptions.md (section 7, D-1 to D-11) that the checks below needed.
- `npx vitest run`: 60 files, 770 tests passed.
- Reproductions were run as throw-away vitest files outside the repo (in the reviewer's scratchpad, with a config that points at the repo). No source or test file was changed.

## Verdict: CHANGES REQUIRED

Two blockers (the OTP lock and the staff-mode PIN lock can both be bypassed with parallel requests) and one major issue (one anonymous request uses up the shared demo minutes for the month).

---

## BLOCKING

### B-1 (blocker): the OTP lock can be bypassed with parallel verify requests, so a login code can be brute-forced

- File: `src/lib/server/auth/otp.ts:170-186` (`verifyCode`).
- Rule: architecture R2-7.2 / AC-6: "At 5, `locked_until` = now + 15 minutes ... While locked, every send and verify for the phone returns 429 `otp_locked`, even with the right code."
- Cause: the lock is checked once, before the transaction (`phoneLockedUntil` at line 170). Inside the transaction (lines 175-186) the challenge row is locked `for update` and the code is compared, but the lock is not checked again. Requests that passed line 170 before the 5th wrong code still get their code compared after the phone is locked. No per-IP or per-phone limit applies to verify, so the number of guesses per lock is limited only by how many requests the attacker can send at once.
- Reproduction (demo OTP mode, PGlite, fake clock): register an owner with phone `9876500001`, call POST /api/auth/login/start, then send 20 wrong codes and then the right code to POST /api/auth/login/verify all at once (`Promise.all`). Result: all 20 wrong codes get 400 `otp_wrong` (none get 429), and the right code gets **200 `{ role: "owner" }`** with a session cookie, although `otp_phone_state.locked_until` is already set to now + 15 min. Expected: every request after the 5th wrong code gets 429 `otp_locked`.
- Impact: in `email` mode an attacker sends one login start for the victim's phone (silent to them), then fires many thousands of parallel verify guesses within the 5-minute code life. With 4 codes per 15 minutes per phone, account takeover of any owner or staff member is a matter of request volume, not of the 5-guess lock. The same function guards signup verify and owner email-change verify.
- Suggested fix: re-check the lock inside the transaction, after a row lock that every verify for the phone takes. For example, at the start of the `sql.tx` callback, `insert into otp_phone_state (phone) values ($1) on conflict do nothing`, then `select failed_count, locked_until from otp_phone_state where phone = $1 for update`. If it is locked, return "locked" (429). Then compare the code. Add a test that sends parallel wrong codes followed by the right code and expects 429 for every request after the 5th wrong one.

### B-2 (blocker): the staff-mode PIN lock can be bypassed with parallel exit requests (4-digit PIN, full search in one burst)

- File: `src/app/api/session/staff-mode/exit/route.ts:20-30`, together with `src/lib/server/db/auth.ts:332-341` (`recordWrongPin`).
- Rule: architecture R2-7.5 / spec OQ-14 / AC-14: wrong PIN 5 times, then `pin_locked` 429 for 15 minutes.
- Cause: the route reads the PIN state (line 20), checks the lock (line 22) and compares the PIN (line 25) with no transaction and no row lock. Requests sent together all read "not locked" before any of them writes a failure.
- Reproduction: owner with PIN `4321`, a session in staff mode, then 30 parallel POST /api/session/staff-mode/exit with PINs `4300` to `4329`. Result: 29 × 400 `pin_wrong` and **one 200** (PIN `4321`); none got 429. Only 10,000 PINs exist, so one burst of 10,000 requests always finds it.
- Impact: anyone holding the device in Staff mode (a staff member) can leave Staff mode and gets the owner's full context: staff phone numbers, plan change, business delete, export.
- Suggested fix: do the lock check, the comparison and the failure count in one transaction that first runs `select pin_failed_count, pin_locked_until, pin_hash from users where business_id = $1 and id = $2 for update`. Add a parallel test like the one above.

---

## MAJOR (non-blocking by the role's BLOCKING list, but required by the "no major" rule of this review)

### M-1 (major): one anonymous request uses up the shared demo minutes (300) for the whole month; a huge `durationSec` gives 500

- Files: `src/app/api/attempts/route.ts:47` (`durationSec: z.number().nonnegative()`, no upper bound and not checked against `startedAt`/`endedAt`), `src/app/api/attempts/route.ts:97-109` (minutes go into the ledger), `src/lib/metering.ts:45`.
- Rule: spec 5.5 / AC-37 (one shared demo cap of 300 minutes a month), AC-36 (minutes_used_up). Architecture N2-1 accepts that a modified client can **under**-report minutes. It does not cover over-reporting into a pool that the public shares.
- Reproduction (no cookie, demo context): POST `/api/attempts?biz=hotel-kesar` with staff `staff-ravi`, situation `sit-early-checkin`, persona `p-emma`, one turn with `sttSource: "sarvam"` and `durationSec: 18000` gives 200 and writes a 300-minute ledger row in pool `demo`. Then POST `/api/calls/start?biz=hotel-kesar` gives **409 `minutes_used_up`**, `usage.used = 300`. Every demo business is blocked until next month, and the nightly demo reset does not clear the ledger (OQ-15). With `durationSec: 1e11` the insert overflows the `integer` column and the route returns **500** instead of 400.
- The same works inside a signed-up business: any staff member can use up the business's monthly minutes with one request.
- Suggested fix (needs a decision from the main session, because the spec gives no maximum): bound `durationSec` in zod (for example `<= (endedAt - startedAt)/1000` and a fixed maximum call length), and refuse other values with 400. Ask the user which maximum to use before changing it.

---

## NON-BLOCKING (minor)

### N-1 (minor): CSV export does not neutralise spreadsheet formulas
- File: `src/lib/csv.ts:7-10`.
- Fields that start with `=`, `+`, `-` or `@` are written as they are. In a signed-up business the owner writes every name, so the risk is low. In a demo business anyone can create a situation (POST /api/situations, demo: yes), for example titled `=HYPERLINK("http://x","click")`. Another visitor who exports the demo CSV and opens it in Excel gets a live formula.
- The spec (5.8, OQ-20) asks for plain RFC 4180, and prefixing a `'` would change the exported value. This needs a decision from the main session, not a silent change. Possible fix: prefix `'` to text fields that start with `= + - @` or a tab/CR.

### N-2 (minor): backups can live about 8 days, not "within 7 days"
- File: `src/lib/server/jobs/backup.ts:84-91`.
- A blob is deleted only when `uploadedAt < now - 7 days`. On Vercel Hobby a cron runs at any time within its hour (AS-3). If the day-7 run starts earlier in the hour than the day-0 upload, the day-0 backup survives until day 8. This conflicts with spec 5.11: "Backups holding it expire within 7 days".
- Suggested fix: delete when `uploadedAt < now - 7 days + 1 hour`, or keep the newest 7 by date.

### N-3 (minor): a malformed cookie gives 500 instead of 401
- File: `src/lib/server/auth/context.ts:283`. `decodeURIComponent` throws `URIError` on a value such as `abhyaas_session=%`. `route()` maps this to 500 `internal`. The same happens in signup complete (`readCookie` of `abhyaas_signup`).
- Fix: wrap the decode in try/catch and treat a bad value as "no cookie".

### N-4 (minor): parallel signup completions for one phone give 500 instead of 409
- File: `src/lib/server/db/businesses.ts:74-78`. The phone check is a plain `count(*)` under read committed. Two parallel completions both see 0, and the second fails on the unique index `users_active_phone` with a 23505 error, which becomes 500 instead of 409 `phone_in_use`. Data stays correct because the index holds.
- Fix: map a unique violation on `users_active_phone` to `phone_in_use`.

### N-5 (minor, uncertain impact): the push endpoint accepts any https URL
- File: `src/app/api/push/subscribe/route.ts:14`. A signed-in staff member can register an arbitrary https URL. The reminder job then POSTs to it from the server (at most once every 3 days per staff member). Push runs only on Vercel, so the impact is small.
- Possible fix: allow only the hosts of known push services, or accept the risk explicitly.

---

## Checked and found in order

- scrypt hashing (16-byte salt, 32-byte key, `timingSafeEqual`, length check); 6-digit code from `randomInt`; only hashes are stored for codes, PINs, session and signup tokens.
- Cookies: HttpOnly, SameSite=Lax, Secure on https and always on Vercel, signup cookie scoped to `/api/auth/signup`, 30-minute ticket.
- Login start in email mode gives the same body and the same writes for every number; the send happens in `after()`. Demo mode refuses unregistered numbers with 409 after the limit checks. Demo OTP mode is refused on Vercel (`signInOn()` returns false when `VERCEL` is set).
- Origin check for every non-GET route, using the `Host` header. A literal `null` Origin is refused.
- The permission rows of every `src/app/api/**/route.ts` match the R2-7.6 table. "Own" rows check `isOwnStaff`. Staff-mode consent is checked for calls/start and attempts. Removed staff lose their sessions and push subscriptions.
- Every query in `db/*.ts` is parameterised. The only interpolated identifiers are the fixed `BACKUP_TABLES` and `SERIAL_TABLES` lists. All business data queries filter by `business_id`.
- Rate limits: advisory-locked sliding window. Refused requests are not recorded. The OTP IP limit is recorded only when a code is issued.
- Cron: Bearer secret compared over SHA-256 digests with `timingSafeEqual`; an empty secret is refused. Schedules map to 02:00, 03:00 and 10:00 IST. `job_runs` claim is a single upsert statement.
- Business delete: exact name match; OTP rows, phone state, signup tickets and `biz:<id>:` hits are deleted, then the business row with its cascades; the cookie is cleared; demo businesses are refused.
- Backups: AES-256-GCM with a random 12-byte IV, tag appended and verified, 32-byte key check, `ABK1` magic. Uploads and deletes stay under `abhyaas/backups/` (with an extra prefix guard), so `abhyaas/db.json` and `abhyaas/db-final.json` are never touched. Restore refuses a non-empty database.
- Sentry: started only with a DSN; `dataCollection` is off for user info, cookies, headers, bodies, query values, DB query data and frame variables; `beforeSend` and `beforeBreadcrumb` scrub phone, email and 4-6 digit runs.
- Secrets: read only in `config.ts` and `env.ts`. The only browser-facing value is the VAPID public key. No `NEXT_PUBLIC_` secrets.
- Headers: CSP with `frame-ancestors 'none'`, `object-src 'none'`, `connect-src 'self'`, nosniff, DENY, Permissions-Policy, and HSTS on Vercel.
- Metering: `istMonth` and `nextMonthStart` are correct at the IST month boundary; flags use integer maths; the demo pool is shared; the plan is read live.
- Certificate rule (seed situations only, earliest pass per situation, latest of those as the date) and progress weeks (Monday in IST via `Asia/Kolkata`) match spec 5.7.
- The migration is additive only (new tables in a new database). Round 1's Blob file is not touched, so going back to Round 1 needs no down migration.
- CLAUDE.md: no em-dash or emoji in `src/`; `tsconfig.tsbuildinfo` is unchanged in the diff; deletion of `db.ts` and `storage/*` matches D-1; the other file-ownership deviations match D-2 to D-11 as far as sampled.
