# Abhyaas: Round 2 spec

Spec date: 9 December 2026. Deadline: everything finished and deployed by 5 PM IST, 13 December 2026 (building allowed that day).
Status: approved by the user on 9 December 2026.

## 0. Relation to the round-1 spec

- `spec-round1.md` (the round-1 spec, copied unchanged) and `spec-clarifications.md` define the current app. All current behaviour not changed by this spec stays as defined there. Where this spec differs, this spec wins.
- In this file, round-1 criteria are written "R1 AC-n". New criteria are AC-1 to AC-66.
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
- Custom: the owner enters a type name at signup. The owner voice flow (R1 Flow 1) works for every type, and its LLM prompts (extraction and personas) name the business type. The spoken `owner.prompt` stays unchanged (OQ-27).
- Wording: for every type except Hotel, round-1 UI, briefing and feedback copy that says "guest" or "hotel" says "customer" or "business" instead (Hindi: ग्राहक, बिज़नेस). Hotel keeps its round-1 wording (OQ-37).
- Pass mark is 60 for every situation in every type (score >= 60). Not owner-editable.

### 5.2 Demo businesses (no login)

- The start screen offers "Try a demo" with one demo business per type (names in OQ-6), plus "Sign up" and "Log in".
- A demo business opens the round-1 Owner and Staff start flow for that business, with no login.
- Demo businesses: no adding or removing staff, no deleting data, no plan picker. Owner voice flow is allowed.
- Every night at 3 AM IST all demo businesses are reset to the seed (staff, situations, attempts). Minute usage of demo businesses is not reset by this (OQ-15).
- The Hotel demo business contains a certified staff member with seeded passing attempts (OQ-7). The reset re-seeds them.

### 5.3 Accounts and login

- Identity is a +91 mobile number (10 digits, first digit 6 to 9). One number belongs to one business only (as owner or as staff). A number already in use gives an error and nothing is created. At signup this check runs only after the code is verified, so the error is never shown to someone who has not passed the code step (OQ-32).
- Owner signup: phone, email, privacy notice with a consent checkbox (required) → one-time code → business name, type (and type name for Custom), plan (Lite preselected), 4-digit owner PIN.
- Login: phone → code sent to the saved email (live link) or shown on screen (demo OTP mode). The email is never typed at login.
- Login never reveals whether a number has an account or an email. In `email` mode, after any valid phone is entered the screen shows one generic message: a code has been sent to the saved email if this number can log in, check spam, and staff without an email practise in Staff mode on the owner's phone. The same rate limits apply whether or not the number is registered (OQ-31).
- OTP: 6 digits, valid 5 minutes, single use, stored hashed. Per phone: the first code plus at most 3 resends in any 15 minutes. 5 wrong codes lock the phone for 15 minutes. Per IP: at most 10 code sends per hour across all phones and emails (OQ-25).
- OTP email (English, plain text): subject `Abhyaas code: {code}`; body `Your Abhyaas login code is {code}. It expires in 5 minutes. If you did not ask for it, ignore this email.` (OQ-24).
- OTP modes (`OTP_MODE`):
  - `demo`: the code is shown on the login screen. Docker always uses this.
  - `email`: the code is sent by Brevo to the saved email. The login screen tells the user to check spam. If `BREVO_API_KEY` or `OTP_EMAIL_FROM` is empty, Sign up and Log in show a "sign-in is off" message and only demo businesses work.
  - When the app runs on Vercel (`VERCEL` is set), `demo` mode is refused and sign-in is off, so the on-screen code never appears on the live link (OQ-13).
- Owner changes their email in settings by entering a code sent to the new address.
- Sessions: random token in a server-side session table, cookie `httpOnly`, `SameSite=Lax`, `Secure` on https, `Path=/`, lifetime 30 days. Logout deletes the session.

### 5.4 Staff

- The owner adds staff with name, phone, email (optional) and a role label of the type. The owner removes staff; their sessions end at once and their past attempts are kept.
- Staff with an email log in with their phone and a code sent to that email. Staff without an email can only use staff mode. At first login staff see the privacy notice and must give consent before any other screen.
- Staff mode: on the owner's logged-in device the owner taps "Staff mode"; staff pick their name and practise as themselves. The first time a staff member is picked in staff mode (and they have not given consent before), they see the privacy notice and must give consent before practising; the consent is stored for that staff member (OQ-33). Owner screens are blocked in staff mode. Leaving staff mode needs the 4-digit owner PIN; 5 wrong PINs lock it for 15 minutes (OQ-14). Logout is blocked in staff mode (AD-R2-19).
- An audit log row is written for every staff add and remove: business, acting user, action, staff id, time. It is not shown in the UI (OQ-16).

### 5.5 Plans and minutes

| Plan | Price shown | Included minutes per month |
|---|---|---|
| Lite (preselected) | ₹3,000/month | 150 |
| Starter | ₹9,000/month | 500 |
| Growth | ₹16,000/month | 1,000 |

- Each plan also shows its effective price per minute (Lite ₹20, Starter ₹18, Growth ₹16) and "extra minutes ₹24/min" (OQ-61). No payment step, and extra minutes cannot be bought this round: at 100% new calls are blocked (below).
- The owner can change plan in settings at any time; the new included minutes apply at once.
- A practice call is metered if any of its turns has `sttSource` "sarvam", `ttsSource` "sarvam" or `replySource` "llm". A metered call counts `ceil(durationSec / 60)` minutes. Keyless calls and owner situation creation count 0.
- Usage = sum over metered attempts of the business in the current calendar month in IST.
- Usage >= 80% of included minutes: owner home and dashboard show a warning.
- Usage >= 100%: starting a new practice call is refused by the server (`minutes_used_up`) and the app shows a clear message naming the next month. A call already running finishes and is saved. Calls are allowed again from the first day of the next IST month.
- Demo businesses share one cap of 300 minutes per IST month across all 7, with the same warning and block rules.

### 5.6 Phone app

- Installable web app: manifest (name "Abhyaas", icons 192 and 512 px, `display: standalone`, `start_url: /`) and a service worker.
- Android APK: a self-signed app (package id `in.abhyaas.app`) that opens `https://abhyaas-sidprak.vercel.app` full screen. The link "Install Android app" on the start screen and on owner home downloads it (from `/abhyaas.apk` on the live link, OQ-17, OQ-26). README has the same link and the iPhone "Add to Home Screen" steps. The keystore and its passwords are kept outside the repo and handed to the user. If the APK cannot be built (no Android toolchain, AS-5), the APK is deferred: the "Install Android app" link is not shown, and the installable web app covers phones (OQ-28).

### 5.7 Progress, certificates, reminders

- Progress: per staff member and situation, the best score for each IST week (Monday to Sunday) that has attempts (OQ-18). Owners see all staff; staff see only their own.
- Certificate: earned when every starter situation of the business's type has at least one attempt by that staff member with score >= 60 (any persona). Owner-made situations are not needed. The PNG shows staff name, business name, business type, date earned (IST date of the attempt that completed the set) and the situations passed, in the current UI language of whoever opens it (staff member or owner; OQ-42). The share button opens the system share sheet with the PNG where the browser can share files; otherwise it downloads the PNG. The owner can also open, share and download each staff member's certificate from that staff member's progress (OQ-30).
- Push reminders (staff signed in with their own login, installed app, after they allow notifications; AD-R2-16): a daily job at 10 AM IST sends one push to each subscribed staff member with no attempt in the last 3 days and no reminder in the last 3 days (OQ-19). The push text is in the UI language saved when the staff member allowed reminders (OQ-29). Off when VAPID keys are not set (Docker).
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
- S-5 Rate limits on the paid endpoints (STT, TTS, LLM guest reply, LLM scoring, owner extract and personas), stored in Postgres so they hold across server instances: per IP 30 speech (STT plus TTS) requests and 20 AI requests per minute; per business 120 paid requests per minute. Over the limit: HTTP 429 `rate_limited`. Exception: LLM scoring runs inside POST /api/attempts; when its limit is reached, the attempt is still saved and metered, scored with keywords (`scoringSource` "keyword"), and `rate_limited` is logged, with no 429 (OQ-34). Per IP at most 10 OTP code sends per hour (5.3).
- S-6 Every request body and query is validated with zod; invalid input gives 400 `bad_request`.
- S-7 Security headers on every response: Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` allowing the microphone for self only; `Strict-Transport-Security` on the live link.
- S-8 Secrets are read only on the server and never sent to the browser or written to logs.
- S-9 Practice audio is never stored; only transcripts and scores are.
- S-10 Privacy notice and consent at owner signup, at staff first login, and the first time a staff member is picked in staff mode; the time and notice version of each consent are stored. Notice text: design.md `consent.p1` to `consent.p5` with the changes in OQ-35.
- S-11 Owner can delete all business data (5.11). Audit log of staff added and removed (5.4).
- S-12 Backups encrypted (5.10).

## 7. Database and environment

- Hosting: Vercel Hobby (free) plan (OQ-36).
- Postgres. Live link: Neon free tier connected through the Vercel integration, in the Neon region closest to India that the free tier offers (Mumbai if offered, otherwise Singapore `aws-ap-southeast-1`), with the Vercel function region set next to it (`bom1` for Mumbai, `sin1` for Singapore) (OQ-38). Docker: a Postgres container, so `docker compose up` runs two containers (app and database) with a named volume for the database.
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
- OQ-6 Demo business names (user said "You pick names"). Proposed, not user-confirmed: Hotel Kesar, Jaipur (staff Ravi, Pooja: Front desk); Swad Restaurant, Lucknow (Arjun: Waiter, Neha: Counter staff); Sharma General Store, Kanpur (Imran: Cashier, Kavita: Floor and stock staff); Roop Salon, Bhopal (Sana: Receptionist, Rohit: Stylist/therapist); Sehat Clinic, Nagpur (Meena: Receptionist, Vikas: Pharmacy counter); Fit Zone Gym, Patna (Karan: Front desk, Priya: Trainer); Custom: Mobile Repair Centre, Agra, type name "Mobile repair" (Amit, Sunita: Staff). Confirmed by main session.
- OQ-7 Seeded certified staff member: in the Hotel demo business, in Docker and on the live link, re-seeded nightly. Decided by main session, shown to user. Which person: Pooja. Confirmed by main session.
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

Design and architecture questions. The user said: "Ask everything from product manager, he's capable enough unless there is a blocker." Each item below is decided by product manager on user's delegation.

- OQ-24 (architecture Q-R2-4) OTP email text as in 5.3. The ignore line from the architect's proposal is kept.
- OQ-25 (Q-R2-5) Per IP at most 10 OTP code sends per hour, so one person cannot use up Brevo's 300 emails a day.
- OQ-26 (design RQ-1) "Install Android app" is on the start screen and on owner home.
- OQ-27 (RQ-2) Only the LLM prompts (extraction and personas) name the business type. The spoken `owner.prompt` stays unchanged, because it names no trade and R1 AC-47 and the existing sim checks test its exact text.
- OQ-28 (Q-R2-3) APK package id `in.abhyaas.app`; it opens `https://abhyaas-sidprak.vercel.app`; the keystore and passwords stay outside the repo and are handed to the user. The builder first tries Bubblewrap with its own JDK and Android SDK download. If that fails, the APK is deferred as in 5.6, AC-39 and AC-40 are reported BLOCKED, and the "Install Android app" link is hidden.
- OQ-29 (RQ-5) Push reminder text uses the UI language saved when the staff member allowed reminders.
- OQ-30 (RQ-6) The owner also sees, shares and downloads each staff member's certificate.
- OQ-31 (RQ-7) Login shows one generic message and never reveals whether a number is registered or has an email (5.3). This also replaces the AC-13 "use staff mode" refusal.
- OQ-32 To keep OQ-31 consistent, the "number already in use" check at signup runs only after the code is verified. Remaining risk: someone with a working email can still learn whether a number is registered at signup, limited by the OTP rate limits. Accepted for this round.
- OQ-33 (architecture risk N2-2) Staff who use only Staff mode see the privacy notice and give consent the first time they are picked in staff mode.
- OQ-34 (Q-R2-1) Option (a): when the AI rate limit is reached, POST /api/attempts still saves and meters the attempt, scores it with keywords, and logs `rate_limited`, with no 429.
- OQ-35 (RQ-3) The privacy notice is approved with three changes for accuracy (designer updates hi and hinglish to match):
  - p2 en: "Practice audio is never stored. To run a call, your speech and its text may be sent to speech and AI services (Sarvam and Anthropic)."
  - p4 en: "The business owner can see each staff member's practice results, including what they said in practice, and their certificates."
  - New p6 en: "If a staff member is removed, their past practice stays with the business until the owner deletes the business."
  - Notice version stays 1, because nothing has been released with it yet.
- OQ-36 (Q-R2-6) Vercel Hobby (free) plan. Cron and duration limits are checked at build (AS-3). If Hobby allows fewer than 3 cron jobs, the jobs run from one daily route.
- OQ-37 For types other than Hotel, round-1 "guest" and "hotel" wording becomes "customer" and "business" (5.1).
- OQ-38 (Q-R2-2) Neon region closest to India on the free tier (Mumbai if offered, else Singapore `aws-ap-southeast-1`), with the Vercel function region next to the database (`bom1` or `sin1`). The main session suggested `bom1` with Singapore. It is changed because each request runs several sequential database queries, so the functions should sit next to the database.
- OQ-39 (RQ-4) Labels quoted in ACs ("Try a demo", "Sign up", "Log in", "Staff mode", "Install Android app", "Remind on WhatsApp", "Customer language", the language options and the plan texts) stay English in all three UI languages, as the round-1 badges do (R1 D-5).
- OQ-41 (design RQ-8), changed from the main session's suggestion. In `demo` OTP mode, a number that cannot log in (unregistered, or staff without email) gets no code screen. It sees one demo-only message: "This number cannot log in here. New owners: Sign up. Staff without an email: use Staff mode on the owner's phone." The message is the same for both cases, in the three UI languages. Reason: demo mode shows codes on screen, so it already reveals which numbers have accounts and lets anyone log in (N2-5; Docker only, Vercel refuses demo mode). Hiding the difference protects nothing there, and a code screen where every code fails would mislead jury testers. Email mode keeps the generic behaviour of OQ-31.
- OQ-42 (design RQ-9) A certificate is drawn in the current UI language of whoever opens it. No new value is stored.
- OQ-43 (developer plan Q-8) Accepted, with three limits:
  - `tests/copy.test.ts` reads section 3.5 from `spec-round1.md`.
  - It checks that every round-1 key is present with its round-1 text, except an explicit exclusion list in the test. Each excluded key has a comment citing the spec or design section that changes it (for now only `result.passRule`).
  - New Round 2 keys are allowed. Customer-wording variants are separate keys and never change the round-1 entries, so Hotel stays equal to round 1.
- OQ-44 (developer plan) The `src/app/layout.tsx` metadata description changes from "Voice practice for hotel front-desk staff." to exactly "Voice practice for customer-facing staff of small businesses." It names no type, so it stays true if types are cut. It is built in WP-W. The title "Abhyaas" is unchanged.
- OQ-40 Architect decisions AD-R2-1 to AD-R2-20 (architecture.md R2-0.4) are accepted. Risks N2-1 (client-reported minutes), N2-3 (removed staff data kept until the business is deleted) and N2-5 (on-screen code in Docker) are accepted for this round. N2-2 is closed by OQ-33. N2-4 (`.dockerignore` lacks `.env.local`) is unrelated and reported, not fixed.
- OQ-45 (WP-O, PM decision, not user-confirmed) The Sarvam TTS adapter keeps sending `target_language_code`; no code change before the live setup. Reason: the Sarvam docs page names the field `language_code` but does not say the old name is rejected, the round-1 adapter returned audio live with `target_language_code` (spec-clarifications.md, Sarvam live check), and no Sarvam key is available at build to reproduce a failure. Live check, in the live setup before AC-51 is marked pass: one guest TTS request each for ta-IN, te-IN, mr-IN, bn-IN, hi-IN and en-IN returns HTTP 200 with non-empty audio. If a request returns HTTP 4xx naming the language field, that request is the reproduction: the field is renamed to `language_code` (one line in `src/lib/server/providers/tts/sarvam.ts`) and the same six requests are re-run and must all pass. Any other failure is reported to the main session.
- OQ-46 (WP-O, PM decision, not user-confirmed) TTS speakers stay the current defaults (shubh, ritu, aditya, priya, tanya) for every customer language. The Sarvam docs give one speaker list per model with no per-language mapping, and all five are in the `bulbul:v3` list. Per-language speakers are not built this round, and how natural a speaker sounds in a language is not an acceptance criterion. Live check, with OQ-45: each of the five roles returns HTTP 200 with non-empty audio for ta-IN, te-IN, mr-IN and bn-IN. If a speaker is rejected, `SARVAM_TTS_SPEAKERS` in Vercel is changed to another `bulbul:v3` speaker that passes for all six codes, then the project is redeployed; no code change.
- OQ-47 (WP-O, PM decision, not user-confirmed) The Sarvam STT default stays `saarika:v2.5` (spec 2.8; it worked live, spec-clarifications.md), although the current docs list `saaras:v4` as default and do not mention it. Live check, in the live setup: one STT request each for ta-IN, te-IN, mr-IN and bn-IN, using that language's audio from the OQ-45 check, returns HTTP 200 with a non-empty transcript. If `saarika:v2.5` is rejected (HTTP 4xx), `STT_MODEL` in Vercel is set to `saaras:v4`, the project is redeployed, and the same check plus hi-IN and en-IN is re-run. If that fails or needs request changes, it is reported to the main session, which asks the user whether to fix or cut the four extra languages, because AC-51 cannot pass.
- OQ-48 (review M-1, PM decision, not user-confirmed) POST /api/attempts accepts `durationSec` only as a finite number from 0 to 300 inclusive (the round-1 call limit of 240 s, paused time excluded, plus 60 s margin). Any other value is rejected with HTTP 400, like the route's other validation failures (AD-2); no attempt and no `usage_ledger` row is written. Values are not clamped. The server does not check `durationSec` against `startedAt`/`endedAt` (both are set by the client, so the check adds no protection) or against POST /api/calls/start (it records no per-call start time, and adding one is new state not needed for this fix). Tests: `durationSec` 300 on a metered call returns 200 and meters 5 minutes; 300.001, 18000, 1e11 and -1 each return 400 with no attempt and no ledger row; after the 18000 request, POST /api/calls/start in a demo business does not return 409 `minutes_used_up`. Not covered by this decision: many valid requests can still use up the demo pool (about 60 requests of 300 s).
- OQ-49 (review N-1, PM decision, not user-confirmed) CSV export (5.8, OQ-20) prefixes a single `'` to the `staff`, `situation` and `persona` fields when the value starts with `=`, `+`, `-`, `@`, a tab or a CR. The prefix is added before RFC 4180 quoting. `score`, `pass`, `date` and `duration_sec` are never prefixed. All other values and the header are unchanged. Tests: a situation titled `=HYPERLINK("http://x","click")` is exported as `"'=HYPERLINK(""http://x"",""click"")"`; staff names `+1`, `-a`, `@a` are exported as `'+1`, `'-a`, `'@a`; a staff name `Ravi` is exported as `Ravi`.
- OQ-50 (review N-2, PM decision, not user-confirmed) The daily backup job deletes every backup blob whose upload time is more than 142 hours (5 days 22 hours) before the job's current time. Reason: a cron may run any time within its hour (AS-3), so a 7-day or 6-day cutoff can still keep a backup past 7 days; 142 hours makes the day-6 run delete it, so backups expire within 7 days of upload and 5.11 holds. This satisfies 5.10 and AC-54 ("older than 7 days are deleted") and also deletes some younger backups. Only blobs written by the backup job are deleted. Test with a fake clock: a backup uploaded at T is kept by a job at T + 142 h and deleted by a job at T + 142 h + 1 ms; a backup uploaded at 05:59 IST on day 0 is deleted by a job at 05:00 IST on day 6.
- OQ-51 (review N-5, PM decision, not user-confirmed) Risk accepted; no code change. The push subscribe endpoint keeps accepting any https endpoint URL, with its current checks unchanged. Reason: a host allow-list that misses a browser's push service would silently break reminders (5.7) before the deadline, and the impact is small: push runs only on Vercel, only a signed-in staff member can subscribe, and the server sends at most one POST every 3 days per staff member (review N-5).
- OQ-52 (review R2 follow-up to OQ-48, PM decision, not user-confirmed; the user chose "per IP, 30 minutes a day") Per-IP cap on demo minutes, so one client cannot use up the shared 300 demo minutes (5.5). Bucket `ip:<ip>:demomin` in `rate_limit_hits`, sliding window 86400 seconds, limit 30; one hit per metered minute; `<ip>` is the same client IP as the other limits (S-5). It applies only in a demo business. (1) POST /api/attempts, for an attempt with `minutes` > 0 (R2-10), after the existing validation, staff and consent checks and before scoring: in one transaction locked on the bucket, if the bucket already holds 30 or more hits in the window, the route returns HTTP 429 `rate_limited` and writes no attempt, no `usage_ledger` row and no hit; otherwise it records `minutes` hits and goes on as before. Only minutes already used are checked, so a call that takes the IP past 30 is still saved: one IP can use at most 34 minutes per 24 hours (29 + 5), and using up the pool needs at least 9 IPs. Attempts with 0 minutes are not checked or recorded. (2) POST /api/calls/start, after the existing checks including 409 `minutes_used_up`: if the bucket holds 30 or more hits in the window, HTTP 429 `rate_limited`; nothing is recorded. The app shows its existing error message (`error.generic`) with Retry; no client change. (3) A refusal logs `rate_limited` (warn) with kind `demo`. Known limits: clients behind one IP (for example a venue Wi-Fi) share the 30 minutes; a client that changes IP is not stopped. Tests: on a demo business from one IP, five 5-minute metered attempts and then a 3-minute one return 200 (28 minutes); POST /api/calls/start returns 200; a 5-minute attempt returns 200 (33 minutes); then a 1-minute metered attempt returns 429 with no attempt, no ledger row and no new hit, and POST /api/calls/start returns 429 `rate_limited`; an unmetered attempt from that IP returns 200; another IP gets 200 on both routes; a keyed (non-demo) business from that IP is not affected; 24 hours after the hits, both routes return 200 again.
- OQ-53 (user decision, 12 December 2026, for the finale) The shared demo pool (5.5, AC-37) is 1,500 minutes per IST month (was 300). Warning at 80% (1,200), block at 100% (1,500). Tests: a demo business shows `included` 1,500; warning at 1,200 and not at 1,199; POST /api/calls/start returns 409 `minutes_used_up` at 1,500 and not at 1,499.
- OQ-54 (user decision, 12 December 2026) The per-IP OTP send limit (5.3, S-5, AD-R2-24) is 60 code issues per 3600 seconds (was 10). Per-phone limits are unchanged. Tests: 60 issues from one IP in an hour are allowed and the 61st gets 429 `otp_send_limit`.
- OQ-55 (user decision, 12 December 2026) When POST /api/calls/start answers 429 `rate_limited` (only the demo cap of OQ-52 gives that code there), S5 shows a clear message instead of `error.generic`: `practice.demoLimitTrial` when trial accounts are on (OQ-56), else `practice.demoLimit`. English: "The free demo minutes for this network are used up for today. Open a Trial account from Log in to keep practising." and "The free demo minutes for this network are used up for today. Please try again tomorrow." Retry stays. Tests: the copy keys exist in hi, hinglish and en; the S5 start outcome for a 429 `rate_limited` is the demo-limit outcome.
- OQ-56 (user decision, 12 December 2026, for the finale) Trial accounts: one tap gives a mentor their own signed-in business with no minutes cap.
  - Switch: env var `TRIAL_MODE`; only the value `on` enables it (off by default, off in Docker). GET /api/config adds `auth.trial` (boolean).
  - A5 Log in, phone phase: when `auth.trial` is true, a "Trial account" button at the top right. Tapping it shows the shipped business types (same labels as sign-up); tapping a type calls POST /api/trial/start `{ type }` and on success opens O1 Owner home.
  - POST /api/trial/start (no session needed). Body `{ type }` (a shipped type). 400 `bad_request` for an invalid body; 404 `not_found` when trial is off; per-IP limit bucket `ip:<ip>:trial`, 60 per 3600 seconds, over it 429 `rate_limited` (only successful creations are counted). In one transaction it creates: a business named "Trial " plus the English type label (Custom: custom type name "Trial business"), plan Growth, `is_trial` true; an owner with a random 10-digit phone starting with 6 that no active user has, email `trial-<random hex>@trial.abhyaas.invalid`, Staff mode PIN 1234; the owner's consent row (current notice version); the type's starter pack; two staff, "Asha" and "Ravi", with the type's first role and a consent row each; and an owner session (cookie as after sign-up). Response `{ business, user }`.
  - Schema: migration 0002 adds `businesses.is_trial boolean not null default false`. The business object (GET /api/me) adds `isTrial`.
  - No minutes cap: POST /api/calls/start never returns 409 `minutes_used_up` for a trial business. Minutes are still metered and shown. The per-IP demo cap (OQ-52) applies only to demo businesses. The per-minute rate limits (S-5) still apply.
  - Blocked in a trial business: POST /api/business/delete, POST /api/owner/email/start and POST /api/owner/email/verify return 403 `trial_blocked`. O6 Settings hides email change and delete for a trial business.
  - O1 Owner home shows a banner in a trial business: "Trial account. Staff mode PIN: 1234."
  - Trial businesses are not deleted automatically. Known limit: a random trial phone could match a real person's number, who would then get `phone_in_use` at sign-up (chance about 1 in 400 million per trial).
  - Tests: with `TRIAL_MODE` off the route gives 404 and config `auth.trial` false; with it on, a type gives 200, a session cookie, a business with `isTrial` true, plan growth, the starter pack and 2 consented staff; GET /api/me works with the cookie; calls/start in the trial business returns 200 when its usage is over 1,000; delete and email start return 403 `trial_blocked`; the 61st creation from one IP in an hour gives 429.
- OQ-57 (user decision, 12 December 2026, for the finale) UI polish. Copy keys and spec-locked behaviour are kept unless named here.
  - `BigButton` gets a secondary look: white background, slate-900 border and text. Primary stays as in 3.1.
  - A1 Start: when `auth.trial` is true (OQ-56), the language row also holds a "Trial account" button at the top right, styled like the A5 one; it opens A5 Log in already in the trial phase (`/login?trial=1`, whose "Peeche" then goes back to A1). "Sign up" and "Log in" use the secondary look, so the demo businesses stand out. The mode badge stays (3.1, D-23).
  - S4: tapping a situation scrolls the guest heading into view (smooth, or instant with reduced motion).
  - S5 briefing: the mic indicator never wraps or shrinks; the status text wraps beside it. The `common.micOn` button on S5 and S7 uses the secondary look (AC-84 keeps it a separate tap).
  - O1 Owner home: the Staff, dashboard, progress and settings links show as full-width bordered rows with a chevron. They stay links.
  - `voice.noHindi` reads as information, not an error. English: "This phone has no Hindi voice, so an English voice speaks instead."
  - Tests: the copy keys still exist in hi, hinglish and en; checked by screenshots on a phone-size browser.
- OQ-58 (user decision, 13 December 2026, for the finale) Redesign of the home, demo, staff, practice and result screens (two sessions in parallel; the owner-side screens are OQ-59). Routes, copy keys, behaviour, 48 px tap targets, `data-testid`, `data-voice-state` and `aria-pressed` do not change unless named here.
  - Look: primary teal-700 (hover teal-800), text slate-900, secondary text slate-600, page background slate-50. A card is `rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`. Title `text-2xl font-bold`, section heading `text-lg font-semibold`, spacing `gap-4`. This replaces the slate-900 primary of 3.1.
  - Shared components (`BigButton`, `PageShell`, `NavLink`, `SituationCard`, `PersonaCard`, `LanguageSwitch`, `Banner`, the call and result components) and `globals.css` take this look with their props unchanged. `BigButton` gets a `large` option: a taller, full-width teal button for the one main action of a screen.
  - A1 Start (changes OQ-57): the page shows the app name, the one-line tagline (`app.tagline`) and the language switch, then a large **Try a demo** button (`start.demoTitle`), then **Log in** and **Sign up** as smaller secondary buttons. The business list and the "Trial account" button are not on this first view.
  - A1 Start, demo view (`/?demo=1`, reached by Try a demo): the demo business list (`start.demoSub` above it) and, below it, the "Trial account" button when `auth.trial` is true (OQ-56, OQ-57). A back link returns to `/`. D1 "Peeche" returns to `/?demo=1`.
  - Signed-in redirects of A1 (DD-1) and the `/?deleted=1` banner work on both views.
  - Manifest `theme_color` becomes teal-700 `#0f766e` (was white), so the installed app and the Android status bar match the new look. `background_color` stays white. The icons do not change.
  - Tests: the sim specs that tap a business card on `/` first tap Try a demo; copy keys still exist in hi, hinglish and en; checked by screenshots on a phone-size browser.
- OQ-59 (user decision, 13 December 2026, for the finale) Redesign of the owner-side screens (two sessions in parallel; this entry covers the owner session only). Routes, copy keys, behaviour, 48 px tap targets and `data-voice-state` values do not change.
  - Look: primary teal-700 (hover teal-800), text slate-900, secondary text slate-600, page background slate-50. A card is `rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`. Title `text-2xl font-bold`, section heading `text-lg font-semibold`, spacing `gap-4`. This replaces the slate-900 primary of 3.1 on the screens below.
  - Screens: O1 to O6 (`/owner`, `/owner/new`, `/owner/staff`, `/owner/dashboard`, `/owner/settings`), A5 Log in, A2 Sign up, A3 Code entry, A7 Consent, P1 Progress and the certificate.
  - Shared components (`BigButton`, `PageShell`, `NavLink`) are restyled by the other session; these screens use them with their current props.
  - New copy, if any, goes in a marked block at the end of `src/lib/copy.ts`.
  - Tests: unchanged behaviour tests keep passing; checked by screenshots on a phone-size browser.
- OQ-60 (prices superseded by OQ-61; user decision, 13 December 2026, for the finale: "let the product management use its business acumen to figure out what the better prices for the plans are"; the numbers are a product-manager recommendation, not confirmed by the user) New plan prices. Reason: the old table gave 10 rupees per minute on every plan, so a bigger plan had no benefit, and "8/min above plan" was cheaper than the plan itself.
  - Prices: Lite ₹1,500/month for 150 minutes (₹10/min), Starter ₹4,500/month for 500 minutes (₹9/min), Growth ₹8,000/month for 1,000 minutes (₹8/min). Extra minutes ₹12/min on every plan, dearer than any plan's rate, so the plan that covers the month is the cheaper choice (Starter beats Lite plus extra minutes above 400 minutes a month; Growth beats Starter plus extra minutes above about 792). No struck-through or "was" prices.
  - Included minutes, plan keys, the Lite default, the 80% warning, the 100% block and all metering logic do not change. Extra minutes are shown, not sold: there is no payment step and no top-up pack this round (the metering rule forbids bought minutes).
  - Plan texts stay fixed English in all UI languages (design.md R2-3, OQ-39, AC-33): "₹1,500/month, 150 minutes per month (₹10/min), extra minutes ₹12/min", and the same pattern for Starter (₹4,500, 500, ₹9) and Growth (₹8,000, 1,000, ₹8).
  - Assumption to confirm: our cost per metered minute (Sarvam speech plus Anthropic) is about ₹2 to ₹6. It was not measured. Every plan stays above it while the cost is under ₹8 per minute. The owner should measure about 20 real calls to confirm.
  - Tests: the plan texts of the three plans in all three UI languages (AC-33).
- OQ-61 (user decision, 13 December 2026: "increase the plan prices by 100%") Plan prices doubled from OQ-60. Lite ₹3,000/month for 150 minutes (₹20/min), Starter ₹9,000/month for 500 minutes (₹18/min), Growth ₹16,000/month for 1,000 minutes (₹16/min). Extra minutes double too, to ₹24/min, so they stay dearer than every plan's rate (OQ-60 reason). The break-even points do not change (Starter beats Lite plus extra minutes above 400 minutes a month; Growth beats Starter plus extra minutes above about 792). Included minutes, plan keys, the Lite default, metering and the fixed-English plan text rule (OQ-39) do not change. The new plan texts are "₹3,000/month, 150 minutes per month (₹20/min), extra minutes ₹24/min", "₹9,000/month, 500 minutes per month (₹18/min), extra minutes ₹24/min" and "₹16,000/month, 1,000 minutes per month (₹16/min), extra minutes ₹24/min". Known: the new rates are an owner choice, not validated with customers; the unmeasured cost per metered minute (OQ-60, about ₹2 to ₹6) now leaves a wider margin. Tests: the plan texts in all three UI languages (AC-33).
- OQ-62 (user request, 13 December 2026: "make sure that it's working well on iPhone") iPhone voice fixes. Reason: iPhone Safari records only audio/mp4 and plays audio only after a tap. (1) The turn recorder also tries `audio/mp4`, sent as `turn.m4a`; `POST /api/stt` and the STT adapters accept `audio/mp4` besides webm and ogg. (2) `unlockAudio()` runs on the Start tap on the briefing screen: it plays a silent clip on one shared audio element, which every premium reply then reuses, and speaks an empty utterance to unlock browser speech. Known: not run on a real iPhone (no Safari engine on the build machine); voice input in a Home Screen web app on iPhone is believed unreliable, so the README tells testers to use a Safari tab; whether Sarvam accepts the mp4 bytes is unchecked. Any failure keeps the browser transcript and browser speech as before.
- OQ-63 (user decision, 13 December 2026, option two: the LLM also judges the outcome; reason: a Hard-guest call that ended with the guest still unhelped scored 100 and passed, because only the four actions counted) Outcome scoring. (1) The scoring prompt now also sends the guest's replies in order, and the LLM returns `guest_resolved` (true only if the guest's own last replies show a solution accepted or satisfaction). (2) When the outcome is judged, the four actions are worth 50 points in total and a solved guest problem 50; the banned-phrase penalty (15 each) and the pass mark (60) do not change. All actions with an unsolved guest therefore score 50 and do not pass. Without a judgement the old formula (actions worth 100) is used. (3) With keyword scoring (LLM inactive, failed, or the client fallback), `guest_resolved` is taken from how the call ended: `guest_closed` is solved, any other end reason is not. (4) The scorecard shows an outcome line (solved 50 of 50, or not solved 0 of 50). Feedback names "the guest's problem was not solved" as the miss when every action was done and nothing else was missed, with a generic better line; the WhatsApp summary does the same. Known: the 50/50 split is my choice, not confirmed by the user; the LLM judgement has not been checked on real calls; ending a call before the guest agrees now always costs the 50 outcome points under keyword scoring. Tests: score vectors, feedback text.
  OQ-63 amendment (user decision, 13 December 2026: "Go with the cap at 59"; replaces points (2) and (4) wording of OQ-63 above): the 50/50 split was dropped because it let a call that skipped two of four actions pass when the guest agreed (sim SIM-3). The score stays the action score of 4.11 (actions worth 100, 15 off per banned phrase). When `guest_resolved` is false (or the keyword stand-in says the call did not end with `guest_closed`), the score is capped at 59, so the call cannot pass. Solved or not judged leaves the score unchanged. The scorecard outcome line reads "The guest's problem was not solved, so the score stops at 59" or "The guest's problem was solved". Sim expectations SIM-1 to SIM-5 keep their old values.
- OQ-65 (user request, 13 December 2026, mentor item 1: rude or dismissive calls must not pass) Attitude scoring. Repro: Mr. Sharma (Hard), staff says "Abhi room nahi milega, wait karo. Mera kaam nahi hai.", then "Sir, kal ka cricket match dekha aapne?", then a good line with all four items; before this entry it scored 100 and passed. (1) The scoring prompt asks the LLM to list `attitude` lines: rude, dismissive, curt, refusing, blaming, or chat unrelated to the guest's problem; each needs evidence copied from the turn or it is ignored. (2) A keyword list of rude phrases (Roman and Devanagari, for example "mera kaam nahi hai", "wait karo" without "please", "chup raho", "calm down", "not my job") runs for every business type in `src/lib/detection/rude.ts`; it is the keyword-path check and is also added to the LLM result when the LLM misses a line. Off-topic chat is judged by the LLM only. (3) Each attitude line costs 15 like a banned phrase, and any attitude line also caps the score at 59, so a call with a rude line cannot pass (the same cap as an unsolved guest, OQ-63). (4) The coach quotes the first 10 words of the line ("you said '...', which sounds rude, dismissive or off the point") and gives a generic polite line; the scorecard lists the line under "Never say" with -15; the WhatsApp summary names it. A banned phrase still comes first as the biggest miss. Known: the phrase list is mine and not exhaustive; "wait karo" without "please" is always treated as rude; the LLM judgement has not been checked on live calls. Tests: tests/attitude.test.ts (the repro on the keyword and LLM paths, a polite call that still passes).
- OQ-66 (user request, 13 December 2026, mentor items 2 and 4: cold start breaks "Try a demo", demo minute cap at the venue) (1) Cold start: a server process start no longer pays for a locked migrate and seed transaction when the database is already up to date: `ensureSchema` first reads `schema_migrations` with one plain query and returns if every migration is recorded; `seedDemoIfMissing` first reads the demo business ids and returns if all shipped demos exist (same behaviour otherwise). This replaces "skip migrate and seed on Vercel": it keeps new deploys safe because a missing migration still runs. (2) The start screen's demo list waits up to 25 s (was 10 s) and retries once before showing "Data load nahi hua". (3) Keep-warm: `.github/workflows/keepalive.yml` calls /api/health every 5 minutes (health reads the database, so Neon stays awake); GitHub may delay a run. It is a stop-gap for 13 December and should be deleted after. Turning off Neon auto-suspend is a Neon console setting the owner must change. Vercel Hobby crons run at most once a day, so Vercel Cron cannot do this. (4) Demo cap: the per-network cap of OQ-52 reads the environment variable `DEMO_IP_MINUTES` (default 30, valid 1 to 100000); set it on Vercel for the venue day. The overall demo pool (OQ-53) is unchanged. Known: the 20 s first load was seen once and not reproduced locally; measured after about 6 minutes idle: 2.0 s first request against 0.4 to 0.6 s warm. Tests: demoIpMinutes parsing.
- OQ-70 (user request, 13 December 2026, mentor feedback) Nine-language hint on the home screen: one line under the tagline on the start screen lists the nine customer languages (Tamil, Telugu, Marathi, Bengali, Kannada, Punjabi, Gujarati, Malayalam, Odia) in the three interface languages. It is text only; the language is still chosen on the briefing screen.
- OQ-71 (user request, 13 December 2026, mentor feedback) English line under a customer-language guest line: with a customer language chosen, the LLM guest reply also returns `reply_english`, and the call screen shows it in a smaller line under the guest bubble. It is shown on screen only: not spoken, not stored with the attempt, not used for scoring. Scripted and fallback lines have no translation. Staff-to-customer translation (the worker typing or hearing the other direction) is not built. Not live-checked with Sarvam or the LLM at the time of writing.
- OQ-72 (user request, 13 December 2026) Speech order: with Sarvam active, calls already use the Sarvam transcript of each staff turn first and the browser text only when Sarvam fails, and guest and coach lines are spoken by Sarvam first with the browser voice as the fallback (spec 2.4, OQ-67). No change was made. The owner voice flow and command listening still use the browser recogniser first when the browser has one; making Sarvam first there is not done.
- OQ-73 (user request, 13 December 2026, mentor feedback "what if the worker does not know the customer's language") In-call fallback: while a customer language is chosen, the call screen shows a "Don't know this language? Continue in English" link. Tapping it clears the customer language for the rest of the call: the guest's next replies follow the staff member's language (the persona's default if they are silent), speech recognition uses the interface language code, and the result screen and saved attempt have no customer language (the coach feedback is in the interface language). Lines already spoken stay on screen. Not built: detecting that the worker does not know the language, or a choice of language to switch to. Not tried live with the LLM.
- OQ-74 (user request, 13 December 2026, screenshot of the "Keyed mode / LLM: anthropic, STT: sarvam, TTS: sarvam" lines at the top right) The mode badge (spec 3.1, D-23: "Demo mode" or "Keyed mode" and the provider line) is not shown in any build. The component and the `/api/config` fields stay; only the rendering is off (`SHOW_BADGE` in `ModeBadge.tsx`).
- OQ-69 (user decision, 13 December 2026) Neon free plan: scale-to-zero cannot be turned off there, so `.github/workflows/keepalive.yml` becomes a long-running loop (manual start; pings `/api/health` every 4 minutes for just under 6 hours, then starts itself again until 14 December 00:00 UTC; the 5-minute schedule stays as a backup). Delete the file after the rounds. Pack review fixes (product-manager review): restaurant `thoda_chalega` also matches "bilkul/totally/perfectly safe" and "chalta hai"; retail sit-exchange adds the fact that the customer has the gift bill and tags; salon sit-allergy-worry adds a banned `skip_patch_test` and the ammonia-free suggested line says the patch test is still done; salon sit-double-booked suggests looking at another time tomorrow, not "any time".
- OQ-67 (user request, 13 December 2026, mentor item 3) Browser speech recognition is optional when Sarvam STT is active. When /api/config shows premium STT active and the browser can record audio (MediaRecorder and getUserMedia), `missingVoiceSupport()` no longer reports "stt", and `createRecognizer` uses a recorder-based stand-in for SpeechRecognition (`src/lib/voice/recorderRecognition.ts`) when there is no browser recogniser, or when the browser raises `service-not-allowed` (iPhone Safari with Siri and Dictation off) instead of showing the microphone error. In calls (push-to-talk) it reports speech start and end from a microphone level detector and gives a "…" placeholder text; the call's own recording, sent to POST /api/stt at turn end, replaces the text as before (audio/mp4 on iPhone). In the owner flow and the command listening screens it cuts each stretch of speech at 900 ms of quiet, sends it to POST /api/stt and returns the transcript as a final result. One shared microphone stream (`src/lib/voice/mic.ts`) is used so iPhone Safari does not mute a first stream. Known: captions during a call turn show "…" until the reply (no live words); if STT fails in this mode the turn text stays "…"; spoken commands in a call ("call khatam") need the browser recogniser, so use the buttons; tried by hand on a real iPhone on 13 December 2026 (user report: works). Tests: tests/recorderRecognition.test.ts (no SpeechRecognition: support check, call turns, segments, service-not-allowed switch).
- OQ-68 (user request, 13 December 2026, mentor item 5) Form of address by persona gender. Repro: Sehat Clinic, Meena, "Doctor ke liye lamba wait", Mrs. Kulkarni: the suggested lines said "Sir, aapse pehle do log hain...". The packs write every suggested line, miss and praise as for a male customer ("Sir", "sir", "साहब"). For a persona whose gender is female these words are switched to "Madam", "madam" and "मैडम" when the result is shown (scorecard, coach feedback, WhatsApp summary) and before scoring on the server (the keyword feedback stored with the attempt); for a male persona nothing changes. The LLM scoring prompt also tells the model the guest's gender so its better line uses Sir or Madam. Applies to every pack and language, including the custom pack, through `src/lib/address.ts`. Known: only the three words above are switched; other gendered words in Hindi lines (verb endings) are not changed. Tests: tests/address.test.ts (every pack: no "Sir" for a female persona, male personas unchanged).
  Item 6 note (same day, mentor item 6, speech-to-text language): keyword scoring already matches English said in Devanagari for the hotel situation (checked: "सॉरी सर, योर रूम विल बी रेडी बाय टू पीएम ..." matches all four actions), and the LLM path judges meaning. Sarvam language auto-detection was NOT switched on: it could not be checked against the provider docs from the build machine, and a wrong value would break live speech.
- OQ-64 (user request, 13 December 2026: "Add Kannada ... all the most used Indian languages ... Add whatever you can using Sarvam") More customer languages. Added to the four of spec 5.9 (Tamil, Telugu, Marathi, Bengali): Kannada (kn), Punjabi (pa), Gujarati (gu), Malayalam (ml) and Odia (od), with Sarvam codes kn-IN, pa-IN, gu-IN, ml-IN, od-IN. They work exactly like the four: same S5 "Customer language" select, same rule that they need Sarvam STT, Sarvam TTS and the LLM all active, feedback in that language. Not added: Urdu and Bhojpuri, because Sarvam support for them is not confirmed (they would need a provider that does support them). Known: not live-checked with Sarvam (the docs host is blocked from the build machine); the Odia code `od-IN` and the shared speaker set per role (bulbul:v3) are from general knowledge; the guest and scoring quality in these languages has not been judged by a speaker of each. Tests: the customer-language tests run for all nine.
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
- AC-6 OTP tests with a fake clock: a code is rejected after 5 minutes and after one use; the 5th send for one phone within 15 minutes is refused; the 11th send from one IP within one hour is refused; after 5 wrong codes even the right code is refused for 15 minutes; the database holds no plain code.
- AC-7 In `email` mode a code is sent only to the saved email via Brevo; the code is not in any API response or log line; the login screen shows the "check spam" note; the login request accepts no email field; the email has exactly the subject and body in 5.3.
- AC-8 In `email` mode with `BREVO_API_KEY` or `OTP_EMAIL_FROM` empty, and on Vercel with `OTP_MODE=demo`, Sign up and Log in show the "sign-in is off" message and demo businesses still work.
- AC-9 The session cookie has `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=2592000`, and `Secure` on https. After logout the old cookie gets 401.
- AC-10 Owner email change saves the new email only after the right code sent to the new address is entered.
- AC-11 Signup or adding staff with a phone already used by any user shows an error and creates nothing. At signup the error appears only after the right code is entered.
- AC-12 Owner adds staff (name, phone, optional email, role of the type) and removes staff. After removal the staff member's next request gets 401, their attempts still show on the dashboard, and one audit row exists for each add and each remove.
- AC-13 A staff member with email logs in by phone and code, sees the privacy notice, and cannot open any other screen until consent is given. In `email` mode, login with an unregistered number, with a staff number that has no email, and with a registered number with email all show the same generic message from 5.3 and give the same HTTP status and response body; only the registered number with email gets a code.
- AC-14 In staff mode, an attempt by the chosen staff member is saved with their staff id; owner routes and logout return 403; leaving needs the right PIN; 5 wrong PINs lock it for 15 minutes. A staff member picked for the first time without earlier consent sees the privacy notice and cannot start practice until consent is given; a consent row is then stored for that staff member.
- AC-15 Integration test with businesses A and B: with A's session, every route that takes an id returns 404 for B's ids, and every list route returns only A's rows.
- AC-16 Every owner-only route returns 403 for a staff session; every signed-in route returns 401 with no session.
- AC-17 For every route with a body or query, a test sends one invalid input and gets 400 `bad_request`.
- AC-18 GET / returns the headers in S-7; on the live link it also returns `Strict-Transport-Security`.
- AC-19 Rate-limit tests with a fake clock: the 31st speech request and the 21st AI request from one IP in 60 seconds, and the 121st paid request for one business in 60 seconds, get 429 `rate_limited`. A POST /api/attempts over the AI limit returns 200, saves and meters the attempt with `scoringSource` "keyword", and logs `rate_limited`.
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
- AC-30 Unit test: the owner voice flow LLM prompts (extraction and personas) contain the business type name for each type, including a Custom type name. The spoken `owner.prompt` is unchanged (R1 AC-47).
- AC-31 Scoring tests: R1 AC-34 vectors give 100 pass, 75 pass, 85 pass, 70 pass, 0 fail; 59 fails and 60 passes; feedback says 60 is needed to pass in all three languages.
- AC-32 Calling the nightly reset job restores every demo business to the seed (staff, situations, attempts, including the seeded certified member) and leaves demo minute usage unchanged.

Step 3: plans and minutes
- AC-33 The plan picker shows Lite (preselected), Starter and Growth with the prices, included minutes, effective price per minute and "extra minutes ₹24/min" text of 5.5 and OQ-61, and has no payment step. A plan change in settings changes included minutes at once.
- AC-34 Metering unit tests: a call with any Sarvam or LLM turn is metered; 61 seconds counts 2 minutes and 60 seconds counts 1; keyless calls and owner situation creation count 0; an attempt saved by the server at 18:29:59 UTC on 31 December counts in December and one saved at 18:30:00 UTC counts in January (AD-R2-9).
- AC-35 The owner warning shows at 80% of included minutes and not at 79%.
- AC-36 At 100%, starting a new call is refused by the server with HTTP 409 `minutes_used_up` (AD-R2-10) and the app shows the message; a call started before reaching 100% finishes and is saved; in the next IST month calls start again.
- AC-37 Metered calls in any demo business add to one shared 300-minute monthly total, and the 5.5 warning and block rules apply to it.

Step 4: phone app
- AC-38 Chrome DevTools shows the manifest with no installability errors and an active service worker; on Android Chrome the app installs and opens standalone.
- AC-39 The APK (package id `in.abhyaas.app`) installs on an Android phone and opens `https://abhyaas-sidprak.vercel.app` full screen; a practice call completes with the mic. No keystore or keystore password is in the repo. If the APK is deferred (OQ-28), this criterion is reported BLOCKED, not PASS.
- AC-40 The "Install Android app" link on the start screen and on owner home downloads the APK; README has the link and the iPhone Add to Home Screen steps. If the APK is deferred, the link is on neither screen and README still has the iPhone steps.

Step 5: progress, reminders, certificates
- AC-41 The progress screen shows, per staff member and situation, the best score per IST week; values equal those computed from the database. A staff session asking for another staff member's progress gets 403.
- AC-42 Certificate rule tests: earned when every starter situation has a passing attempt by that staff member (any persona); not earned if one is missing; owner-made situations do not affect it.
- AC-43 The certificate PNG shows staff name, business name, type, date earned and situations passed in the interface language. The share button calls the share sheet with the PNG when `navigator.canShare({ files })` is true, and otherwise downloads the PNG. The owner can open the same certificate from that staff member's progress.
- AC-44 In demo setup and on the live link, the seeded staff member in the Hotel demo business has a certificate available.
- AC-45 Reminder job tests with a fake clock: one push goes to each subscribed staff member with no attempt and no reminder in the last 3 days, and none to others; the push text is in the UI language saved at subscription. With VAPID keys empty, no reminder option is shown.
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

Added by product manager decisions (OQ-24 to OQ-40)
- AC-63 Unit test: for every type except Hotel, the staff screen copy, briefings and feedback shown for that type contain none of "guest", "Guest", "hotel", "Hotel", "मेहमान", "गेस्ट", "होटल"; Hotel copy equals its round-1 text. The page metadata description is exactly "Voice practice for customer-facing staff of small businesses." (OQ-44).
- AC-64 The privacy notice shows p1 to p6 with the OQ-35 text in English, and the same points in Hindi and Hinglish.
- AC-66 In `demo` OTP mode, login with an unregistered number and with a staff number that has no email both show the OQ-41 message and no code. A registered number with email gets the on-screen code. A certificate opened by an owner whose UI language is Hindi is drawn in Hindi.
- AC-65 The live link's Vercel functions run in the region set in OQ-38, next to the Neon database region (checked in the Vercel and Neon project settings).
