# Abhyaas

Voice practice for front-line staff at small businesses.

Abhyaas lets front-line staff at small hotels, restaurants, shops, salons, clinics and gyms practise real customer conversations by speaking, in Hindi, Hinglish, English and other Indian languages. An AI customer pushes back like a real customer, then a coach gives spoken feedback and a scorecard. Owners can create new practice situations by speaking.

With Sarvam and an LLM active, the customer can also speak Tamil, Telugu, Marathi, Bengali, Kannada, Punjabi, Gujarati, Malayalam or Odia. Urdu and Bhojpuri are not supported yet.

Built for Round 2 of the India Runs on Voice hackathon by Scaler and Wispr Flow. Theme: Livelihoods and small business.

## Quick start

You need Docker and Google Chrome.

```
git clone <this repo>
cd Abhyas
docker compose up --build
```

Then open **http://localhost:3000 in Chrome** on the same computer.

- Docker starts two containers: `app` (the web app) and `db` (Postgres, with the named volume `abhyaas-pg`). The first start migrates the database and seeds 7 demo businesses.
- No keys and no .env file are needed. The app starts in demo mode.
- Allow the microphone when Chrome asks.
- Use `localhost`, not an IP address. Chrome allows the microphone only on `http://localhost` or on `https` links.
- Chrome's speech recognition needs an internet connection.

## Sign up and log in (demo mode, Docker only)

The start screen offers "Try a demo" (one demo business per type, no login), "Sign up" and "Log in".

To sign up in Docker:

1. Tap **Sign up**. Enter a +91 mobile number (10 digits, first digit 6 to 9) and an email, and tick the privacy consent box.
2. In demo mode no email is sent. The one-time code is shown on the screen. Type it in.
3. Enter the business name, the business type, the plan and a 4-digit owner PIN.

Log in works the same way: enter the phone number, and the code is shown on the screen. The on-screen code exists only in Docker (`OTP_MODE=demo`, fixed in docker-compose.yml). On the live link the code is sent by email and the on-screen code is never shown.

## Live link

The app is live at https://abhyaas-sidprak.vercel.app. It runs on Vercel with a Neon Postgres database, email sign-in codes sent through Brevo, push reminders, daily encrypted backups and Sentry error reporting. The Docker setup above is the reference for running it yourself.

## Install on a phone

The app is an installable web app. Microphones need https (or localhost), so use the live link.

iPhone (Safari):

1. Open the live link in **Safari**.
2. Tap the **Share** button.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. The Abhyaas icon appears on the home screen and opens the app full screen.

iPhone: for a practice call, open the live link in a normal **Safari** tab (iOS 16 or newer). On iPhone, voice input in a Home Screen app is known to be unreliable, so Safari is the tested route. Tap **Allow** when Safari asks for the microphone, and tap **Start** on the briefing screen yourself (iPhone only plays sound after a tap). The iPhone voice path was tried by hand on a real iPhone on 13 December 2026 and worked.

Android app: tap **Install Android app** on the start screen or on owner home (or open https://abhyaas-sidprak.vercel.app/abhyaas.apk) to download the app. It opens the live link full screen. If the phone asks, allow installing from your browser. The app (version 1.0.1) asks for the microphone permission and is signed with a self-signed key, so it is installed outside the Play Store.

## Try a practice call

1. Tap **Try a demo**, then **Hotel Kesar, Jaipur**. Tap **Staff**, then **Ravi** or **Pooja**.
2. Pick a language for briefings and feedback: हिन्दी, Hinglish or English.
3. Pick the situation "Early check-in, room not ready" and a guest: Emma (Easy), Mrs. Gupta (Medium) or Mr. Sharma (Hard).
4. Listen to the briefing and say **"shuru karo"**.
5. The guest speaks first. Talk to the guest. Captions show what the app heard.
6. Good moves: say sorry, offer tea, offer to keep the luggage, give the exact time (2 pm). Never say "pata nahi".
7. The call ends when the guest is satisfied, when you say **"call khatam"** or tap **End**, or after 4 minutes.
8. Hear the coach's feedback and see your scorecard. Say **"phir se"** to try again or **"agla"** for the next guest.

Tips:
- If a caption is wrong, tap **Yeh nahi bola** and say it again.
- To cut in while the guest is talking, tap the guest's speech bubble.
- In a noisy room the app switches to a hold-to-talk button after 3 unclear turns.
- Mr. Sharma (Hard) cuts in if you talk for 20 seconds without a pause. The scorecard shows what you said next. It is not scored.

## Demo mode (no keys)

With no keys set, everything runs in the browser:

| Part | Demo mode |
|---|---|
| Speech-to-text | Chrome Web Speech API, hi-IN for Hindi and Hinglish, en-IN for English |
| Text-to-speech | Chrome speechSynthesis, a different pitch and rate per guest and for the coach |
| Guest | Scripted, deterministic guest for each of the three seed personas |
| Scoring | Keyword matching in Roman and Devanagari, fixed formula |
| Feedback | Templates in Hindi, Hinglish and English |

Features that need a key show "key not set". The app no longer shows a mode badge in the header.

If Chrome has no Hindi voice installed, Hindi lines are read by an English voice.

## Scoring

- The required actions share 100 points (25 each for the seed situation).
- Each banned phrase used costs 15 points. The minimum score is 0.
- Pass is 60 or more.
- A call with a rude, dismissive or off-topic line, or where the customer's problem was not solved, is capped at 59, so it cannot pass. Each such line also costs 15 points like a banned phrase.
- Unclear turns and turns you removed with "Yeh nahi bola" are never scored.
- Accent, pronunciation, grammar and fluency are never scored or commented on.

## Keyed mode (optional)

Set keys to use an LLM for guest replies, scoring and owner situations, and premium speech providers. All provider calls go through server-side API routes. Keys never reach the browser.

```
cp .env.example .env
# edit .env, then:
docker compose up --build
```

If a provider call fails or takes more than 8 seconds, that turn falls back to demo mode and the call continues. The fallback is logged.

Speech-to-text providers: Sarvam, ElevenLabs or OpenAI. Text-to-speech providers: Sarvam or ElevenLabs. A Wispr option exists in the settings, but its adapter is a stand-in that is not connected to the Wispr API: it fails at once and the app falls back to the browser transcript.

With Sarvam active, each staff turn is transcribed by Sarvam first and the browser's own text is used only when Sarvam fails. Guest and coach voices are also Sarvam first, with the browser voice as the fallback.

### Customer languages

With keyed mode (Sarvam speech and an LLM) active, the briefing screen has a "Customer language" choice: Tamil, Telugu, Marathi, Bengali, Kannada, Punjabi, Gujarati, Malayalam and Odia, besides the default Hindi, Hinglish or English. The start screen lists them. In such a call:

- the customer speaks the chosen language and staff speech is transcribed in it;
- each customer line is shown with a smaller English translation under it (on screen only: it is not spoken or saved);
- "Don't know this language? Continue in English" switches the rest of the call to English;
- the coach feedback is spoken in the chosen language.

These nine languages were not checked by a speaker of each language.

Creating a new situation as an owner needs an LLM key. Without one, the "Nayi situation" button shows "key not set" and the seed situation stays active.

## Environment variables

| Variable | Values | Default | Purpose |
|---|---|---|---|
| STT_PROVIDER | browser, wispr, sarvam, elevenlabs, openai | browser | Speech-to-text provider |
| TTS_PROVIDER | browser, sarvam, elevenlabs | browser | Text-to-speech provider |
| LLM_PROVIDER | none, openai, anthropic | none | LLM for guest replies, scoring and owner situations |
| LLM_MODEL | model id | empty | Required when LLM_PROVIDER is set |
| WISPR_API_KEY | key | empty | Wispr speech-to-text (stand-in only, not connected) |
| OPENAI_API_KEY | key | empty | OpenAI speech-to-text and LLM |
| ANTHROPIC_API_KEY | key | empty | Anthropic LLM |
| SARVAM_API_KEY | key | empty | Sarvam speech-to-text and text-to-speech |
| ELEVENLABS_API_KEY | key | empty | ElevenLabs speech-to-text and text-to-speech |
| STT_MODEL | model id | provider default | Override the speech-to-text model |
| TTS_MODEL | model id | provider default | Override the text-to-speech model |
| SARVAM_TTS_SPEAKERS | role:speaker list | built-in list | Sarvam speaker per role (app, coach, guest_male, guest_female, guest_en) |
| ELEVENLABS_VOICE_IDS | role:voiceId list | empty | ElevenLabs voice per role; roles without a voice use the browser voice |
| DATABASE_URL | Postgres URL | docker-compose.yml sets it to the `db` container | Postgres connection. On Vercel the Neon integration sets it |
| OTP_MODE | demo, email | demo | Sign-in code delivery. docker-compose.yml fixes `demo` (code shown on screen). The live link uses `email` |
| BREVO_API_KEY | key | empty | Brevo email sending for sign-in codes |
| OTP_EMAIL_FROM | email address | empty | Verified Brevo single sender |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY | keys | empty | Web push. Push is off when empty |
| CRON_SECRET | secret | empty | Protects the daily jobs (reminders, demo reset, backup) |
| BACKUP_ENCRYPTION_KEY | 32 bytes, base64 | empty | Backup encryption. Backups are off when empty |
| SENTRY_DSN | DSN | empty | Error monitoring. Off when empty |
| BLOB_READ_WRITE_TOKEN | token | empty | Vercel Blob token, now used only for backups |
| NEXT_PUBLIC_SIM_SPEECH | 1 or empty | empty | Test builds only. Leave empty |

All variables are optional for Docker. `.env.example` lists every variable with an empty value. `STORAGE` and `BLOB_DB_PATHNAME` are no longer read. A provider is used only when it is selected and its key is set. `GET /api/config` shows which providers are active. It never shows keys.

If a provider rejects a default model name, set STT_MODEL or TTS_MODEL to a current model from the provider's documentation.

## Architecture

```
Chrome
  Pages (Next.js App Router, React, Tailwind)
  Browser speech-to-text and text-to-speech
  Call state machine, scripted guest, detection, scoring, feedback (shared TypeScript)
      |
      | /api/*
      v
Next.js server (Node 24, app container, port 3000)
  API routes: health, config, staff, situations, attempts, guest reply, stt, tts, owner, dashboard, log
  Provider adapters (server only): Sarvam, ElevenLabs, OpenAI, Anthropic and a Wispr stand-in, 8 second timeout and fallback
  Postgres access: `DATABASE_URL` (Postgres container in Docker, Neon on the live link)
```

- Two services in Docker: `app` (port 3000) and `db` (Postgres, not published to the host).
- In Docker, data is in Postgres, kept in the named volume `abhyaas-pg`. The app migrates and seeds on start.
- On the live link, the database is Neon.
- Seed data: 7 demo businesses, for example Hotel Kesar, Jaipur with staff Ravi and Pooja.
- Logs are JSON lines: `docker compose logs -f app`. Logs never contain keys, audio or transcripts.

Main folders:

| Path | Contents |
|---|---|
| src/app | Pages and API routes |
| src/components | UI components |
| src/lib/engine | Scripted guest |
| src/lib/detection | Keyword and command matching |
| src/lib/scoring, src/lib/feedback | Score and coach feedback |
| src/lib/call | Call state machine |
| src/lib/voice | Browser speech wrappers and the test speech feed |
| src/lib/server | Storage, config, providers, prompts |
| tests | Vitest unit tests |
| sim | Simulated user tests (Playwright) |

## API

| Method and path | Purpose |
|---|---|
| GET /api/health | Health check |
| GET /api/config | Active providers and storage, never keys |
| GET /api/staff | Staff list |
| GET /api/situations, GET /api/situations/:id | Situations and guests |
| POST /api/attempts, GET /api/attempts | Save and list practice calls |
| POST /api/guest/reply | LLM guest reply (keyed mode) |
| POST /api/stt, POST /api/tts | Premium speech (keyed mode) |
| POST /api/owner/extract, POST /api/owner/personas | Owner creates a situation (keyed mode) |
| POST /api/situations, PATCH /api/situations/:id | Save an owner situation (keyed mode) |
| GET /api/dashboard | Best score per staff member and situation |
| POST /api/log | Client events |

## Development

```
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run test:sim   # simulated user tests in headless Chromium
npm run test:standalone  # one browser POST against the Docker runtime (node .next/standalone/server.js, HOSTNAME=0.0.0.0)
npm run build
```

Outside Docker, set `DATABASE_URL` to a Postgres database to run `npm run dev`. `npm run test:sim` needs no database: if `DATABASE_URL` is empty it starts an in-memory Postgres (PGlite), so every run starts empty.

After `npm run test:sim`, a local `npm run start` needs `npm run build` first.

The simulated user tests use five synthetic staff personas and a scripted speech feed instead of a real microphone. They check that the flow works. They do not replace tests with real front-desk staff.

## Backups and restore

On the live link a daily job writes an encrypted backup (AES-256-GCM) of the whole database to Vercel Blob under `abhyaas/backups/` and deletes backups older than 7 days. It runs only when `BACKUP_ENCRYPTION_KEY` and `BLOB_READ_WRITE_TOKEN` are set. Keep the key safe: a backup cannot be read without the key it was written with.

Restore a backup file:

1. Download the `.bak` file from the Blob store (`abhyaas/backups/`).
2. Use an empty Postgres database. The restore refuses to run if any app table already has rows.
3. Run:

```
DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... npx tsx scripts/restore-backup.ts <file>
```

The script migrates the database, restores every table and prints the row count per table.

### Neon restore

Neon also keeps its own history of the database. In the Neon Console: select the branch, open **Postgres database** > **Backup & Restore**, click **Restore from history**, confirm the branch, enter a time and date, then **Next** and **Restore**. Neon saves the branch's state from before the restore in a new branch named `{branch_name}_old_{head_timestamp}`, and the connection string stays the same. The restore replaces all data in the branch. How far back the history reaches depends on the plan: to be confirmed at live setup for the Free plan.

Source: https://neon.com/docs/introduction/branch-restore (history window: https://neon.com/docs/postgres/backup-restore/history-window).

## Troubleshooting

| Problem | Fix |
|---|---|
| "Mic ki permission chahiye" | Click the lock icon in Chrome's address bar, set Microphone to Allow, reload. |
| Notice about https or localhost | Open http://localhost:3000 on the same computer, or use an https link. |
| "This browser cannot listen to speech" | Open the app in Google Chrome. |
| Speech recognition error | Check the internet connection. Chrome sends speech to its own service. |
| Guest voice sounds English | No Hindi voice is installed in the browser. The app still works. |
| Reset all data | `docker compose down -v`, then `docker compose up --build`. |

## How this was built

The product owner wrote the spec and made every product decision. Claude Code agents (designer, architect, developer, QA and code reviewer) wrote the code, tests and docs, working from that spec in a fixed order. Decisions and their reasons are in `spec-clarifications.md`; the QA and review reports are `qa-report.md` and `review.md`. The commit log shows the same split.

## Not included

Login, payments, real phone calls, a WhatsApp bot and multiple hotels are out of scope for this prototype.
