# Abhyaas: Round 2 spec

Spec date: 9 December 2026. Deadline: everything finished and deployed by 5 PM IST, 13 December 2026 (building allowed that day).
Status: approved by the user on 9 December 2026.

## 0. Relation to the round-1 spec

- `spec-round1.md` (the round-1 spec, copied unchanged) and `spec-clarifications.md` define the current app. All current behaviour not changed by this spec stays as defined there. Where this spec differs, this spec wins.
- In this file, round-1 criteria are written "R1 AC-n". New criteria are AC-1 to AC-62.
- Round-1 items replaced by this spec: non-goals "Login, accounts, passwords or roles", "Multiple hotels", "Retail store staff", "Adding, editing or deleting staff members", "Analytics beyond the attempt records"; D-9 pass mark (80 becomes 60); D-25, D-26 and D-43 storage (replaced by Postgres); D-39 "No login, no cookies" (the demo path keeps URL query state; signed-in use adds a session cookie). Criteria replaced: R1 AC-1 (start screen, see AC-3), R1 AC-3 (`storage` value), R1 AC-5, R1 AC-6, R1 AC-34, R1 AC-37, R1 AC-48, R1 AC-49, R1 AC-50, R1 AC-51. R1 AC-10 now applies to the Hotel demo business. R1 AC-52 stays, with the sim runs entering through the Hotel demo business.

## 1. Problem statement

Abhyaas trains only hotel front-desk staff today, for one hotel, with no accounts. Owners of other small businesses (shops, restaurants and others) have the same problem: new staff learn by facing real customers. They cannot use Abhyaas today because the app has no situations for their trade, no way to add their own business or staff, and stores all data in one JSON file. Round 2 makes Abhyaas a multi-business product: owners sign up with a phone number and a one-time code, pick their business type, add staff, and get ready-made practice situations for that type, with minute limits per plan, progress tracking, certificates and a phone app.

## 2. Target users

- Owners and managers of small Indian businesses: hotels, restaurants and cafes, retail shops, salons and spas, clinic and pharmacy front desks, gyms, and other trades (Custom).
- Their customer-facing staff (roles per type in 5.1), on budget Android phones, speaking Hindi, Hinglish or English.
- Hackathon jury, who try each business type through demo businesses without signing up.

## 3. Scope

Build steps, in build order. If time runs short, cut from the end (step 8 first). Inside step 2, cut Gym & fitness first, then Clinic & pharmacy, then Salon & spa. Hotel, Restaurant/cafe, Retail/shop and Custom always ship.

1. Database, login with OTP, security, privacy notice and consent.
2. Business types, starter packs, demo businesses, pass mark 60.
3. Plans and minute enforcement.
4. Phone app (PWA and Android APK).
5. Progress, reminders, certificates.
6. Dashboard improvements and CSV export.
7. Customer languages Tamil, Telugu, Marathi, Bengali.
8. Analytics, error monitoring, backups.

## 4. Non-goals

- Payments of any kind (Razorpay is out). Overage price is shown only.
- The optional ₹25,000 setup fee.
- Real SMS OTP (long-term plan, not this round).
- A UI to recover a lost email; the operator fixes it by hand.
- Editing or deleting situations; editing staff details (remove and re-add instead).
- Real phone calls and a WhatsApp bot.
- Play Store listing; a native iPhone app.
- UI in Tamil, Telugu, Marathi or Bengali.
- Migrating the current Vercel Blob data.
- Storing practice audio.
- Offline use.
- Non-+91 phone numbers.
- Pilot targets from the deck (measured after the event, not acceptance criteria).

## 5. Behaviour

### 5.1 Business types, roles and starter packs

| Type | Role labels | Starter situations (scripted one first) |
|---|---|---|
| Hotel | Front desk | The existing 7 seed situations; `sit-early-checkin` is the scripted one |
| Restaurant/cafe | Waiter, Counter staff | Long wait (scripted), Wrong order, Cold food, Bill dispute, No table, Allergy question |
| Retail/shop | Cashier, Floor and stock staff | Price mismatch (scripted), Return without bill, Out of stock, Card payment fails, Exchange, Discount request |
| Salon & spa | Receptionist, Stylist/therapist | Late arrival lost slot (scripted), Unhappy with haircut, Price higher than quoted, Double-booked appointment, Allergic reaction worry, Walk-in when fully booked |
| Clinic & pharmacy | Receptionist, Pharmacy counter | Long wait for doctor (scripted), Medicine out of stock, Prescription missing, Bill or insurance question, Report not ready, Urgent patient wants to skip queue |
| Gym & fitness | Front desk, Trainer | Membership cancellation or refund (scripted), Equipment broken, Crowded at peak time, Freeze membership request, Trainer no-show, Pushy upsell complaint |
| Custom (owner names the type) | Staff | Angry customer (scripted), Refund, Long wait, Wrong item, Price question, Complaint |

- Roles are labels only. Every staff member sees all situations of their business.
- Scripted situation: full round-1 script set (R1 4.6, 4.7), personas Easy, Medium, Hard, one in each of Hindi, Hinglish and English (R1 D-3), works with no keys.
- Other starter situations: 3 personas (Easy, Medium, Hard) with openings and no script; they need the LLM, as the 6 non-scripted hotel situations do today.
- Agents write all new starter content to the same level of detail as spec-clarifications.md 11.3 (titles, facts, briefing, 1 to 6 actions, 0 to 5 banned phrases, keyword lists, suggested lines, praise and miss lines, in hi, hinglish, hinglishDeva and en). The user reviews it if time allows.
- Clinic & pharmacy content gives no medical advice: no medicine name, dose or diagnosis; each situation has a required action that refers the customer to the doctor or pharmacist, and its better lines do the same.
- A new business gets its own copy of its type's starter situations at signup.
- Custom: the owner enters a type name at signup. The owner voice flow (R1 Flow 1) works for every type, and its prompts name the business type.
- Pass mark is 60 for every situation in every type (score >= 60). Not owner-editable.

### 5.2 Demo businesses (no login)

- The start screen offers "Try a demo" with one demo business per type (names in OQ-6), plus "Sign up" and "Log in".
- A demo business opens the round-1 Owner and Staff start flow for that business, with no login.
- Demo businesses: no adding or removing staff, no deleting data, no plan picker. Owner voice flow is allowed.
- Every night at 3 AM IST all demo businesses are reset to the seed (staff, situations, attempts). Minute usage of demo businesses is not reset by this (OQ-15).
- The Hotel demo business contains a certified staff member with seeded passing attempts (OQ-7). The reset re-seeds them.

### 5.3 Accounts and login

- Identity is a +91 mobile number (10 digits, first digit 6 to 9). One number belongs to one business only (as owner or as staff). A number already in use gives an error and nothing is created.
- Owner signup: phone, email, privacy notice with a consent checkbox (required) → one-time code → business name, type (and type name for Custom), plan (Lite preselected), 4-digit owner PIN.
- Login: phone → code sent to the saved email (live link) or shown on screen (demo OTP mode). The email is never typed at login.
- OTP: 6 digits, valid 5 minutes, single use, stored hashed. Per phone: the first code plus at most 3 resends in any 15 minutes. 5 wrong codes lock the phone for 15 minutes.
- OTP modes (`OTP_MODE`):
  - `demo`: the code is shown on the login screen. Docker always uses this.
  - `email`: the code is sent by Brevo to the saved email. The login screen tells the user to check spam. If `BREVO_API_KEY` or `OTP_EMAIL_FROM` is empty, Sign up and Log in show a "sign-in is off" message and only demo businesses work.
  - When the app runs on Vercel (`VERCEL` is set), `demo` mode is refused and sign-in is off, so the on-screen code never appears on the live link (OQ-13).
- Owner changes their email in settings by entering a code sent to the new address.
- Sessions: random token in a server-side session table, cookie `httpOnly`, `SameSite=Lax`, `Secure` on https, `Path=/`, lifetime 30 days. Logout deletes the session.

### 5.4 Staff

- The owner adds staff with name, phone, email (optional) and a role label of the type. The owner removes staff; their sessions end at once and their past attempts are kept.
- Staff with an email log in with their phone and a code sent to that email. Staff without an email can only use staff mode. At first login staff see the privacy notice and must give consent before any other screen.
- Staff mode: on the owner's logged-in device the owner taps "Staff mode"; staff pick their name and practise as themselves. Owner screens are blocked in staff mode. Leaving staff mode needs the 4-digit owner PIN; 5 wrong PINs lock it for 15 minutes (OQ-14).
- An audit log row is written for every staff add and remove: business, acting user, action, staff id, time. It is not shown in the UI (OQ-16).

### 5.5 Plans and minutes

| Plan | Price shown | Included minutes per month |
|---|---|---|
| Lite (preselected) | ₹1,500/month | 150 |
| Starter | ₹5,000/month | 500 |
| Growth | ₹10,000/month | 1,000 |

- Each plan also shows "₹8/min above plan". No payment step.
- The owner can change plan in settings at any time; the new included minutes apply at once.
- A practice call is metered if any of its turns has `sttSource` "sarvam", `ttsSource` "sarvam" or `replySource` "llm". A metered call counts `ceil(durationSec / 60)` minutes. Keyless calls and owner situation creation count 0.
- Usage = sum over metered attempts of the business in the current calendar month in IST.
- Usage >= 80% of included minutes: owner home and dashboard show a warning.
- Usage >= 100%: starting a new practice call is refused by the server (`minutes_used_up`) and the app shows a clear message naming the next month. A call already running finishes and is saved. Calls are allowed again from the first day of the next IST month.
- Demo businesses share one cap of 300 minutes per IST month across all 7, with the same warning and block rules.

### 5.6 Phone app

- Installable web app: manifest (name "Abhyaas", icons 192 and 512 px, `display: standalone`, `start_url: /`) and a service worker.
- Android APK: a self-signed app that opens the live link full screen. Home screen link "Install Android app" downloads it (from `/abhyaas.apk` on the live link, OQ-17). README has the same link and the iPhone "Add to Home Screen" steps.

### 5.7 Progress, certificates, reminders

- Progress: per staff member and situation, the best score for each IST week (Monday to Sunday) that has attempts (OQ-18). Owners see all staff; staff see only their own.
- Certificate: earned when every starter situation of the business's type has at least one attempt by that staff member with score >= 60 (any persona). Owner-made situations are not needed. The PNG shows staff name, business name, business type, date earned (IST date of the attempt that completed the set) and the situations passed, in the staff member's interface language. The share button opens the system share sheet with the PNG where the browser can share files; otherwise it downloads the PNG.
- Push reminders (staff, installed app, after they allow notifications): a daily job at 10 AM IST sends one push to each subscribed staff member with no attempt in the last 3 days and no reminder in the last 3 days (OQ-19). Off when VAPID keys are not set (Docker).
- "Remind on WhatsApp": on the owner dashboard, per staff member, opens `https://wa.me/91<phone>?text=<URL-encoded message>`. The message has the staff name and the app link; copy is written by the designer in Hindi, Hinglish and English.

### 5.8 Dashboard and export (owner only)

- Filters: staff, situation, date range.
- Shows minutes used this IST month against included minutes, and each staff member's last practice date.
- CSV export for a date range, this business only. Header exactly `staff,situation,persona,score,pass,date,duration_sec`. Situation is the English title, pass is `true` or `false`, date is ISO 8601 with `+05:30`, UTF-8, RFC 4180 quoting (OQ-20).

### 5.9 Customer languages

- The briefing screen has "Customer language": Default, Tamil, Telugu, Marathi, Bengali. The four extra options appear only when Sarvam STT, Sarvam TTS and the LLM are all active (they need generated lines; scripts exist only in Hindi, Hinglish and English).
- With an extra language chosen, the customer speaks it, staff speech is transcribed in it by Sarvam, and the coach speaks the feedback in it. The rest of the scorecard stays in the interface language. The attempt stores the customer language.

### 5.10 Analytics, monitoring, backups

- Vercel Web Analytics on the live link, page views only. Off in Docker.
- Sentry free tier, only when `SENTRY_DSN` is set. Events are scrubbed of phone numbers, emails, OTP codes, PINs and transcript text.
- Backups: Neon's built-in restore, plus a daily job that exports the database, encrypts it with AES-256-GCM using `BACKUP_ENCRYPTION_KEY`, and uploads it to Vercel Blob with the most restrictive access mode available. Backups older than 7 days are deleted. No backups in Docker.

### 5.11 Data deletion

- The owner deletes the business in settings by typing the exact business name. This removes the business, its staff, situations, attempts, sessions, push subscriptions, audit log rows and the owner account. Backups holding it expire within 7 days. Not available for demo businesses.

## 6. Security requirements

- S-1 OTP rules as in 5.3. Codes and PINs stored only as hashes.
- S-2 Session cookie as in 5.3. Removed staff and deleted businesses lose their sessions at once.
- S-3 Every database query for business data is scoped to the business of the session (or of the chosen demo business on the demo path). An id from another business gives 404.
- S-4 Role checks on the server: owner-only actions return 403 for staff and in staff mode; signed-in routes return 401 without a session.
- S-5 Rate limits on the paid endpoints (STT, TTS, LLM guest reply, LLM scoring, owner extract and personas), stored in Postgres so they hold across server instances: per IP 30 speech (STT plus TTS) requests and 20 AI requests per minute; per business 120 paid requests per minute. Over the limit: HTTP 429 `rate_limited`.
- S-6 Every request body and query is validated with zod; invalid input gives 400 `bad_request`.
- S-7 Security headers on every response: Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` allowing the microphone for self only; `Strict-Transport-Security` on the live link.
- S-8 Secrets are read only on the server and never sent to the browser or written to logs.
- S-9 Practice audio is never stored; only transcripts and scores are.
- S-10 Privacy notice and consent at owner signup and staff first login; the time and notice version of each consent are stored.
- S-11 Owner can delete all business data (5.11). Audit log of staff added and removed (5.4).
- S-12 Backups encrypted (5.10).

## 7. Database and environment

- Postgres. Live link: Neon free tier connected through the Vercel integration. Docker: a Postgres container, so `docker compose up` runs two containers (app and database) with a named volume for the database.
- The database starts fresh from the seed (7 demo businesses). The app no longer reads or writes the Vercel Blob file `abhyaas/db.json`; that file is kept as a backup and not deleted.
- All variables are optional for Docker; `docker compose up` with no .env runs the whole app with no outside accounts.

| Variable | Default | Purpose |
|---|---|---|
| DATABASE_URL | set by docker-compose.yml to the Postgres container | Postgres connection; on Vercel set by the Neon integration (name checked at build) |
| OTP_MODE | demo | `demo` or `email` (5.3); docker-compose.yml fixes `demo` |
| BREVO_API_KEY | empty | Brevo email sending for OTP |
| OTP_EMAIL_FROM | empty | Verified Brevo single sender (the user's Gmail address) |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY | empty | Web push; push off when empty |
| CRON_SECRET | empty | Protects the daily jobs (reminders, demo reset, backup) |
| BACKUP_ENCRYPTION_KEY | empty | Backup encryption; backups off when empty |
| SENTRY_DSN | empty | Error monitoring; off when empty |
| BLOB_READ_WRITE_TOKEN | empty | Now used only for backups |

Round-1 provider variables are unchanged (Sarvam and Anthropic Claude on the live link). `STORAGE` is no longer used for app data. .env.example lists every variable above with empty values.

## 8. Assumptions

- AS-1 Round-1 assumptions AS-1 to AS-5 still hold.
- AS-2 Brevo's free tier allows 300 emails per day and a Gmail address can be verified as a single sender; some codes may land in spam. To be checked at build.
- AS-3 Vercel cron jobs on the project's plan can run the three daily jobs (3 AM IST reset, 10 AM IST reminders, daily backup); on the Hobby plan a job may run at any time within its hour. Plan limits to be checked at build. AC timings allow for this.
- AS-4 Sarvam STT and TTS support Tamil, Telugu, Marathi and Bengali (codes ta-IN, te-IN, mr-IN, bn-IN). To be checked against Sarvam docs at build.
- AS-5 Building the APK needs an Android build toolchain. If the build environment has none, the APK part is reported BLOCKED to the main session.
- AS-6 Keyword scoring does not work for the four extra customer languages; those calls rely on LLM scoring, and the keyword fallback may score them low.
- AS-7 Answers passed on by the main session are the user's decisions as stated in the CHECK rounds; the main session's decisions in section 9 were shown to the user.

## 9. Open questions

Items the user answered "you decide" or "not sure", and decisions made by the main session or the spec writer. Each has a value the build uses.

- OQ-1 Database: Postgres; Neon free tier on the live link via the Vercel integration; Postgres container in Docker. Decided by main session, shown to user (user confirmed).
- OQ-2 OTP: provider adapter; on-screen demo code in Docker; email OTP on the live link. Decided by main session, shown to user (user confirmed; user chose email, option c).
- OQ-3 Email provider: Brevo free tier, user's Gmail as verified single sender, "check spam" note; Resend dropped. Decided by main session, shown to user (user chose 1b).
- OQ-4 Business types and roles: Hotel, Restaurant/cafe, Retail/shop, Custom. Decided by main session, shown to user (user confirmed).
- OQ-5 Extra types Salon & spa, Clinic & pharmacy, Gym & fitness with their roles and 6 topics each, and the scripted one per type. Decided by main session, shown to user.
- OQ-6 Demo business names (user said "You pick names"). Proposed, not user-confirmed: Hotel Kesar, Jaipur (staff Ravi, Pooja: Front desk); Swad Restaurant, Lucknow (Arjun: Waiter, Neha: Counter staff); Sharma General Store, Kanpur (Imran: Cashier, Kavita: Floor and stock staff); Roop Salon, Bhopal (Sana: Receptionist, Rohit: Stylist/therapist); Sehat Clinic, Nagpur (Meena: Receptionist, Vikas: Pharmacy counter); Fit Zone Gym, Patna (Karan: Front desk, Priya: Trainer); Custom: Mobile Repair Centre, Agra, type name "Mobile repair" (Amit, Sunita: Staff).
- OQ-7 Seeded certified staff member: in the Hotel demo business, in Docker and on the live link, re-seeded nightly. Decided by main session, shown to user. Which person: Pooja. Proposed, not user-confirmed.
- OQ-8 Saved email only; owner email change by code to the new address; lost email fixed by the operator. Decided by main session, shown to user.
- OQ-9 Staff email entered by the owner when adding staff; staff without email use staff mode only. Decided by main session, shown to user.
- OQ-10 Cut order Gym, then Clinic, then Salon. Decided by main session, shown to user.
- OQ-11 Clinic content gives no medical advice and refers to doctor or pharmacist. Decided by main session, shown to user.
- OQ-12 Custom scripted situation is "Angry customer"; Custom role label is "Staff". Proposed, not user-confirmed.
- OQ-13 On Vercel, `OTP_MODE=demo` is refused and sign-in is off. Proposed, not user-confirmed.
- OQ-14 5 wrong owner PINs lock staff-mode exit for 15 minutes. Proposed, not user-confirmed.
- OQ-15 Demo minute usage survives the nightly reset (otherwise the 300-minute cap resets daily). Proposed, not user-confirmed.
- OQ-16 Audit log is stored only, not shown in the UI; it is deleted with the business. Proposed, not user-confirmed.
- OQ-17 APK served from `/abhyaas.apk` on the live link. Proposed, not user-confirmed.
- OQ-18 Weekly trend uses the best score per IST week. Proposed, not user-confirmed.
- OQ-19 After the 3-day gap, a reminder repeats at most once every 3 days. Proposed, not user-confirmed.
- OQ-20 CSV column format in 5.8. Proposed, not user-confirmed.
- OQ-21 Privacy notice and consent are built in step 1 with login (round-1 default 12(h)), not in step 8 as the build-order list says. Proposed, not user-confirmed.
- OQ-22 "3 resends per 15 minutes" read as the first code plus 3 resends. Proposed, not user-confirmed.
- OQ-23 Extra customer languages need the LLM as well as Sarvam (5.9). Proposed, not user-confirmed.

## 10. Success measures

- All acceptance criteria below pass and the live link is deployed by 5 PM IST, 13 December 2026.
- Jury demo path per business type works on the live link (AC-60).
- The deck's pilot targets are measured after the event and are not acceptance criteria.

## 11. Acceptance criteria

"Demo setup": fresh clone, no .env, `docker compose up --build`, desktop Chrome at http://localhost:3000 with the mic allowed. "Live setup": the Vercel live link with Neon, `OTP_MODE=email`, Brevo, Sarvam and Claude set. Unit and integration tests run with `npm test`.

Step 1: database, login, security, consent
- AC-1 In demo setup two containers (app, Postgres) start without errors; GET / returns 200; GET /api/health returns `"status":"ok"` and `"db":"ok"`; /api/config reports storage `postgres` and OTP mode `demo`.
- AC-2 After first start the database holds the 7 demo businesses of OQ-6 with their staff and starter situations. An attempt saved before `docker compose down` (without `-v`) is still there after `docker compose up`.
- AC-3 The start screen shows "Try a demo" with the 7 demo businesses, and "Sign up" and "Log in". Choosing a demo business shows the round-1 Owner and Staff start screen for it, with no login.
- AC-4 Signup refuses a phone that is not 10 digits starting 6 to 9 and keeps Continue disabled until the consent box is ticked. A completed signup (phone, email, consent, code, business name, type, plan, PIN) opens owner home of the new business listing its type's starter situations.
- AC-5 In `demo` OTP mode the login screen shows the 6-digit code and entering it logs in.
- AC-6 OTP tests with a fake clock: a code is rejected after 5 minutes and after one use; the 5th send for one phone within 15 minutes is refused; after 5 wrong codes even the right code is refused for 15 minutes; the database holds no plain code.
- AC-7 In `email` mode a code is sent only to the saved email via Brevo; the code is not in any API response or log line; the login screen shows the "check spam" note; the login request accepts no email field.
- AC-8 In `email` mode with `BREVO_API_KEY` or `OTP_EMAIL_FROM` empty, and on Vercel with `OTP_MODE=demo`, Sign up and Log in show the "sign-in is off" message and demo businesses still work.
- AC-9 The session cookie has `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=2592000`, and `Secure` on https. After logout the old cookie gets 401.
- AC-10 Owner email change saves the new email only after the right code sent to the new address is entered.
- AC-11 Signup or adding staff with a phone already used by any user shows an error and creates nothing.
- AC-12 Owner adds staff (name, phone, optional email, role of the type) and removes staff. After removal the staff member's next request gets 401, their attempts still show on the dashboard, and one audit row exists for each add and each remove.
- AC-13 A staff member with email logs in by phone and code, sees the privacy notice, and cannot open any other screen until consent is given. Login for a staff member without email is refused with a message to use staff mode.
- AC-14 In staff mode, an attempt by the chosen staff member is saved with their staff id; owner routes return 403; leaving needs the right PIN; 5 wrong PINs lock it for 15 minutes.
- AC-15 Integration test with businesses A and B: with A's session, every route that takes an id returns 404 for B's ids, and every list route returns only A's rows.
- AC-16 Every owner-only route returns 403 for a staff session; every signed-in route returns 401 with no session.
- AC-17 For every route with a body or query, a test sends one invalid input and gets 400 `bad_request`.
- AC-18 GET / returns the headers in S-7; on the live link it also returns `Strict-Transport-Security`.
- AC-19 Rate-limit tests with a fake clock: the 31st speech request and the 21st AI request from one IP in 60 seconds, and the 121st paid request for one business in 60 seconds, get 429 `rate_limited`.
- AC-20 R1 AC-4 passes with every new secret variable in section 7 also set to `test-secret-123`.
- AC-21 No database table or column holds audio, and POST /api/stt writes no audio to disk or database (code check and test).
- AC-22 After the owner types the exact business name and confirms delete, the database holds 0 rows of that business in every table, the session is invalid, and the phone can sign up again. Demo businesses show no delete option and the API returns 403.

Step 2: business types and packs
- AC-23 Signup offers exactly the 7 types of 5.1 (fewer only if cut per section 3); Custom requires a type name.
- AC-24 A new business gets its type's starter situations: 7 for Hotel, 6 for each other type, each with Easy, Medium and Hard personas.
- AC-25 Unit tests for every scripted situation: every script line has fewer than 25 words; with all actions said and no banned phrase, Easy, Medium and Hard give exactly 1, 2 and 3 pushbacks before the acceptance line.
- AC-26 In demo setup, a full keyless call with each persona of each type's scripted situation reaches the scorecard and saves an attempt (sim tests, AC-61).
- AC-27 With no LLM, persona cards of non-scripted starter situations show "key not set" and are disabled; with the LLM active, a call on one of them completes.
- AC-28 Every starter situation has 1 to 6 actions, 0 to 5 banned phrases, and text in hi, hinglish, hinglishDeva and en; the R1 AC-33 word check passes over all of it.
- AC-29 Every Clinic & pharmacy situation has a required action that refers the customer to the doctor or pharmacist, and none of its actions, banned phrases, suggested lines or script lines names a medicine, dose or diagnosis (review checklist).
- AC-30 Unit test: the owner voice flow prompts contain the business type name for each type, including a Custom type name.
- AC-31 Scoring tests: R1 AC-34 vectors give 100 pass, 75 pass, 85 pass, 70 pass, 0 fail; 59 fails and 60 passes; feedback says 60 is needed to pass in all three languages.
- AC-32 Calling the nightly reset job restores every demo business to the seed (staff, situations, attempts, including the seeded certified member) and leaves demo minute usage unchanged.

Step 3: plans and minutes
- AC-33 The plan picker shows Lite (preselected), Starter and Growth with the prices, included minutes and "₹8/min above plan" text of 5.5, and has no payment step. A plan change in settings changes included minutes at once.
- AC-34 Metering unit tests: a call with any Sarvam or LLM turn is metered; 61 seconds counts 2 minutes and 60 seconds counts 1; keyless calls and owner situation creation count 0; an attempt at 18:29:59 UTC on 31 December counts in December and one at 18:30:00 UTC counts in January.
- AC-35 The owner warning shows at 80% of included minutes and not at 79%.
- AC-36 At 100%, starting a new call is refused by the server with `minutes_used_up` and the app shows the message; a call started before reaching 100% finishes and is saved; in the next IST month calls start again.
- AC-37 Metered calls in any demo business add to one shared 300-minute monthly total, and the 5.5 warning and block rules apply to it.

Step 4: phone app
- AC-38 Chrome DevTools shows the manifest with no installability errors and an active service worker; on Android Chrome the app installs and opens standalone.
- AC-39 The APK installs on an Android phone and opens the live link start screen full screen; a practice call completes with the mic.
- AC-40 The home screen "Install Android app" link downloads the APK; README has the link and the iPhone Add to Home Screen steps.

Step 5: progress, reminders, certificates
- AC-41 The progress screen shows, per staff member and situation, the best score per IST week; values equal those computed from the database. A staff session asking for another staff member's progress gets 403.
- AC-42 Certificate rule tests: earned when every starter situation has a passing attempt by that staff member (any persona); not earned if one is missing; owner-made situations do not affect it.
- AC-43 The certificate PNG shows staff name, business name, type, date earned and situations passed in the interface language. The share button calls the share sheet with the PNG when `navigator.canShare({ files })` is true, and otherwise downloads the PNG.
- AC-44 In demo setup and on the live link, the seeded staff member in the Hotel demo business has a certificate available.
- AC-45 Reminder job tests with a fake clock: one push goes to each subscribed staff member with no attempt and no reminder in the last 3 days, and none to others. With VAPID keys empty, no reminder option is shown.
- AC-46 The dashboard "Remind on WhatsApp" button opens `https://wa.me/91<phone>?text=` followed by a URL-encoded message containing the staff name and app link.

Step 6: dashboard and export
- AC-47 Dashboard filters by staff, situation and date range; values equal those computed from the database for the filter.
- AC-48 Dashboard shows minutes used this IST month against included minutes, and each staff member's last practice date.
- AC-49 CSV export for a date range has the exact header of 5.8 and one row per attempt of this business in the range; a staff session gets 403.

Step 7: customer languages
- AC-50 With Sarvam STT, Sarvam TTS and the LLM active, the briefing shows Default, Tamil, Telugu, Marathi and Bengali; with any of them inactive (and in demo setup) it shows no extra languages.
- AC-51 With Tamil chosen, guest TTS and STT requests use ta-IN, the coach feedback is spoken in Tamil, other scorecard text is in the interface language, and the attempt stores the customer language; same for te-IN, mr-IN and bn-IN.

Step 8: analytics, monitoring, backups
- AC-52 The live link loads Vercel Web Analytics with page views only; demo setup does not load it.
- AC-53 With `SENTRY_DSN` set, a test server error reaches Sentry; a scrub unit test shows no phone, email, code, PIN or transcript text in events; with it empty Sentry is not initialised.
- AC-54 The backup job uploads an AES-256-GCM encrypted export, deletes backups older than 7 days, and a restore test into an empty database gives the same row counts. With the key or token empty no backup runs. README describes Neon restore.

Release
- AC-55 `npm test` passes, including tests for every AC marked as a test above.
- AC-56 No file under `src/` or README.md contains an em-dash or an emoji.
- AC-57 All round-1 criteria not replaced in section 0 still pass.
- AC-58 .env.example lists every variable in section 7 with empty values; no file in the repo contains a real key.
- AC-59 The Vercel Blob files `abhyaas/db.json` and `abhyaas/db-final.json` still exist after the Round 2 deploy.
- AC-60 Jury path on the live link, for each shipped type: open its demo business, complete a keyed call on its scripted situation and on one other starter situation, each ending on the scorecard.
- AC-61 `npm run test:sim` passes: R1 SIM-1 to SIM-5 through the Hotel demo business, plus one run per persona of every other shipped type's scripted situation.
- AC-62 In demo setup, sign up as a new owner with the on-screen code, add a staff member, complete a keyless call in staff mode, and see it on the dashboard.
