# QA report

## Scoped QA: guest subset (AC-A1..A8) and wide layout (AC-B1..B6)

HEAD 6bccc28, Node 24, 2026-11-30. FAIL: none. Headless Chromium, `npm run build` + `next start` (port 3456, sim speech, file storage, scratch config deleted afterwards). Main session already ran tsc, `npm test` 349/349 and `npm run test:sim` 11/11.

Runs: `playwright test sim/layout.spec.ts`: 4/4 pass (1280x800 and 390x844, staff flow plus owner screens). Screenshots in test-results/layout/ (20 PNGs, gitignored). A scratch browser script (deleted) drove the owner picker at both viewports: 2/2 pass.

| AC | Status | Evidence |
|---|---|---|
| A1 | PASS | Picker shows: 3 checkboxes checked, button text = owner.keepAll (Hinglish), at 1280 and 390. |
| A2 | PASS | 1 or 2 checked: button = owner.keepSelected. None checked: button disabled, forced click sent 0 PATCH requests. |
| A3 | PASS | Easy+Medium: 1 PATCH, personas [easy, medium], 200, owner.saved shown, GET saved situation has [easy, medium]. |
| A4 | PASS (cited) | Not re-run by me; covered by main session's `npm test` 349/349 (tests/personaSubset.test.ts). |
| A5 | PASS (cited) | Not re-run; main session's npm test and test:sim pass. |
| A6 | PASS (cited) | Not re-run; part of main session's npm test 349/349. |
| A7 | PASS (cited) | Main session test:sim 11/11 includes it; my scratch script repeated the same flow and passed. |
| A8 | PASS (cited) | Main session npm test and test:sim pass. |
| B1 | UNVERIFIABLE | Not checked: `git diff` of added classes was outside this scoped run. |
| B2 | PASS | layout.spec.ts asserts scrollWidth <= innerWidth on all 10 screens at both viewports; picker page also checked at both (no overflow). |
| B3 | PASS | 1280: main is 1120 px (staff-situations, owner, dashboard, scorecard) or 720 px (home, staff, language, briefing, call, owner-new), centred within 1 px. 390: main is x=0, width 390 on every screen. |
| B4 | PASS | 20 screenshots saved (home, staff, staff-language, staff-situations, owner, owner-dashboard, owner-new, briefing, call, scorecard, each at both sizes). Call and scorecard reached via sim steps. Owner picker not part of the spec's screen list; I screenshotted it to /tmp only. |
| B5 | PASS | At 1280, guest list is right of the situation list, owner actions right of the situation list, scorecard row 2 right of row 1. |
| B6 | PASS (cited) | Main session's npm test and test:sim pass; sim/sim.spec.ts changes are only the A7 test. |

Notes: phone stays single column with no horizontal scroll (B2/B3 at 390). I did not view the screenshots by eye; checks are numeric.

---

# QA report (previous scope)

Build: branch ready-for-live, Node 24. Date 2026-11-29.

## Summary

PASS 43, UNVERIFIABLE 10, BLOCKED 1

FAIL: none.

## Runs
- `npm test`: 21 files, 190 tests pass.
- `npm run test:sim`: 5 of 5 pass (SIM-1 to SIM-5).
- Browser checks: headless Chromium (Playwright) against `npm run build` + `next start` in demo mode (ports 3200+), plus keyed-config servers with test-secret-123 keys.
- Not run by me: Docker (AC-1 to 6, 50 only cite build-notes G13), Vercel, real voice, real Wispr, any real provider.

## Assumptions
Spec-clarifications sections 4 to 8 override spec.md. Headless Chromium stands in for desktop Chrome. Sim feed results stand in for real speech.

## Criteria

| AC | Status | Evidence |
|---|---|---|
| AC-1 | PASS | Host (not Docker): `npm run build` clean; GET / 200; page shows Abhyaas, Owner, Staff buttons, not a framework page. |
| AC-2 | PASS | GET /api/health -> `{"status":"ok","db":"ok",...}` 200. |
| AC-3 | PASS | GET /api/config -> mode demo, stt/tts browser, llm none, ownerFlow false, storage file. |
| AC-4 | PASS | All *_API_KEY and BLOB token = test-secret-123: 0 hits in /api/config, 0 files in .next/static, .next/standalone. Host build, not the Docker image. |
| AC-5 | PASS | data/db.json: Hotel Kesar / Jaipur, staff-ravi, staff-pooja, sit-early-checkin with 4 actions, 1 banned phrase (pata_nahi), personas p-emma, p-gupta, p-sharma. Host path, not /app/data. |
| AC-6 | UNVERIFIABLE | Docker not run by me. build-notes G13 reports 5 attempts before and after `down`/`up` (cited, not re-run). Host: attempts persisted in data/db.json across server restarts. |
| AC-7 | PASS | .env.example holds all 16 spec 2.8 variables with empty values; .gitignore has `.env` and `data/`; secret-pattern grep over tracked files found only a fake in tests plus doc text. |
| AC-8 | PASS | No U+2014 or emoji/pictograph code points in src/ or README.md (python scan). |
| AC-9 | PASS | Browser: badge 'Demo mode: browser voice' on start screen. |
| AC-10 | PASS | Staff screen lists exactly Ravi and Pooja. |
| AC-11 | PASS | Language screen shows हिन्दी, Hinglish, English; briefing screens checked in all 3 languages match copy (also tests/copy.test.ts). |
| AC-12 | PASS | Situation 'Early check-in, room ready nahi' (Hinglish); Emma Easy, Mrs. Gupta Medium, Mr. Sharma Hard. |
| AC-13 | PASS | Hinglish briefing text exact. Start button opens call. Spoken output and the 'shuru karo' voice command were not heard by me (headless); the voice command is covered by the sim run. |
| AC-14 | PASS | Call screen: Mr. Sharma, Hard, '0:02 / 4:00', guest bubble, End button. |
| AC-15 | PASS | First Sharma caption exactly 'Main Sharma, booking mere naam pe hai. Mujhe abhi room chahiye, 12 baje meeting hai.' |
| AC-16 | PASS | test:sim SIM-1..5 pass (interim and final staff bubbles driven by the sim feed). Not checked with real speech. |
| AC-17 | PASS | tests/callMachine.test.ts (npm test 190/190). |
| AC-18 | PASS | test:sim common check passed for all 5 runs (sim feed, not real audio). |
| AC-19 | PASS | tests/engine.test.ts passes. |
| AC-20 | PASS | tests/engine.test.ts passes. |
| AC-21 | PASS | tests/engine.test.ts passes. |
| AC-22 | PASS | tests/callMachine.test.ts passes; SIM-5 passed. |
| AC-23 | UNVERIFIABLE | (a) guest_closed and (b) staff_command: seen in sim expectations, SIM passed. (c) end_button: I tapped End and the saved attempt has endReason end_button. (d) 4:00 `timeout`: no committed test and I did not run it; only build-notes G13 (Docker, scratch driver) reports it. |
| AC-24 | PASS | tests/callMachine.test.ts AC-24 describe passes; sim shows no recogniser overlap. |
| AC-25 | UNVERIFIABLE | No committed test or sim covers a guest-bubble cut or the headphones toggle. I did not run them: headless Chromium has no real speech output to interrupt. Only build-notes G13 (scratch driver) reports PASS. Toggle is off by default (checked in browser). |
| AC-26 | UNVERIFIABLE | No committed test or sim covers a guest-bubble cut or the headphones toggle. I did not run them: headless Chromium has no real speech output to interrupt. Only build-notes G13 (scratch driver) reports PASS. Toggle is off by default (checked in browser). |
| AC-27 | PASS | Unit tests (unclear.test.ts, callMachine.test.ts) pass; SIM-4 and SIM-5 pass. |
| AC-28 | PASS | Unit tests (unclear.test.ts, callMachine.test.ts) pass; SIM-4 and SIM-5 pass. |
| AC-29 | PASS | Unit tests (unclear.test.ts, callMachine.test.ts) pass; SIM-4 and SIM-5 pass. |
| AC-30 | PASS | Unit test in callMachine.test.ts passes. Browser undo flow not run by me. |
| AC-31 | PASS | Unit tests (feedback, scoring, llm prompt tests) pass. Spoken feedback not heard (headless). Prompts in src/lib/server/prompts/* contain the accent/pronunciation instruction (grep). |
| AC-32 | PASS | Unit tests (feedback, scoring, llm prompt tests) pass. Spoken feedback not heard (headless). Prompts in src/lib/server/prompts/* contain the accent/pronunciation instruction (grep). |
| AC-33 | PASS | Unit tests (feedback, scoring, llm prompt tests) pass. Spoken feedback not heard (headless). Prompts in src/lib/server/prompts/* contain the accent/pronunciation instruction (grep). |
| AC-34 | PASS | Unit tests (feedback, scoring, llm prompt tests) pass. Spoken feedback not heard (headless). Prompts in src/lib/server/prompts/* contain the accent/pronunciation instruction (grep). |
| AC-35 | PASS | Scorecard in my browser run: score 0/100 'Abhi pass nahi', missed rows with suggested lines and Suniye buttons; banned '-15' red row and done rows checked by SIM-2. |
| AC-36 | PASS | Tapped Agla on Emma scorecard: opened Gupta briefing. 'Phir se' voice command via sim (SIM-1/2). |
| AC-37 | PASS | End on a call saved an attempt in db.json with the 2.5 shape (turns, result, feedback). GET /api/dashboard consistent. |
| AC-38 | PASS | Simulated denied permission: full-screen 'Mic ki permission chahiye' with desktop and Android steps and 'Dobara koshish karein'. Real Chrome permission block not exercised. |
| AC-39 | PASS | SpeechRecognition removed in Chromium: start banner 'Yeh browser awaaz nahi sun sakta. Chrome mein kholiye.'; Staff shows full-screen Chrome notice. Real Firefox not run. |
| AC-40 | PASS | http://192.0.2.2:3200 (plain http, non-localhost): 'Mic sirf https ya localhost par chalta hai' screen. |
| AC-41 | PASS | Headless (no hi-IN voice): notice 'Hindi awaaz install nahi hai, English awaaz use ho rahi hai.' shown. Once-per-session not asserted by me beyond unit/G13. |
| AC-42 | PASS | `npm test`: 21 files, 190 tests pass; engine, detection, scoring, feedback, callMachine files present. |
| AC-43 | UNVERIFIABLE | No provider keys. Mock tests pass (llmGuest, llmScoring, premium). With a fake key, /api/guest/reply returned 502 and logged provider_fallback kind llm_guest; /api/stt logged kind stt. Real providers and the 9 s fallback in a live call not run. |
| AC-44 | UNVERIFIABLE | No provider keys. Mock tests pass (llmGuest, llmScoring, premium). With a fake key, /api/guest/reply returned 502 and logged provider_fallback kind llm_guest; /api/stt logged kind stt. Real providers and the 9 s fallback in a live call not run. |
| AC-45 | UNVERIFIABLE | No provider keys. Mock tests pass (llmGuest, llmScoring, premium). With a fake key, /api/guest/reply returned 502 and logged provider_fallback kind llm_guest; /api/stt logged kind stt. Real providers and the 9 s fallback in a live call not run. |
| AC-46 | PASS | Owner home: 'Nayi situation' with 'key not set' badge; tap shows 'Nayi situation ke liye LLM key chahiye. Abhi seed situation chalu hai.' |
| AC-47 | UNVERIFIABLE | Needs a live LLM and voice. Only flow1.test.ts mocks pass. Config shows ownerFlow true when keyed. |
| AC-48 | UNVERIFIABLE | Vercel live link not available. STORAGE=vercel-blob with no token: /api/health 500 with db error and storage_error logged (that part of AC-51 verified). |
| AC-49 | PASS | /owner/dashboard shows Ravi 100/Haan/4 and Pooja 100/Haan/2, equal to db.json (via /api/dashboard). WhatsApp button opens a wa.me URL (sandbox has no network to render it); share.test.ts passes. |
| AC-50 | UNVERIFIABLE | Needs a public repo clone, Docker and a person speaking in Chrome. G13 describes a scratch simulation only. |
| AC-51 | PASS | storage.test.ts passes (file and fake Blob); STORAGE unset uses file; vercel-blob without token verified live as above. |
| AC-52 | PASS | `npm run test:sim`: 5 passed (2.1m). `window.__abhyaasSim` is undefined on / and /practice in a normal build (the Docker build was not run by me). |
| AC-53 | BLOCKED | Config part PASS: STT_PROVIDER=wispr + WISPR_API_KEY gives stt.provider wispr, active true; TTS_PROVIDER=wispr falls back to browser; stand-in logs provider_fallback kind stt, provider wispr. Real adapter and docs citation not built (PM-19). |
| AC-54 | PASS | SIM-5 shows the interrupted note with 'call khatam' and not-scored label; scoring.test.ts passes. |

## Other observations (not FAIL)
- Unsupported notice (N1) shows the hard-coded text `http://localhost:3000` in the body, which matches spec 3.5 copy. A copyable box shows the current URL.
- No committed test covers AC-23(d), AC-25 and AC-26 (cut by tap, headphones toggle, 4:00 timeout).
- Nothing beyond the spec was seen as built, apart from the PM-approved files noted in build-notes.

## Re-check after fix round 1 (PM-58 to PM-61, review B-1)

- `npm test`: 22 files, 202 tests pass. `npm run test:sim`: 5 of 5 pass. Clean rebuild succeeded.
- Browser (headless Chromium, demo build): a normal call ended with End saves one attempt and shows the scorecard with score and Suniye rows. PASS.
- PM-60 in the browser: could not be reached. Once "Shuru karo" is tapped the call is already in `speaking` within about 300 ms, never `idle`, so End and Peeche there still save an attempt and show the scorecard (PM-1 stands for that state, as PM-60 says). The `idle` and `error` no-save, go-to-S4 behaviour is covered only by the new unit tests in tests/callMachine.test.ts (passing). I did not observe it in a browser: UNVERIFIABLE in browser, unit PASS.
- AC statuses: no change (AC-23, 25, 26 stay UNVERIFIABLE as before; AC-37 and AC-42 stay PASS).

## Re-check: six situations and recent changes

Branch ready-for-live, tip 93557c6 (29 Nov 2026), Node 24. Source and tests not edited. Compared with df1e38f.

### Regression runs
- `npm test`: 23 files, 305 tests pass.
- `npx tsc --noEmit`: exit 0 (tsconfig.tsbuildinfo restored with git checkout).
- `npm run build`: exit 0 (run twice; the second after test:sim to restore a normal build).
- `npm run test:sim`: 5 of 5 pass (2.1m). In the normal build `window.__abhyaasSim` is `undefined` on /staff/situations (AC-52 part).

### Criteria
| Criterion | Result | Evidence |
|---|---|---|
| AC-5 (amended) | PASS (unit and API) | GET /api/situations on a fresh data folder returns the 7 ids in order: sit-early-checkin, sit-noise-complaint, sit-room-not-as-booked, sit-billing-dispute, sit-late-no-booking, sit-refund-after-cancel, sit-walkin-full. tests/seedSituations.test.ts and tests/db.test.ts assert the 11.3 id table, source "seed", counts and `script` null. I did not open the Docker volume file (no Docker). |
| AC-55 | PASS | tests/seedSituations.test.ts (9 tests) pass in `npm test`. |
| AC-56 | PASS | tests/detection.test.ts (new vectors) pass. |
| AC-57 | PASS | tests/scoring.test.ts (new vectors) pass. |
| AC-58 a, b, c | PASS | tests/feedback.test.ts loops over all seed situations; passes. |
| AC-59 list | PASS | Headless Chromium, /staff/situations?staff=staff-ravi&lang=hinglish, demo build: 7 situation cards in seed order; "Early check-in, room ready nahi" first with aria-checked=true; the other six aria-checked=false. |
| AC-59 no keys | PASS | For each of the 6 new situations, the 3 persona cards show "key not set" and the needsKey text, all `disabled`. Easy cards confirmed disabled for Raat mein noise and Walk-in guest; the medium and hard cards confirmed for all six. Forced taps on every card left the URL unchanged. Names seen: Nair/Verma/Rohit, Joshi/Malhotra, Agarwal/Chauhan, Yadav/Kapoor, Saxena/Bansal, Fernandes/Mishra/Vikram. I did not compare names against the 11.3 table in the browser; the unit test does. |
| AC-59 keyed | PASS (mock) | Server with LLM_PROVIDER=anthropic, LLM_MODEL=fake-model, ANTHROPIC_API_KEY=fake-key (config llm.active true, no real call): the three cards of sit-noise-complaint are enabled with no badge; tapping Easy goes to /practice?...situation=sit-noise-complaint&persona=p-nair and shows "Briefing". |
| AC-60 | PASS | tests/db.test.ts "AC-60 read-time top-up" passes. |
| AC-61 | UNVERIFIABLE | Docker daemon not running (B-1). |
| AC-1 to AC-4, AC-6 (Docker parts) | UNVERIFIABLE here / not re-run individually | Demo-build /api/config returned mode demo, browser/browser/none, storage file. AC-2, AC-4 and AC-6 were not re-run. Docker is not running. Full QA at df1e38f stands. |
| AC-31, AC-33 | PASS | Part of the AC-58 loops; pass. |
| AC-52 | PASS | test:sim 5/5; sim hook absent in the normal build. |
| L-1 | PASS | premium.test.ts (STT 1,000,001 bytes, TTS 1,001 chars), llmGuest.test.ts, attemptsRoute.test.ts, flow1.test.ts (extract and personas): 400 bad_request, no provider call. |
| L-2 | PASS | attemptsRoute.test.ts: over-limit attempt stores nothing. |
| L-3 | PASS | The same files have an exactly-at-limit test for each route; all pass. |
| L-4 | PASS | npm test 305 pass, 0 failed. |
| L-5 | PASS with note | `git diff df1e38f HEAD` shows no change to src/lib/copy.ts or src/lib/types.ts. Note: the commit "Log HTTP status and error type on Anthropic failures" adds the log event `provider_http_error` (anthropic.ts line 42), which is not in the 2.10 event list. It is a separate change from PM-63, so I did not count it as an L-5 failure. The PM or user should confirm it is allowed. |

### Other recent changes
- README.md line 15 reads `cd Abhyas` (matches U-4). The N-7 note was not found in a README diff check beyond this; I did not verify the wording.
- `maxDuration`: 15 on stt, tts, guest/reply and attempts; 35 on owner/extract and owner/personas (grep). Whether the Vercel plan allows these is still UNVERIFIABLE.
- Keyed calls on the new situations with a real provider: UNVERIFIABLE (no keys; AS-C44).

### Flags
- `src/lib/seed/keywords.ts` and `src/lib/seed/llmSeedIds.ts` are new files. Section 11 (PM-66 to PM-70) covers the seed content. I did not check whether it names these two files.
- No FAIL found.

## Re-check: mic delay (G18)

Scope: spec-clarifications.md section 14 (AC-66 to AC-77, PM-75 to PM-78). Source state d1e18c1 (HEAD is now 2a3f7b7, which adds only review.md). Node 24. No source or tests edited.

Runs: `npm test` 25 files, 321 tests, all pass. `npx tsc --noEmit` exit 0 (tsbuildinfo restored). `npm run build` passes. `npm run test:sim` 8 of 8 pass (SIM-1, SIM-6 early-end, SIM-6 error-first, SIM-2, SIM-3, SIM-4, SIM-5, O2).

| Criterion | Result | Evidence |
|---|---|---|
| AC-66 to AC-71 (machine guard, stray input, silence, PTT, cuts, call limit) | PASS | tests/callMachine.test.ts describes at lines 202, 244, 267, 299, 335, 373; all green |
| AC-72 / PM-75 (synth waits for real end, 15 s cap, cancel) | PASS | tests/synth.test.ts line 63; green |
| AC-73 gap 2,000 to 3,000 ms, overlaps 0 (SIM-1 to SIM-5) | PASS | sim/sim.spec.ts lines 85 to 95 and 133; all SIM tests green |
| AC-74 SIM-5 nudge more than 9,000 and less than 12,000 ms; pause at least 20,000 ms | PASS | sim.spec.ts lines 290 to 295; SIM-5 green |
| AC-75 quirks earlyEndMs 1500 and errorFirst | PASS | both SIM-6 runs green, overlaps 0 and gap rule hold |
| AC-76 O2 first rec_start at least 2,000 ms after prompt, overlaps 0 | PASS | sim.spec.ts lines 324 to 325; green |
| AC-77 no change to copy.ts, recognizer.ts, useCall.ts | PASS | git diff baa025f..d1e18c1 --stat lists none of them |
| AC-77 `__abhyaasSim` undefined in Docker build | PASS (by code only) | The string is in the normal build chunks, but installSimFeed runs only when NEXT_PUBLIC_SIM_SPEECH=1 (recognizer.ts:5). Not run in a browser or Docker. |
| PM-76, PM-77, PM-78 (guard rules, cut opens mic at once, TAP_UNDO in guard) | PASS | AC-67 to AC-70 tests; sim gap check exempts the 500 ms after a cut click |
| Cut by tap opens mic at once | PASS in machine test AC-70 only | The sim exempts that window, so it does not measure it in a browser |
| anthropic.ts no longer logs errorMessage | PASS | grep for errorMessage in the file gives 0 hits; the diff removes the field from provider_http_error |
| C-2 (headphones on), C-3, C-4 on real Chrome; 2 s enough on the user's speaker | UNVERIFIABLE | Needs a real microphone and speaker (14.4, 14.7 items 1 and 2) |

No FAIL. No BLOCKED. Flags: none built beyond the spec; HEAD moved to 2a3f7b7 (doc-only) after the task named d1e18c1.

## Re-check: click-to-talk (G20)

Scope: branch ready-for-live at d0e4bfa, spec-clarifications.md section 15 only. Source and tests not edited.
Runs: `npm test` 26 files, 339 tests pass. `npx tsc --noEmit` no errors (tsconfig.tsbuildinfo restored). `npm run build` succeeds. `npm run test:sim` 10 of 10 pass (4.2 min), including SIM-1 to SIM-5, the two SIM-6 quirks, AC-85/87, AC-88 and O2. `grep -rn dbg_ src` gives 0 hits.

| Criterion | Result | Evidence |
|---|---|---|
| AC-78 mic never opens by itself | PASS | tests/callMachine.test.ts:767 and :800 pass |
| AC-79 toggle timing | PASS | callMachine.test.ts:814 passes |
| AC-80 empty recording, not sent, no push_to_talk_on | PASS | callMachine.test.ts:835 passes |
| AC-81 90 s limit stops and sends; Hard persona | PASS (machine only) | callMachine.test.ts:861, :883, :894 pass. The 90 s limit is not run in the browser sim. |
| AC-82 PTT in speaking changes nothing | PASS | callMachine.test.ts:917 passes |
| AC-83 every rec_start follows a staff click or Space (S5, S6, S7) | PASS | sim helper at sim/sim.spec.ts:98 is used by the passing SIM runs |
| AC-84 idle after briefing and coach, no voiceHint | PASS | sim/sim.spec.ts:215-251, passing |
| AC-85 button states | PASS | sim test at :389 passes |
| AC-87 Space (one toggle, End not triggered, repeat ignored) | PASS | same sim test passes |
| AC-88 no pttNotice after 3 empty turns | PASS | sim test at :446 passes |
| AC-86 provider_fallback httpStatus and errorType, no message text or audio | PASS | tests/providerFallback.test.ts passes in npm test |
| AC-89 diff check | PASS | useCall.ts:155 has audioBitsPerSecond: 64000. recognizer.ts and owner/new/page.tsx have no change since d1e18c1. synth.ts differs from the debug commit 2912615 only by removing dbg_ lines, and is equal to d1e18c1. |
| PM-79 to PM-86 | PASS (code paths covered by the tests above) | |
| Real microphone, real speaker, real Sarvam calls, echo on a laptop | UNVERIFIABLE | Not possible here |

Flags: no FAIL, no BLOCKED. Nothing built beyond the spec found. The 90 s limit and the very short recording are verified in the machine tests only, not in the browser sim.
