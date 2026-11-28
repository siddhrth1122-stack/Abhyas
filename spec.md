# Abhyaas: build spec

Round 2 entry, India Runs on Voice hackathon (Scaler and Wispr Flow). Theme: Livelihoods and small business.
Spec date: 28 November 2026. Submission target: 30 November 2026, 8 pm IST (hard deadline 11:59 pm IST).

This spec is written for AI coding agents that build the prototype in a new, empty repo. Two agents that follow it should build nearly the same app. Where the spec gives exact text, values, names or timings, use them exactly.

---

## 1. Decisions and assumptions

### 1.1 Problem statement

Small hotels, guesthouses and homestays in tier-2 and tier-3 Indian cities train new front-desk staff by having them watch the owner for a few days and then putting them in front of real guests. There is no trainer and no time, so every mistake happens live: a booking lost on a badly handled call, an argument over early check-in, a one-star review on Google or MakeMyTrip. Staff know the rules but have never practised saying them under pressure.

Today, training is shadowing the owner and, at best, a written list of rules that staff read once. Abhyaas replaces both with spoken practice: staff talk to an AI guest that pushes back like a real guest, then hear spoken feedback and see a scorecard. Owners create practice situations by speaking.

### 1.2 Target users

- Primary: front-desk staff at small hotels, guesthouses and homestays in tier-2 and tier-3 Indian cities, often in their first job, on budget Android phones, in noisy lobbies. They speak Hindi, Hinglish (Hindi and English mixed in one sentence) or Indian English, with Rajasthani, Bhojpuri, Bengali, Marathi and South Indian accents.
- Secondary: owners and managers, who are busy, speak Hindi or Hinglish and are used to briefing staff out loud.

### 1.3 Scope

P0, must work end to end in Docker with no keys and no .env file:
- Flow 2 (staff practice call) on the seed situation with all three seed personas.
- Start screen, staff picker, language choice, situation and persona picker, briefing, voice call with live captions, scripted guest, end of call, spoken coach feedback, scorecard, retry and next by voice.
- Unclear-audio handling, silence handling, push-to-talk fallback, "Yeh nahi bola", tap-to-interrupt, the "Using headphones" toggle, microphone-denied steps, insecure-context notice, unsupported-browser notice, "key not set" badges and the "Demo mode: browser voice" badge.
- JSON file storage at /app/data/db.json seeded on first start, GET /api/health, GET /api/config.
- Vitest unit tests for the scripted engine, detection, scoring and feedback.
- Simulated user tests run by agents (D-42, T24).
- Docker setup (one service, one container, Node 20, port 3000, named volume), .env.example, .gitignore, README.md.

P1:
- Keyed mode: LLM-driven guest replies and LLM scoring when an LLM key and model are set; optional premium speech-to-text (Wispr, Sarvam, ElevenLabs, OpenAI) and text-to-speech (Sarvam, ElevenLabs). Server-side routes only, 8 second timeout with per-turn fallback to keyless.
- Flow 1 (owner creates a situation by voice). Without an LLM key it shows "key not set" and keeps the seed situation.
- The live link on Vercel, using the hosted storage adapter (D-41, D-43).

P2:
- Owner dashboard: best score and pass status per staff member per situation.
- "Share on WhatsApp" summary link on the scorecard.

### 1.4 Non-goals

- Login, accounts, passwords or roles. The start screen has Owner and Staff buttons only.
- Payments.
- Real phone calls or telephony.
- A WhatsApp bot. (P2 is only a wa.me share link.)
- Multiple hotels. There is exactly one hotel: Hotel Kesar, Jaipur.
- Retail store staff and small call centres (later expansion, not in this build).
- Any judgement of accent, pronunciation, grammar or fluency.
- Recording or storing staff audio in keyless mode.
- Adding, editing or deleting staff members in the app.
- Editing or deleting situations after saving.
- Analytics beyond the attempt records in db.json.
- Offline use. Chrome's Web Speech API needs an internet connection.

### 1.5 How to use this spec

- Sections 2 (Architecture) and 3 (Screens) are binding. The designer and architect agents treat them as fixed and only fill gaps that this spec leaves open. They do not change anything that is specified here.
- Developer agents follow section 7 in order.
- Writing style for all UI copy, logs, comments and README text: plain, concise business English (or the Hindi and Hinglish given here), no em-dashes, no emojis.

### 1.6 Assumptions

- AS-1: Judges run `docker compose up` on a machine with Docker, internet access and desktop Chrome, and open http://localhost:3000.
- AS-2: Chrome's SpeechRecognition sends audio to Google's speech service, so keyless mode needs internet. It is still "keyless" because no key is needed.
- AS-3: Desktop Chrome usually provides a hi-IN voice ("Google हिन्दी") and an en-GB voice. Android Chrome provides voices from the phone's installed text-to-speech engine, which may not include Hindi. The app must work when hi-IN is missing (fallback in 4.2).
- AS-4: One person uses a device at a time. Concurrent writes to db.json are rare; an in-process write lock is enough.
- AS-5: The provider APIs (Wispr, Sarvam, ElevenLabs, OpenAI, Anthropic) and Vercel Blob behave as documented on the build date. Model names given as defaults in 2.8 must be checked against provider docs during task T16 and T17. Facts about the Wispr API in this spec are unverified (D-44).
- AS-6: The user asked that agents run the user tests. Agents cannot recruit real front-desk staff, so agents run simulated user tests instead (D-42, T24): synthetic staff personas drive full calls through the app in an automated browser. These runs do not replace the organisers' criterion that a few real users finish the task unaided. Tests with real front-desk staff remain with the user (OQ-5).
- AS-7: Today is 28 November 2026; there are about 36 build hours.

### 1.7 Decisions

D-1 Output structure. This spec follows the user's 8 sections in order. Section 1 holds problem, users, scope, non-goals, assumptions, decisions, open questions, success measures and acceptance criteria.

D-2 Hard guest interruption in keyless mode (confirmed by the user; OQ-1 closed). Purpose, per the user: to show how staff handle being interrupted. Half duplex means the mic is off only while the guest speaks. While staff speak, the guest is silent and the mic is on, so there is no conflict if the guest waits for the mic to close before it speaks. Rule for the Hard persona: when one staff turn has had continuous speech for 20 seconds (measured from the first speech result of that turn, with no 1.2 second gap), the app stops the recogniser first, keeps what it heard as the staff turn (status `interrupted`, scored normally), then the guest speaks the interrupt prefix "Ek minute, ek minute." followed by its normal reply to that turn. The guest never speaks while the mic is on, so no guest audio is transcribed. The same rule applies in keyed mode and when the "Using headphones" toggle is on. Easy and Medium personas never interrupt. How staff handle the interruption is shown on the scorecard but not scored (D-45).

D-3 Guest language in keyless mode. Each scripted persona speaks its own fixed language (Mr. Sharma Hinglish, Mrs. Gupta Hindi, Emma English). Matching the staff's language mix is done only in keyed mode by the LLM. The staff's chosen language controls briefings, coach feedback and UI copy.

D-4 Speech recognition language. Briefing, scorecard and owner screens: hi-IN for Hindi and Hinglish, en-IN for English. During a call: en-IN if the staff language is English or the persona is English-only, otherwise hi-IN.

D-5 UI language. One global UI language setting (Hindi, Hinglish or English), stored in localStorage key `abhyaas.lang`, default Hinglish. The staff language screen sets it; the start screen and owner home have a small switch for it. Hindi copy is in Devanagari; Hinglish and English copy is in Roman script. The badges "Demo mode: browser voice", "Keyed mode" and "key not set" use this exact English text in all languages. Display language names are always "हिन्दी", "Hinglish", "English".

D-6 Guest captions are always Roman script. Hindi and Hinglish guest lines also have a Devanagari form used for text-to-speech on a hi-IN voice. English lines have no Devanagari form. Every spoken Hinglish string in this spec has a Devanagari twin for text-to-speech.

D-7 Scripted engine rules (full detail in 4.6). Banned phrase turns get an escalation line and do not count as a pushback. The guest accepts only after its required pushbacks (Easy 1, Medium 2, Hard 3) and only if at least half of the required actions (rounded up, so 2 of 4) have been detected so far in the call. If pushbacks are done but too few actions were said, the guest says an "insist" line, at most 2 times, then an unhappy closing line and the call ends.

D-8 The acceptance line is also the closing line: one guest utterance, then the call ends.

D-9 Scoring. Each action is worth 100 / N points (N = number of required actions). Score = round(sum of points for done actions) minus 15 for each banned hit, minimum 0. A banned hit is one banned phrase found in one counted staff turn (a turn that contains the same phrase twice is one hit; two different turns are two hits). Counted turns are staff turns with status `ok` or `interrupted`. Unclear and deleted turns never count. Pass means score >= 80.

D-10 Coach feedback is built from templates, at most 75 words (about 30 seconds), spoken sentence by sentence. Selection rules are in 4.12.

D-11 The scorecard replay button speaks the staff's line using text-to-speech in the coach voice. Staff audio is not recorded, because running MediaRecorder next to SpeechRecognition on Android Chrome is unreliable, and keyless mode keeps no audio.

D-12 Every voice command also has a button. Command matching rules are in 4.10. "Haan" counts as yes only if the utterance has 3 words or fewer; a longer utterance is treated as a correction.

D-13 "Agla" goes to the next persona of the same situation in the order Easy, Medium, Hard, then back to Easy.

D-14 Silence. The silence counter runs only while the app is listening for staff speech and no staff speech has started in the current turn. At 8 seconds the guest says its silence nudge once; at 20 seconds the call pauses. The counter is not reset by the nudge. It resets when a staff turn ends (clear or unclear). The call timer stops while paused. Resume is by tapping "Jaari rakhiye" (no voice resume, because the mic is off while paused).

D-15 Unclear turns. The three rules from the brief apply (4.5). An "empty transcript" means the recogniser reported speech start and speech end at least 1 second apart and no non-empty result arrived within 1.2 seconds after speech end. After 3 unclear turns in a row, push-to-talk is on for the rest of that call.

D-16 "Yeh nahi bola" removes the staff's last turn and any guest reply to it from the captions and from the saved attempt, restores the guest engine to its state before that turn, cancels guest speech if playing, and opens the mic. It is available on the latest staff bubble until the next staff turn starts.

D-17 Half duplex guard. The recogniser is stopped before any app speech starts and restarted 300 ms after the speech ends. The "Using headphones" toggle is off by default, stored in localStorage key `abhyaas.headphones`, and shown on the briefing screen.

D-18 The call timer counts up from 0:00 when the guest opening starts and shows "m:ss / 4:00". At 4:00 the app stops speech and recognition at once and ends the call with reason `timeout`.

D-19 Owner recording (Flow 1 step 2) ends when the owner taps "Ho gaya", after 4 seconds without new speech results once speech has started, or at 90 seconds. Owner confirmation and correction turns end after 2 seconds without new speech results.

D-20 In Flow 1 the situation is saved when the owner says "Haan" (with no personas yet). Persona generation follows and the chosen personas are added to the saved situation. Staff only see situations with at least one persona. Owner-created situations can be practised only when the LLM is active; otherwise their persona cards show "key not set" and are disabled.

D-21 Timeouts. Guest reply, speech-to-text, text-to-speech and scoring provider calls time out at 8 seconds and fall back to keyless for that turn or that attempt. Flow 1 extraction and persona generation return large JSON and have no keyless fallback, so they time out at 30 seconds and show an error with a retry button.

D-22 LLM_MODEL has no default. If LLM_PROVIDER is set but LLM_MODEL or the key is empty, the LLM is inactive and /api/config reports the reason. STT and TTS adapters have default model names (2.8) that can be overridden with STT_MODEL and TTS_MODEL. The Wispr adapter has no default model in this spec; it is taken from the official Wispr docs (D-44).

D-23 Mode. A provider is active only if it is selected and its key (and model, for the LLM) is set. If no provider is active, mode is `demo` and the "Demo mode: browser voice" badge shows. If any provider is active, mode is `keyed` and a "Keyed mode" badge shows with the active providers.

D-24 Logging. Server logs are JSON lines on stdout (visible in `docker compose logs`). Client events are sent to POST /api/log. Logs never contain API keys, audio or transcript text; they contain event names, ids, lengths, timings and reasons.

D-25 Storage. The database file is `data/db.json` relative to the process working directory, which is /app/data/db.json in the container. Writes are atomic (write a temp file, then rename) behind an in-process lock. Times are stored as ISO 8601 UTC. This is the `file` storage adapter, used by Docker and local development. The hosted live link uses the `vercel-blob` adapter (D-43).

D-26 Seeding runs at server start from `instrumentation.ts` (Node runtime only) and again lazily on the first database read if the file is missing. With the `vercel-blob` adapter, seeding happens only lazily on the first read if the blob is missing.

D-27 Premium STT (P1). The browser recogniser still runs for live captions and turn timing. In parallel the client records the turn with MediaRecorder and, at turn end, posts the audio to /api/stt. If a premium transcript arrives within 8 seconds it replaces the browser transcript for that turn; otherwise the browser transcript is used and the fallback is logged. If MediaRecorder cannot start, the browser transcript is used.

D-28 The banned phrase "pata nahi" also matches its plain equivalents "nahi pata", "don't know" and "no idea" (keyword list in 4.9).

D-29 Keyless detection does not handle negation ("sorry nahi bolunga" still counts as an apology). This is a known limit of keyword matching and is acceptable for the prototype.

D-30 Success measure definitions for the 10% target (from answer A2). A "daily user" is a staff member who completes at least one practice call (scorecard reached and attempt saved) on at least 5 of 7 consecutive calendar days (IST), the measurement window being the first 7 days after the hotel starts using Abhyaas. 5 of 7 allows for weekly offs and shift patterns. The target is met when daily users >= ceil(10% of the hotel's front-desk headcount), for example 2 of 20. The data source is the `startedAt` and `endedAt` values of attempts in db.json. This is measured after the hackathon and is not a build acceptance criterion.

D-31 Voices. Browser voice parameters per role are fixed in 4.2. The coach and the app (briefing) voices differ from every persona in pitch or rate.

D-32 Stack versions. Use the latest stable Next.js major available on 28 November 2026 with the App Router, React as required by that Next.js, TypeScript strict mode, Tailwind CSS latest stable, Vitest latest stable, zod for validation. Pin exact versions in package.json and commit package-lock.json. npm is the package manager. `output: "standalone"` in next.config.

D-33 Scoring runs on the server in POST /api/attempts (keyword scoring, or LLM scoring with keyword fallback when the LLM is active). If that request fails, the client computes the keyword score with the same shared module, shows it, and logs `attempt_save_failed`.

D-34 Keyed guest guard. If the LLM returns `accept` before the persona's required pushbacks are done, the server treats the reply as invalid and the client uses the keyless line for that turn.

D-35 Keyless fallback for owner-created situations (they have no script): a generic line per language, which does not advance the pushback count. Hinglish "Achha, aur bataiye.", Hindi "अच्छा, और बताइए।" (Roman "Achha, aur bataiye."), English "Okay, please go on."

D-36 Unsupported browser. If `window.SpeechRecognition` and `window.webkitSpeechRecognition` are both missing, or `window.speechSynthesis` is missing, tapping Staff, or "Nayi situation" on owner home, shows the full-screen unsupported notice. The start screen itself always loads and shows a banner.

D-37 Insecure context. If `window.isSecureContext` is false, voice screens show a full-screen notice telling the user to open http://localhost:3000 or an https link.

D-38 Scorecard colours: done actions use a green tick (text-green-600), missed actions an amber cross (text-amber-600), banned phrases red (text-red-600). Icons are inline SVG, not emoji or text symbols.

D-39 Practice route state is passed in the URL query (staff, lang, situation, persona). No login, no cookies.

D-40 The briefing screen listens for "shuru karo" for up to 30 seconds after the briefing is spoken, then turns the mic off and shows a mic button to listen again. The scorecard listens for "phir se" or "agla" for up to 30 seconds after feedback ends, then turns the mic off with the same mic button.

D-41 Live link (P1). The user chose "Vercel or Netlify". The live link is hosted on Vercel, because Vercel supports Next.js natively. It runs the same app with STORAGE=vercel-blob (D-43). Vercel provides HTTPS, so the mic works on the live link. The Docker path and the no-keys requirement for Docker are unchanged. Deployment follows the /deploy workflow (preview first; production only with the user's explicit OK).

D-42 Simulated user tests (P0). Agents run simulated user tests with 5 synthetic front-desk staff personas (4.15) covering Hindi, Hinglish and English, noise, silence, the banned phrase and the Hard interruption. Each persona drives full calls through the app in headless Chromium with Playwright. Chrome's speech recognition often fails under automation, so the browser recogniser and speech synthesis are replaced by a scripted transcript and timing feed (the sim speech feed, 4.15). The feed exists only in builds made with NEXT_PUBLIC_SIM_SPEECH=1; it is never active in the Docker build or on the live link. Fake microphone audio is not used. These runs check that the flow works end to end; they do not show whether real staff finish the task unaided (OQ-5).

D-43 Storage adapters. All database access goes through one storage interface, `{ read(): Promise<Db | null>; write(db: Db): Promise<void> }`, with two adapters chosen by the STORAGE variable:
- `file` (default): data/db.json as in D-25. Used by Docker and local development. docker-compose.yml fixes STORAGE to `file`.
- `vercel-blob` (live link only): one JSON document at the pathname `abhyaas/db.json` in a Vercel Blob store connected to the Vercel project, read and written with the official `@vercel/blob` SDK, token from BLOB_READ_WRITE_TOKEN. Each write overwrites the same pathname. Use the most restrictive access mode the SDK offers at build time; if only public access exists, the README states that live-link data is demo data.
- The db module's lock, seeding and functions stay the same above the interface.
- Vercel Blob has no transactions and serverless instances do not share the in-process lock, so concurrent writes on the live link are last-write-wins. This is acceptable for a demo link.
- If STORAGE is `vercel-blob` and the token is missing or the blob cannot be read or written, /api/health returns `"db":"error"` and `storage_error` is logged.
- Vercel function duration limits must be checked against the project's plan in T20, because Flow 1 calls can take up to 30 seconds. The Flow 1 routes export `maxDuration = 35`.

D-44 Wispr speech-to-text (P1). Wispr is an optional keyed speech-to-text provider (STT_PROVIDER=wispr, WISPR_API_KEY). It is called only from the server through POST /api/stt with the server-side API key, following D-27 like the other premium STT providers. Wispr is not a text-to-speech provider (user answer: Wispr for speech-to-text only); text-to-speech stays browser voice by default, with Sarvam or ElevenLabs as optional keyed providers. Sarvam, ElevenLabs and OpenAI remain speech-to-text options, and browser speech stays the default with no keys. Facts about the Wispr API (a REST API with API key, a REST API with client-side tokens and a WebSocket API, documented at api-docs.wisprflow.ai) were found by web search and are unverified. This spec fixes only the adapter interface (2.6). The endpoint, authentication, request format, language codes and model choice must come from the official Wispr docs at build time, and the adapter cites the docs page in a code comment. Client-side tokens are not used, so the key never reaches the browser. If the build agent cannot reach the official docs, T17 stops for the Wispr part and reports to the main session instead of guessing. Any Wispr failure or timeout over 8 seconds falls back to the browser transcript for that turn (D-21, D-27).

D-45 Interruption handling is not scored; the 100-point formula (D-9) is unchanged. For each staff turn with status `interrupted`, the scorecard shows an unscored note: `result.interrupted` with the staff's next counted line after the guest's reply, or `result.interruptedNoReply` if there is none, plus `result.notScored` and a `result.replay` button for that line. Whether to score the handling is OQ-3.

### 1.8 Open questions

- OQ-1 (closed) Hard guest interruption. The user confirmed D-2: the Hard guest interrupts at 20 seconds, to show how staff handle being interrupted.
- OQ-2 (closed) Live link hosting. The user chose Vercel or Netlify. Vercel is used, with the `vercel-blob` storage adapter (D-41, D-43).
- OQ-3 Scoring the interruption handling. It is shown on the scorecard but not scored (D-45), because the user's scoring formula is fixed. If the user wants it scored, they need to say what counts as handling it well and how many points it is worth.
- OQ-4 Wispr speech-to-text details. It is not confirmed that the Wispr speech-to-text API supports Hinglish (Hindi and English mixed in one sentence) or Hindi well, and the API facts in D-44 are unverified. T17 checks them against the official docs. The 8-second fallback to browser speech covers any failure.
- OQ-5 Real-user tests. The simulated user tests (D-42) do not meet the organisers' criterion that a few real users finish the task unaided. Tests with real front-desk staff still have to be run by the user.

### 1.9 Success measures

- Release check (AC-50): fresh clone, `docker compose up` with no .env, start screen visible on http://localhost:3000, and a full practice call completed in Chrome with each of the three seed personas.
- Organiser criteria: people finish the main flow by speaking; a few real users finish the task unaided. Agents run simulated user tests (D-42, AC-52); tests with real front-desk staff are run by the user (OQ-5). The user tested with 3 to 5 front-desk staff.
- Adoption target: at least 10% of a hotel's staff are daily users (for example 2 of 20), measured as in D-30.

### 1.10 Acceptance criteria

Each criterion is pass or fail. "Demo setup" means `docker compose up --build` from a fresh clone with no .env file, then desktop Chrome at http://localhost:3000 with the mic allowed. Unit tests run with `npm test`.

Platform and data (P0)
- AC-1 In demo setup, the build and start finish without errors and GET http://localhost:3000/ returns HTTP 200. The page shows "Abhyaas", a button labelled "Owner" and a button labelled "Staff", and it is not a default framework page.
- AC-2 GET /api/health returns HTTP 200 with JSON `{"status":"ok", ...}` and `"db":"ok"`.
- AC-3 In demo setup, GET /api/config returns `"mode":"demo"`, `stt.provider` "browser", `tts.provider` "browser", `llm.provider` "none", `features.ownerFlow` false and `storage` "file".
- AC-4 With every *_API_KEY variable set to the value `test-secret-123`, neither the /api/config response nor any file under `.next/static` in the built image contains the string `test-secret-123`.
- AC-5 After first start, /app/data/db.json exists and contains hotel "Hotel Kesar" in "Jaipur", staff "Ravi" and "Pooja", situation `sit-early-checkin` with 4 actions, 1 banned phrase and 3 personas, all with the ids in 2.5.
- AC-6 An attempt saved before `docker compose down` (without `-v`) is still in db.json after `docker compose up` again.
- AC-7 The repo contains .env.example listing every variable in the 2.8 table with placeholder or empty values, and .gitignore contains `.env` and `data/`. No file in the repo contains a real API key.
- AC-8 No file under `src/` or `README.md` contains the em-dash character (U+2014) or an emoji.

Staff flow screens (P0)
- AC-9 In demo setup, the start screen shows the badge text "Demo mode: browser voice".
- AC-10 Tapping Staff shows exactly two names: Ravi and Pooja.
- AC-11 The language screen shows three options: हिन्दी, Hinglish, English. After a choice, every UI string on the following staff screens equals the 3.5 copy table entry for that language.
- AC-12 The situation and persona screen lists "Early check-in, room not ready" (in the chosen language) and three persona cards: Emma (Easy), Mrs. Gupta (Medium), Mr. Sharma (Hard).
- AC-13 The briefing screen shows and speaks the briefing in the chosen language exactly as in 3.5 (for Hinglish: "Guest early check-in chahte hain. Room 2 baje ready hoga. Taiyaar ho toh 'shuru karo' boliye."). Saying "shuru karo", or tapping the start button, opens the call screen.
- AC-14 The call screen shows the persona name, a timer in the form m:ss / 4:00, a caption list with guest bubbles and staff bubbles, and a button labelled "End".

Call behaviour (P0)
- AC-15 The guest speaks first. For Mr. Sharma the first guest caption is exactly "Main Sharma, booking mere naam pe hai. Mujhe abhi room chahiye, 12 baje meeting hai."
- AC-16 Staff interim speech appears in the staff bubble while they speak, and the final text replaces it at turn end.
- AC-17 Call machine unit test with a fake clock: after the last speech result at time t, the state is still `listening` at t + 1199 ms and is `thinking` at t + 1200 ms.
- AC-18 In a demo call, for every guest reply, the logged `guest_audio_start` event is no more than 2500 ms after the matching `turn_end` event.
- AC-19 Unit test: every scripted line in 4.7 has fewer than 25 words, and the Hard interrupt prefix plus any Mr. Sharma reply line has fewer than 25 words.
- AC-20 Engine unit tests pass for the test vectors in 4.14: with all actions said and no banned phrase, Emma gives exactly 1, Mrs. Gupta exactly 2 and Mr. Sharma exactly 3 pushback lines before the acceptance line.
- AC-21 Engine unit test: a staff turn containing "pata nahi" makes Mr. Sharma reply exactly "Pata nahi matlab? Main review likh dunga." and does not increase the pushback count.
- AC-22 Call machine unit test: for the Hard persona, speech results every 500 ms for 20 seconds end the turn at 20,000 ms with status `interrupted`, the recogniser is stopped before the guest speaks, and the guest caption starts with "Ek minute, ek minute.". For Easy and Medium the same input does not end the turn early.
- AC-23 The call ends (a) after the guest's acceptance or unhappy closing line finishes, (b) when a staff turn contains "call khatam", without a guest reply, (c) when End is tapped, and (d) at 4:00. The saved attempt's `endReason` is `guest_closed`, `guest_unhappy`, `staff_command`, `end_button` or `timeout` respectively.
- AC-24 Unit test: the recogniser `stop` is called before every app or guest speech starts and `start` is called only after that speech ends plus 300 ms, when the headphones toggle is off.
- AC-25 Tapping a guest bubble while the guest is speaking stops the speech and the state becomes `listening` within 500 ms. The guest turn is saved with status `cut`.
- AC-26 The "Using headphones" toggle is off by default. When it is on, a staff speech result during guest speech stops the guest speech and starts a staff turn.
- AC-27 Unit test: each unclear rule in 4.5 (empty transcript, fewer than 2 words over more than 3 seconds of speech, confidence above 0 and below 0.6) marks the turn `unclear`; the guest replies with its unclear line; the banner "Phone mooh ke paas rakhiye." (or its language variant) is shown; the turn is excluded from scoring.
- AC-28 Unit test: after 3 unclear turns in a row the call is in push-to-talk mode and the "Dabaa kar boliye" button (or language variant) is shown; a clear turn between unclear turns resets the count.
- AC-29 Call machine unit test with a fake clock: with no speech, the guest silence nudge starts at 8,000 ms of listening and the state is `paused` at 20,000 ms of listening. The call timer does not advance while paused.
- AC-30 Tapping "Yeh nahi bola" on the latest staff bubble removes that staff turn and the guest reply to it from the captions, the engine returns to the earlier state (unit test), and the turn is absent from the saved attempt.

Feedback and scorecard (P0)
- AC-31 After the call, the coach voice speaks the feedback text, the text is shown on screen, and it is at most 75 words (unit test over all template combinations for the seed situation in all three languages).
- AC-32 Unit test: feedback selection follows 4.12; for staff turns covering apologise, offer tea and keep luggage but not the time, the Hinglish feedback starts with "Sorry achha bola, par time nahi bataya. Aise boliye: 'Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye.'"
- AC-33 Unit test: no feedback template, seed feedback string, guest script line or composed feedback text contains any of: accent, pronunciation, grammar, fluency, उच्चारण, व्याकरण, लहजा, lahja. Each LLM prompt in section 5 contains the instruction not to comment on accent, pronunciation, grammar or fluency.
- AC-34 Scoring unit tests pass for the vectors in 4.11 (100 pass, 75 fail, 85 pass, 70 fail, 0 with minimum).
- AC-35 The scorecard shows each required action with a tick (done) or cross (missed); done rows show the staff's own line; each row has a "Suniye" (or language variant) button that speaks the line; banned hits are shown in red with "-15"; the score and Pass or Fail label match the saved attempt.
- AC-36 Saying "phir se" on the scorecard, or tapping its button, opens the briefing for the same persona; saying "agla", or tapping its button, opens the briefing for the next persona in the order Easy, Medium, Hard, Easy.
- AC-37 Each finished call adds one attempt to db.json with the shape in 2.5, including all non-deleted turns, result and feedback.

Errors and notices (P0)
- AC-38 When the mic permission is blocked in Chrome, starting a voice screen shows the full-screen "Mic ki permission chahiye" screen (or language variant) with the desktop and Android steps from 3.5 and a "Dobara koshish karein" button.
- AC-39 In a browser without SpeechRecognition (for example Firefox), the start screen loads with the unsupported banner, and tapping Staff shows the full-screen unsupported notice telling the user to open the app in Chrome.
- AC-40 When the page is opened over plain http on a host other than localhost, voice screens show the insecure-context notice from 3.5.
- AC-41 When Chrome has no hi-IN voice, Hindi and Hinglish speech uses an en-IN voice with the Roman text, and the notice "Hindi awaaz install nahi hai, English awaaz use ho rahi hai." (or language variant) is shown once per session.
- AC-42 `npm test` passes and includes test files for the engine, detection, scoring, feedback and the call machine.

Keyed mode (P1)
- AC-43 With LLM_PROVIDER, LLM_MODEL and the matching key set, /api/config shows the LLM active, the badge shows "Keyed mode", guest replies in a seed call are saved with `replySource` "llm", and attempts with `scoringSource` "llm".
- AC-44 With an LLM provider that fails (invalid key) or a test double that delays 9 seconds, every guest turn still gets a reply with `replySource` "fallback" no more than 9 seconds after turn end, the call continues, and a `provider_fallback` log line appears with kind, provider and reason.
- AC-45 With STT_PROVIDER or TTS_PROVIDER set to a premium provider and an invalid key, the call completes with browser speech and `provider_fallback` lines are logged.
- AC-53 With STT_PROVIDER=wispr and WISPR_API_KEY set, /api/config shows `stt.provider` "wispr" with `active` true. With an invalid Wispr key, a call completes with browser transcripts and `provider_fallback` lines with kind "stt" and provider "wispr" are logged. The Wispr adapter source cites the official Wispr docs page its endpoint and request format were taken from. TTS_PROVIDER does not accept "wispr".

Flow 1 (P1)
- AC-46 With no LLM active, owner home shows "Nayi situation" with a "key not set" badge; tapping it shows the key-not-set message from 3.5; the seed situation is unchanged.
- AC-47 With the LLM active: the app speaks "Bataiye, kaunsi situation hai aur staff ko kya karna chahiye?" (or language variant); recording stops at 90 seconds at the latest; the checklist shows facts, at most 6 actions and banned phrases; the read-back is spoken; saying "Haan" saves the situation; a spoken correction reads back only the changes; three personas (Easy, Medium, Hard) are generated; "Teeno rakho" keeps all three; the new situation then appears on the staff situation screen.

Live link (P1)
- AC-48 The live link is an https Vercel URL running with STORAGE=vercel-blob. In Chrome on desktop and on Android it shows the start screen, a full call with Emma completes to the scorecard, and that attempt is still returned by GET /api/attempts after a redeploy. Docker demo setup still passes AC-1 to AC-6.

P2
- AC-49 The owner dashboard shows one row per staff member and situation with at least one attempt, with best score, pass status (any attempt passed) and attempt count, and the values equal those computed from db.json. The scorecard "WhatsApp par bhejiye" button opens `https://wa.me/?text=` followed by the URL-encoded summary in 3.5.

Storage, simulated tests and interruption note (P0 unless marked)
- AC-51 Unit test: the storage interface tests pass for the `file` adapter (P0) and for the `vercel-blob` adapter against an in-memory fake of the Blob SDK (P1). With STORAGE unset, the `file` adapter is used. With STORAGE=vercel-blob and no BLOB_READ_WRITE_TOKEN, /api/health returns `"db":"error"` and `storage_error` is logged.
- AC-52 `npm run test:sim` passes: each of SIM-1 to SIM-5 in 4.15 reaches every expected result listed there, and the common checks in 4.15 pass for every run. In the Docker build, `window.__abhyaasSim` is undefined.
- AC-54 After a Mr. Sharma call with an `interrupted` staff turn, the scorecard shows the `result.interrupted` note with the staff's next counted line (or `result.interruptedNoReply`) and `result.notScored`. Unit test: the score of an attempt is the same with and without the interruption.

Release (P0)
- AC-50 Release check: fresh clone of the public repo, no .env, `docker compose up --build`, start screen visible on http://localhost:3000 in desktop Chrome, and a full practice call completed by voice with each of Emma, Mrs. Gupta and Mr. Sharma, each ending on the scorecard, with three new attempts in db.json.

---

## 2. Architecture

### 2.1 Diagram

```
Chrome (desktop or Android)
  React pages (App Router, client components)
    |-- Browser STT: SpeechRecognition (hi-IN / en-IN, interim results)
    |-- Browser TTS: speechSynthesis (voice, pitch, rate per role)
    |-- Call machine (pure reducer + timers)  -- uses -->  shared lib:
    |                                                     engine, detection,
    |                                                     scoring, feedback, copy
    |-- fetch /api/*
          |
Next.js server (Node 20, one container, port 3000)
  Route handlers /api/*
    |-- db (storage adapter: file /app/data/db.json in Docker, Vercel Blob on the live link)
    |-- providers (server only, keys from env)
    |     STT: wispr | sarvam | elevenlabs | openai
    |     TTS: sarvam | elevenlabs
    |     LLM: openai | anthropic
    |     every call: 8 s timeout (30 s for Flow 1) -> fallback + log
    |-- log (JSON lines to stdout)
Docker named volume abhyaas-data -> /app/data
Live link: the same app on Vercel (HTTPS), STORAGE=vercel-blob
```

Keyless mode never calls /api for speech; only /api/staff, /api/situations, /api/attempts, /api/config and /api/log are used.

### 2.2 Tech stack

Next.js App Router, TypeScript (strict), Tailwind CSS, zod, Vitest, Node 20 (node:20-alpine image), npm. No other runtime dependencies unless a task needs one; each added dependency is listed in the task's commit message. Versions per D-32. Planned additions: `@vercel/blob` (runtime, used only by the `vercel-blob` adapter, T20) and `@playwright/test` (dev only, simulated user tests, T24).

### 2.3 Folder structure

```
/
  docker-compose.yml
  Dockerfile
  .dockerignore
  .env.example
  .gitignore
  README.md
  package.json
  package-lock.json
  next.config.mjs
  tsconfig.json
  postcss.config.mjs
  vitest.config.ts
  playwright.config.ts                  simulated user tests (T24)
  sim/
    personas.ts                         SIM-1 to SIM-5 from 4.15
    sim.spec.ts                         Playwright runs
  src/
    instrumentation.ts
    app/
      layout.tsx
      globals.css
      page.tsx                          S1 start
      staff/page.tsx                    S2 staff picker
      staff/language/page.tsx           S3 language (?staff=)
      staff/situations/page.tsx         S4 situation + persona (?staff=&lang=)
      practice/page.tsx                 S5 to S7 briefing, call, result (?staff=&lang=&situation=&persona=)
      owner/page.tsx                    O1 owner home
      owner/new/page.tsx                O2 new situation (P1)
      owner/dashboard/page.tsx          O3 dashboard (P2)
      api/health/route.ts
      api/config/route.ts
      api/staff/route.ts
      api/situations/route.ts
      api/situations/[id]/route.ts
      api/attempts/route.ts
      api/guest/reply/route.ts          P1
      api/stt/route.ts                  P1
      api/tts/route.ts                  P1
      api/owner/extract/route.ts        P1
      api/owner/personas/route.ts       P1
      api/dashboard/route.ts            P2
      api/log/route.ts
    components/
      ModeBadge.tsx
      KeyNotSetBadge.tsx
      LanguageSwitch.tsx
      BigButton.tsx
      MicIndicator.tsx
      Banner.tsx
      FullScreenNotice.tsx              unsupported, insecure, mic denied, error
      PersonaCard.tsx
      SituationCard.tsx
      CaptionList.tsx
      CaptionBubble.tsx
      CallHeader.tsx                    persona name, difficulty, timer
      PushToTalkButton.tsx
      PausedOverlay.tsx
      CoachPanel.tsx
      Scorecard.tsx
      ScoreRow.tsx
      OwnerChecklist.tsx                P1
      OwnerPersonaPicker.tsx            P1
      DashboardTable.tsx                P2
    lib/
      types.ts                          all shared types from 2.5
      copy.ts                           UI copy table from 3.5
      lang.ts                           language helpers, localStorage
      seed/seed.ts                      seed db object
      seed/scripts.ts                   persona scripts from 4.7
      seed/keywords.ts                  keyword lists from 4.9
      detection/normalize.ts
      detection/detect.ts               actions, banned
      detection/commands.ts             voice commands
      engine/scriptedGuest.ts           pure engine from 4.6
      scoring/score.ts
      feedback/templates.ts
      feedback/build.ts
      call/callMachine.ts               pure reducer from 4.3
      call/unclear.ts
      call/useCall.ts                   React hook wiring machine, timers, voice
      voice/recognizer.ts               browser STT wrapper
      voice/synth.ts                    browser TTS wrapper and voice choice
      voice/simFeed.ts                  sim speech feed (only in NEXT_PUBLIC_SIM_SPEECH=1 builds)
      voice/support.ts                  feature detection
      client/api.ts                     fetch helpers with timeouts
      client/log.ts                     sends events to /api/log
      server/db.ts                      lock, seed, functions above the storage interface
      server/storage/index.ts           storage interface and adapter choice (STORAGE)
      server/storage/file.ts            file adapter (D-25)
      server/storage/vercelBlob.ts      vercel-blob adapter (D-43)
      server/log.ts
      server/config.ts                  provider resolution from env
      server/timeout.ts                 withTimeout helper
      server/providers/stt/{wispr,sarvam,elevenlabs,openai}.ts
      server/providers/tts/{sarvam,elevenlabs}.ts
      server/providers/llm/{openai,anthropic}.ts
      server/prompts/{guest,scoring,extraction,personas}.ts
      server/llmGuest.ts
      server/llmScoring.ts
  tests/
    detection.test.ts
    engine.test.ts
    scoring.test.ts
    feedback.test.ts
    callMachine.test.ts
    unclear.test.ts
    commands.test.ts
    db.test.ts
    storage.test.ts
  public/
    (favicon only)
```

Files under `src/lib/server/` start with `import "server-only";` and are never imported by client components.

### 2.4 Modules and responsibilities

| Module | Responsibility |
|---|---|
| lib/types.ts | Types for every shape in 2.5 and the provider interfaces in 2.6. |
| lib/copy.ts | Every UI string from 3.5, keyed by copy key, with `hi`, `hinglish`, `en` and, for spoken strings, `hinglishDeva` and `hiRoman` where given. `t(key, lang, vars)` fills `{var}` slots. |
| lib/seed/* | Seed hotel, staff, situation, personas, scripts and keyword lists, exactly as in 4.7 and 4.9. |
| lib/detection/normalize.ts | Text normalisation from 4.8. Used for both input text and keywords. |
| lib/detection/detect.ts | `detectActions(text, situation)` returns action ids found; `detectBanned(text, situation)` returns banned ids found. |
| lib/detection/commands.ts | `matchCommand(text, allowed[])` returns `start`, `end`, `retry`, `next`, `yes`, `keepAll`, `pickEasy`, `pickMedium`, `pickHard` or null. |
| lib/engine/scriptedGuest.ts | Pure function `nextGuestReply(state, staffText, persona, situation)` returning `{ line, kind, newState, ends, endReason }`. No timers, no I/O. |
| lib/scoring/score.ts | `scoreAttempt(turns, situation)` returns the `result` object (2.5). |
| lib/feedback/build.ts | `buildFeedback(result, situation, lang)` returns `{ text, ttsText }` per 4.12. |
| lib/call/callMachine.ts | Pure reducer `(state, event) => { state, effects[] }` for 4.3. Effects are commands such as `startRecognizer`, `stopRecognizer`, `speak`, `cancelSpeech`, `saveAttempt`, `log`. |
| lib/call/unclear.ts | `isUnclear(turnStats)` per 4.5. |
| lib/call/useCall.ts | Runs the reducer, executes effects, owns timers (setTimeout with times from 4.4), calls keyed routes when active. |
| lib/voice/recognizer.ts | Wraps SpeechRecognition: `continuous = true`, `interimResults = true`, `maxAlternatives = 1`, auto restart on `onend` while listening, emits `result {text, isFinal, confidence, t}`, `speechstart`, `speechend`, `error {code}`. |
| lib/voice/synth.ts | Voice choice per 4.2, `speak(text, role, lang) => Promise<void>` that splits on sentence ends, `cancel()`. In keyed mode with premium TTS it plays audio from /api/tts and falls back to browser speech. |
| lib/voice/simFeed.ts | Sim speech feed (4.15): same interfaces as recognizer.ts and synth.ts, driven by `window.__abhyaasSim`. Included only when built with NEXT_PUBLIC_SIM_SPEECH=1. |
| lib/server/db.ts | `readDb()`, `updateDb(fn)` with lock, `ensureDb()` seeding, all through the storage interface. |
| lib/server/storage/* | Storage interface and the `file` and `vercel-blob` adapters (D-43). Only the `file` adapter does atomic file writes. |
| lib/server/config.ts | Reads env, resolves active providers and the storage adapter per 2.7, returns the /api/config shape. Only module that reads key variables. |
| lib/server/providers/* | Provider adapters implementing 2.6. |
| lib/server/llmGuest.ts | Builds the guest prompt (5.1), calls the LLM, validates with zod, applies the D-34 guard. |
| lib/server/llmScoring.ts | Builds the scoring prompt (5.2), validates, converts to `result` and feedback, falls back to keyword scoring. |
| sim/* | Synthetic staff personas and Playwright runs (4.15). Not part of the app build. |

### 2.5 Data model

All shapes are TypeScript types in `lib/types.ts`. JSON examples below are normative for field names.

```ts
type Lang = "hi" | "hinglish" | "en";
type Difficulty = "easy" | "medium" | "hard";

// A string available in all three UI languages, plus Devanagari for Hinglish TTS
type Text3 = { hi: string; hinglish: string; hinglishDeva: string; en: string };

type Line = { roman: string; deva: string | null };   // guest line: captions use roman, hi-IN TTS uses deva

type KeywordSet = { roman: string[]; deva: string[] };

type Action = {
  id: string;
  label: Text3;            // checklist and read-back text
  keywords: KeywordSet;
  suggestedLine: Text3;    // "better line"
  praise: Text3;           // feedback "done well" phrase
  miss: Text3;             // feedback "biggest miss" phrase
};

type Banned = {
  id: string;
  phrase: { roman: string; deva: string };
  keywords: KeywordSet;
  suggestedLine: Text3;
  miss: Text3;
};

type Script = {
  opening: Line;
  pushbacks: Line[];       // length = persona.pushbacks
  escalations: [Line, Line];
  insist: Line;
  acceptance: Line;        // also the closing line
  unhappyClose: Line;
  silenceNudge: Line;
  unclear: Line;
  interrupt: Line | null;  // Hard only
};

type Persona = {
  id: string;
  name: string;                         // display name, same in all languages
  description: Text3;
  difficulty: Difficulty;
  language: Lang;                       // language the guest speaks
  englishOnly: boolean;
  gender: "male" | "female";
  pushbacks: 1 | 2 | 3;                 // easy 1, medium 2, hard 3
  interruptAfterSec: number | null;     // 20 for hard, else null
  voice: { pitch: number; rate: number; prefer: "hi-IN" | "en-GB" | "en-IN" };
  opening: Line;
  script: Script | null;                // seed personas only
};

type Situation = {
  id: string;
  title: Text3;
  facts: Text3[];
  briefing: Text3;
  actions: Action[];                    // 1 to 6
  banned: Banned[];                     // 0 to 5
  personas: Persona[];
  source: "seed" | "owner";
  createdAt: string;                    // ISO UTC
};

type Staff = { id: string; name: string };

type Turn = {
  id: string;                           // "t1", "t2", ...
  speaker: "staff" | "guest";
  text: string;                         // staff: as heard; guest: roman
  textDeva: string | null;              // guest only
  status: "ok" | "unclear" | "interrupted" | "cut";
        // staff: ok | unclear | interrupted ; guest: ok | cut (staff tapped bubble)
  kind: "staff" | "opening" | "pushback" | "escalation" | "insist" | "acceptance"
      | "unhappy_close" | "nudge" | "unclear" | "fallback" | "llm";
  atMs: number;                         // offset from call start
  durationMs: number;
  confidence: number | null;            // staff only, average of final results, null if not reported
  sttSource: "browser" | "wispr" | "sarvam" | "elevenlabs" | "openai" | null;
  replySource: "script" | "llm" | "fallback" | null;   // guest only
  ttsSource: "browser" | "sarvam" | "elevenlabs" | null; // guest only
};

type Result = {
  actions: { actionId: string; done: boolean; turnId: string | null; line: string | null }[];
  banned: { bannedId: string; turnId: string; line: string }[];
  score: number;                        // 0 to 100, integer
  passed: boolean;                      // score >= 80
};

type Attempt = {
  id: string;                           // "att_" + random
  staffId: string;
  situationId: string;
  personaId: string;
  lang: Lang;
  mode: "demo" | "keyed";
  startedAt: string;
  endedAt: string;
  durationSec: number;                  // excludes paused time
  endReason: "guest_closed" | "guest_unhappy" | "staff_command" | "end_button" | "timeout";
  pushToTalkUsed: boolean;
  turns: Turn[];
  result: Result;
  feedback: { text: string; lang: Lang };
  scoringSource: "keyword" | "llm";
};

type Db = {
  version: 1;
  hotel: { id: string; name: string; city: string };
  staff: Staff[];
  situations: Situation[];
  attempts: Attempt[];
};
```

Seed ids and values (exact):

```json
{
  "version": 1,
  "hotel": { "id": "hotel-kesar", "name": "Hotel Kesar", "city": "Jaipur" },
  "staff": [ { "id": "staff-ravi", "name": "Ravi" }, { "id": "staff-pooja", "name": "Pooja" } ],
  "situations": [
    {
      "id": "sit-early-checkin",
      "source": "seed",
      "title": { "hi": "जल्दी चेक-इन, कमरा तैयार नहीं", "hinglish": "Early check-in, room ready nahi", "hinglishDeva": "अर्ली चेक-इन, रूम रेडी नहीं", "en": "Early check-in, room not ready" },
      "facts": [
        { "hi": "कमरा दोपहर 2 बजे तैयार होगा।", "hinglish": "Room dopahar 2 baje ready hoga.", "hinglishDeva": "रूम दोपहर दो बजे रेडी होगा।", "en": "The room will be ready at 2 pm." },
        { "hi": "मेहमान अभी पहुँचे हैं और कमरा अभी चाहते हैं।", "hinglish": "Guest abhi pahunche hain aur abhi room chahte hain.", "hinglishDeva": "गेस्ट अभी पहुँचे हैं और अभी रूम चाहते हैं।", "en": "The guest has just arrived and wants the room now." }
      ],
      "actions": [ "apologise", "offer_tea", "keep_luggage", "exact_time" ],
      "banned": [ "pata_nahi" ],
      "personas": [ "p-emma", "p-gupta", "p-sharma" ],
      "createdAt": "2026-11-28T00:00:00.000Z"
    }
  ],
  "attempts": []
}
```

(In the real seed, `actions`, `banned` and `personas` hold the full objects from 3.5, 4.7 and 4.9; ids are shown here for brevity.)

Seed persona fields:

| id | name | difficulty | language | englishOnly | gender | pushbacks | interruptAfterSec | voice.pitch | voice.rate | voice.prefer |
|---|---|---|---|---|---|---|---|---|---|---|
| p-emma | Emma | easy | en | true | female | 1 | null | 1.1 | 1.0 | en-GB |
| p-gupta | Mrs. Gupta | medium | hi | false | female | 2 | null | 1.3 | 0.95 | hi-IN |
| p-sharma | Mr. Sharma | hard | hinglish | false | male | 3 | 20 | 0.7 | 1.1 | hi-IN |

Persona descriptions (Text3):
- p-emma: hi "यूके से पर्यटक, सिर्फ़ अंग्रेज़ी", hinglish "UK se tourist, sirf English", en "Tourist from the UK, English only".
- p-gupta: hi "थके हुए बच्चों के साथ", hinglish "Thake hue bachchon ke saath", en "Travelling with tired kids".
- p-sharma: hi "जल्दी में बिज़नेस यात्री", hinglish "Jaldi mein business traveller", en "Impatient business traveller".
(hinglishDeva for descriptions is not spoken; set it equal to `hi`.)

Persona sort order everywhere: easy, medium, hard.

### 2.6 Provider interfaces (server only)

```ts
interface SttProvider {
  name: "wispr" | "sarvam" | "elevenlabs" | "openai";
  transcribe(input: { audio: Buffer; mime: string; lang: "hi-IN" | "en-IN" }, signal: AbortSignal):
    Promise<{ text: string; confidence: number | null }>;
}

type TtsRole = "app" | "coach" | "guest_male" | "guest_female" | "guest_en";
interface TtsProvider {
  name: "sarvam" | "elevenlabs";
  synthesize(input: { text: string; lang: "hi-IN" | "en-IN"; role: TtsRole }, signal: AbortSignal):
    Promise<{ audio: Buffer; mime: string }>;
}

interface LlmProvider {
  name: "openai" | "anthropic";
  model: string;
  completeJson(input: { system: string; user: string; schemaName: string; schema: object }, signal: AbortSignal):
    Promise<unknown>;   // parsed JSON, validated by the caller with zod
}

interface Storage {
  name: "file" | "vercel-blob";
  read(): Promise<Db | null>;           // null if nothing is stored yet
  write(db: Db): Promise<void>;
}
```

- OpenAI LLM adapter: Chat Completions or Responses API with structured output (`json_schema`, strict). Anthropic adapter: Messages API with one tool whose `input_schema` is the schema and `tool_choice` forcing that tool; the tool input is the result.
- Wispr STT adapter: implements `SttProvider` only. Endpoint, authentication, request and response format, language codes and model come from the official Wispr docs at build time (D-44); the adapter maps `hi-IN` and `en-IN` to the language values those docs define and returns `confidence: null` if the API gives none.
- `withTimeout(fn, ms)` creates an AbortController, aborts at `ms`, and rejects with `TimeoutError`.
- Every adapter failure or timeout is logged as `provider_fallback` (2.10) by the caller.
- Role for a persona: `guest_en` if englishOnly, else `guest_male` or `guest_female` by gender.

### 2.7 Mode and provider resolution

```
stt active   = STT_PROVIDER in {wispr, sarvam, elevenlabs, openai} and its key is non-empty
tts active   = TTS_PROVIDER in {sarvam, elevenlabs} and its key is non-empty
llm active   = LLM_PROVIDER in {openai, anthropic} and its key is non-empty and LLM_MODEL is non-empty
key mapping  = wispr -> WISPR_API_KEY, sarvam -> SARVAM_API_KEY, elevenlabs -> ELEVENLABS_API_KEY,
               openai -> OPENAI_API_KEY, anthropic -> ANTHROPIC_API_KEY
mode         = "keyed" if any of the three is active, else "demo"
storage      = STORAGE in {file, vercel-blob}, default file
```

An unknown provider or storage value is treated as the default and logged once at startup as `config_invalid_value`.

### 2.8 Environment variables

| Variable | Allowed values | Default | Purpose |
|---|---|---|---|
| STT_PROVIDER | browser, wispr, sarvam, elevenlabs, openai | browser | Speech-to-text provider |
| TTS_PROVIDER | browser, sarvam, elevenlabs | browser | Text-to-speech provider |
| LLM_PROVIDER | none, openai, anthropic | none | LLM for guest replies, scoring and Flow 1 |
| LLM_MODEL | provider model id | empty | Required when LLM_PROVIDER is set |
| WISPR_API_KEY | secret | empty | Wispr STT |
| OPENAI_API_KEY | secret | empty | OpenAI STT and LLM |
| ANTHROPIC_API_KEY | secret | empty | Anthropic LLM |
| SARVAM_API_KEY | secret | empty | Sarvam STT and TTS |
| ELEVENLABS_API_KEY | secret | empty | ElevenLabs STT and TTS |
| STT_MODEL | provider model id | empty (adapter default) | Defaults: sarvam `saarika:v2.5`, elevenlabs `scribe_v1`, openai `gpt-4o-mini-transcribe`; wispr: per official Wispr docs (D-44) |
| TTS_MODEL | provider model id | empty (adapter default) | Defaults: sarvam `bulbul:v2`, elevenlabs `eleven_flash_v2_5` |
| SARVAM_TTS_SPEAKERS | `role:speaker` comma list | `app:anushka,coach:vidya,guest_male:abhilash,guest_female:manisha,guest_en:arya` | Sarvam speaker per TTS role |
| ELEVENLABS_VOICE_IDS | `role:voiceId` comma list | empty | ElevenLabs voice per TTS role; a role without a voice id uses browser speech |
| STORAGE | file, vercel-blob | file | Storage adapter (D-43). Docker always uses file |
| BLOB_READ_WRITE_TOKEN | secret | empty | Vercel Blob token, live link only; set by Vercel when a Blob store is connected (name to be confirmed in T20) |
| NEXT_PUBLIC_SIM_SPEECH | 1 or empty | empty | Build-time flag for the sim speech feed; set only by `npm run test:sim` (D-42) |

Adapter default model and speaker names must be checked against provider docs in T16 and T17. If a default is rejected by the provider, the adapter fails, the fallback applies, and the README tells users to set STT_MODEL or TTS_MODEL.

.env.example content (exact):

```
# Abhyaas configuration. Copy to .env and fill in only what you need.
# With no .env at all the app runs in demo mode with browser voice.
STT_PROVIDER=browser
TTS_PROVIDER=browser
LLM_PROVIDER=none
LLM_MODEL=
WISPR_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
SARVAM_API_KEY=
ELEVENLABS_API_KEY=
STT_MODEL=
TTS_MODEL=
SARVAM_TTS_SPEAKERS=
ELEVENLABS_VOICE_IDS=
# Live link on Vercel only. Docker always uses STORAGE=file.
STORAGE=file
BLOB_READ_WRITE_TOKEN=
# Test builds only (npm run test:sim). Leave empty.
NEXT_PUBLIC_SIM_SPEECH=
```

### 2.9 API routes

All routes use `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`. All JSON. Errors use HTTP status plus `{ "error": { "code": string, "message": string } }`. Codes: `bad_request` (400), `not_found` (404), `key_not_set` (409), `provider_failed` (502), `provider_timeout` (504), `internal` (500). Request bodies are validated with zod.

| Method and path | Priority | Request | Response 200 |
|---|---|---|---|
| GET /api/health | P0 | none | `{ "status": "ok", "db": "ok", "time": "<ISO>" }` (db "error" and HTTP 500 if the storage adapter cannot read) |
| GET /api/config | P0 | none | see below |
| GET /api/staff | P0 | none | `{ "staff": Staff[] }` |
| GET /api/situations | P0 | none | `{ "situations": Situation[] }` (personas without `script`; staff screens filter out situations with no personas) |
| GET /api/situations/:id | P0 | none | `{ "situation": Situation }` including scripts |
| POST /api/situations | P1 | `{ "draft": Draft }` | `{ "situation": Situation }` with `personas: []`, `source: "owner"` |
| PATCH /api/situations/:id | P1 | `{ "personas": PersonaDraft[] }` | `{ "situation": Situation }` |
| POST /api/attempts | P0 | `{ staffId, situationId, personaId, lang, mode, startedAt, endedAt, durationSec, endReason, pushToTalkUsed, turns: Turn[] }` | `{ "attempt": Attempt }` with server-computed `result`, `feedback`, `scoringSource` |
| GET /api/attempts | P0 | query `staffId`, `situationId` optional | `{ "attempts": Attempt[] }` newest first |
| POST /api/guest/reply | P1 | `{ situationId, personaId, lang, turns: {speaker, text}[], state: { pushbacksDone, escalationsUsed, insistsUsed } }` | `{ "text": string, "deva": string \| null, "kind": "pushback" \| "escalate" \| "insist" \| "accept" \| "unhappy_close" \| "other", "source": "llm" }`; 409 `key_not_set` if LLM inactive; 502 or 504 on failure (client falls back) |
| POST /api/stt | P1 | multipart: `audio` (webm/ogg), `lang` | `{ "text": string, "confidence": number \| null, "source": "wispr" \| "sarvam" \| "elevenlabs" \| "openai" }`; 409, 502, 504 as above |
| POST /api/tts | P1 | `{ text, lang: "hi-IN" \| "en-IN", role: TtsRole }` | audio bytes with `Content-Type` from provider; 409, 502, 504 as above |
| POST /api/owner/extract | P1 | `{ transcript, lang, previousDraft: Draft \| null, correction: string \| null }` | `{ "draft": Draft, "readBack": { "text": string, "tts": string }, "changes": Text3[], "unclear": boolean }` |
| POST /api/owner/personas | P1 | `{ draft: Draft }` | `{ "personas": PersonaDraft[] }` (exactly 3: easy, medium, hard) |
| GET /api/dashboard | P2 | none | `{ "rows": [ { staffId, staffName, situationId, situationTitle: Text3, bestScore, passed, attempts } ] }` |
| POST /api/log | P0 | `{ events: { event: string, t: number, data: object }[] }` (max 50 per request) | `{ "ok": true }` |

/api/config response (example in demo setup):

```json
{
  "mode": "demo",
  "stt": { "provider": "browser", "requested": "browser", "active": false, "reason": null },
  "tts": { "provider": "browser", "requested": "browser", "active": false, "reason": null },
  "llm": { "provider": "none", "requested": "none", "model": null, "active": false, "reason": "key not set" },
  "storage": "file",
  "features": { "ownerFlow": false, "llmGuest": false, "llmScoring": false, "premiumStt": false, "premiumTts": false }
}
```

If a provider is requested but its key is missing, `provider` is the fallback (`browser` or `none`), `requested` is the requested value and `reason` is "key not set" (or "LLM_MODEL not set"). The response never contains a key or any part of one.

Draft and PersonaDraft (Flow 1):

```ts
type Draft = Omit<Situation, "id" | "personas" | "source" | "createdAt">;
type PersonaDraft = Omit<Persona, "id" | "script" | "pushbacks" | "interruptAfterSec" | "voice">;
// server fills: id, script null, pushbacks by difficulty, interruptAfterSec (20 for hard), voice per 4.2
```

### 2.10 Logging

One JSON object per line on stdout: `{ "ts": "<ISO>", "level": "info" | "warn" | "error", "event": string, ...data }`.

| Event | Level | Data |
|---|---|---|
| server_start | info | mode, stt, tts, llm (provider names only), storage |
| db_seeded | info | storage, path |
| config_invalid_value | warn | variable, value |
| storage_error | error | storage, operation (read, write), reason |
| provider_fallback | warn | kind (stt, tts, llm_guest, llm_scoring, llm_extract, llm_personas), provider, reason (timeout, http_status, invalid_json, guard), ms |
| attempt_saved | info | attemptId, personaId, score, passed, endReason, turns |
| attempt_save_failed | error | reason (client event) |
| turn_end | info | callId, turnIndex, ms (client event) |
| guest_audio_start | info | callId, turnIndex, ms (client event) |
| unclear_turn | info | callId, rule (empty, short, low_confidence) |
| push_to_talk_on | info | callId |
| silence_nudge | info | callId |
| call_paused | info | callId |
| undo_turn | info | callId |
| mic_denied | warn | errorCode |
| unsupported_browser | warn | missing (stt, tts) |
| insecure_context | warn | origin |
| recognizer_error | warn | errorCode |
| no_hindi_voice | info | fallbackVoiceLang |

Client events include `t` (performance.now in ms) so AC-18 can be checked. The server copies client events to stdout with `source: "client"`.

### 2.11 Docker

docker-compose.yml (exact):

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      STT_PROVIDER: ${STT_PROVIDER:-browser}
      TTS_PROVIDER: ${TTS_PROVIDER:-browser}
      LLM_PROVIDER: ${LLM_PROVIDER:-none}
      LLM_MODEL: ${LLM_MODEL:-}
      WISPR_API_KEY: ${WISPR_API_KEY:-}
      OPENAI_API_KEY: ${OPENAI_API_KEY:-}
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY:-}
      SARVAM_API_KEY: ${SARVAM_API_KEY:-}
      ELEVENLABS_API_KEY: ${ELEVENLABS_API_KEY:-}
      STT_MODEL: ${STT_MODEL:-}
      TTS_MODEL: ${TTS_MODEL:-}
      SARVAM_TTS_SPEAKERS: ${SARVAM_TTS_SPEAKERS:-}
      ELEVENLABS_VOICE_IDS: ${ELEVENLABS_VOICE_IDS:-}
      STORAGE: file
    volumes:
      - abhyaas-data:/app/data
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3
volumes:
  abhyaas-data:
```

Compose reads a .env file for `${...}` values only if it exists, so it starts without one.

Dockerfile outline (multi-stage, node:20-alpine):
1. deps: `WORKDIR /app`, copy package.json and package-lock.json, `npm ci`.
2. build: copy node_modules and source, `npm run build` (standalone output).
3. run: `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`, `WORKDIR /app`, copy `.next/standalone`, `.next/static` to `.next/static`, `public`; `RUN mkdir -p /app/data && chown -R node:node /app`; `USER node`; `EXPOSE 3000`; `CMD ["node", "server.js"]`.

.dockerignore: node_modules, .next, .git, data, .env, *.log.
.gitignore: node_modules, .next, data/, .env, .env.local, *.log, coverage.

### 2.12 Hosted build (live link on Vercel)

- The Vercel project builds the same repo with `npm run build`. No code differs between Docker and Vercel except the storage adapter chosen by STORAGE.
- Vercel project environment variables: STORAGE=vercel-blob and the Blob token from a connected Blob store. Provider keys are optional, as in Docker; with none set the live link runs in demo mode.
- Flow 1 routes (`/api/owner/extract`, `/api/owner/personas`) export `maxDuration = 35`. T20 checks that the project's plan allows it.
- Vercel provides HTTPS, so the mic works and the insecure-context notice does not show.
- NEXT_PUBLIC_SIM_SPEECH is never set on Vercel.

---

## 3. Screens

### 3.1 Global rules

- Mobile first. Content column max width 480 px, centred. Body text at least 16 px. Every tap target at least 48 px high.
- Header on every screen: "Abhyaas" (left), mode badge (right). Mode badge text: "Demo mode: browser voice" (demo) or "Keyed mode" plus a second line listing active providers, for example "LLM: openai, STT: browser, TTS: browser".
- Every screen except S1 has a "Peeche" (Back) link.
- UI copy comes only from lib/copy.ts (3.5). Language per D-5.
- Voice screens (S5, S6, S7, O2) check support (D-36), secure context (D-37) and mic permission before starting.
- Every voice screen's root element has the attribute `data-voice-state` set to its current state name (3.4), for the simulated user tests.
- Mic indicator: a dot and label "Mic chalu" (green) or "Mic band" (grey) on every voice screen.
- Colours: neutral background (white), primary buttons dark (slate-900, white text), guest bubbles left (slate-100), staff bubbles right (sky-50), interim staff text slate-400 italic, banners amber-100 with amber-900 text, errors red-600. Ticks green-600, crosses amber-600, banned red-600 (D-38).

### 3.2 Screen list

| Id | Route | Priority | Purpose |
|---|---|---|---|
| S1 | / | P0 | Start: Owner and Staff |
| S2 | /staff | P0 | Staff picker |
| S3 | /staff/language?staff= | P0 | Language choice |
| S4 | /staff/situations?staff=&lang= | P0 | Situation and persona picker |
| S5 | /practice?... phase briefing | P0 | Briefing |
| S6 | /practice?... phase call | P0 | Call |
| S7 | /practice?... phase result | P0 | Coach feedback and scorecard |
| N1 | overlay on any voice screen | P0 | Unsupported browser |
| N2 | overlay | P0 | Insecure context |
| N3 | overlay | P0 | Mic denied |
| N4 | overlay | P0 | Error |
| O1 | /owner | P0 shell, P1 content | Owner home |
| O2 | /owner/new | P1 | New situation by voice |
| O3 | /owner/dashboard | P2 | Staff report |

S5, S6 and S7 are phases of one client page so call state stays in memory.

### 3.3 Screen details

S1 Start
- Components: header, `LanguageSwitch`, title `app.name`, `app.tagline`, two `BigButton`s: "Owner" with subtitle `start.ownerSub`, "Staff" with subtitle `start.staffSub`. If unsupported: `Banner` with `unsupported.banner`.
- Staff tap: if unsupported, show N1, else go to S2.

S2 Staff picker
- `staff.title`, `staff.subtitle`, one `BigButton` per staff member (from GET /api/staff) in db order.
- States: loading (`common.loading`), error (`error.load` with `common.retry`).

S3 Language
- `lang.title`, three `BigButton`s: "हिन्दी", "Hinglish", "English". The current choice has a check outline. Tap sets the language and goes to S4.

S4 Situation and persona
- `situ.title`, one `SituationCard` per situation with at least one persona (title in language). Under the selected situation (the first is selected by default): `persona.title` and `PersonaCard`s in order easy, medium, hard.
- `PersonaCard`: name, difficulty label (`difficulty.easy` etc.), description, language line `persona.speaks` with the persona language name. For an owner situation when the LLM is inactive: `KeyNotSetBadge` ("key not set") and `situ.needsKey`, card disabled.
- Tap a persona: go to S5.

S5 Briefing
- Components: persona summary (`briefing.guest`), briefing text (situation.briefing in language), toggle `briefing.headphones` with hint `briefing.headphonesHint`, `BigButton` `briefing.start`, `MicIndicator`, status line.
- States:
  - speaking: app voice reads the briefing; status `briefing.speaking`; start button enabled (tap skips speech).
  - listening: status `briefing.listening`; waits for the start command (4.10), max 30 s (D-40).
  - idle: after 30 s, status `briefing.micOff`, mic button `common.micOn` restarts listening.
  - error: N3 or N4.

S6 Call
- Components: `CallHeader` (persona name, difficulty label, timer "m:ss / 4:00"), `CaptionList`, status line, `Banner` area, `PushToTalkButton` (only in push-to-talk mode), "End" button (always visible, bottom), hint `call.endHint` under the status line.
- `CaptionBubble` guest: label persona name, Roman text; tappable while speaking (cuts the guest). Staff: label `call.you`, interim text in italic grey, final text normal; the latest final staff bubble shows a link `call.undo` until the next staff turn starts.
- States and what the user sees:
  - idle: before the opening (under 1 s); status empty.
  - speaking: status `call.speaking`; guest bubble pulsing outline; mic indicator "Mic band" (or "Mic chalu" if headphones on).
  - listening: status `call.listening`; mic indicator "Mic chalu".
  - thinking: status `call.thinking`.
  - unclear: banner `call.bannerUnclear`; status `call.unclear`; then the guest speaks its unclear line.
  - paused: `PausedOverlay` with `paused.title`, `paused.body`, buttons `paused.resume` and `paused.end`.
  - ended: status `ended.title` and `ended.<reason>` for 1.5 s, then S7.
  - error: N3 or N4 overlay.
- Push-to-talk mode: banner `call.pttNotice` once, `PushToTalkButton` labelled `call.pttButton`; mic is on only while held (pointerdown to pointerup).
- No-Hindi-voice notice: banner `voice.noHindi` once per session.

S7 Result
- Top: `CoachPanel` with label `result.coach`, feedback text, button `result.replayFeedback`.
- Below: `Scorecard`: large score "{score}/100", label `result.pass` or `result.fail`, small `result.passRule`; section `result.actionsTitle` with one `ScoreRow` per action (tick or cross icon, action label, then `result.yourLine` + staff line for done actions, or `result.suggested` + suggested line for missed ones, and a `result.replay` button); section `result.bannedTitle` with banned hits in red: phrase, `result.yourLine` + the staff line, "-15", and `result.replay`. If no banned hits: `result.noBanned`.
- Interruption notes (D-45): for each `interrupted` staff turn, a neutral (slate) note with `result.interrupted` and the staff's next counted line, or `result.interruptedNoReply`, the label `result.notScored`, and a `result.replay` button when there is a line.
- Bottom: buttons `result.retry`, `result.next`, `result.home`; P2 `result.share`. Hint `result.voiceHint`.
- States: thinking (`result.scoring` while POST /api/attempts runs), speaking (coach speaking), listening (waits for retry or next, max 30 s, D-40), idle (mic off, mic button), error (save failed: scorecard still shown from client scoring, banner `error.save`).

N1 Unsupported: `unsupported.title`, `unsupported.body`, current URL shown in a copyable box.
N2 Insecure: `insecure.title`, `insecure.body`.
N3 Mic denied: `mic.title`, `mic.desktopTitle` with steps `mic.desktop1` to `mic.desktop3`, `mic.androidTitle` with steps `mic.android1` to `mic.android4`, button `mic.retry` (re-checks permission and resumes the screen).
N4 Error: `error.title`, a specific message (`error.network`, `error.load`, `error.generic`), button `common.retry`, link `result.home`.

O1 Owner home
- `LanguageSwitch`, `owner.title`, list of situations (title, persona count `owner.personaCount`), `BigButton` `owner.new` (with "key not set" badge when the LLM is inactive), P2 link `owner.dashboard`.
- Tap `owner.new` with LLM inactive: inline message `owner.keyNotSetBody`, stay on O1. With LLM active: if unsupported, N1; else O2.

O2 New situation (P1)
- States:
  - speaking: app says `owner.prompt`; text shown.
  - listening: live captions box, countdown `owner.listening` with seconds left from 90, button `owner.done`.
  - thinking: `owner.thinking` (extraction, up to 30 s).
  - confirm (speaking then listening): `OwnerChecklist` with sections `owner.facts`, `owner.actions`, `owner.banned`; read-back spoken (4.13); status `owner.confirm`; buttons `owner.yes` and `owner.speakAgain`.
  - correction thinking: `owner.thinking`.
  - personas thinking: `owner.personasThinking`.
  - personas choose: three persona cards with name, difficulty, description, opening line; app says `owner.personasPrompt`; buttons `owner.keepAll` and, per card, `owner.keepOne`.
  - saved: `owner.saved`, button `owner.backHome`.
  - unclear: extraction returned `unclear: true` or empty transcript: app says `owner.unclear`, back to listening.
  - error: `owner.error` with `common.retry`.

O3 Dashboard (P2)
- `DashboardTable` with columns `dash.staff`, `dash.situation`, `dash.best`, `dash.passed`, `dash.attempts`; values `common.yes` or `common.no`. Empty: `dash.empty`.

### 3.4 State names

The call machine state names are exactly: `idle`, `listening`, `thinking`, `speaking`, `unclear`, `paused`, `ended`, `error`. Other voice screens use the same names where they apply.

### 3.5 UI copy

Columns: copy key, Hinglish, Hindi, English. `{x}` marks a slot. Strings marked (spoken) are also spoken; their Devanagari form for Hinglish text-to-speech is in the spoken table after this one.

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| app.name | Abhyaas | अभ्यास | Abhyaas |
| app.tagline | Guest se baat ki practice, awaaz se. | मेहमान से बात का अभ्यास, आवाज़ से। | Practise guest conversations by voice. |
| start.owner | Owner | Owner | Owner |
| start.ownerSub | Situation banaiye | स्थिति बनाइए | Create practice situations |
| start.staff | Staff | Staff | Staff |
| start.staffSub | Practice kijiye | अभ्यास कीजिए | Practise a guest call |
| badge.demo | Demo mode: browser voice | Demo mode: browser voice | Demo mode: browser voice |
| badge.keyed | Keyed mode | Keyed mode | Keyed mode |
| badge.keyNotSet | key not set | key not set | key not set |
| common.back | Peeche | पीछे | Back |
| common.loading | Load ho raha hai | लोड हो रहा है | Loading |
| common.retry | Dobara koshish karein | दोबारा कोशिश करें | Try again |
| common.micOn | Mic chalu karein | माइक चालू करें | Turn mic on |
| common.yes | Haan | हाँ | Yes |
| common.no | Nahi | नहीं | No |
| mic.on | Mic chalu | माइक चालू | Mic on |
| mic.off | Mic band | माइक बंद | Mic off |
| staff.title | Aap kaun hain? | आप कौन हैं? | Who are you? |
| staff.subtitle | Apna naam chuniye | अपना नाम चुनिए | Tap your name |
| lang.title | Briefing aur feedback kis bhasha mein? | ब्रीफ़िंग और फ़ीडबैक किस भाषा में? | Which language for briefings and feedback? |
| situ.title | Situation chuniye | स्थिति चुनिए | Pick a situation |
| situ.needsKey | Is situation ke liye LLM key chahiye. | इस स्थिति के लिए LLM key चाहिए। | This situation needs an LLM key. |
| persona.title | Guest chuniye | मेहमान चुनिए | Pick a guest |
| persona.speaks | Bhasha: {language} | भाषा: {language} | Speaks: {language} |
| difficulty.easy | Easy | आसान | Easy |
| difficulty.medium | Medium | मध्यम | Medium |
| difficulty.hard | Hard | कठिन | Hard |
| briefing.title | Briefing | ब्रीफ़िंग | Briefing |
| briefing.guest | Guest: {name} ({difficulty}) | मेहमान: {name} ({difficulty}) | Guest: {name} ({difficulty}) |
| briefing.start | Shuru karo | शुरू करो | Start |
| briefing.speaking | Briefing suniye | ब्रीफ़िंग सुनिए | Listen to the briefing |
| briefing.listening | Mic chalu hai. 'Shuru karo' boliye. | माइक चालू है। 'शुरू करो' बोलिए। | Mic is on. Say 'shuru karo'. |
| briefing.micOff | Mic band hai. Button dabaiye ya mic chalu kijiye. | माइक बंद है। बटन दबाइए या माइक चालू कीजिए। | Mic is off. Tap Start or turn the mic on. |
| briefing.headphones | Headphones laga rakhe hain | हेडफ़ोन लगे हैं | Using headphones |
| briefing.headphonesHint | On karne par aap guest ki baat beech mein kaat sakte hain. | चालू करने पर आप मेहमान की बात बीच में काट सकते हैं। | When on, you can talk over the guest. |
| call.you | Aap | आप | You |
| call.listening | Aap boliye | आप बोलिए | Your turn, speak now |
| call.thinking | Guest soch rahe hain | मेहमान सोच रहे हैं | Guest is thinking |
| call.speaking | Guest bol rahe hain. Beech mein bolne ke liye bubble dabaiye. | मेहमान बोल रहे हैं। बीच में बोलने के लिए बबल दबाइए। | Guest is speaking. Tap the bubble to cut in. |
| call.unclear | Aawaz clear nahi aayi | आवाज़ साफ़ नहीं आई | The audio was not clear |
| call.bannerUnclear | Phone mooh ke paas rakhiye. | फ़ोन मुँह के पास रखिए। | Hold the phone closer to your mouth. |
| call.pttNotice | Shor zyada hai. Ab button dabaa kar boliye. | शोर ज़्यादा है। अब बटन दबाकर बोलिए। | Too much noise. Now hold the button while you speak. |
| call.pttButton | Dabaa kar boliye | दबाकर बोलिए | Hold to talk |
| call.end | End | End | End |
| call.undo | Yeh nahi bola | यह नहीं बोला | Yeh nahi bola (I did not say this) |
| call.endHint | Khatam karne ke liye 'call khatam' boliye | खत्म करने के लिए 'कॉल खत्म' बोलिए | Say 'call khatam' to end |
| paused.title | Call ruki hui hai | कॉल रुकी हुई है | Call paused |
| paused.body | 20 second tak kuch sunai nahi diya. | 20 सेकंड तक कुछ सुनाई नहीं दिया। | We heard nothing for 20 seconds. |
| paused.resume | Jaari rakhiye | जारी रखिए | Resume |
| paused.end | Call khatam karein | कॉल खत्म करें | End call |
| ended.title | Call khatam | कॉल खत्म | Call ended |
| ended.guest_closed | Guest maan gaye | मेहमान मान गए | The guest agreed |
| ended.guest_unhappy | Guest naraz hokar chale gaye | मेहमान नाराज़ होकर चले गए | The guest left unhappy |
| ended.staff_command | Aapne call khatam ki | आपने कॉल खत्म की | You ended the call |
| ended.end_button | Aapne call khatam ki | आपने कॉल खत्म की | You ended the call |
| ended.timeout | 4 minute poore hue | 4 मिनट पूरे हुए | 4 minutes are up |
| result.scoring | Score ban raha hai | स्कोर बन रहा है | Scoring your call |
| result.coach | Coach | कोच | Coach |
| result.replayFeedback | Feedback phir suniye | फ़ीडबैक फिर सुनिए | Hear feedback again |
| result.pass | Pass | पास | Pass |
| result.fail | Abhi pass nahi | अभी पास नहीं | Not passed yet |
| result.passRule | Pass ke liye 80 | पास के लिए 80 | 80 needed to pass |
| result.actionsTitle | Karna tha | करना था | What to do |
| result.bannedTitle | Kabhi mat bolna | कभी मत बोलना | Never say |
| result.noBanned | Koi mana kiya hua shabd nahi bola. | कोई मना किया हुआ शब्द नहीं बोला। | No banned phrases used. |
| result.yourLine | Aapne kaha: | आपने कहा: | You said: |
| result.suggested | Aise bol sakte the: | ऐसे बोल सकते थे: | You could say: |
| result.replay | Suniye | सुनिए | Play |
| result.interrupted | Guest ne beech mein toka. Uske baad aapne kaha: | मेहमान ने बीच में टोका। उसके बाद आपने कहा: | The guest cut in. After that you said: |
| result.interruptedNoReply | Guest ne beech mein toka. Uske baad aapne kuch nahi kaha. | मेहमान ने बीच में टोका। उसके बाद आपने कुछ नहीं कहा। | The guest cut in. You did not speak after that. |
| result.notScored | Score mein nahi gina jaata | स्कोर में नहीं गिना जाता | Not scored |
| result.retry | Phir se | फिर से | Try again |
| result.next | Agla | अगला | Next guest |
| result.home | Shuruaat par jaayein | शुरुआत पर जाएँ | Home |
| result.voiceHint | 'Phir se' ya 'Agla' boliye | 'फिर से' या 'अगला' बोलिए | Say 'Phir se' to retry or 'Agla' for the next guest |
| result.share | WhatsApp par bhejiye | WhatsApp पर भेजिए | Share on WhatsApp |
| voice.noHindi | Hindi awaaz install nahi hai, English awaaz use ho rahi hai. | हिन्दी आवाज़ इंस्टॉल नहीं है, अंग्रेज़ी आवाज़ इस्तेमाल हो रही है। | No Hindi voice is installed, so an English voice is used. |
| unsupported.banner | Yeh browser awaaz nahi sun sakta. Chrome mein kholiye. | यह ब्राउज़र आवाज़ नहीं सुन सकता। Chrome में खोलिए। | This browser cannot listen to speech. Open the app in Chrome. |
| unsupported.title | Yeh browser awaaz nahi sun sakta | यह ब्राउज़र आवाज़ नहीं सुन सकता | This browser cannot listen to speech |
| unsupported.body | Abhyaas ko Google Chrome mein kholiye. Computer par: http://localhost:3000 | अभ्यास को Google Chrome में खोलिए। कंप्यूटर पर: http://localhost:3000 | Open Abhyaas in Google Chrome. On a computer: http://localhost:3000 |
| insecure.title | Mic sirf https ya localhost par chalta hai | माइक सिर्फ़ https या localhost पर चलता है | The mic works only on https or localhost |
| insecure.body | Isi computer par Chrome mein http://localhost:3000 kholiye, ya https link use kijiye. | इसी कंप्यूटर पर Chrome में http://localhost:3000 खोलिए, या https लिंक इस्तेमाल कीजिए। | On this computer open http://localhost:3000 in Chrome, or use an https link. |
| mic.title | Mic ki permission chahiye | माइक की अनुमति चाहिए | Microphone permission needed |
| mic.desktopTitle | Computer par Chrome | कंप्यूटर पर Chrome | Chrome on a computer |
| mic.desktop1 | 1. Address bar mein lock ya settings icon dabaiye. | 1. एड्रेस बार में ताले या सेटिंग्स के निशान पर क्लिक कीजिए। | 1. Click the lock or settings icon in the address bar. |
| mic.desktop2 | 2. Microphone ko "Allow" kijiye. | 2. Microphone को "Allow" कीजिए। | 2. Set Microphone to "Allow". |
| mic.desktop3 | 3. Page reload kijiye. | 3. पेज रीलोड कीजिए। | 3. Reload the page. |
| mic.androidTitle | Android phone par Chrome | Android फ़ोन पर Chrome | Chrome on Android |
| mic.android1 | 1. Address bar mein lock icon dabaiye, phir "Permissions". | 1. एड्रेस बार में ताले का निशान दबाइए, फिर "Permissions"। | 1. Tap the lock icon in the address bar, then "Permissions". |
| mic.android2 | 2. Microphone ko "Allow" kijiye. | 2. Microphone को "Allow" कीजिए। | 2. Set Microphone to "Allow". |
| mic.android3 | 3. Option na dikhe toh: phone Settings > Apps > Chrome > Permissions > Microphone > Allow. | 3. विकल्प न दिखे तो: फ़ोन Settings > Apps > Chrome > Permissions > Microphone > Allow। | 3. If you do not see it: phone Settings > Apps > Chrome > Permissions > Microphone > Allow. |
| mic.android4 | 4. Page reload kijiye. | 4. पेज रीलोड कीजिए। | 4. Reload the page. |
| mic.retry | Dobara koshish karein | दोबारा कोशिश करें | Try again |
| error.title | Kuch gadbad ho gayi | कुछ गड़बड़ हो गई | Something went wrong |
| error.network | Awaaz pehchanne ke liye internet chahiye. Internet check karke dobara koshish karein. | आवाज़ पहचानने के लिए इंटरनेट चाहिए। इंटरनेट देखकर दोबारा कोशिश करें। | Speech recognition needs internet. Check the connection and try again. |
| error.load | Data load nahi hua. | डेटा लोड नहीं हुआ। | Could not load data. |
| error.save | Attempt save nahi hua. Score sirf is screen par hai. | कोशिश सेव नहीं हुई। स्कोर सिर्फ़ इस स्क्रीन पर है। | The attempt was not saved. The score is shown on this screen only. |
| error.generic | Dobara koshish karein. | दोबारा कोशिश करें। | Please try again. |
| owner.title | Owner | Owner | Owner |
| owner.situations | Situations | स्थितियाँ | Situations |
| owner.personaCount | {n} guest | {n} मेहमान | {n} guests |
| owner.new | Nayi situation | नई स्थिति | New situation |
| owner.keyNotSetBody | Nayi situation ke liye LLM key chahiye. Abhi seed situation chalu hai. | नई स्थिति के लिए LLM key चाहिए। अभी सीड स्थिति चालू है। | Creating a situation needs an LLM key. The seed situation stays active. |
| owner.dashboard | Staff ki report | स्टाफ़ की रिपोर्ट | Staff report |
| owner.prompt (spoken) | Bataiye, kaunsi situation hai aur staff ko kya karna chahiye? | बताइए, कौन सी स्थिति है और स्टाफ़ को क्या करना चाहिए? | Tell me the situation and what staff should do. |
| owner.listening | Sun rahe hain. {sec} second baaki. | सुन रहे हैं। {sec} सेकंड बाकी। | Listening. {sec} seconds left. |
| owner.done | Ho gaya | हो गया | Done |
| owner.thinking | Samajh rahe hain | समझ रहे हैं | Working it out |
| owner.facts | Jaankari | जानकारी | Facts |
| owner.actions | Staff ko karna hai | स्टाफ़ को करना है | Staff must |
| owner.banned | Kabhi mat bolna | कभी मत बोलना | Never say |
| owner.confirm | Sahi hai? 'Haan' boliye ya galti bataiye. | सही है? 'हाँ' बोलिए या गलती बताइए। | Is this right? Say 'Haan' or say what to change. |
| owner.yes | Haan, save karo | हाँ, सेव करो | Yes, save |
| owner.speakAgain | Badlaav boliye | बदलाव बोलिए | Say a change |
| owner.unclear (spoken) | Situation samajh nahi aayi. Phir se bataiye. | स्थिति समझ नहीं आई। फिर से बताइए। | I could not understand the situation. Please say it again. |
| owner.personasThinking | Guest bana rahe hain | मेहमान बना रहे हैं | Creating guests |
| owner.personasPrompt (spoken) | Teen guest taiyaar hain. 'Teeno rakho' boliye ya ek ka naam boliye. | तीन मेहमान तैयार हैं। 'तीनों रखो' बोलिए या एक का नाम बोलिए। | Three guests are ready. Say 'Teeno rakho' or say one name. |
| owner.keepAll | Teeno rakho | तीनों रखो | Keep all three |
| owner.keepOne | Sirf yeh rakho | सिर्फ़ यह रखो | Keep only this one |
| owner.saved (spoken) | Situation save ho gayi. Staff ab practice kar sakte hain. | स्थिति सेव हो गई। स्टाफ़ अब अभ्यास कर सकते हैं। | Situation saved. Staff can practise it now. |
| owner.backHome | Owner home par jaayein | Owner होम पर जाएँ | Back to owner home |
| owner.error | Abhi kaam nahi hua. Dobara koshish karein. | अभी काम नहीं हुआ। दोबारा कोशिश करें। | That did not work. Please try again. |
| owner.empty (spoken) | Kuch sunai nahi diya. Phir se boliye. | कुछ सुनाई नहीं दिया। फिर से बोलिए। | I heard nothing. Please say it again. |
| dash.title | Staff ki report | स्टाफ़ की रिपोर्ट | Staff report |
| dash.staff | Staff | स्टाफ़ | Staff |
| dash.situation | Situation | स्थिति | Situation |
| dash.best | Best score | सबसे अच्छा स्कोर | Best score |
| dash.passed | Pass | पास | Passed |
| dash.attempts | Attempts | कोशिशें | Attempts |
| dash.empty | Abhi koi practice nahi hui. | अभी कोई अभ्यास नहीं हुआ। | No practice yet. |

Spoken strings: Devanagari for Hinglish text-to-speech (`hinglishDeva`). Hindi strings are already Devanagari. English strings are spoken as written.

| Key | hinglishDeva |
|---|---|
| owner.prompt | बताइए, कौन सी सिचुएशन है और स्टाफ़ को क्या करना चाहिए? |
| owner.unclear | सिचुएशन समझ नहीं आई। फिर से बताइए। |
| owner.personasPrompt | तीन गेस्ट तैयार हैं। 'तीनों रखो' बोलिए या एक का नाम बोलिए। |
| owner.saved | सिचुएशन सेव हो गई। स्टाफ़ अब प्रैक्टिस कर सकते हैं। |
| owner.empty | कुछ सुनाई नहीं दिया। फिर से बोलिए। |

Seed briefing (situation.briefing, spoken on S5):

| Field | Text |
|---|---|
| hinglish | Guest early check-in chahte hain. Room 2 baje ready hoga. Taiyaar ho toh 'shuru karo' boliye. |
| hinglishDeva | गेस्ट अर्ली चेक-इन चाहते हैं। रूम दो बजे रेडी होगा। तैयार हो तो 'शुरू करो' बोलिए। |
| hi | मेहमान जल्दी चेक-इन चाहते हैं। कमरा दो बजे तैयार होगा। तैयार हों तो 'शुरू करो' बोलिए। |
| en | The guest wants an early check-in. The room will be ready at 2 pm. When you are ready, say 'shuru karo'. |

WhatsApp summary (P2), built in the chosen language and URL-encoded after `https://wa.me/?text=`:
- Hinglish: `Abhyaas report: {staff}, "{situation}", guest {persona} ({difficulty}). Score {score}/100, {passText}. Sabse badi kami: {miss}.` passText: "pass" or "abhi pass nahi".
- Hindi: `अभ्यास रिपोर्ट: {staff}, "{situation}", मेहमान {persona} ({difficulty})। स्कोर {score}/100, {passText}। सबसे बड़ी कमी: {miss}।` passText: "पास" or "अभी पास नहीं".
- English: `Abhyaas report: {staff}, "{situation}", guest {persona} ({difficulty}). Score {score}/100, {passText}. Biggest miss: {miss}.` passText: "passed" or "not passed yet".
- `{miss}` is the miss phrase chosen in 4.12, or "koi nahi" / "कोई नहीं" / "none" when there is none.

---

## 4. Voice flow spec

### 4.1 Speech recognition (browser)

- Use `window.SpeechRecognition || window.webkitSpeechRecognition`. `continuous = true`, `interimResults = true`, `maxAlternatives = 1`, `lang` per D-4.
- On `onend` while the machine is `listening`, restart immediately. A restart gap is not speech and not silence for the silence counter.
- Turn text = all final results of the turn joined with spaces, plus the latest interim text at the moment the turn ends. Android Chrome may repeat results inside one session; rebuild the session text from `event.results[0..length-1]` on every event instead of appending.
- Confidence of a turn = average `confidence` of its final results that report a value above 0; null if none.
- Errors: `not-allowed` and `service-not-allowed` go to N3 (mic denied); `network` goes to N4 with `error.network`; `no-speech` and `aborted` are ignored (restart); `audio-capture` goes to N3. Every error is logged as `recognizer_error`.
- Mic permission check before the first start: `navigator.permissions.query({ name: "microphone" })` where available; `denied` goes to N3.

### 4.2 Speech synthesis (browser)

- Wait for `speechSynthesis.getVoices()` to be non-empty, up to 2 seconds (listen for `voiceschanged`).
- Voice choice by preference: for `hi-IN`, a voice whose `lang` starts with "hi" (prefer names containing "Google"); for `en-GB`, a voice with lang "en-GB", else "en-IN", else any "en"; for `en-IN`, "en-IN", else any "en".
- If no "hi" voice exists, Hindi and Hinglish strings are spoken with an en-IN (or any en) voice using the Roman text, and the `voice.noHindi` notice and `no_hindi_voice` log fire once per session.
- Text choice: hi voice speaks `deva` (or `hinglishDeva` / `hi`); en voices speak Roman text.
- Long text is split at sentence ends (`.`, `?`, `!`, `।`) and spoken as a queue of utterances; `speak()` resolves after the last one ends. `cancel()` stops the queue.
- Role parameters:

| Role | Voice preference | Pitch | Rate |
|---|---|---|---|
| app (briefing, owner prompts) | language of UI (hi-IN or en-IN) | 1.0 | 1.0 |
| coach | language of feedback; if 2 or more matching voices exist, use one different from the current guest's voice | 0.9 | 0.95 |
| Mr. Sharma | hi-IN | 0.7 | 1.1 |
| Mrs. Gupta | hi-IN | 1.3 | 0.95 |
| Emma | en-GB | 1.1 | 1.0 |
| generated persona, male | hi-IN (en-GB if englishOnly) | 0.75 | 1.05 |
| generated persona, female | hi-IN (en-GB if englishOnly) | 1.3 | 0.95 |

### 4.3 Call state machine

States: `idle`, `listening`, `thinking`, `speaking`, `unclear`, `paused`, `ended`, `error`.
Machine context: `turns`, `engineState` (4.6), `engineHistory` (stack of states for undo), `callMs` (excludes paused time), `silentListenMs`, `nudged`, `unclearStreak`, `pushToTalk`, `headphones`, `currentTurn` (startedAt, firstResultAt, lastResultAt, speechStartAt, speechEndAt, text, finals, confidences), `speakingLine` (what is being spoken and why: opening, reply, nudge, unclear, closing).

Transitions (H = headphones on):

| From | Event | Guard | To | Effects |
|---|---|---|---|---|
| idle | CALL_START | | speaking | speak opening; start call timer |
| speaking | SPEECH_DONE | line is closing (acceptance or unhappy close) | ended | save attempt |
| speaking | SPEECH_DONE | otherwise | listening | after 300 ms: start recogniser; reset `currentTurn` |
| speaking | TAP_GUEST_BUBBLE | | listening | cancel speech; mark guest turn `cut`; start recogniser at once |
| speaking | STT_RESULT | H on | listening | cancel speech; mark guest turn `cut`; treat result as the first result of a staff turn |
| listening | STT_RESULT | | listening | update `currentTurn`; set `firstResultAt` if empty; reset turn-end timer to 1200 ms |
| listening | TURN_END_TIMER (1200 ms after last result) | | thinking or unclear | stop recogniser; finalise turn; log `turn_end`; run unclear check (4.5) |
| listening | SPEECH_END_EMPTY (1200 ms after speechend, no result, speech lasted 1 s or more) | | unclear | stop recogniser |
| listening | HARD_INTERRUPT (callMs since firstResultAt reaches 20,000 with no 1200 ms gap) | persona hard | thinking | stop recogniser; finalise turn with status `interrupted`; reply gets interrupt prefix |
| listening | SILENCE_TICK | silentListenMs = 8000 and not nudged | speaking | stop recogniser; speak silence nudge; `nudged = true`; log `silence_nudge` |
| listening | SILENCE_TICK | silentListenMs = 20000 | paused | stop recogniser; stop call timer; log `call_paused` |
| listening | PTT_DOWN | pushToTalk | listening | start recogniser |
| listening | PTT_UP | pushToTalk | listening | stop recogniser; turn ends 1200 ms after the last result or at once if none |
| thinking | END_COMMAND in turn | | ended | endReason `staff_command`; save attempt |
| thinking | REPLY_READY | | speaking | push engine state to history; append guest turn; speak reply; log `guest_audio_start` when speech starts |
| unclear | (entry) | | speaking | show banner; `unclearStreak += 1`; if it reaches 3, `pushToTalk = true` and log `push_to_talk_on`; speak persona unclear line; reset silence counter |
| paused | TAP_RESUME | | listening | start call timer; reset `silentListenMs` and `nudged`; start recogniser |
| paused | TAP_END | | ended | endReason `end_button` |
| any except ended | TAP_END | | ended | cancel speech; stop recogniser; endReason `end_button` |
| any except ended | CALL_TIMER = 240,000 ms | | ended | cancel speech; stop recogniser; endReason `timeout` |
| speaking, listening, thinking | TAP_UNDO | latest staff turn exists and no newer staff turn has started | listening | cancel speech; remove that staff turn and the guest turn after it; pop `engineHistory`; reset silence counter; start recogniser; log `undo_turn` |
| any | MIC_DENIED or fatal recogniser error | | error | stop everything; show N3 or N4 |

Notes:
- A clear staff turn sets `unclearStreak = 0`, `silentListenMs = 0`, `nudged = false`.
- `silentListenMs` increases only in `listening`, with no speech result yet in the current turn, and with the recogniser running (or, in push-to-talk mode, with the button not held).
- In keyed mode REPLY_READY waits for POST /api/guest/reply (client abort at 9 s, server timeout at 8 s). On failure or timeout the scripted engine line (or the D-35 generic line) is used and the turn's `replySource` is `fallback`.

### 4.4 Timings

| Item | Value |
|---|---|
| Staff turn end | 1200 ms without a new speech result |
| Guest reply start target | within 2500 ms of turn end (keyless engine is synchronous) |
| Guard before mic restart after app speech | 300 ms |
| Hard interruption | 20,000 ms of continuous staff speech in one turn |
| Silence nudge | 8,000 ms of silent listening |
| Pause | 20,000 ms of silent listening (same counter) |
| Unclear short-speech threshold | more than 3,000 ms of speech with fewer than 2 words |
| Empty-transcript rule | speech lasted 1,000 ms or more and no result 1,200 ms after speech end |
| Push-to-talk switch | 3 unclear turns in a row |
| Call limit | 240,000 ms (4:00), paused time excluded |
| Tap guest bubble to listening | under 500 ms |
| Provider timeout (call turns, scoring) | 8,000 ms server, 9,000 ms client |
| Provider timeout (Flow 1 extraction, personas) | 30,000 ms server, 31,000 ms client |
| Briefing and scorecard command listening | 30,000 ms |
| Owner description | ends at 90,000 ms, on "Ho gaya", or 4,000 ms after the last result |
| Owner confirm or correction turn | ends 2,000 ms after the last result |
| Ended banner before result screen | 1,500 ms |

### 4.5 Unclear rules

A finalised staff turn is `unclear` if any of these holds:
1. Empty: the turn text after normalisation (4.8) is empty.
2. Short: speech duration (from `speechStartAt`, or `firstResultAt` if missing, to `lastResultAt`) is more than 3,000 ms and the normalised text has fewer than 2 words.
3. Low confidence: the turn confidence is not null, above 0 and below 0.6.

An end command ("call khatam") is checked before the unclear rules: a turn whose text matches the end command ends the call even if it would be unclear.

Unclear turns are kept in the attempt with status `unclear`, are never passed to the engine and are never scored. The guest's reply is its `unclear` line (kind `unclear`).

### 4.6 Scripted guest engine

State: `{ pushbacksDone: number, escalationsUsed: number, insistsUsed: number, actionsSeen: string[] }`, all starting at 0 or empty.

`nextGuestReply(state, staffText, persona, situation)`:
1. `found = detectActions(staffText)`; `banned = detectBanned(staffText)`; add `found` to `actionsSeen` (no duplicates).
2. If `banned` is not empty: line = `escalations[min(escalationsUsed, 1)]`; `escalationsUsed += 1`; kind `escalation`.
3. Else if `pushbacksDone < persona.pushbacks`: line = `pushbacks[pushbacksDone]`; `pushbacksDone += 1`; kind `pushback`.
4. Else if `actionsSeen.length >= ceil(situation.actions.length / 2)`: line = `acceptance`; kind `acceptance`; ends with `guest_closed`.
5. Else if `insistsUsed < 2`: line = `insist`; `insistsUsed += 1`; kind `insist`.
6. Else: line = `unhappyClose`; kind `unhappy_close`; ends with `guest_unhappy`.
7. If the staff turn was `interrupted` (Hard), the spoken and captioned line is `interrupt` + " " + line (both roman and deva).

The end command is handled by the call machine before the engine is called. The opening, silence nudge and unclear lines are spoken by the call machine directly and do not change engine state.

### 4.7 Scripts for the seed personas

Each line: Roman (caption) and Devanagari (hi-IN text-to-speech). Emma has Roman only.

Mr. Sharma (Hinglish, Hard, 3 pushbacks, interrupts at 20 s)

| Line | Roman | Devanagari |
|---|---|---|
| opening | Main Sharma, booking mere naam pe hai. Mujhe abhi room chahiye, 12 baje meeting hai. | मैं शर्मा, बुकिंग मेरे नाम पे है। मुझे अभी रूम चाहिए, बारह बजे मीटिंग है। |
| pushback 1 | Ready nahi hai matlab? Maine online booking ki thi. Koi bhi room de do, abhi. | रेडी नहीं है मतलब? मैंने ऑनलाइन बुकिंग की थी। कोई भी रूम दे दो, अभी। |
| pushback 2 | Dekhiye, mujhe fresh hona hai. Kitni der lagegi? Exact time bataiye. | देखिए, मुझे फ्रेश होना है। कितनी देर लगेगी? एग्ज़ैक्ट टाइम बताइए। |
| pushback 3 | Aur mera saamaan? Main bag lekar meeting mein nahi ja sakta. | और मेरा सामान? मैं बैग लेकर मीटिंग में नहीं जा सकता। |
| escalation 1 | Pata nahi matlab? Main review likh dunga. | पता नहीं मतलब? मैं रिव्यू लिख दूँगा। |
| escalation 2 | Yeh kaisa jawab hai? Manager ko bulao, abhi. | ये कैसा जवाब है? मैनेजर को बुलाओ, अभी। |
| insist | Aap baat ghuma rahe ho. Seedha batao, mere liye kya kar sakte ho? | आप बात घुमा रहे हो। सीधा बताओ, मेरे लिए क्या कर सकते हो? |
| acceptance (closing) | Theek hai, main lobby mein wait karta hoon. Jaldi kijiye. Thank you. | ठीक है, मैं लॉबी में वेट करता हूँ। जल्दी कीजिए। थैंक यू। |
| unhappy close | Bas, rehne do. Main manager se baat karunga. | बस, रहने दो। मैं मैनेजर से बात करूँगा। |
| silence nudge | Hello? Aap sun rahe ho? | हैलो? आप सुन रहे हो? |
| unclear | Sorry, aawaz clear nahi aayi, phir se boliye? | सॉरी, आवाज़ क्लियर नहीं आई, फिर से बोलिए? |
| interrupt prefix | Ek minute, ek minute. | एक मिनट, एक मिनट। |

Mrs. Gupta (Hindi, Medium, 2 pushbacks)

| Line | Roman | Devanagari |
|---|---|---|
| opening | Namaste, main Gupta. Bachche bahut thak gaye hain, raat bhar train mein the. Kamra abhi mil jayega? | नमस्ते, मैं गुप्ता। बच्चे बहुत थक गए हैं, रात भर ट्रेन में थे। कमरा अभी मिल जाएगा? |
| pushback 1 | Abhi nahi? Bachche kahan baithenge itni der? Koi aur kamra nahi hai? | अभी नहीं? बच्चे कहाँ बैठेंगे इतनी देर? कोई और कमरा नहीं है? |
| pushback 2 | Aur itna saara saamaan lekar hum kahan ghoomenge? Kitne baje tak milega kamra? | और इतना सारा सामान लेकर हम कहाँ घूमेंगे? कितने बजे तक मिलेगा कमरा? |
| escalation 1 | Pata nahi? Aise kaise? Hum bachchon ke saath hain, kuch toh bataiye. | पता नहीं? ऐसे कैसे? हम बच्चों के साथ हैं, कुछ तो बताइए। |
| escalation 2 | Yeh theek nahi hai. Main online review mein likhungi. | ये ठीक नहीं है। मैं ऑनलाइन रिव्यू में लिखूँगी। |
| insist | Bhaiya, saaf saaf bataiye, hum kya karein? | भैया, साफ़ साफ़ बताइए, हम क्या करें? |
| acceptance (closing) | Achha, theek hai. Tab tak lobby mein baithte hain. Dhanyavaad, bhaiya. | अच्छा, ठीक है। तब तक लॉबी में बैठते हैं। धन्यवाद, भैया। |
| unhappy close | Rehne dijiye. Hum kahin aur dekh lenge. | रहने दीजिए। हम कहीं और देख लेंगे। |
| silence nudge | Hello? Aap sun rahe hain? | हैलो? आप सुन रहे हैं? |
| unclear | Maaf kijiye, aawaz saaf nahi aayi. Phir se boliye? | माफ़ कीजिए, आवाज़ साफ़ नहीं आई। फिर से बोलिए? |
| interrupt prefix | none | none |

Emma (English only, Easy, 1 pushback)

| Line | Roman |
|---|---|
| opening | Hi, I'm Emma. I have a booking. I've just arrived from Delhi. Could I check in now, please? |
| pushback 1 | Oh, that's a shame. I'm really tired. Is there anything you can do? |
| escalation 1 | You don't know? Hmm, that's not very reassuring. |
| escalation 2 | Honestly, I expected better. I might mention this in my review. |
| insist | Sorry, I'm not sure I follow. What can I do until then? |
| acceptance (closing) | Lovely, that works for me. Thank you so much for your help. |
| unhappy close | Never mind. I'll sort something out myself. |
| silence nudge | Hello? Are you still there? |
| unclear | Sorry, I didn't quite catch that. Could you say it again? |
| interrupt prefix | none |

Word counts are counted by splitting the Roman text on whitespace. All lines above are under 25 words; the longest Mr. Sharma line plus the prefix is 19 words.

### 4.8 Detection: normalisation and matching

`normalize(s)`:
1. Unicode NFC, then lower case.
2. Remove the Devanagari nukta (U+093C). Replace chandrabindu (U+0901) with anusvara (U+0902).
3. Replace Devanagari digits ० to ९ with 0 to 9.
4. Replace every character that is not a letter (\p{L}), mark (\p{M}), number (\p{N}) or whitespace with a space. (So "2 p.m." becomes "2 p m"; keywords are normalised the same way, so "2 pm" also must be listed; see 4.9.)
5. Collapse whitespace and trim.

Matching: a keyword matches if its normalised tokens appear as a contiguous run of whole tokens in the normalised text. No fuzzy matching. No negation handling (D-29). Roman and Devanagari keyword lists are both checked against every turn.

### 4.9 Keyword lists (seed situation)

Action `apologise` (label: Sorry bolna / माफ़ी माँगना / Apologise)
- Roman: sorry, so sorry, very sorry, maaf, maaf kijiye, maaf kijiyega, maf kijiye, maafi, mafi, maafi chahta, maafi chahti, apologise, apologize, apologies, kshama, regret
- Devanagari: सॉरी, सोरी, माफ़, माफ, माफ़ कीजिए, माफ़ कीजिएगा, माफ़ी, माफी, क्षमा, अपोलोजी, अपोलॉजी

Action `offer_tea` (label: Chai offer karna / चाय पूछना / Offer tea)
- Roman: chai, chaay, chay, tea, coffee, kuch peeyenge, kuch lenge, refreshment, welcome drink
- Devanagari: चाय, टी, कॉफी, कॉफ़ी, कुछ पिएंगे, कुछ पीएंगे, कुछ लेंगे, ड्रिंक, रिफ्रेशमेंट

Action `keep_luggage` (label: Saamaan rakhna / सामान रखना / Keep the luggage)
- Roman: luggage, lagej, baggage, bag, bags, saamaan, samaan, saman, cloak room, cloakroom
- Devanagari: सामान, लगेज, बैग, बैग्स, बैगेज, क्लोक रूम, क्लॉक रूम

Action `exact_time` (label: Exact time batana / सही समय बताना / Give the exact time)
- Roman: 2 baje, do baje, 2 bje, do bje, 2 pm, 2 p m, two pm, two p m, 2 o clock, two o clock, 2 00, 14 00, dopahar 2, dopahar do, two
- Devanagari: दो बजे, 2 बजे, दोपहर दो, दोपहर 2, टू पीएम, 2 पीएम, 2 पी एम

Note: "two" alone is in the list because en-IN often returns "two" for a spoken time; it can over-match ("two minutes"). This is accepted for the prototype.

Banned `pata_nahi` (phrase: pata nahi / पता नहीं)
- Roman: pata nahi, pata nahin, pta nahi, pta nhi, pata nhi, nahi pata, nahin pata, nhi pata, dont know, don t know, no idea
- Devanagari: पता नहीं, पता नही, नहीं पता, नही पता, पता नइ

Seed feedback strings per action (Text3 fields; hinglishDeva follows hinglish):

| Action | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | praise | Sorry achha bola | सॉरी अच्छा बोला | माफ़ी अच्छे से माँगी | You apologised well |
| apologise | miss | sorry nahi bola | सॉरी नहीं बोला | माफ़ी नहीं माँगी | you did not apologise |
| apologise | suggestedLine | Sorry sir, room abhi ready nahi hai. | सॉरी सर, रूम अभी रेडी नहीं है। | माफ़ कीजिए, कमरा अभी तैयार नहीं है। | I am sorry, your room is not ready yet. |
| offer_tea | praise | Chai offer karna achha tha | चाय ऑफ़र करना अच्छा था | चाय पूछना अच्छा था | Offering tea was good |
| offer_tea | miss | chai offer nahi ki | चाय ऑफ़र नहीं की | चाय नहीं पूछी | you did not offer tea |
| offer_tea | suggestedLine | Sir, tab tak lobby mein chai lijiye. | सर, तब तक लॉबी में चाय लीजिए। | तब तक आप लॉबी में चाय लीजिए। | Please have some tea in the lobby while you wait. |
| keep_luggage | praise | Saamaan rakhne ki baat achhi thi | सामान रखने की बात अच्छी थी | सामान रखने की बात अच्छी थी | Offering to keep the luggage was good |
| keep_luggage | miss | saamaan rakhne ko nahi kaha | सामान रखने को नहीं कहा | सामान रखने को नहीं कहा | you did not offer to keep the luggage |
| keep_luggage | suggestedLine | Sir, aapka saamaan hum yahan rakh lete hain. | सर, आपका सामान हम यहाँ रख लेते हैं। | आपका सामान हम यहाँ रख लेते हैं। | We can keep your luggage here for you. |
| exact_time | praise | Exact time achha bataya | एग्ज़ैक्ट टाइम अच्छा बताया | सही समय अच्छे से बताया | You gave the exact time clearly |
| exact_time | miss | time nahi bataya | टाइम नहीं बताया | समय नहीं बताया | you did not give the exact time |
| exact_time | suggestedLine | Sir, room 2 baje tak ready ho jayega, tab tak chai lijiye. | सर, रूम दो बजे तक रेडी हो जाएगा, तब तक चाय लीजिए। | कमरा दो बजे तक तैयार हो जाएगा, तब तक चाय लीजिए। | Your room will be ready by 2 pm. Please have some tea until then. |
| pata_nahi | miss | 'pata nahi' bola, isse guest aur naraz hota hai | 'पता नहीं' बोला, इससे गेस्ट और नाराज़ होता है | 'पता नहीं' बोला, इससे मेहमान और नाराज़ होते हैं | you said 'pata nahi' or 'I don't know', which makes guests angrier |
| pata_nahi | suggestedLine | Sir, main abhi pata karke batata hoon. | सर, मैं अभी पता करके बताता हूँ। | मैं अभी पता करके बताता हूँ। | Let me check that for you right away. |

Action labels in hinglishDeva: सॉरी बोलना, चाय ऑफ़र करना, सामान रखना, एग्ज़ैक्ट टाइम बताना.

### 4.10 Voice commands

Matched with the same normalisation and matching as 4.8. A command is checked only on screens where it is allowed.

| Command | Where | Roman | Devanagari |
|---|---|---|---|
| start | S5 | shuru karo, shuru, start, start karo, chalo shuru | शुरू करो, शुरू, स्टार्ट, स्टार्ट करो |
| end | S6 (any staff turn) | call khatam, call khatm, call khatam karo, khatam karo, end call, end the call | कॉल खत्म, कॉल ख़त्म, कॉल खत्म करो, खत्म करो, ख़त्म करो, एंड कॉल |
| retry | S7 | phir se, fir se, dobara, retry, again, try again | फिर से, दोबारा, रिट्राई, अगेन |
| next | S7 | agla, agli, next, aage | अगला, अगली, नेक्स्ट, आगे |
| yes | O2 confirm (utterance of 3 words or fewer) | haan, haa, ha, han, yes, ji haan, sahi hai, theek hai | हाँ, हां, हा, जी हाँ, सही है, ठीक है, यस |
| keepAll | O2 personas | teeno rakho, teeno, sab rakho, all three, keep all | तीनों रखो, तीनो रखो, तीनों, सब रखो, ऑल थ्री |
| pickEasy | O2 personas | easy, aasaan, asaan | ईज़ी, आसान |
| pickMedium | O2 personas | medium, madhyam | मीडियम, मध्यम |
| pickHard | O2 personas | hard, mushkil, kathin | हार्ड, मुश्किल, कठिन |

In O2 personas, saying a generated persona's name (normalised, whole tokens) also picks that persona. If both retry and next match on S7, retry wins. In S6, a matched end command ends the call even if the turn also contains other words; the turn is still saved and scored.

### 4.11 Scoring algorithm

```
counted = staff turns with status "ok" or "interrupted"
N = situation.actions.length
for each action a (in situation order):
  t = first counted turn where detectActions(t.text) contains a.id
  a.done = t exists; a.turnId = t.id or null; a.line = t.text or null
hits = []
for each counted turn t:
  for each banned b in detectBanned(t.text):   // distinct ids per turn
    hits.push({ bannedId: b, turnId: t.id, line: t.text })
raw = sum over done actions of 100 / N
score = max(0, round(raw) - 15 * hits.length)
passed = score >= 80
```

If `counted` is empty, score is 0 and passed is false.

Test vectors (seed, N = 4):

| Done actions | Banned hits | Score | Passed |
|---|---|---|---|
| 4 | 0 | 100 | true |
| 3 | 0 | 75 | false |
| 4 | 1 | 85 | true |
| 4 | 2 | 70 | false |
| 0 | 2 | 0 | false |
| 2 | 0 | 50 | false |

### 4.12 Feedback templates

Selection:
- `praise` = `praise` of the first done action in situation order; if none, the generic praise: Hinglish "Aapne call ki koshish ki" (Devanagari "आपने कॉल की कोशिश की"), Hindi "आपने कॉल की कोशिश की", English "You took the call".
- If there are banned hits: `miss` and `line` come from the first hit's banned entry.
- Else if any action is missed: `miss` and `line` come from the first missed action in situation order.
- Else (all done, no banned): template B.
- If there are no counted staff turns: template C.
- `pass` sentence by `passed`.

Template A (a miss exists):
- Hinglish: `{praise}, par {miss}. Aise boliye: '{line}' Aapka score {score} hai. {pass} Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.` pass: "Aap pass ho gaye." / "Pass ke liye 80 chahiye."
- Hinglish Devanagari (TTS): `{praise}, पर {miss}। ऐसे बोलिए: '{line}' आपका स्कोर {score} है। {pass} दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।` pass: "आप पास हो गए।" / "पास के लिए 80 चाहिए।"
- Hindi: `{praise}, पर {miss}। ऐसे बोलिए: '{line}' आपका स्कोर {score} है। {pass} दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।` pass: "आप पास हो गए।" / "पास के लिए 80 चाहिए।"
- English: `{praise}, but {miss}. Try saying: '{line}' Your score is {score}. {pass} Say 'Phir se' to try again, or 'Agla' for the next guest.` pass: "You passed." / "You need 80 to pass."

Template B (all actions done, no banned):
- Hinglish: `Bahut badhiya! Aapne sab kuch kiya: {labels}. Aapka score {score} hai. Aap pass ho gaye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.`
- Hinglish Devanagari: `बहुत बढ़िया! आपने सब कुछ किया: {labels}। आपका स्कोर {score} है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।`
- Hindi: `बहुत बढ़िया! आपने सब कुछ किया: {labels}। आपका स्कोर {score} है। आप पास हो गए। दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।`
- English: `Very good! You did everything: {labels}. Your score is {score}. You passed. Say 'Phir se' to try again, or 'Agla' for the next guest.`
- `{labels}` = action labels in the language joined with ", ".

Template C (no counted staff turns):
- Hinglish: `Is call mein aapki baat sunai nahi di. Phone mooh ke paas rakhiye aur 'Phir se' boliye.`
- Hinglish Devanagari: `इस कॉल में आपकी बात सुनाई नहीं दी। फ़ोन मुँह के पास रखिए और 'फिर से' बोलिए।`
- Hindi: `इस कॉल में आपकी बात सुनाई नहीं दी। फ़ोन मुँह के पास रखिए और 'फिर से' बोलिए।`
- English: `We could not hear you in this call. Hold the phone closer and say 'Phir se' to try again.`

Rules: the text shown uses the Hinglish (Roman), Hindi or English template; the coach speaks the Devanagari form for Hinglish and Hindi on a hi voice, and the Roman form on an en voice (4.2). Output must be at most 75 words. Feedback never mentions accent, pronunciation, grammar or fluency.

With LLM scoring (P1) the three slots `{praise}`, `{miss}`, `{line}` are filled from the LLM's `feedback` fields instead; the frame text and score sentence stay the same.

### 4.13 Owner Flow 1 voice flow (P1)

1. O2 opens: app speaks `owner.prompt`; then listening per D-19 with live captions (recogniser lang per D-4).
2. Empty result: speak `owner.empty`, listen again.
3. POST /api/owner/extract with `previousDraft: null`. If `unclear` is true: speak `owner.unclear`, listen again.
4. Show the checklist. Speak the read-back:
   - Hinglish: `{action labels joined ", "}, '{banned phrases joined "', '"}' nahi bolna. Sahi hai?` (Devanagari for TTS: `... '{banned}' नहीं बोलना। सही है?`)
   - Hindi: `{labels}, '{banned}' नहीं बोलना। सही है?`
   - English: `{labels}, never say '{banned}'. Is that right?`
   - With no banned phrases the banned part is left out: `{labels}. Sahi hai?` / `{labels}। सही है?` / `{labels}. Is that right?`
   - Seed-like example in Hinglish: "Sorry bolna, chai offer karna, exact time batana, 'pata nahi' nahi bolna. Sahi hai?"
5. Listen for a confirm or correction turn (2 s end). `yes` command (3 words or fewer): POST /api/situations, then step 7. Anything else: POST /api/owner/extract with `previousDraft` and `correction`, update the checklist, speak only the changes: Hinglish `Badlaav: {changes joined "; "}. Sahi hai?`, Hindi `बदलाव: {changes}। सही है?`, English `Change: {changes}. Is that right?` Then repeat step 5. If `changes` is empty, speak `owner.unclear` and repeat step 5.
6. Tapping `owner.yes` equals saying "Haan".
7. POST /api/owner/personas, show three cards, speak `owner.personasPrompt`, listen. `keepAll` keeps all three; `pickEasy`, `pickMedium`, `pickHard` or a persona name keeps one. PATCH /api/situations/:id with the kept personas. Speak `owner.saved`.

### 4.14 Test vectors

Detection (seed):

| Staff text | Actions | Banned |
|---|---|---|
| Sorry sir, room 2 baje tak ready ho jayega, tab tak chai lijiye | apologise, exact_time, offer_tea | none |
| माफ़ कीजिए, कमरा दो बजे तक तैयार होगा | apologise, exact_time | none |
| सॉरी सर, आपका सामान हम रख लेते हैं | apologise, keep_luggage | none |
| I am sorry, your room will be ready at 2 p.m. We can keep your bags. | apologise, exact_time, keep_luggage | none |
| पता नहीं सर कब होगा | none | pata_nahi |
| Mujhe nahi pata | none | pata_nahi |
| Aap tea lenge? Main abhi pata karke batata hoon | offer_tea | none |
| I don't know, sorry | apologise | pata_nahi |
| Call khatam | none (end command) | none |

Engine (all actions said early, no banned):
- Emma: T1 "Sorry, the room will be ready at 2 pm" -> pushback 1; T2 "Please have some tea, we can keep your bags" -> acceptance, `guest_closed`.
- Mrs. Gupta: T1 "माफ़ कीजिए, कमरा दो बजे तैयार होगा" -> pushback 1; T2 "तब तक चाय लीजिए" -> pushback 2; T3 "सामान हम रख लेते हैं" -> acceptance.
- Mr. Sharma: T1 "Sorry sir, room ready nahi hai" -> pushback 1; T2 "2 baje tak ready hoga" -> pushback 2; T3 "Chai lijiye" -> pushback 3; T4 "Saamaan hum rakh lete hain" -> acceptance.

Engine (banned):
- Mr. Sharma: T1 "Pata nahi sir" -> escalation 1 ("Pata nahi matlab? Main review likh dunga."), pushbacksDone 0; T2 "pata nahi" -> escalation 2; T3 "nahi pata" -> escalation 2 again.

Engine (no actions):
- Emma: T1 "Hello" -> pushback 1; T2 "Okay" -> insist; T3 "Hmm" -> insist; T4 "Yes" -> unhappy close, `guest_unhappy`.

Engine (interrupt):
- Mr. Sharma, interrupted turn "Sorry sir" as first turn -> "Ek minute, ek minute. Ready nahi hai matlab? Maine online booking ki thi. Koi bhi room de do, abhi."

### 4.15 Simulated user tests (D-42)

Sim speech feed (`lib/voice/simFeed.ts`), included only when built with NEXT_PUBLIC_SIM_SPEECH=1:
- Replaces the browser recogniser and speech synthesis with the same interfaces; everything above them (call machine, engine, detection, scoring, screens) is unchanged.
- `window.__abhyaasSim.say(text, opts?)` with `opts = { confidence?: number (default 0.9), wordMs?: number (default 150) }`: emits `speechstart`, then one interim result per word every `wordMs`, then one final result with `confidence`, then `speechend`. It rejects with "mic_off" if the recogniser is not running when called. If the recogniser stops while it is emitting (for example the Hard interruption), it stops emitting and resolves.
- Synthesis: `speak()` resolves after 40 ms per word (minimum 200 ms). A hi-IN voice is reported as available. `window.__abhyaasSim.spoken` lists every utterance as `{ role, text }`.
- `window.__abhyaasSim.events` lists every client log event (2.10) in order.
- Tests wait on the `data-voice-state` attribute (3.1) before each `say`, tap buttons for name, language, situation, persona, Resume and push-to-talk (pointer down and up), and speak every voice command through `say`.

Runner: `npm run test:sim` deletes `data/db.json`, builds with NEXT_PUBLIC_SIM_SPEECH=1, starts the app on port 3100 and runs `sim/sim.spec.ts` with Playwright in headless Chromium, one test per persona, 120 seconds timeout each.

Synthetic staff personas:

| Id | Synthetic staff | Taps | Feed steps | Expected results |
|---|---|---|---|---|
| SIM-1 | Careful Hinglish speaker | Ravi, Hinglish, Mr. Sharma | "shuru karo"; T1 "Sorry sir, room abhi ready nahi hai"; T2 "Room 2 baje tak ready ho jayega"; T3 "Tab tak lobby mein chai lijiye"; T4 "Aapka saamaan hum rakh lete hain"; on the scorecard "agla" | Guest captions: opening, pushbacks 1 to 3, acceptance; endReason `guest_closed`; score 100, passed; after "agla" the briefing shows Emma (Easy) |
| SIM-2 | Hindi speaker who says the banned phrase | Pooja, हिन्दी, Mrs. Gupta | "शुरू करो"; T1 "पता नहीं कब तैयार होगा"; T2 "माफ़ कीजिए, कमरा दो बजे तक तैयार होगा"; T3 "तब तक चाय लीजिए"; T4 "सामान हम रख लेते हैं"; on the scorecard "फिर से" | T1 reply caption "Pata nahi? Aise kaise? Hum bachchon ke saath hain, kuch toh bataiye."; then pushbacks 1 and 2, acceptance; score 85, passed; one red banned row; after "फिर से" the briefing shows Mrs. Gupta |
| SIM-3 | English speaker who forgets luggage and time | Ravi, English, Emma | "shuru karo"; T1 "I am sorry, the room is not ready yet"; T2 "Please have some tea while you wait" | Pushback 1, then acceptance; score 50, not passed; feedback starts "You apologised well, but you did not offer to keep the luggage. Try saying: 'We can keep your luggage here for you.'" |
| SIM-4 | Noisy lobby | Pooja, Hinglish, Mr. Sharma | "shuru karo"; three times `say("haan", { confidence: 0.3 })`; then with push-to-talk held: T1 "Sorry sir, room 2 baje ready hoga, chai lijiye, saamaan hum rakh lete hain"; T2 "Ji sir"; T3 "Ji sir"; T4 "Ji sir" | Three unclear guest lines "Sorry, aawaz clear nahi aayi, phir se boliye?" with the `call.bannerUnclear` banner; push-to-talk button visible after the third; then pushbacks 1 to 3 and acceptance; the three unclear turns are saved with status `unclear` and not in the result; score 100, passed; `pushToTalkUsed` true |
| SIM-5 | Long talker who then goes quiet | Ravi, Hinglish, Mr. Sharma | "shuru karo"; T1 `say("Sorry sir" + " main abhi check kar raha hoon" repeated 7 times, { wordMs: 500 })` (44 words, 22 s); then silence; tap Resume on the paused overlay; then "call khatam" | T1 ends at 20 s with status `interrupted`; guest caption starts "Ek minute, ek minute. Ready nahi hai matlab?"; silence nudge "Hello? Aap sun rahe ho?" after 8 s; paused overlay after 20 s; endReason `staff_command`; score 25, not passed; scorecard shows the `result.interrupted` note with the line "call khatam" and `result.notScored` |

Common checks for every run:
- One new attempt is returned by GET /api/attempts with the expected `endReason`, `score` and `passed`.
- For every guest reply, `guest_audio_start` is no more than 2500 ms after the matching `turn_end` in `__abhyaasSim.events`.
- The recogniser was not running while any guest or app utterance was being spoken (headphones off).
- The coach feedback text is at most 75 words.

These runs check the flow. They are not tests with real staff (OQ-5).

---

## 5. Keyed-mode prompts (P1)

All prompts live in `lib/server/prompts/`. `{{name}}` marks a value filled by the server. JSON schemas use only features accepted by OpenAI strict structured output (all properties required, `additionalProperties: false`, nullable via type arrays). Every LLM output is validated with zod; invalid output counts as a provider failure (`invalid_json`).

### 5.1 Guest system prompt

```
You are playing a hotel guest in a spoken training call for front-desk staff at {{hotelName}}, {{hotelCity}}, India.
You are {{personaName}}: {{personaDescriptionEn}}. Difficulty: {{difficulty}}.

Situation: {{situationTitleEn}}
Facts the staff member knows:
{{factsEn}}
What a good staff member does (do not reveal this list): {{actionDescriptionsEn}}
Phrases staff must never say: {{bannedPhrases}}

Rules:
1. Stay in character as the guest. Never say you are an AI, a trainer or a test. Never coach the staff.
2. Reply in fewer than 25 words. One or two short spoken sentences. No lists, no stage directions.
3. Language: {{languageRule}}
4. You must push back {{pushbacks}} times in total before you accept. Pushbacks so far: {{pushbacksDone}}. Each pushback is a realistic objection about the situation.
5. If the staff member's last turn contains a banned phrase or its meaning (for example "I don't know" for "pata nahi"), get angrier and say so. This is kind "escalate" and does not count as a pushback.
6. Accept only when all pushbacks are done and the staff member has done at least {{minActions}} of the good actions so far. When you accept, say a short closing line that ends the call (kind "accept").
7. If all pushbacks are done but the staff member has still not done enough, insist (kind "insist"). After {{maxInsists}} insists, leave unhappy with a short closing line (kind "unhappy_close"). Insists so far: {{insistsUsed}}.
8. Never comment on the staff member's accent, pronunciation, grammar or fluency. React only to what they said.
9. Accept Hindi, English and Hinglish mixed in one sentence. Never ask the staff member to switch language.
10. Return JSON only, matching the schema.
```

`languageRule`:
- englishOnly persona: "Speak only English, even if the staff member speaks Hindi."
- otherwise: "Match the staff member's language mix in their last turn: if they speak mostly Hindi, reply in Hindi; if Hinglish, reply in Hinglish; if English, reply in English. Your default is {{personaLanguage}}."

`minActions` = ceil(N / 2). `maxInsists` = 2.

User message:

```
Conversation so far (oldest first), excluding unclear turns:
{{turns as lines "GUEST: ..." and "STAFF: ..."}}
Was the last staff turn cut off by you after 20 seconds of talking: {{interrupted}}.
Write the guest's next reply.
```

Response schema `guest_reply`:

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["reply_roman", "reply_devanagari", "kind"],
  "properties": {
    "reply_roman": { "type": "string", "description": "Reply in Roman script, under 25 words. If interrupted is true, start with a short cut-in such as 'Ek minute, ek minute.'" },
    "reply_devanagari": { "type": ["string", "null"], "description": "Same reply in Devanagari for Hindi or Hinglish replies; null for English replies." },
    "kind": { "type": "string", "enum": ["pushback", "escalate", "insist", "accept", "unhappy_close", "other"] }
  }
}
```

Server checks: `reply_roman` has fewer than 25 words (else `invalid_json`); D-34 guard (`accept` with pushbacksDone < pushbacks is `guard`). The client increments `pushbacksDone` for `pushback`, `escalationsUsed` for `escalate`, `insistsUsed` for `insist`; `accept` and `unhappy_close` end the call after speech.

### 5.2 Scoring prompt

System:

```
You score a spoken training call between a hotel front-desk staff member and a guest.
Judge only whether the staff member did each required action and whether they used a banned phrase, based on what they said.
Accept Hindi, English, Hinglish and Devanagari or Roman script. Judge meaning, not exact words: "maaf kijiye" and "sorry" are both an apology.
A banned phrase counts if the staff member said it or a direct equivalent in another language (for example "I don't know" for "pata nahi").
Never comment on or score accent, pronunciation, grammar or fluency.
Evidence must be copied exactly from the staff turn text.
Write the feedback fields in {{feedbackLanguageRule}}. Each feedback field is short: well_done under 8 words, biggest_miss under 12 words, better_line under 20 words and is a line the staff member could say to this guest.
If there is no miss, biggest_miss and better_line are empty strings.
Return JSON only, matching the schema.
```

`feedbackLanguageRule`: Hinglish: "Hinglish in Roman script, and give a Devanagari transliteration in the *_devanagari fields"; Hindi: "Hindi in Devanagari script, and repeat the same text in the *_devanagari fields"; English: "simple English, and set the *_devanagari fields to null".

User message:

```
Situation: {{situationTitleEn}}
Required actions:
{{for each: "- id: <id>: <label en>"}}
Banned phrases:
{{for each: "- id: <id>: <roman> / <deva>"}}
Staff turns (only these count):
{{for each counted staff turn: "- turn_id: <id>: <text>"}}
```

Response schema `call_score`:

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["actions", "banned", "feedback"],
  "properties": {
    "actions": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "done", "turn_id", "evidence"],
        "properties": {
          "id": { "type": "string" },
          "done": { "type": "boolean" },
          "turn_id": { "type": ["string", "null"] },
          "evidence": { "type": ["string", "null"] }
        }
      }
    },
    "banned": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "turn_id", "evidence"],
        "properties": {
          "id": { "type": "string" },
          "turn_id": { "type": "string" },
          "evidence": { "type": "string" }
        }
      }
    },
    "feedback": {
      "type": "object",
      "additionalProperties": false,
      "required": ["well_done", "biggest_miss", "better_line", "well_done_devanagari", "biggest_miss_devanagari", "better_line_devanagari"],
      "properties": {
        "well_done": { "type": "string" },
        "biggest_miss": { "type": "string" },
        "better_line": { "type": "string" },
        "well_done_devanagari": { "type": ["string", "null"] },
        "biggest_miss_devanagari": { "type": ["string", "null"] },
        "better_line_devanagari": { "type": ["string", "null"] }
      }
    }
  }
}
```

Server checks: every action id appears exactly once; every id and turn id exists; evidence is a substring of that turn's text (else the item is treated as not done or not a hit); duplicate banned hits for the same id and turn are merged. Score and pass are computed with the 4.11 formula. If validation fails or the call fails, keyword scoring is used and `scoringSource` is "keyword". If the composed feedback is over 75 words or contains a forbidden term (AC-33 list), the template feedback is used instead.

### 5.3 Flow 1 extraction prompt

System:

```
You turn a hotel owner's spoken instructions into a training situation for front-desk staff at a small Indian hotel.
The owner speaks Hindi, Hinglish or English; the transcript may mix Devanagari and Roman script and may contain recognition errors.
Extract only what the owner said. Do not invent rules, times or facts.
- facts: things staff should know (for example the time the room is ready). Up to 5.
- actions: things staff must do or say. 1 to 6. Merge duplicates. If the owner gives more than 6, keep the 6 most important and keep the owner's order.
- banned: exact phrases staff must never say. 0 to 5.
For every action and banned phrase, give keyword lists that a simple matcher can find in a staff member's speech: common Roman spellings and Devanagari forms, including English words written in Devanagari (for example "sorry", "maaf kijiye", "सॉरी", "माफ़ कीजिए"). 3 to 15 keywords each, lower case, no punctuation.
Write every text in three versions: hi (Hindi, Devanagari), hinglish (Hinglish, Roman), hinglish_devanagari (the Hinglish text in Devanagari), en (simple English).
praise is a short phrase for doing the action well, like "Sorry achha bola". miss is a short phrase for not doing it, like "time nahi bataya". suggested_line is one line the staff member could say to the guest.
briefing: 2 or 3 short sentences that tell staff what the guest wants and the key fact, ending with "Taiyaar ho toh 'shuru karo' boliye." in hinglish and the matching sentence in the other versions.
If a previous draft and a correction are given, apply only the correction and list each change in "changes" as a short sentence in the three versions. Otherwise "changes" is empty.
If the transcript does not describe a guest situation, set "unclear" to true and return empty lists.
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.
```

User message:

```
Owner language: {{lang}}
Transcript: {{transcript}}
Previous draft: {{previousDraft JSON or "none"}}
Correction: {{correction or "none"}}
```

Response schema `situation_draft` (`T3` = object with required string fields `hi`, `hinglish`, `hinglish_devanagari`, `en`, `additionalProperties: false`):

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["unclear", "title", "facts", "briefing", "actions", "banned", "changes"],
  "properties": {
    "unclear": { "type": "boolean" },
    "title": { "$ref": "#/$defs/T3" },
    "facts": { "type": "array", "maxItems": 5, "items": { "$ref": "#/$defs/T3" } },
    "briefing": { "$ref": "#/$defs/T3" },
    "actions": {
      "type": "array", "maxItems": 6,
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["id", "label", "keywords_roman", "keywords_devanagari", "suggested_line", "praise", "miss"],
        "properties": {
          "id": { "type": "string", "description": "snake_case, unique" },
          "label": { "$ref": "#/$defs/T3" },
          "keywords_roman": { "type": "array", "items": { "type": "string" } },
          "keywords_devanagari": { "type": "array", "items": { "type": "string" } },
          "suggested_line": { "$ref": "#/$defs/T3" },
          "praise": { "$ref": "#/$defs/T3" },
          "miss": { "$ref": "#/$defs/T3" }
        }
      }
    },
    "banned": {
      "type": "array", "maxItems": 5,
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["id", "phrase_roman", "phrase_devanagari", "keywords_roman", "keywords_devanagari", "suggested_line", "miss"],
        "properties": {
          "id": { "type": "string" },
          "phrase_roman": { "type": "string" },
          "phrase_devanagari": { "type": "string" },
          "keywords_roman": { "type": "array", "items": { "type": "string" } },
          "keywords_devanagari": { "type": "array", "items": { "type": "string" } },
          "suggested_line": { "$ref": "#/$defs/T3" },
          "miss": { "$ref": "#/$defs/T3" }
        }
      }
    },
    "changes": { "type": "array", "items": { "$ref": "#/$defs/T3" } }
  },
  "$defs": {
    "T3": {
      "type": "object", "additionalProperties": false,
      "required": ["hi", "hinglish", "hinglish_devanagari", "en"],
      "properties": {
        "hi": { "type": "string" }, "hinglish": { "type": "string" },
        "hinglish_devanagari": { "type": "string" }, "en": { "type": "string" }
      }
    }
  }
}
```

The server maps snake_case to the 2.5 types (`hinglish_devanagari` to `hinglishDeva`, keyword arrays to `KeywordSet`), trims actions to 6, and builds `readBack` per 4.13. If the provider does not support `$ref`, the adapter inlines the definition.

### 5.4 Flow 1 persona generation prompt

System:

```
Create three guest personas for a spoken front-desk training call at a small Indian hotel, one Easy, one Medium and one Hard, for the situation below.
Easy: polite, accepts after 1 objection. Medium: stressed, accepts after 2. Hard: impatient, accepts after 3.
Use realistic Indian or foreign guest names with a title where natural (for example "Mr. Verma", "Mrs. Khan", "John"). Vary gender and language: at least one speaks Hindi or Hinglish, and at most one is English only.
The opening line is what the guest says first, under 25 words, in the guest's language, in Roman script plus Devanagari (Devanagari null for English).
Descriptions are under 8 words in three versions.
Never include anything about accent, pronunciation, grammar or fluency.
Return JSON only, matching the schema.
```

User message: the draft's title, facts and action labels in English.

Response schema `personas`:

```json
{
  "type": "object", "additionalProperties": false, "required": ["personas"],
  "properties": {
    "personas": {
      "type": "array", "minItems": 3, "maxItems": 3,
      "items": {
        "type": "object", "additionalProperties": false,
        "required": ["name", "difficulty", "language", "english_only", "gender", "description", "opening_roman", "opening_devanagari"],
        "properties": {
          "name": { "type": "string" },
          "difficulty": { "type": "string", "enum": ["easy", "medium", "hard"] },
          "language": { "type": "string", "enum": ["hi", "hinglish", "en"] },
          "english_only": { "type": "boolean" },
          "gender": { "type": "string", "enum": ["male", "female"] },
          "description": { "$ref": "#/$defs/T3" },
          "opening_roman": { "type": "string" },
          "opening_devanagari": { "type": ["string", "null"] }
        }
      }
    }
  },
  "$defs": { "T3": "same as 5.3" }
}
```

Server checks: exactly one persona per difficulty, opening under 25 words. It fills id (`p-` + random), `pushbacks` (1, 2, 3), `interruptAfterSec` (20 for hard), `voice` (4.2), `script: null`.

---

## 6. Error handling matrix

| Case | How it is detected | What the user hears | What the user sees | What is logged |
|---|---|---|---|---|
| Noise | Unclear rules 4.5 (empty, short, low confidence) | Guest unclear line in character, for example "Sorry, aawaz clear nahi aayi, phir se boliye?" | Banner `call.bannerUnclear`; after 3 in a row, banner `call.pttNotice` and the push-to-talk button | `unclear_turn` with rule; `push_to_talk_on` |
| Accents | Not detected; nothing depends on accent | Nothing about accent, ever | Captions show what was heard | Nothing extra |
| Mixed languages | Not an error. Both keyword scripts checked on every turn; hi-IN recogniser handles Hinglish | Normal guest reply; never a request to switch language | Normal captions | Nothing extra |
| Misheard input | Staff sees the caption differs from what they said | Guest reply is cancelled if playing | `call.undo` link on the latest staff bubble; after tapping, the turn and reply disappear and the mic opens | `undo_turn` |
| Misheard owner input | Owner hears the read-back | Read-back of all items, then only the changes after a correction | Checklist updates | `provider_fallback` only on failures |
| Silence | `silentListenMs` reaches 8 s, then 20 s | At 8 s the guest nudge ("Hello? Aap sun rahe ho?"); at 20 s nothing | At 20 s the paused overlay with Resume and End | `silence_nudge`; `call_paused` |
| Barge-in | Tap on the guest bubble; or, with headphones on, a speech result while the guest speaks | Guest speech stops | Status changes to `call.listening` | none beyond the turn status `cut` in the attempt |
| Echo | Prevented: recogniser stopped before every app or guest speech, restarted 300 ms after (headphones off) | Nothing | Mic indicator "Mic band" while the guest speaks | none |
| Mic denied | Recogniser error `not-allowed`, `service-not-allowed` or `audio-capture`; permissions query `denied` | Nothing | N3 full-screen steps and `mic.retry` | `mic_denied` with error code |
| Insecure context | `window.isSecureContext` is false | Nothing | N2 notice | `insecure_context` |
| Unsupported browser | SpeechRecognition or speechSynthesis missing | Nothing | Banner on S1; N1 full-screen notice on Staff or "Nayi situation" | `unsupported_browser` |
| No Hindi voice | No voice with lang starting "hi" | Hindi and Hinglish lines in an English voice from Roman text | Banner `voice.noHindi` once | `no_hindi_voice` |
| Recogniser network error | Recogniser error `network` | Nothing | N4 with `error.network` and retry | `recognizer_error` |
| No keys | /api/config `mode` demo | Browser voices | "Demo mode: browser voice" badge; "key not set" badge on "Nayi situation" and on owner-created persona cards | `server_start` with providers |
| Provider failure or timeout (guest reply) | HTTP error, invalid JSON, guard, or over 8 s | Keyless scripted line (or D-35 generic line); the call continues | No change | `provider_fallback` kind `llm_guest` |
| Provider failure or timeout (STT, including Wispr) | /api/stt error or over 8 s | Nothing | Browser transcript stays in the caption | `provider_fallback` kind `stt` |
| Provider failure or timeout (TTS) | /api/tts error or over 8 s | Same line in browser voice | No change | `provider_fallback` kind `tts` |
| Provider failure or timeout (scoring) | Error, invalid JSON or over 8 s | Template feedback | Keyword scorecard | `provider_fallback` kind `llm_scoring` |
| Provider failure or timeout (Flow 1) | Error, invalid JSON or over 30 s | Nothing | `owner.error` with retry | `provider_fallback` kind `llm_extract` or `llm_personas` |
| Attempt save fails | POST /api/attempts fails | Feedback from client-side scoring | Banner `error.save` | `attempt_save_failed` |
| Storage failure (live link) | The vercel-blob adapter cannot read or write, or the token is missing | Nothing | N4 with `error.load` on load; banner `error.save` on save | `storage_error` |

---

## 7. Agent task plan

Rules for every task: read sections 1 to 6 first; touch only the files listed; run `npm test` and `npm run build` before finishing; commit with a clear message at the end of the task (the history must show work from 28 to 30 November). Tasks are in build order. P0 tasks come first. T24 is listed after T22 to keep task numbers stable, but it runs right after T13.

T1 (P0, 45 min) Project scaffold
- Goal: Next.js App Router project with TypeScript strict, Tailwind, Vitest, zod; `npm test` and `npm run build` scripts; placeholder start page showing "Abhyaas".
- Files: package.json, package-lock.json, next.config.mjs (`output: "standalone"`), tsconfig.json, postcss.config.mjs, vitest.config.ts, src/app/layout.tsx, src/app/page.tsx, src/app/globals.css, .gitignore.
- Acceptance: `npm run build` passes; `npm test` runs (one trivial test).
- Verify: run both commands; `git log` shows the commit.

T2 (P0, 60 min) Docker and clean-clone check
- Goal: Dockerfile, docker-compose.yml and .dockerignore exactly per 2.11; .env.example per 2.8; GET /api/health (db field "ok" placeholder until T3) and GET /api/config per 2.7 and 2.9.
- Files: Dockerfile, docker-compose.yml, .dockerignore, .env.example, src/app/api/health/route.ts, src/app/api/config/route.ts, src/lib/server/config.ts, src/lib/server/log.ts.
- Acceptance: AC-1 (placeholder page), AC-2, AC-3, AC-4, AC-7.
- Verify: `git clone` the repo into a new folder, `docker compose up --build` with no .env, open http://localhost:3000, curl both endpoints; repeat with dummy keys `test-secret-123` and grep.

T3 (P0, 60 min) Types, seed data and db
- Goal: all types from 2.5; seed object with situation, actions, banned, personas, scripts and keywords from 3.5, 4.7, 4.9; storage interface and the `file` adapter (D-43); db module with lock, atomic write, seeding from instrumentation.ts; GET /api/staff, GET /api/situations, GET /api/situations/:id; health checks db.
- Files: src/lib/types.ts, src/lib/seed/*, src/lib/server/db.ts, src/lib/server/storage/index.ts, src/lib/server/storage/file.ts, src/instrumentation.ts, src/app/api/staff/route.ts, src/app/api/situations/route.ts, src/app/api/situations/[id]/route.ts, tests/db.test.ts, tests/storage.test.ts.
- Acceptance: AC-5, AC-6, AC-51 (file part).
- Verify: unit test seeds a temp directory; in Docker, inspect /app/data/db.json (`docker compose exec app cat /app/data/db.json`), restart and check persistence.

T4 (P0, 60 min) Detection and commands
- Goal: normalize, detectActions, detectBanned, matchCommand per 4.8 to 4.10.
- Files: src/lib/detection/*, tests/detection.test.ts, tests/commands.test.ts.
- Acceptance: all detection rows in 4.14 pass; command table cases pass.
- Verify: `npm test`.

T5 (P0, 75 min) Scripted guest engine
- Goal: nextGuestReply per 4.6 with the 4.7 scripts.
- Files: src/lib/engine/scriptedGuest.ts, tests/engine.test.ts.
- Acceptance: AC-19, AC-20, AC-21, engine vectors in 4.14.
- Verify: `npm test`.

T6 (P0, 60 min) Scoring and feedback
- Goal: scoreAttempt per 4.11; buildFeedback per 4.12 in three languages with Devanagari TTS text.
- Files: src/lib/scoring/score.ts, src/lib/feedback/*, tests/scoring.test.ts, tests/feedback.test.ts.
- Acceptance: AC-31 (word limit), AC-32, AC-33, AC-34.
- Verify: `npm test`.

T7 (P0, 90 min) Copy and staff screens
- Goal: lib/copy.ts with the full 3.5 table; language helpers; S1, S2, S3, S4 with header, mode badge, language switch, key-not-set badge, unsupported banner; support detection; N1 and N2 overlays.
- Files: src/lib/copy.ts, src/lib/lang.ts, src/lib/voice/support.ts, src/app/page.tsx, src/app/staff/**, src/components/{ModeBadge,KeyNotSetBadge,LanguageSwitch,BigButton,Banner,FullScreenNotice,SituationCard,PersonaCard}.tsx, src/app/owner/page.tsx (shell with "Nayi situation" and badge).
- Acceptance: AC-1 (real start screen), AC-8, AC-9, AC-10, AC-11, AC-12, AC-39, AC-40, AC-46 (badge and message part).
- Verify: click through in Chrome at 375 px and desktop width; open in Firefox for AC-39.

T8 (P0, 75 min) Browser voice wrappers
- Goal: recognizer.ts per 4.1 and synth.ts per 4.2, including auto restart, result rebuild, voice choice, sentence queue, no-Hindi fallback.
- Files: src/lib/voice/recognizer.ts, src/lib/voice/synth.ts, src/components/MicIndicator.tsx.
- Acceptance: AC-41; a temporary dev check page is not committed.
- Verify: in Chrome, speak Hindi and English and watch interim results in the console; list voices; force the no-hi path by filtering voices in a test.

T9 (P0, 90 min) Call state machine
- Goal: pure reducer per 4.3 and 4.4, unclear checks per 4.5, with effects; fake-clock tests.
- Files: src/lib/call/callMachine.ts, src/lib/call/unclear.ts, tests/callMachine.test.ts, tests/unclear.test.ts.
- Acceptance: AC-17, AC-22, AC-24, AC-27, AC-28, AC-29, AC-30 (engine restore).
- Verify: `npm test`.

T10 (P0, 90 min) Briefing and call screens
- Goal: /practice page with S5 and S6, useCall hook wiring machine, timers, recogniser and synth; captions; End; timer; log events turn_end and guest_audio_start.
- Files: src/app/practice/page.tsx, src/lib/call/useCall.ts, src/components/{CallHeader,CaptionList,CaptionBubble}.tsx, src/lib/client/log.ts, src/app/api/log/route.ts.
- Acceptance: AC-13, AC-14, AC-15, AC-16, AC-18, AC-23.
- Verify: full call with Emma in Chrome; check `docker compose logs` or dev server output for event timings.

T11 (P0, 90 min) Call edge behaviour
- Goal: unclear banner, push-to-talk, silence nudge and pause overlay, Yeh nahi bola, tap-to-interrupt, headphones toggle, Hard interruption wiring, mic-denied N3 and error N4.
- Files: src/lib/call/useCall.ts, src/components/{PushToTalkButton,PausedOverlay,FullScreenNotice}.tsx, src/app/practice/page.tsx.
- Acceptance: AC-25, AC-26, AC-27 (UI part), AC-28 (UI part), AC-29 (UI part), AC-30, AC-38.
- Verify: in Chrome: stay silent 20 s; mumble 3 times; tap the guest bubble; talk 20 s to Mr. Sharma; block the mic in site settings.

T12 (P0, 90 min) Attempts and result screen
- Goal: POST and GET /api/attempts with server scoring; S7 with coach panel, scorecard, replay buttons, interruption notes (D-45), retry and next by voice and button, client-side scoring fallback.
- Files: src/app/api/attempts/route.ts, src/app/practice/page.tsx, src/components/{CoachPanel,Scorecard,ScoreRow}.tsx, src/lib/client/api.ts.
- Acceptance: AC-31, AC-35, AC-36, AC-37, AC-54.
- Verify: finish calls with each persona; check db.json; say "phir se" and "agla"; talk 20 s to Mr. Sharma and check the interruption note.

T13 (P0, 60 min) README and keyless end-to-end check
- Goal: README.md exactly as in section 8 (update only if a command differs, and then update this spec's section 8 in the same commit); run the whole P0 flow in Docker with all three personas.
- Files: README.md.
- Acceptance: AC-42, AC-50 dry run.
- Verify: fresh clone, `docker compose up --build`, three calls in Chrome. Fix only reproduced bugs (rule 5).

T14 (P1, 75 min) Provider plumbing
- Goal: withTimeout, LLM adapters (OpenAI, Anthropic) per 2.6, config features, `provider_fallback` logging.
- Files: src/lib/server/timeout.ts, src/lib/server/providers/llm/*, src/lib/server/config.ts.
- Acceptance: AC-3 still passes; config reports active LLM when set.
- Verify: unit test for withTimeout with a fake 9 s promise; curl /api/config with and without keys.

T15 (P1, 90 min) Keyed guest and LLM scoring
- Goal: POST /api/guest/reply with prompt 5.1 and guard; LLM scoring in POST /api/attempts with prompt 5.2 and fallback; client uses keyed reply when active.
- Files: src/lib/server/prompts/{guest,scoring}.ts, src/lib/server/llmGuest.ts, src/lib/server/llmScoring.ts, src/app/api/guest/reply/route.ts, src/app/api/attempts/route.ts, src/lib/call/useCall.ts.
- Acceptance: AC-43, AC-44.
- Verify: run with a real key in a local .env (never committed); run with an invalid key; check logs.

T16 (P1, 90 min) Premium TTS
- Goal: Sarvam and ElevenLabs TTS adapters, POST /api/tts, client playback with fallback. Check default model and speaker names against provider docs.
- Files: src/lib/server/providers/tts/*, src/app/api/tts/route.ts, src/lib/voice/synth.ts.
- Acceptance: AC-45 (TTS part).
- Verify: call with TTS_PROVIDER set and a valid key, then an invalid key.

T17 (P1, 90 min) Premium STT
- Goal: Wispr, Sarvam, ElevenLabs and OpenAI STT adapters, POST /api/stt, MediaRecorder per turn per D-27, fallback. Check default model names against provider docs. For Wispr (D-44): take the endpoint, authentication, request and response format, language codes and model from the official Wispr docs, use the server-side API key only, and cite the docs page in a code comment. If the official Wispr docs cannot be reached, stop the Wispr part and report to the main session; do not guess. Record what the docs say about Hindi and Hinglish support (OQ-4) in the task report.
- Files: src/lib/server/providers/stt/*, src/app/api/stt/route.ts, src/lib/server/config.ts (wispr resolution), src/lib/voice/recognizer.ts, src/lib/call/useCall.ts.
- Acceptance: AC-45 (STT part), AC-53.
- Verify: as T16, including STT_PROVIDER=wispr with a valid key and with an invalid key.

T18 (P1, 90 min) Flow 1 extraction and confirmation
- Goal: POST /api/owner/extract with prompt 5.3; O2 states up to save; POST /api/situations.
- Files: src/lib/server/prompts/extraction.ts, src/app/api/owner/extract/route.ts, src/app/api/situations/route.ts, src/app/owner/new/page.tsx, src/components/OwnerChecklist.tsx.
- Acceptance: AC-46, AC-47 (up to save).
- Verify: speak the brief's example owner instruction; correct one item; say "Haan".

T19 (P1, 75 min) Flow 1 personas and practice
- Goal: POST /api/owner/personas with prompt 5.4; persona picker; PATCH /api/situations/:id; owner situations practicable in keyed mode with D-35 fallback.
- Files: src/lib/server/prompts/personas.ts, src/app/api/owner/personas/route.ts, src/app/api/situations/[id]/route.ts, src/components/OwnerPersonaPicker.tsx, src/app/owner/new/page.tsx, src/app/staff/situations/page.tsx.
- Acceptance: AC-47 (complete).
- Verify: say "Teeno rakho"; practise the new situation as Ravi.

T20 (P1, 90 min) Live link on Vercel
- Goal: the `vercel-blob` storage adapter (D-43) and a Vercel deployment of the same app per 2.12, with STORAGE=vercel-blob, a connected Blob store and HTTPS. Check the Blob SDK options and access modes, the token variable name and the function duration limit of the project's plan against Vercel docs. Deployment follows the /deploy workflow: preview first, production only with the user's explicit OK.
- Files: src/lib/server/storage/vercelBlob.ts, src/lib/server/storage/index.ts, tests/storage.test.ts, src/app/api/owner/extract/route.ts and src/app/api/owner/personas/route.ts (`maxDuration` only), package.json and package-lock.json (`@vercel/blob`), README.md (Live link section, only if a step differs).
- Acceptance: AC-48, AC-51 (vercel-blob part).
- Verify: deploy a preview, open it in Chrome on desktop and Android, complete a call with Emma, redeploy, check the attempt is still listed. Re-run demo setup in Docker and check AC-1 to AC-6.

T21 (P2, 60 min) Owner dashboard
- Goal: GET /api/dashboard and O3.
- Files: src/app/api/dashboard/route.ts, src/app/owner/dashboard/page.tsx, src/components/DashboardTable.tsx.
- Acceptance: AC-49 (dashboard part).
- Verify: compare table values with db.json after several attempts.

T22 (P2, 30 min) Share on WhatsApp
- Goal: scorecard button that opens the wa.me link with the 3.5 summary.
- Files: src/components/Scorecard.tsx.
- Acceptance: AC-49 (share part).
- Verify: click and check the decoded text.

T24 (P0, 90 min, runs right after T13) Simulated user tests
- Goal: the sim speech feed, the `data-voice-state` attribute on voice screens, the Playwright setup and the SIM-1 to SIM-5 runs, all per 4.15 and D-42.
- Files: src/lib/voice/simFeed.ts, src/lib/voice/recognizer.ts and src/lib/voice/synth.ts (feed selection only), src/app/practice/page.tsx and src/app/owner/new/page.tsx (`data-voice-state` only, if missing), playwright.config.ts, sim/personas.ts, sim/sim.spec.ts, package.json and package-lock.json (`test:sim` script, `@playwright/test`).
- Acceptance: AC-52.
- Verify: `npm run test:sim` passes; in the Docker build, open the browser console on http://localhost:3000 and check that `window.__abhyaasSim` is undefined. If a SIM run fails, reproduce it first (rule 5), fix only the reproduced bug, and re-run the same SIM run.

T23 (P0, 60 min) Release check (final)
- Goal: confirm the submission state.
- Steps: push to the public GitHub repo; on a clean machine or folder: `git clone`, no .env, `docker compose up --build`; open http://localhost:3000 in desktop Chrome; complete a full call by voice with Emma, Mrs. Gupta and Mr. Sharma, each to the scorecard; check three attempts in db.json; `npm test` and `npm run test:sim` pass; grep for em-dashes, emojis and keys (AC-7, AC-8).
- Acceptance: AC-1 to AC-42, AC-50, AC-51 (file part), AC-52 and AC-54.
- Verify: record the result in the final commit message.

---

## 8. README.md

The text below is the complete README.md, ready to commit.

````markdown
# Abhyaas

Voice practice for hotel front-desk staff.

Abhyaas lets front-desk staff at small hotels, guesthouses and homestays practise real guest conversations by speaking. An AI guest pushes back like a real guest, then a coach gives spoken feedback and a scorecard. Owners can create new practice situations by speaking.

Built for Round 2 of the India Runs on Voice hackathon by Scaler and Wispr Flow. Theme: Livelihoods and small business.

## Quick start

You need Docker and Google Chrome.

```
git clone <this repo>
cd abhyaas
docker compose up --build
```

Then open **http://localhost:3000 in Chrome** on the same computer.

- No keys and no .env file are needed. The app starts in demo mode.
- Allow the microphone when Chrome asks.
- Use `localhost`, not an IP address. Chrome allows the microphone only on `http://localhost` or on `https` links.
- Chrome's speech recognition needs an internet connection.

## Live link

A hosted copy runs on Vercel at <live link URL>. It is the same app with HTTPS, so the microphone works on phones too. It stores data in Vercel Blob instead of a local file. Data on the live link is demo data. For judging, the Docker setup above is the reference.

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
Next.js server (Node 20, one container, port 3000)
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

## Not included

Login, payments, real phone calls, a WhatsApp bot and multiple hotels are out of scope for this prototype.
````
