# Abhyaas

Voice practice for hotel front-desk staff.

Abhyaas lets front-desk staff at small hotels, guesthouses and homestays practise real guest conversations by speaking. An AI guest pushes back like a real guest, then a coach gives spoken feedback and a scorecard. Owners can create new practice situations by speaking.

Built for Round 2 of the India Runs on Voice hackathon by Scaler and Wispr Flow. Theme: Livelihoods and small business.

## Quick start

You need Docker and Google Chrome.

```
git clone <this repo>
cd Abhyas
docker compose up --build
```

Then open **http://localhost:3000 in Chrome** on the same computer.

- No keys and no .env file are needed. The app starts in demo mode.
- Allow the microphone when Chrome asks.
- Use `localhost`, not an IP address. Chrome allows the microphone only on `http://localhost` or on `https` links.
- Chrome's speech recognition needs an internet connection.

## Live link

A hosted copy runs on Vercel at https://abhyaas-sidprak.vercel.app. It is the same app with HTTPS, so the microphone works on phones too. It stores data in Vercel Blob instead of a local file. Data on the live link is demo data. For judging, the Docker setup above is the reference.

## Try a practice call

1. Tap **Staff**, then **Ravi** or **Pooja**.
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

The header shows the badge "Demo mode: browser voice". Features that need a key show "key not set".

If Chrome has no Hindi voice installed, Hindi lines are read by an English voice.

## Scoring

- The required actions share 100 points (25 each for the seed situation).
- Each banned phrase used costs 15 points. The minimum score is 0.
- Pass is 80 or more.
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

Speech-to-text providers: Wispr, Sarvam, ElevenLabs or OpenAI. Text-to-speech providers: Sarvam or ElevenLabs. Wispr provides speech-to-text only.

Creating a new situation as an owner needs an LLM key. Without one, the "Nayi situation" button shows "key not set" and the seed situation stays active.

## Environment variables

| Variable | Values | Default | Purpose |
|---|---|---|---|
| STT_PROVIDER | browser, wispr, sarvam, elevenlabs, openai | browser | Speech-to-text provider |
| TTS_PROVIDER | browser, sarvam, elevenlabs | browser | Text-to-speech provider |
| LLM_PROVIDER | none, openai, anthropic | none | LLM for guest replies, scoring and owner situations |
| LLM_MODEL | model id | empty | Required when LLM_PROVIDER is set |
| WISPR_API_KEY | key | empty | Wispr speech-to-text |
| OPENAI_API_KEY | key | empty | OpenAI speech-to-text and LLM |
| ANTHROPIC_API_KEY | key | empty | Anthropic LLM |
| SARVAM_API_KEY | key | empty | Sarvam speech-to-text and text-to-speech |
| ELEVENLABS_API_KEY | key | empty | ElevenLabs speech-to-text and text-to-speech |
| STT_MODEL | model id | provider default | Override the speech-to-text model |
| TTS_MODEL | model id | provider default | Override the text-to-speech model |
| SARVAM_TTS_SPEAKERS | role:speaker list | built-in list | Sarvam speaker per role (app, coach, guest_male, guest_female, guest_en) |
| ELEVENLABS_VOICE_IDS | role:voiceId list | empty | ElevenLabs voice per role; roles without a voice use the browser voice |
| STORAGE | file, vercel-blob | file | Where data is stored. Docker always uses file |
| BLOB_READ_WRITE_TOKEN | token | empty | Vercel Blob token, live link only |
| BLOB_DB_PATHNAME | text | abhyaas/db.json | Live link only. A new value starts from an empty database; the old one is kept. |
| NEXT_PUBLIC_SIM_SPEECH | 1 or empty | empty | Test builds only. Leave empty |

A provider is used only when it is selected and its key is set. `GET /api/config` shows which providers are active and which storage is used. It never shows keys.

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
Next.js server (Node 24, one container, port 3000)
  API routes: health, config, staff, situations, attempts, guest reply, stt, tts, owner, dashboard, log
  Provider adapters (server only): Wispr, Sarvam, ElevenLabs, OpenAI, Anthropic, 8 second timeout and fallback
  Storage adapter: /app/data/db.json (Docker volume abhyaas-data), or Vercel Blob on the live link
```

- One service, one container, port 3000.
- In Docker, data is a JSON file at /app/data/db.json, created from seed data on first start and kept in the named volume `abhyaas-data`.
- On the live link, the same JSON document is kept in Vercel Blob.
- Seed data: Hotel Kesar, Jaipur; staff Ravi and Pooja; one situation with three guests.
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
npm run test:sim   # simulated user tests in headless Chromium (resets ./data/db.json)
npm run build
```

Outside Docker, data is stored in `./data/db.json`.

After `npm run test:sim`, a local `npm run start` needs `npm run build` first.

The simulated user tests use five synthetic staff personas and a scripted speech feed instead of a real microphone. They check that the flow works. They do not replace tests with real front-desk staff.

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
