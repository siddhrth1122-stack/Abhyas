# Abhyaas: jury pitch material (Round 2)

Abhyaas is a voice practice app for front-line staff at Indian small businesses. A staff member talks to an AI customer in Hindi, Hinglish or English, on a cheap Android phone. The customer pushes back, interrupts and complains like a real customer, and a coach then scores the call and speaks the feedback. The owner can create new situations by speaking them.

Rules used here: every market figure comes from a source that was actually fetched, with its URL and the fetch date. Product facts come from this repo (`spec.md`, `architecture.md`). Where no source was found, this file says so instead of giving a number.

---

## 1. Problem and market opportunity (25%)

### Who the users are

- **Owners and managers** of small Indian businesses: hotels, restaurants and cafes, retail shops, salons and spas, clinic and pharmacy front desks, gyms, and other trades (spec section 2).
- **Their customer-facing staff:** front desk, waiters, counter staff, cashiers, receptionists and so on (spec 5.1). They use budget Android phones and speak Hindi, Hinglish or English (spec section 2).

### The pain point today

New staff learn by facing real customers (spec section 1). The first angry guest, wrong order or price dispute is handled live, in front of a paying customer. Mistakes cost the business that customer and its reputation. The owner has no record of who can handle which situation.

### How training is done today, and its cost

- Training is on the job: a new person watches a senior one and then deals with customers directly (spec section 1).
- The other options are classroom sessions and training videos. Neither lets the staff member speak and be answered back in their own language.
- **Cost:** I found no fetched source with a per-employee training cost or an attrition rate for Indian retail or hospitality staff. Search results pointed to industry articles, but their sites could not be fetched from this session. So no cost or attrition figure is given here. If the team has one with a source, add it here.

### Market size (fetched figures)

| Figure | Value | Source (fetched 12 Dec 2026) |
|---|---|---|
| Enterprises registered on the Udyam Registration Portal plus the Udyam Assist Platform | 10,39,84,427 (about 10.4 crore), of which 10,33,48,839 are micro (about 99.4%) | Ministry of MSME, Udyam factsheet, "Facts Dated:- 12/12/2026 10:30:26 AM": https://udyamregistration.gov.in/Udyam_Verify.aspx |
| Employment reported by those registrations | 46,01,63,343 (about 46 crore) | same page |
| MSME employment and GDP share | "With more than 38.9 crore people employed, MSMEs are the second-largest source of employment after agriculture"; about 31.1% of GDP (January 2026 data) | PIB factsheet "From Enterprise to Empowerment: The MSME Story", 26 June 2026: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc2026626903401.pdf |
| Active internet users in India, 2024 | 886 million (urban 397 million, rural 488 million) | IAMAI and Kantar, "Internet in India 2024": https://www.iamai.in/sites/default/files/research/Kantar_%20IAMAI%20report_2024_.pdf |
| Users who accessed the internet in Indian languages | 870 million, 98% of internet users; 57% of urban users prefer Indian-language content | same report |
| Voice users (voice commands to use the internet) | 140 million, 15% of internet users; 55% of voice users are rural | same report |

How to read these:

- Udyam counts all sectors, including manufacturing. No fetched source splits them into hotels, restaurants, shops, salons, clinics and gyms, so the share that has customer-facing staff is not stated.
- The registration counts and the employment counts are self-reported by enterprises on a government portal.
- The internet figures show that Indian-language and voice use is already mainstream. They do not measure demand for training apps.

---

## 2. Competitive edge and adoption potential (25%)

### What staff can use today

| Option | What it does | Gap for an Indian small business |
|---|---|---|
| On-the-job learning | Watch a senior, then face real customers | Mistakes happen with real customers; no record of skill |
| Classroom or trainer visits | Group sessions, role-play with a trainer | Staff must leave the floor; costs a trainer's time; no practice afterwards |
| Training videos | Watch and listen | No speaking practice; staff are never answered back |
| ChatGPT or Gemini voice mode used for role-play | The owner prompts a general assistant to play a customer. ChatGPT Plus is ₹1,999 a month and ChatGPT Go ₹399 in India; Google AI Pro is ₹1,950 and AI Plus ₹399, and Gemini Live is in the free Gemini app (sources 4 to 7) | The owner must write the prompt and the situations, no per-staff score record, no certificate or reminders, one login per person, and nothing keeps the owner's own situations |
| AI role-play coaching tools for sales teams (Yoodli, Second Nature, Hyperbound) | Voice role-play with AI scoring for company sales teams. Yoodli's individual plan is from $8 a month on annual billing; Second Nature does not publish prices (a third-party estimate is $30 to $40 per user per month); Hyperbound publishes a free tier and no paid price (sources 8 to 10) | Built for sales teams at larger companies, in English, quoted per seat; not set for a shop, salon or clinic, and not for Hindi or Hinglish customers |
| Classroom or trainer visits (see above) | A trainer role-plays with the group | No price was found; the cost is the trainer's time and staff off the floor |

Why not ChatGPT voice? Because Abhyaas gives the owner their own situations, a score record per staff member, customers who speak Indian languages, and a shared cheap phone with nothing to set up. Prices above are as reported by the cited pages (several dated December 2025) and should be rechecked before they are quoted.

### Why voice wins

- Front-line work is spoken. The skill being trained is talking to a customer, so the practice is talking to a customer.
- Staff do not need to read or type. The whole call runs by voice: "shuru karo" starts it, the customer talks back, and retry and next work by voice (spec-round1 section 2).
- The IAMAI figures above show 140 million Indians already use voice to operate their phones, and 98% of internet users use Indian languages.

### Our edge (what is built)

- **Languages:** the interface and the customer speak Hindi, Hinglish or English. With Sarvam and the LLM active, the customer can also speak Tamil, Telugu, Marathi, Bengali, Kannada, Punjabi, Gujarati, Malayalam or Odia, and the coach gives feedback in that language (spec 5.9, OQ-64). Urdu and Bhojpuri are not yet supported.
- **Scores that cannot be gamed by saying the right words:** the score covers the four required actions, rude, dismissive or off-topic lines cost points and are quoted by the coach, and a call that leaves the customer unhelped cannot pass (spec OQ-63, OQ-65).
- **Voice-first:** live captions, a customer who interrupts and pushes back, spoken coach feedback (spec-round1 section 2, D-2).
- **The owner creates situations by voice:** the owner describes a situation out loud, the app turns it into a practice situation with customer personas, and the owner confirms with "Haan" (spec-round1 Flow 1, D-20).
- **Ready for each trade:** starter packs for hotel, restaurant or cafe, retail shop, salon and spa, clinic and pharmacy, gym, and custom types, with roles named per trade (spec 5.1). Demo businesses let anyone try each trade with no sign-up (spec 5.2).
- **Runs on a cheap phone:** an installable web app (spec 5.6). An Android app (APK) that opens it full screen can be installed from the start screen. Without paid keys it still works in the browser, using the browser's own speech (keyless mode).
- **Owner tools:** a progress view per staff member, a certificate once every starter situation is passed at 60 or more, push reminders, a "Remind on WhatsApp" link and CSV export (spec 5.7, 5.8).
- **Small-business pricing** (spec 5.5; shown only, no payment step this round):

| Plan | Price shown | Included practice minutes per month | Effective price per minute |
|---|---|---|---|
| Lite | ₹3,000/month | 150 | ₹20 |
| Starter | ₹9,000/month | 500 | ₹18 |
| Growth | ₹16,000/month | 1,000 | ₹16 |

Extra minutes cost ₹24/min on every plan, more than any plan's per-minute rate, so the plan that covers your month is always the cheaper choice (Starter beats Lite plus extra minutes above 400 minutes a month; Growth beats Starter plus extra minutes above about 792). For a 4-staff business practising 3 times a week, about 52 calls of 3 to 5 minutes a month, that is Starter at about ₹173 a call. Cost to us per call minute: from Sarvam list prices alone (speech-to-text ₹30 an hour, Bulbul v3 voice ₹30 per 10,000 characters, source 11) and about 400 spoken characters a minute (my estimate), about ₹1.5 a minute; the LLM cost per minute is not yet measured or priced here. The earlier "about ₹2 to ₹6" was an assumption; this is a list-price calculation, not a measurement from billing. At these prices every plan keeps a wide margin over it. Extra minutes are shown, not sold, this round: at 100% new calls stop until the next IST month or a plan change. Calls that use only the browser's speech are not metered.

### Focus: seven trades, one product

Launch order: hotels first (the deepest pack, the pilot demo and the one tested the most), then salons and clinics (owner-run, high customer contact), then restaurants, retail and gyms. The packs share one situation format (a customer problem, required actions, banned phrases, personas), so a new trade is content work, not new code. That is shown by six non-hotel packs and the custom type built on the same format (spec 5.1).

### The moat

- The situations library grows with each owner's own situations, created by voice, in their own trade and language.
- Per-staff score history and certificates give the owner a record that classroom training does not.
- The voice pipeline is tuned for Hinglish and Indian-language customers, with fallbacks so a call never just stops (section 4).

### Adoption potential

- No setup: an owner signs up with phone and email OTP, picks a trade, and gets a starter pack at once (spec 5.1, 5.3).
- Staff can practise on the owner's phone in Staff mode, or on their own phone with their own login (spec 5.4).
- WhatsApp reminders fit how owners already reach staff (spec 5.7).

---

## 3. Technical depth and relevance (25%)

Short summary of `architecture.md` Part R2:

- **App:** Next.js (App Router) and TypeScript in strict mode, with zod on every request body and every LLM output. Hosted on Vercel; also runs with `docker compose up` (Postgres 17 plus the app).
- **Data:** Postgres (Neon on the live link), with no ORM. Every query is scoped to the signed-in business, and route-level permission tests cover every API route (`tests/routeMatrix.test.ts`).
- **Voice pipeline:** speech-to-text from the browser, Sarvam, ElevenLabs, OpenAI or Wispr. The customer's reply comes from a script or from an LLM (OpenAI or Anthropic). Text-to-speech comes from the browser, Sarvam or ElevenLabs. Each provider call times out at 8 seconds and falls back to the keyless path for that turn (R1 D-21).
- **Scoring:** LLM scoring (actions, banned phrases, attitude and whether the customer's problem was solved) with a keyword fallback that also catches rude phrases; the same keyword module also runs on the phone if the save request fails (R1 D-33).
- **Accounts:** phone plus email OTP; roles of owner, Staff mode and staff; per-staff consent before practice (R2-7).
- **Metering:** minutes are metered per call from the provider sources used, counted per IST month, warned at 80% and blocked at 100%. Demo businesses share 1,500 minutes a month (warning at 1,200), with a per-IP cap of 30 demo minutes a day, raised by the `DEMO_IP_MINUTES` variable for a shared venue network (R2-10, spec OQ-52, OQ-53, OQ-66).
- **Operations:** daily encrypted backups, Sentry with personal data scrubbed, Vercel Web Analytics (page views only), a health endpoint and structured logs (R2-14, R2-19).
- **Measured turn time:** in one live keyed call on 13 December 2026 (Sarvam speech and voice, Anthropic customer), the customer's audio started 7.0, 7.5 and 7.0 seconds after the staff turn ended (from the production logs; this includes speech-to-text, the reply, and the voice). The reply text alone is not logged separately yet.
- **Tests:** 862 automated tests (Vitest, on an in-process Postgres), plus 30 simulated user tests in a headless browser.

---

## 4. Risks and challenges (25%)

Each row is drawn from what is built.

| Risk | What could go wrong | How it is handled (built) |
|---|---|---|
| Provider cost | Paid speech and LLM calls cost money per minute | Every call that uses a paid provider is metered in minutes per IST month; warning at 80%, new calls refused at 100% (409 `minutes_used_up`), and calls already running still finish and save (spec 5.5, AC-36) |
| Demo abuse | Anonymous requests use up the shared 1,500 demo minutes | Call length is capped at 300 s per attempt (OQ-48), and each IP is capped at 30 demo minutes per 24 hours (OQ-52) |
| Request abuse | Scripts flood the paid endpoints | Postgres-backed rate limits across server instances: per IP 30 speech and 20 AI requests a minute, 120 paid requests a minute per business, and 60 OTP sends an hour per IP (spec S-5, OQ-54). Phones lock for 15 minutes after 5 wrong codes |
| Provider outage | Sarvam, ElevenLabs, OpenAI or Anthropic is slow or down | 8-second timeout, then the browser's speech or the scripted customer for that turn; `provider_fallback` is logged (R1 D-21) |
| AI scoring errors | The LLM gives a wrong or invalid score | LLM output is validated with zod; when it fails, keyword scoring is used. Keyword matching has known limits, for example it does not handle negation (R1 D-29) |
| Privacy and consent | Staff voices and data are mishandled | No audio is recorded or stored; staff give consent before practice; Sentry events are scrubbed of phones, emails, codes, PINs and transcripts; owners can delete their business and all its data (spec 5.10, 5.11) |
| Data loss | The database is lost or corrupted | Neon's own restore, plus a daily backup encrypted with AES-256-GCM and kept for about 6 days (spec 5.10, OQ-50); a restore script is in `scripts/` |
| Will owners pay? | Owners may not pay ₹3,000 to ₹16,000 a month | Not yet tested: no payment step exists and there are no paying users. Plan: test two price points (Lite at ₹3,000 and ₹1,500) across the first 10 pilot businesses and keep the one more owners accept |
| Staff may not practise unless pushed | Practice stays unused after the first week | WhatsApp reminders and push reminders go to staff, and the owner's progress view and report show who has practised (spec 5.7). Pilot target: at least 3 calls per staff member per week for 4 weeks, to be measured, not yet achieved |
| No users yet | The product has had no real customers or staff | Honest state: demo and test use only. Pilot targets (targets, not results): 10 businesses, 40 staff, 500 completed calls and a measured score gain between a staff member's first and fifth call within 8 weeks |
| AI scoring credibility | Owners may not trust a score from an AI | The score is the sum of named checks the owner can see: each required action with the line that matched, banned phrases, rude or off-topic lines (quoted), and whether the customer was helped. A call with a rude line or an unhappy customer cannot pass (spec OQ-63, OQ-65). Not yet checked against human raters |
| Shared Wi-Fi | Everyone at one venue shares one IP, so they share the 30-minute demo cap | The cap is raised by an environment variable for the venue day (OQ-66); signed-up businesses are not affected. When trial accounts are on, a mentor can open a Trial account (their own signed-in business, no minutes cap) instead (OQ-56) |
| Language coverage | The nine Indian customer languages need paid providers | They appear only when Sarvam and the LLM are active; Hindi, Hinglish and English always work (spec 5.9) |

---

## 5. Mentor round (round 1) criteria: what to show

- **Build depth (50%):** sign up with OTP, add staff, Staff mode with PIN, a practice call, the scorecard, progress and the certificate, the dashboard with CSV export, plans and the minutes meter, and the 862 passing tests.
- **Live reliability (20%):** run a call with paid keys, then show the same call in keyless mode working on the browser's speech. Show the health endpoint, and the demo businesses that work with no login.
- **Voice-first flow (15%):** start with "shuru karo", let the customer interrupt, hear the spoken coach feedback, retry and go next by voice, and create a new situation by speaking it as the owner.
- **User fit for voice (15%):** the Hindi and Hinglish customer on a budget Android phone, a Tamil, Telugu, Marathi, Bengali, Kannada, Punjabi, Gujarati, Malayalam or Odia customer, each trade's starter pack, and the small-business plan prices.

---

## Sources fetched

All fetched on 12 December 2026:

1. Ministry of MSME, Udyam Registration factsheet (live counts, "Facts Dated:- 12/12/2026 10:30:26 AM"): https://udyamregistration.gov.in/Udyam_Verify.aspx
2. PIB, "From Enterprise to Empowerment: The MSME Story", 26 June 2026: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc2026626903401.pdf
3. IAMAI and Kantar, "Internet in India 2024" (ICUBE 2024): https://www.iamai.in/sites/default/files/research/Kantar_%20IAMAI%20report_2024_.pdf

Competitor and provider prices (sources 4 to 11) were read from web search results on 13 December 2026, not from the vendors' pages directly, and several are dated December 2025. Recheck before quoting:

4. TechCrunch, "OpenAI launches a sub-$5 ChatGPT plan in India" (ChatGPT Go ₹399): https://techcrunch.com/2025/08/18/openai-launches-a-sub-5-chatgpt-plan-in-india
5. Free Press Journal, "ChatGPT Rolls Out India Pricing; UPI Payments Now Accepted" (Plus ₹1,999): https://www.freepressjournal.in/tech/chatgpt-rolls-out-india-pricing-upi-payments-now-accepted
6. Google, Gemini subscriptions for India (AI Pro ₹1,950; Gemini Live in the free app): https://gemini.google/in/subscriptions/?hl=en-IN
7. Google, "Google AI Plus now in India" (AI Plus ₹399): https://blog.google/intl/en-in/company-news/technology/do-more-with-ai-for-less-google-ai-plus-now-in-india/
8. AI Tools Bakery, "Yoodli Pricing (2026)": https://aitoolsbakery.com/blog/yoodli-pricing-2026/
9. Teachfloor, "Second Nature Review 2026" (no published price; third-party estimate): https://www.teachfloor.com/blog/second-nature-review
10. AI Tools Bakery, "Hyperbound Pricing (2026)": https://aitoolsbakery.com/blog/hyperbound-pricing-2026/
11. Sarvam AI pricing: https://docs.sarvam.ai/api/getting-started/pricing

Not found or not fetched: per-employee training cost, front-line attrition rates for Indian retail and hospitality, the number of MSMEs per trade, a trainer's price, and a Hyperbound paid price.
