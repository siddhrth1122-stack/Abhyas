# Abhyaas: code review

Reviewer: code-reviewer agent. Branch `ready-for-live`, diff `2ce320d..HEAD` (src, tests, sim, Dockerfile, docker-compose.yml, package.json, next.config.mjs, playwright.config.ts, README.md).
Sources: spec.md, design.md, architecture.md, spec-clarifications.md sections 4 to 8 (these take precedence: Node 24, PM-1 to PM-57).
No source code was edited. `npm test` (Node 24) was run: 21 files, 190 tests, all pass. `npm run test:sim` and `npm run build` were not run (QA runs test:sim in parallel and it rebuilds `.next`).

## Assumptions

- A-R1: spec-clarifications.md sections 4 to 8 override spec.md and design.md where they differ (instruction from the main session, AS-C23).
- A-R2: Items already decided by the PM or the user (for example PM-19 Wispr stand-in, PM-25 README `cd abhyaas`, PM-29 owner line, G5-Q5 cuttable closing line, N-1 and N-2 open live-link data and keys) are not raised again as findings.
- A-R3: Provider endpoints and request formats cannot be checked against provider docs here (B-4). They are not reviewed for correctness against the providers.

## Verdict

**CHANGES REQUIRED** (initial review; superseded by the final verdict at the end: APPROVED after fix round 1)

One reproduced logic error in the P0 call flow (B-1). Everything else is non-blocking.

## BLOCKING

### B-1 Push-to-talk gets stuck after a Hard interruption while the button is held

- File: `src/lib/call/callMachine.ts:310-371` (`finaliseTurn`), with `:545-558` (PTT_DOWN, PTT_UP are handled only in `listening`) and `:378` (silence counter).
- Problem: in push-to-talk mode (after 3 unclear turns, D-15), with Mr. Sharma or any Hard persona, holding the button for 20 s fires HARD_INTERRUPT. `finaliseTurn(true)` moves to `thinking` but leaves `pttHeld = true`. The button is now disabled (`state.name !== "listening"`) and PTT_UP is ignored outside `listening`, so `pttHeld` never goes back to false. After the guest reply the call is in `listening` with:
  - PTT_DOWN ignored (guard `!s.pttHeld`), so the recogniser can never start again;
  - the silence counter not running (`pushToTalk ? !pttHeld`), so no nudge at 8 s and no pause at 20 s (D-14, AC-29);
  - TURN_END_TIMER blocked by `!s.pttHeld`.
  The call is a dead end: the staff can only tap End or wait for 4:00. This breaks AC-28 (push-to-talk for the rest of the call) combined with AC-22 (Hard interruption) and D-14.
- How to reproduce (vitest, run from a scratch folder, not committed): create a call for `p-sharma`; CALL_START at 0; SPEECH_DONE at 1000; set `pushToTalk: true`; PTT_DOWN at 2000; REC_STARTED; STT_RESULT every 500 ms from 2500 to 22500; HARD_INTERRUPT at 22500; PTT_UP at 22600 (state `thinking`, ignored); REPLY_READY; SPEECH_DONE at 26000. Result observed: state `listening`, `pttHeld: true`, `silentSince: null`; a PTT_DOWN at 27000 returns no effects (no `startRecognizer`).
- Required fix: when a staff turn is finalised (at least on the interrupt path), release the hold: set `s.pttHeld = false` in `finaliseTurn` (the recogniser is already stopped there). Optionally also accept PTT_UP in any non-ended state to clear `pttHeld`. Write the failing unit test above in `tests/callMachine.test.ts` first (rule 5), then fix and re-run it, and re-run SIM-4 and SIM-5.

## NON-BLOCKING

### N-1 LLM-scored Hinglish feedback is spoken from Roman text

- Files: `src/lib/server/llmScoring.ts:175-178`, `src/app/practice/page.tsx:576-578`.
- With LLM scoring, the feedback is composed from the Roman slots only; the `*_devanagari` fields are dropped. On S7 the coach then speaks the Roman Hinglish text on a hi-IN voice, while 4.12 says the coach speaks the Devanagari form for Hinglish on a hi voice. Hindi and English are not affected. Keyed mode only (P1, unverifiable without keys).
- Suggested fix (needs a PM decision because the POST /api/attempts response shape is fixed by IR-8): compose the Devanagari frame from the `*_devanagari` slots on the server and return it next to `feedback`, or accept and record the limit.

### N-2 `storage_error` can copy database text into the logs

- File: `src/lib/server/db.ts:244-262` (`reason: err.message`); `src/lib/server/storage/file.ts:26`, `src/lib/server/storage/vercelBlob.ts:94` (`JSON.parse`).
- In Node 24 a `JSON.parse` error message contains a snippet of the input. A corrupt db.json or blob therefore logs part of the stored document, which can hold staff transcripts. D-24: logs never contain transcript text.
- Suggested fix: log a fixed reason for parse errors (for example "invalid_json") and only `err.name` or an error code for other errors.

### N-3 Peeche or End before the call starts, or after a fatal error, saves an empty attempt

- Files: `src/lib/call/callMachine.ts:416-419`; `src/app/practice/page.tsx:428`, `:505` (FullScreenNotice `onBack={end}`).
- If N1, N2 or N3 is shown on S6 before CALL_START (state `idle`), or N3 or N4 after an error (state `error`), "Peeche" sends TAP_END. The machine ends with `end_button` and saves an attempt with no counted turns (score 0), which then appears on the dashboard. This follows the literal 4.3 row ("any except ended") and PM-1, but PM-40 says nothing is saved for a failed call.
- Suggested fix: ask the PM; if confirmed, skip `saveAttempt` (and S7) when TAP_END comes from `idle` or `error`.

### N-4 A late recogniser error can turn `ended` into `error`

- File: `src/lib/call/callMachine.ts:403-415`.
- MIC_DENIED and FATAL_ERROR are handled before the `ended` guard. A `network` error that arrives after the call ended shows N4 on the ended screen for up to 1.5 s (S7 still opens because `onEnded` was already scheduled).
- Suggested fix: move the `s.name === "ended"` check above the error branch.

### N-5 No size limits on open routes

- Files: `src/app/api/stt/route.ts:140-149` (audio size), `src/app/api/tts/route.ts:174-178` (text length), `src/app/api/attempts/route.ts:157` (turn count and text length), `src/app/api/guest/reply/route.ts:243` (turns), `src/app/api/log/route.ts:194` (`data` size).
- All routes are open by design (arch 6). With provider keys set on the live link (arch N-2), any caller can send large bodies that are forwarded to paid providers, and large log payloads go to stdout.
- Suggested fix: zod `.max()` on text and array lengths and a byte limit on the STT audio.

### N-6 Call screen creates the recogniser before the voice checks

- Files: `src/lib/call/useCall.ts:344`, `src/lib/voice/recognizer.ts:360`.
- `createRecognizer` throws when SpeechRecognition is missing, and `useCall` calls it in its mount effect, before `voiceCheck` in `CallRun`. The S5 overlay normally prevents reaching S6 in an unsupported browser, so this is only a robustness gap.
- Suggested fix: create the recogniser lazily, or catch the error and show N1.

### N-7 `npm run test:sim` leaves a sim build in `.next`

- Files: `package.json:61`, `playwright.config.ts:111`.
- The sim run builds into the normal `.next` folder. A later local `npm run start` serves a build with `window.__abhyaasSim`. Docker (`.dockerignore` excludes `.next`) and Vercel build fresh, so AC-52 holds.
- Suggested fix: none required; consider a note in the T24 report or a separate `distDir` for sim builds.

### N-8 Known blocked or unverifiable parts (no action for BUILD)

- Wispr adapter is the PM-19 stand-in; AC-53 invalid-key and docs-citation parts are BLOCKED.
- Keyed mode, provider defaults, `$ref` support and the Vercel items (AC-48, Node 24 on Vercel, `maxDuration`, request size) are UNVERIFIABLE here.

## Checks that passed

- Secrets: only `src/lib/server/config.ts` reads provider keys; only `vercelBlob.ts` reads the Blob token. Every file under `src/lib/server/` imports `server-only`; no client file imports them. No `NEXT_PUBLIC_` secret. /api/config returns no key. Provider errors are logged as kind, provider, reason and ms only; route error messages are fixed strings. No real key in tracked files.
- Input validation: every JSON route validates with zod; AD-2 (unknown staff, situation, persona: 400), AD-3 (PATCH only on owner situations with no personas, one per difficulty), AD-4 (draft limits and unique ids), AD-10 (log limit 50, reserved fields stripped) are in place. `result`, `feedback` and `scoringSource` are never taken from the client.
- Storage: atomic temp-file-and-rename write, in-process lock, lazy seeding, health 500 with `"db":"error"`, private Blob access with `useCache: false` (AD-12).
- Spec 2.9: all 13 routes export `runtime = "nodejs"` and `dynamic = "force-dynamic"`; Flow 1 routes export `maxDuration = 35`; server timeouts 8 s and 30 s, client 9 s and 31 s (PM-54).
- Docker files match spec 2.11 with `node:24-alpine`; README matches spec 8 except Node 24 (Q-A1); `.env.example`, `.gitignore`, `.dockerignore` match.
- PM-44 (sim env), PM-45 (LLM counters in engine state), PM-53 (blank confirm turn), PM-54 (31 s) are implemented.
- No em-dash or emoji in `src/` or README.md (AC-8).

## Fix round 1 review

Scope: `git diff bcc3447 HEAD` (without build-notes.md), commit 83817f8 merged as 9085f29, checked against B-1 and spec-clarifications.md section 9 (PM-58 to PM-62). `npm test`: 22 files, 202 tests, all pass. I re-ran my B-1 reproduction from a scratch folder. After the interrupt, `pttHeld` is now false, and the next PTT_DOWN emits `startRecognizer`.

| Item | Change | Result |
|---|---|---|
| B-1 | `callMachine.ts:314` sets `pttHeld = false` in `finaliseTurn`, with a new test in `tests/callMachine.test.ts` | Fixed. The repro now gives `startRecognizer` and the silence counter runs again |
| PM-58 (N-1) | `llmScoring.ts` `composeLlmFeedbackDeva` fills the 4.12 Hinglish Devanagari template A from the `*_devanagari` slots, and gives null when a slot is empty. The `/api/attempts` response adds `feedbackTts`, which is not stored. `page.tsx:584` uses it first, otherwise the old path | Meets PM-58. When there is no miss (template B) or the LLM text is not used, the shared template TTS is used as before. That is correct |
| PM-59 (N-2) | `db.ts` `reasonOf`: `SyntaxError` gives `invalid_json`, otherwise the error code or the error name. The message is never logged | Meets PM-59 and D-24 |
| PM-60 (N-3) | TAP_END in `idle` or `error`: cancel speech, stop the recogniser and timers, no `saveAttempt`. Then `page.tsx` `end()` calls `onLeave` to go to S4. Tests cover idle, error, and listening (which still saves) | Meets PM-60 and PM-4 |
| PM-61 (N-4) | The `ended` check now comes before the error branch. `recognizer_error` and `mic_denied` are still logged in `recognizer.ts` | Meets PM-61 |

Extra item that was not asked for: `composeLlmFeedbackDeva` returns null when the Devanagari text contains an AC-33 term. Then the coach speaks the saved Roman text, as before PM-58. I judge this **acceptable**:
- AC-33 and 4.12 say feedback never mentions these terms, and the spoken form is feedback too.
- The shown Roman text already gets the same check (5.2).
- It falls back to an existing path. It adds no new state, field or copy.

It should be named in the commit or build notes as outside PM-58.

New NON-BLOCKING item:
- F-1 `src/app/practice/page.tsx:429-433`: `end()` decides whether to leave from the rendered `state.name`, not from the machine's current state. There is a tiny window where CALL_START has been dispatched but the screen has not re-rendered yet. A tap in that window sends TAP_END, which then saves and ends normally, but the page has already gone to S4. The attempt is then lost, because the save runs on S7. This is harmless in practice. Suggested fix: decide from the state after the dispatch (for example `send` returns the new state, or read `stateRef`).

## Final verdict

**APPROVED**. B-1 is fixed, PM-58 to PM-61 are implemented with tests, and the extra AC-33 filter is acceptable. No BLOCKING items remain. The open NON-BLOCKING items are N-5 to N-8 (no change per PM-62 and section 9) and F-1.

## Review: changes since df1e38f

Scope: `git diff df1e38f..HEAD` on `ready-for-live` (commits 56560f6, 2de0a3b, cd27cef, 33c603b, merge 93557c6), source, tests and README. Checked against spec-clarifications.md section 10 (U-4, U-5, PM-63, N-7), section 11 (PM-66 to PM-70) and D-24. No build or server was run. The nine changed unit test files were run with vitest: 9 files, 195 tests, all pass.

Assumptions: the requirements are the sections named above plus the main session's instruction for the Anthropic diagnostic log line. `npm test` as a whole, `npm run build` and `npm run test:sim` were not run (another agent uses this directory).

### What was checked

| Item | Result |
|---|---|
| U-5 `maxDuration` | 15 on `/api/guest/reply`, `/api/attempts`, `/api/stt`, `/api/tts`; 35 stays on the two Flow 1 routes. Matches 10.2. |
| U-4 README `cd Abhyas` | README.md:15. Matches 10.2. |
| PM-63 limits | STT `audio.size > 1_000_000`; TTS `.trim().min(1).max(1000)` (zod applies trim first; the test pads with spaces and proves it); guest reply and attempts `.refine` on summed `turns[].text` length `<= 100_000`; extract `.max(10000)` on `transcript` and `correction`, `.refine` on `previousDraft` JSON length; personas `.refine` on `draft` JSON length. Shared `DraftSchema` not changed. All inside the existing body parse, so before 409 `key_not_set`, any provider call and any db access. The routes' existing messages are returned. Nothing new is logged. Over-limit and at-limit tests exist for every row (L-1, L-2, L-3). |
| PM-66 seed content | Compared mechanically: a scratch script loaded `extraSituations.ts`, `keywords.ts` and `llmSeedIds.ts` with Node type stripping and compared every 11.3 field (id table, persona table, titles, facts, briefings, every Roman and Devanagari keyword list in order, banned phrases, every label/praise/miss/suggestedLine in four languages, descriptions, openings, `source`, `createdAt`, `script: null`). Result: no differences. The script was checked to catch injected one-character changes (nukta, punctuation, a keyword, a description). `apologise` label, praise, miss and keywords are identical to the seed `apologise` (seed.ts:106-110). Existing keyword constants are unchanged (no `-` lines in keywords.ts). |
| PM-67 | All 18 personas have `script: null`; voice, pushbacks and `interruptAfterSec` match the table. |
| PM-68 S4 rule | `page.tsx:94` is exactly the 11.5 line; the import is added; `disabled`, `keyNotSet`, `needsKey` lines are unchanged. `llmSeedIds.ts` matches 11.5 and imports nothing. |
| PM-69 top-up | `db.ts:48-54` is the 11.6 code verbatim, applied in `loadOrSeed` (line 59) and `readDb` (line 76). It only appends missing ids from a fresh `createSeedDb()` copy; it never replaces, reorders or removes stored situations, and never touches hotel, staff or attempts. Reads still never write; the new situations are stored only by the next `updateDb`. No other code reads storage directly (only `db.ts:32`). A fresh store still seeds once with seven situations. Existing attempts and owner situations are untouched (AC-60 tests cover this, including a stored `sit-noise-complaint` with a different title that keeps it). |
| Tests (PM-70) | AC-55 (`tests/seedSituations.test.ts`), AC-56 (36 detection rows, same text and expected ids as 11.7), AC-57 (16 scoring rows, same values as 11.7), AC-58 a/b/c (AC-31 and AC-33 loops over all seed situations; `result()` uses the situation's banned id; FV-1 to FV-4 strings identical to 11.7), AC-60 (`tests/db.test.ts`: order, attempts deep-equal, file bytes unchanged, no duplicates on a second read, 8 situations and 3 attempts after `updateDb`, stored title kept, no `db_seeded`), and the two changed existing assertions (db.test.ts line 41, flow1.test.ts line 226). AC-59 and AC-61 are QA checks in the browser and Docker, not unit tests. |
| Anthropic diagnostic (D-24) | `anthropic.ts:33-44` logs only `provider`, `status` and `error.type` (when it is a string). The provider's `error.message` is never read into the log. No key, prompt, transcript or response text is logged. The thrown `ProviderError` message is unchanged, so `provider_fallback` from the caller is unchanged. |
| Secrets | No keys or credentials in the diff. |

### Issues

- **NON-BLOCKING R2-1** `src/lib/server/providers/llm/anthropic.ts:38,42`: `errorType` is any string taken from the provider's response body and is logged with no length or character limit. Anthropic sends a short fixed type (for example `overloaded_error`), but a proxy or a faulty response could put arbitrary text there, which D-24 rules out in logs. Reproduce: in a test, mock `fetch` to return `new Response(JSON.stringify({ error: { type: "x".repeat(5000) } }), { status: 500 })`, call the adapter and look at the `provider_http_error` line on stdout; it holds the whole 5000-character string. Suggested fix: log `errorType` only when it matches `/^[a-z_]{1,64}$/`, otherwise log `"other"`.
- **NON-BLOCKING R2-2** `src/lib/server/providers/llm/anthropic.ts:42`: the event `provider_http_error` is not in spec 2.10, and sections 10 and 11 both say no log events are added. It rests only on the main session's instruction (commit cd27cef), not on a spec section. There is also no test for it, so nothing checks that the message text stays out of the log. Suggested fix: record the event (level `warn`, data `provider`, `status`, `errorType`) in spec-clarifications, and add one adapter test that mocks a 4xx body with `error.message` and checks that the log line holds no message text.
- **NON-BLOCKING R2-3** `README.md:177`: spec-clarifications 10.3 N-7 says "DOCUMENT ONLY ... README.md is not changed (spec 8 text, T13)", but the line "After `npm run test:sim`, a local `npm run start` needs `npm run build` first." was added. The task that started this review lists README in section 10, and build-notes G14-Q1 already asks about this conflict. I am not deciding it. The main session or the user must confirm the line, or it should be removed. If it is kept, the confirmation should be recorded next to N-7.

No BLOCKING items: every code change matches section 10 or 11, or the named diagnostic instruction. Nothing deletes or overwrites stored data, the stored attempts and owner situations are untouched, and there are no secrets, transcripts or provider message text in the logs.

### Verdict

**APPROVED**, with the NON-BLOCKING items R2-1 to R2-3 open.

## Review: mic delay (G18)

Scope: `git diff baa025f..d1e18c1`, source and tests only, checked against spec-clarifications.md section 14 (PM-75 to PM-78, AC-66 to AC-77). No builds, tests or servers were run; findings are from reading the code.

Checked and correct:
- `src/lib/voice/synth.ts` 25-28, 273-288: `speak()` checks idle at once after the last `end`/`error` (AC-72 e), polls every 100 ms, resolves at the latest 15,000 ms after the event (AC-72 c: 150 polls, resolved at 15,000 and not at 14,900), and `cancel()` still resolves it at once through `pending` (AC-72 d). After a cancel the poll stops on the `generation` check, so at most one stale timeout is left behind. The premium path is unchanged.
- `src/lib/call/callMachine.ts`: `micGuard` is set on a normal SPEECH_DONE with headphones off, in push-to-talk mode too (505-506), and cleared by every `speak` together with the MIC_GUARD timer (261-262). Stray STT_RESULT/REC_SPEECH_START/REC_SPEECH_END are ignored in the guard (533). `updateSilence` does not count while `micGuard` is true (385). PTT_DOWN in the guard keeps the hold and the recogniser starts at the guard's end only if the button is held (530, 535-537). PTT_UP in the guard only clears `pttHeld` (538-540). TAP_UNDO in the guard leaves the guard running (468-471). A cut, headphones on, hard interruption and turn end are unchanged. CALL_TIMER in the guard ends the call; the test shows no recogniser start afterwards.
- `MIC_GUARD_MS` in `src/app/practice/page.tsx` 37 and `src/app/owner/new/page.tsx` 28 are 2000, with only the comment changed. `TIMINGS.micGuardMs` is 2000.
- AC-77: copy.ts, recognizer.ts and useCall.ts are not changed. No new copy keys, endpoints or log events. The only type addition is the `micGuard` field that PM-76 requires.
- Tests: AC-66 to AC-71 (tests/callMachine.test.ts), AC-72 (tests/synth.test.ts), AC-73 to AC-76 (sim/sim.spec.ts) all exist. AC-66, AC-67, AC-68, AC-69, AC-70 (undo case), AC-72 a to c, and the sim gap check would fail on the old code (300 ms guard, no stray-input guard, no idle wait). Cases AC-70 cut/undo-in-speaking, AC-71 and AC-72 d/e are regression checks.
- `src/lib/server/providers/llm/anthropic.ts` 39-46: the provider message text is no longer read or logged; tests/anthropic.test.ts confirms this. This change is outside section 14; I accepted it because the main session named it as an instruction.

Issues:
- NON-BLOCKING N-1, sim/sim.spec.ts 92, 295, 300: the SIM-5 run exempts the "resume" click from the AC-73 gap check. AC-73 exempts only clicks on the guest bubble and on `call.undo`. TAP_RESUME (callMachine.ts 634-640) opens the mic at once with no speech, so the 3,000 ms upper bound cannot hold after a pause, and the spec does not cover this case. The exemption is reasonable, but it goes beyond AC-73 as written. Fix: the PM should confirm the resume exemption, or amend AC-73 to exclude a `rec_start` that follows TAP_RESUME.
- NON-BLOCKING N-2, src/lib/server/providers/llm/anthropic.ts 36-37: the comment still says the log includes "a short sanitised error message" and says to "remove the message once the cause is fixed". This is now stale. Fix: change the comment to say that only the status and the error type are logged.
- NON-BLOCKING N-3, tests/synth.test.ts (whole file): `speechSynthesis.pending` is never `true` in a test, so the `!synth().pending` half of the idle check (synth.ts 278) is never exercised. AC-72 does not require such a test. Fix (optional): add a case where `speaking` is false and `pending` is true at the event, and check that the promise waits.
- NON-BLOCKING N-4, sim/sim.spec.ts (AC-75 and AC-76): these were not run here. Whether they pass, and whether AC-75 showed `overlaps` above 0 before the fix (rule 5), depends on the developer's recorded runs, which this review did not read.

No BLOCKING items: no change beyond section 14 apart from the anthropic.ts log change the main session asked for, no secrets, no auth or database changes, no migrations.

### Verdict

**APPROVED**, with NON-BLOCKING items N-1 to N-4 open (N-1 needs a PM decision).

## Review: click-to-talk (G20)

Scope: `git diff 98af96c..d0e4bfa` (source and tests only), checked against spec-clarifications.md section 15 (PM-79 to PM-86, AC-78 to AC-89). Nothing was built or run.

Checked and found correct:
- PM-79: `createCallState` takes an optional `pushToTalk` (default false); `useCall.ts:224` passes `true`. No path in the machine starts the recogniser in push-to-talk mode without PTT_DOWN (TAP_GUEST_BUBBLE, TAP_UNDO, TAP_RESUME and `speak` all check `!s.pushToTalk`).
- PM-80/81: a click sends PTT_DOWN or PTT_UP depending on `pttHeld`. The disabled rule at `page.tsx:500` matches PM-81 exactly. The button has `aria-pressed`, the red recording style and the `call.pttStop` label. The `call.pttNotice` banner line is deleted and the key is kept.
- PM-82: the Space listener is on `window` in the capture phase, calls preventDefault on keydown and keyup, ignores `e.repeat` and form fields, and is removed on unmount. It reads `latest` through a ref, so there is no stale closure.
- PM-83: `pttMaxMs` is 90000. PTT_LIMIT is set on PTT_DOWN and on MIC_GUARD while `pttHeld`. It is cleared by PTT_UP, `finaliseTurn`, `speak`, `end` and the error path (it is in ALL_TIMERS), and it runs the PTT_UP branch. The recorder uses `audioBitsPerSecond: 64000` (720,000 bytes for 90 s, under the 1,000,000 byte cap). An empty recording gives `unclear_turn` with rule `empty` and no requestReply. The silence counter skips recording time (`callMachine.ts:390`). No timer leak was found.
- PM-84: `say` goes to `idle` after speech, `MIC_GUARD_MS` is deleted, both mic-error retries go to `idle`, and `result.voiceHint` is shown only while `listening`. The token guard prevents a late `.then` from acting.
- dbg_ logging: it is removed from `useCall.ts`. `src/lib/voice/synth.ts` is byte-identical to its state before commit 2912615 (the diagnostics commit), and nothing else in src, sim or tests still contains `dbg_`.
- PM-86: `httpStatus` and `errorType` follow the mapping in 15.5. Only the status number and enum values are logged, never message text, keys or audio. Other callers are unchanged.
- Copy: `call.pttStop` is added and `call.pttButton` English is now "Tap to talk", as in 15.6. The amended copy test applies exactly these two changes, so it would fail without them.
- Tests: AC-78 to AC-82 would fail without the change: the first assertion `pushToTalk === true` fails, and PTT_LIMIT does not exist. AC-86 (a) to (f), AC-83 to AC-85, AC-87 and AC-88 are covered in the sim. The AC-73 upper bound is removed.

Issues:
- NON-BLOCKING N-G20-1, `src/lib/call/callMachine.ts:300-312` (end) and `:416-426` (error path), shown at `src/app/practice/page.tsx:499-501`. `pttHeld` is not reset when the call ends or errors during a recording. Reproduction: build a state with `pushToTalk: true`, open the call, send PTT_DOWN, then TAP_END (or let CALL_TIMER fire at 4:00, or send MIC_DENIED). The state is `ended` or `error` with `pttHeld === true`, so the disabled button keeps the red style, `aria-pressed="true"` and "Tap to stop". PM-81 lists `ended` and `error` as "off" with the `call.pttButton` label, but it also defines "recording" as "`pttHeld` true", so the two rows overlap. Suggested fix: ask the PM which row applies. If it is "off", set `s.pttHeld = false` in `end()` and in the MIC_DENIED/FATAL_ERROR branch.
- NON-BLOCKING N-G20-2, `src/app/practice/page.tsx:145`. `say` no longer uses `listen`, but `[listen]` is still in its dependency array. react-hooks/exhaustive-deps may warn about an unnecessary dependency. Suggested fix: change it to `[]` if lint reports it (not run here).
- NON-BLOCKING N-G20-3, AC-89. No automated check exists. I checked it by hand instead: `useCall.ts:155` has `audioBitsPerSecond: 64000`, and `src/app/owner/new/page.tsx` and `src/lib/voice/recognizer.ts` are unchanged in the diff. `synth.ts` differs from 98af96c only by the requested dbg_ removal, which restores its earlier content. No fix is needed beyond noting this.

No BLOCKING items: no change beyond section 15 apart from the requested dbg_ removal, no secrets, no auth, database or migration changes.

### Verdict

**APPROVED**, with NON-BLOCKING items N-G20-1 to N-G20-3 open (N-G20-1 needs a PM decision).

## Review: guest subset and wide layout (G22, G23)

Scope: `git diff 66ff3c7..HEAD` (source and tests only), checked against spec-clarifications.md section 17 (PM-87 to PM-94, AC-A1 to AC-A8, AC-B1 to AC-B6). Nothing was built or run.

Checked and found correct:
- PM-87: there is one native checkbox per card inside a `min-h-12` label, with testids `persona-keep-{difficulty}`. All three start checked. The per-card `owner.keepOne` buttons are gone and the key stays in copy.ts. The label is `owner.keepAll` when 3 are kept and `owner.keepSelected` otherwise. The button is disabled when `disabled` is true or nothing is kept. `onKeep(kept)` gets the result of `keptPersonas`, which returns easy, medium, hard order with at most one per difficulty. The header comment changed only where it describes the buttons.
- PM-88/PM-90: src/app/owner/new/page.tsx changed only on its `<main>` class line (Developer B, line 426). The `onKeep` contract, the voice commands and the PATCH call are unchanged. src/app/api and commands.ts are not in the diff.
- PM-89: `owner.keepSelected` has the exact text and no `hinglishDeva`. The copy.test amendment sits next to `call.pttStop`.
- PM-91/92/93: every added class has the `lg:` prefix except the documented exceptions (`lg:bg-slate-100!` on body, and the `contents lg:flex lg:flex-col lg:gap-4` wrappers in staff/situations and owner). No existing class was removed or changed. On a phone, `display: contents` makes the wrapped children direct flex items of `<main>` again, with the same `gap-4`, so the phone layout does not change. Widths are correct: 1120 px for situations, owner, dashboard and the scorecard screen (practice:614), and 720 px for the rest. The call screen gets `lg:bg-white` only. The dashboard table is already `w-full`/`min-w-full`. No `data-testid` or `data-voice-state` was removed: the 5 removed `data-voice-state` lines are re-added unchanged. No copy or behaviour changed.
- Tests would fail without the change. personaSubset.test fails because the module is missing. copy.test fails because its key set must match exactly. AC-A7 needs the new testids. layout.spec expects a 1120/720 px container where the old one is 480 px, and expects two columns.

Issues:
- NON-BLOCKING N-G22-1, `src/components/OwnerPersonaPicker.tsx:50`. `data-testid="persona-keep-confirm"` is on a wrapper `<div>`, not on the BigButton as PM-87.4 says. The reason is that BigButton has no testid prop. The sim test works around it with `.getByRole("button")` (sim/sim.spec.ts:510), but a check like `getByTestId("persona-keep-confirm")` with `toBeDisabled()` would fail. Suggested fix: ask the PM whether this is acceptable, or add an optional `testId` prop to BigButton (that file is outside the build list).
- NON-BLOCKING N-G22-2, `sim/sim.spec.ts:479-528`. No test covers the "none checked" part of AC-A2 (button disabled, no PATCH sent). The code does it (`OwnerPersonaPicker.tsx:54`), but nothing checks it automatically. Suggested fix: add an uncheck-all step that asserts the button is disabled and no PATCH is sent.
- NON-BLOCKING N-G22-3, `src/components/OwnerPersonaPicker.tsx:36-41`. The checkboxes stay clickable while `disabled` is true (during the save). Clicking one cannot change what was sent, so this is cosmetic. PM-87 does not say what should happen. Suggested fix: none unless the PM wants `disabled` passed to the inputs.

No BLOCKING items. Nothing changed beyond section 17 and the documented exceptions. There are no secrets, auth, database or migration changes.

### Verdict

**APPROVED**, with NON-BLOCKING items N-G22-1 to N-G22-3 open.
