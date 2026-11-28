# Abhyaas: developer assumptions (PLAN)

Written by the developer agent in PLAN mode on 28 November 2026. No code is written in this mode. Sources, all read in full and not changed: spec.md, spec-clarifications.md, design.md, architecture.md, CLAUDE.md, WORKFLOW.md. Precedence: spec-clarifications.md over spec.md where they differ (user and PM decisions, sections 0.3, 4 and 5); spec sections 2 and 3 are binding (spec 1.5); design.md and architecture.md fill gaps only. Writing style: no em-dashes, no emojis.

Abbreviations: "spec x.y" = spec.md section; "clar x" = spec-clarifications.md section; "des x" = design.md section; "arch x" = architecture.md section.

---

## 1. Assumptions

### 1.1 Environment facts (checked read-only in this session)

- E-1 The repo holds only Markdown files, `.claude/` and `.git/`. No app code exists (arch AA-1, clar AS-C5). Current branch: `ready-for-live`.
- E-2 The default `node` on PATH is v22.23.5. Node 24 is installed at `/opt/node24/bin` (v24.22.3), switchable with `/usr/local/bin/use-node-24`. BUILD runs every `npm` command with Node 24 on PATH (clar 4 Q-A1).
- E-3 The npm registry is reachable. `npm view next version` returns 16.4.6.
- E-4 The Docker CLI and Compose are installed, but the Docker daemon is not running (`/var/run/docker.sock` missing). Docker Hub is reachable. See B-1.
- E-5 The egress proxy refuses these hosts (HTTP 403): api-docs.wisprflow.ai, vercel.com, docs.sarvam.ai, elevenlabs.io, platform.openai.com, docs.anthropic.com, cdn.playwright.dev, playwright.azureedge.net. See B-2 to B-5.
- E-6 `/usr/bin/google-chrome` exists. No Playwright browser cache exists. See B-5.

### 1.2 Build rules

- A-1 Node 24 everywhere: Dockerfile stages use `node:24-alpine`; README text says Node 24 where spec 8 says Node 20 (clar 4 Q-A1, arch 1, arch 10.1). The T1 check applies: if the chosen Next.js does not support Node 24, stop and report (clar 4 Q-A1).
- A-2 Stack exactly per spec D-32 and 2.2: latest stable Next.js major on the build date (App Router, `output: "standalone"`), the React it requires, TypeScript strict, Tailwind latest stable, Vitest latest stable, zod, npm, exact versions pinned, package-lock.json committed. Only `@vercel/blob` (T20) and `@playwright/test` (T24, dev) are added later (spec 2.2, arch 1).
- A-3 Folder structure and file names exactly per spec 2.3; module responsibilities per spec 2.4. Every file under `src/lib/server/` starts with `import "server-only";` (spec 2.3).
- A-4 Each task touches only the files listed for it in spec 7, except where a question in section 3 below says otherwise and the PM approves.
- A-5 Tests are written only for the acceptance criteria (developer role rules) and for the unit tests the acceptance criteria name (spec 1.10, AC-42 file list).
- A-6 `npm test` and `npm run build` run before each task is finished (spec 7 rules).
- A-7 No commits and no pushes in this PLAN run (main session instruction). See Q-1 for BUILD.
- A-8 The main session pushes, and only to `ready-for-live`, never to `main`. Therefore T23 is done without its "push to the public GitHub repo" step (main session instruction).
- A-9 No secret is written into code or committed files (developer role rules, AC-7, arch 6).
- A-10 spec.md, design.md, architecture.md and spec-clarifications.md are never edited (developer role rules).

### 1.3 Decisions already made that BUILD follows

- A-11 Undo rule: "Yeh nahi bola" is not shown and TAP_UNDO is refused while the latest staff turn is `unclear`. This adds "and the latest staff turn is not unclear" to the spec 4.3 TAP_UNDO guard (clar 0.3, des S6, arch AA-3).
- A-12 PM-1 to PM-15 apply as written (clar 0.1 and 3, approved in clar 4). PM-16 and PM-17 apply as written (clar 5, delegated by the user, marked as proposals until confirmed by the user; BUILD uses them).
- A-13 U-1 (final bullet): a GET /api/config failure on S4 and O1 shows a Banner at the top of the content with `error.load` and a BigButton `common.retry` (PM-17), not N4; lists stay visible; owner persona cards and `owner.new` are disabled with `KeyNotSetBadge`; retry calls GET /api/config again (clar 4, clar 5, des S4, des O1). The superseded U-1 "details" bullet is not used (clar 5.1 AS-C8).
- A-14 U-2: no server-side block on an owner persona opened from a /practice URL while the LLM is inactive (clar 4, arch 0.1).
- A-15 U-3: an owner situation saved with no personas stays on O1 with 0 guests (clar 4).
- A-16 Separate Blob stores for preview and production, each with its own `BLOB_READ_WRITE_TOKEN` (clar 4 Q-A2, arch IR-6). Code impact: none beyond reading the token from the environment the code runs in.
- A-17 AD-1 to AD-12, AA-5 and IR-1 to IR-12 apply as written (clar 4, arch 0.2, 0.3, 0.4).
- A-18 Design layout choices in design.md (marked "Layout") are followed as written (des A-7).

### 1.4 Constraints from the main session

- A-19 Docker is the main run path, with Node 24 (main session; spec 1.3, clar 4).
- A-20 T20 is code and config only: the `vercel-blob` adapter, adapter selection, tests against an in-memory fake of the Blob SDK, `maxDuration = 35` on the two Flow 1 routes, the `@vercel/blob` dependency, and the README Live link section only if a step differs. No Vercel project, Blob store or deployment is created (main session). AC-48 is therefore UNVERIFIABLE in this build.
- A-21 No provider keys exist. Keyed-mode code (T14 to T19) is built and unit-tested with mocks of the provider adapters and of `fetch`. Any criterion that needs a real provider response is marked UNVERIFIABLE in the task report (main session). AC-44 is verifiable as written, because it allows "a test double that delays 9 seconds".
- A-22 Real-voice criteria that need a person speaking into desktop Chrome or an Android phone (for example AC-13 spoken part, AC-50, AC-48 Android) cannot be completed by an agent. They are covered as far as possible by the sim tests (spec 4.15, D-42) and are reported as needing the user (spec OQ-5, AS-6).

### 1.5 Technical readings of the spec (each backed by a section)

- A-23 Seed persona `opening` equals its `script.opening` (spec 2.5 Persona has both; spec 4.7 gives one opening per persona). Persona `description.hinglishDeva` equals `hi` (spec 2.5).
- A-24 The seed is copied into the store on first start or first read, and after that situations and scripts are read only from the store (arch IR-3, spec D-26).
- A-25 `features` in /api/config: `ownerFlow`, `llmGuest`, `llmScoring` = `llm.active`; `premiumStt` = `stt.active`; `premiumTts` = `tts.active` (arch AA-6). Reason order per AD-9.
- A-26 GET /api/health on storage failure returns HTTP 500 with `{ status: "ok", db: "error", time }` (arch AA-5).
- A-27 T2 implements the full /api/config shape and the full 2.7 resolution, including wispr (spec T2 "per 2.7 and 2.9"). T14 and T17 then only add adapters and check that config already reports them.
- A-28 Unit tests that exercise `src/lib/server/*` mock the `server-only` package in vitest.config.ts (needed to import those files in Node tests; spec AC-51 requires storage tests). This is test configuration only.
- A-29 The sim feed is selected only when `process.env.NEXT_PUBLIC_SIM_SPEECH === "1"` at build time, so it is dead code in normal builds and `window.__abhyaasSim` is undefined (spec D-42, 4.15, arch 8).
- A-30 `data-voice-state` is added to each voice screen when that screen is built (T10, T12, T18), because spec 3.1 is binding; T24 adds it only if missing (spec T24).

---

## 2. Build plan: task groups

Order is the spec 7 order (T24 right after T13, spec 7 intro), grouped so each group can be built by passing only the sections listed. The user's prompt named T1 to T20; spec 7 also has T21, T22 (P2), T23 (release check) and T24 (P0 sim tests). They are included so the whole spec is covered (see Q-2).

### 2.0 Common pack (pass with every group)

- CLAUDE.md (five rules) and the developer role rules.
- spec 1.5 (how to use, writing style), 1.7 D-32, 2.2, 2.3, 2.4, and spec 7 intro paragraph plus the group's own task entries.
- clar 4 (final user decisions: Node 24, Blob stores, U-1 to U-3, approvals).
- arch 0.2 (IR-1 to IR-12), arch 0.4 (AD-1 to AD-12), arch 1.
- This file, section 1 and the group's entry.

UI groups (G4, G6, G10, G12) also get: spec 3.1, 3.2, 3.4, spec 3.5 (copy table, at least the keys named for the group), des 0.2, des 0.3, des 1.1, des 1.2, clar 5 (PM-17 and G-3 amend the des 1.2 rows). Voice UI groups (G6, G10) also get des 1.3.

### G1 Scaffold, Docker and config (P0): T1, T2

- Depends on: nothing.
- Files: per spec T1 and T2.
- Acceptance: T1 build and trivial test; AC-1 (placeholder page), AC-2 (db "ok" placeholder), AC-3, AC-4, AC-7.
- Spec: 1.3 (P0 list), 1.6 AS-1, 1.7 D-22, D-23, D-24, D-25 (path only), D-32; 1.10 AC-1 to AC-4, AC-7; 2.1; 2.7; 2.8 (full, including the exact .env.example); 2.9 intro, rows GET /api/health and GET /api/config, the /api/config example and the paragraph after it; 2.10 format line and events `server_start`, `config_invalid_value`; 2.11 (full, with node:24 per clar 4); 2.12 last bullet.
- Clarifications: 4 Q-A1.
- Design: none (placeholder page only).
- Architecture: 0.3 AA-5, AA-6; 0.4 AD-9; 0.5 N-3 (report only); 4.1 last two rows; 5.1; 5.2 rows health and config plus the config fields paragraph; 6; 8; 10.1.

### G2 Types, seed and storage (P0): T3

- Depends on: G1.
- Files: per spec T3.
- Acceptance: AC-5, AC-6, AC-51 (file part, and "STORAGE unset uses file").
- Spec: 1.6 AS-4; 1.7 D-25, D-26, D-43 (interface and `file` adapter only); 1.10 AC-5, AC-6, AC-51; 2.5 (full); 2.6 `Storage` interface only; 2.7 storage line; 2.9 rows GET /api/health, GET /api/staff, GET /api/situations, GET /api/situations/:id; 2.10 events `db_seeded`, `storage_error`; 3.5 seed briefing table; 4.7 (full); 4.9 (full); 6 row "Storage failure".
- Clarifications: none beyond the common pack.
- Design: none.
- Architecture: 0.2 IR-1 to IR-4; 2; 3; 4.1; 4.3 file adapter; 5.1 storage failure bullet; 5.2 rows health, staff, situations, situations/:id; 7 (items 1, 2, 4, 6).

### G3 Pure logic: detection, engine, scoring, feedback (P0): T4, T5, T6

- Depends on: G2 (types, seed, keywords).
- Files: per spec T4, T5, T6.
- Acceptance: 4.14 detection rows and the 4.10 command table; AC-19, AC-20, AC-21 and 4.14 engine vectors; AC-31 (word limit unit test), AC-32, AC-33 (templates, seed strings, scripts and composed text), AC-34; the unit part of AC-54 (score unchanged with or without interruption).
- Spec: 1.7 D-7, D-8, D-9, D-10, D-12, D-28, D-29, D-45 (score unchanged); 1.10 AC-19 to AC-21, AC-31, AC-32 to AC-34, AC-54; 2.4 rows detection, commands, engine, scoring, feedback; 2.5 types; 4.6; 4.7; 4.8; 4.9; 4.10; 4.11; 4.12; 4.14.
- Clarifications: none.
- Design: none.
- Architecture: 4.1 rows on scoring (`result.actions` order, counted turns, score range).

### G4 Copy, staff screens and owner shell (P0): T7 (plus Q-4)

- Depends on: G1 (config), G2 (staff and situations routes).
- Files: per spec T7. If Q-4 is approved: also `src/lib/client/log.ts` and `src/app/api/log/route.ts` moved forward from T10.
- Acceptance: AC-1 (real start screen), AC-8, AC-9, AC-10, AC-11, AC-12, AC-39, AC-40, AC-46 (badge and message part).
- Spec: 1.4 (no login, no editing); 1.7 D-5, D-23, D-36, D-37, D-39; 1.10 AC-1, AC-8 to AC-12, AC-39, AC-40, AC-46; 2.5 `Situation`, `Persona`, `Staff`; 2.9 rows GET /api/config, GET /api/staff, GET /api/situations (and POST /api/log row if Q-4); 2.10 events `unsupported_browser`, `insecure_context`; 3.1; 3.2; 3.3 S1, S2, S3, S4, N1, N2, N4, O1; 3.5 full copy table (lib/copy.ts holds all of it); 6 rows "Unsupported browser", "Insecure context", "No keys".
- Clarifications: 0.1 PM-5, PM-6, PM-7, PM-8, PM-9; 0.2 Q-10; 3 Q-1 (overlay part), Q-2, Q-3, Q-4, Q-10; 4 U-1 (final bullet); 5 (PM-16, PM-17, G-3).
- Design: 0.2, 0.3 (A-5, A-6); 1.1; 1.2; 2.1 steps 1 to 4; 2.2 step 2; 3; 4 S1, S2, S3, S4, N1, N2, N4, O1.
- Architecture: 5.3 rows Header, S1, S2, S3, S4, O1; 6.

### G5 Voice wrappers and call machine (P0): T8, T9

- Depends on: G3 (engine, commands, normalisation), G4 (copy, support).
- Files: per spec T8 and T9.
- Acceptance: AC-41 (wrapper part); AC-17, AC-22, AC-24, AC-27, AC-28, AC-29, AC-30 (engine restore, unit test).
- Spec: 1.7 D-2, D-4, D-6, D-14, D-15, D-16, D-17, D-18, D-31; 1.10 AC-17, AC-22, AC-24, AC-27 to AC-30, AC-41; 2.4 rows call, recognizer, synth; 2.5 `Turn`, `Persona.voice`, `Script`; 2.6 last bullet (TTS role); 2.10 events `unclear_turn`, `push_to_talk_on`, `silence_nudge`, `call_paused`, `undo_turn`, `recognizer_error`, `no_hindi_voice`, `mic_denied`; 3.4; 4.1; 4.2; 4.3; 4.4; 4.5; 4.6 (interface and step 7); 4.10 end row and the last paragraph.
- Clarifications: 0.3 (undo guard); 0.1 PM-10, PM-11, PM-13, PM-14 (as machine flags the UI reads); 3 Q-5, Q-6, Q-9.
- Design: 1.2 MicIndicator row; 1.3; 4 S6 "States" list.
- Architecture: 0.3 AA-3.

### G6 Practice page: briefing, call, result, attempts (P0): T10, T11, T12

- Depends on: G2, G3, G4, G5.
- Files: per spec T10, T11, T12 (log files already present if Q-4 is approved).
- Acceptance: AC-13, AC-14, AC-15, AC-16, AC-18, AC-23; AC-25, AC-26, AC-27 (UI), AC-28 (UI), AC-29 (UI), AC-30, AC-38; AC-31, AC-35, AC-36, AC-37, AC-54.
- Spec: 1.7 D-11, D-13, D-14, D-16, D-17, D-18, D-33, D-38, D-39, D-40, D-45; 1.10 AC-13 to AC-18, AC-23, AC-25 to AC-31, AC-35 to AC-38, AC-54; 2.5 `Attempt`, `Turn`, `Result`; 2.9 rows GET /api/situations/:id, POST /api/attempts, GET /api/attempts, POST /api/log; 2.10 (full table, client events and `attempt_saved`, `attempt_save_failed`); 3.3 S5, S6, S7 (without `result.share`), N3, N4; 3.5 keys `briefing.*`, `call.*`, `paused.*`, `ended.*`, `result.*`, `mic.*`, `error.*`, `voice.noHindi`, `common.*`, `difficulty.*`; 4.1 to 4.5; 4.10; 4.11; 4.12; 4.15 first four bullets (`data-voice-state` contract only); 6 rows Noise, Misheard input, Silence, Barge-in, Echo, Mic denied, No Hindi voice, Recogniser network error, Attempt save fails.
- Clarifications: 0.3; 0.1 PM-1, PM-2, PM-4, PM-5, PM-7, PM-9, PM-10 to PM-14; 3 Q-1, Q-3, Q-4, Q-5, Q-6, Q-7, Q-8, Q-9, Q-11; 4 U-2.
- Design: 1.3; 2.1 steps 5 to 9; 4 S5, S6, S7, N3, N4.
- Architecture: 0.4 AD-2, AD-8, AD-10; 4.1 attempt and turn rows; 5.2 rows situations/:id, attempts, log; 5.3 rows /practice load, S6 demo, S7.

### G7 README, keyless end-to-end and simulated user tests (P0): T13, T24

- Depends on: G1 to G6.
- Files: per spec T13 and T24.
- Acceptance: AC-42, AC-50 dry run (see B-1, A-22); AC-52.
- Spec: 1.7 D-42; 1.10 AC-42, AC-50, AC-52; 2.8 `NEXT_PUBLIC_SIM_SPEECH`; 2.12 last bullet; 3.1 `data-voice-state` bullet; 4.15 (full); 8 (full README).
- Clarifications: 4 Q-A1 (README says Node 24).
- Design: 0.1 (`data-voice-state` values).
- Architecture: 0.5 N-4; 8 last paragraph; 10.2.

### G8 Provider plumbing, keyed guest and LLM scoring (P1): T14, T15

- Depends on: G6 (useCall, attempts route).
- Files: per spec T14 and T15.
- Acceptance: AC-3 still passes; config reports an active LLM when set; AC-33 (prompt part, for 5.1 and 5.2); AC-43 (mock only, UNVERIFIABLE against a real provider); AC-44 (verifiable with a 9 s test double and an invalid-key mock).
- Spec: 1.7 D-21, D-22, D-23, D-33, D-34, D-35; 1.10 AC-3, AC-33, AC-43, AC-44; 2.6 `LlmProvider`, the OpenAI and Anthropic adapter bullet, `withTimeout`, fallback logging bullet; 2.7; 2.9 rows POST /api/guest/reply, POST /api/attempts; 2.10 `provider_fallback`; 4.3 last note (keyed REPLY_READY); 4.4 provider timeouts; 4.12 last paragraph; 5 intro; 5.1; 5.2; 6 rows "Provider failure or timeout (guest reply)" and "(scoring)".
- Clarifications: none beyond the common pack.
- Design: none (no new UI).
- Architecture: 0.4 AD-2, AD-6; 0.5 N-2; 5.1; 5.2 rows guest/reply, attempts; 5.3 row S6 keyed; 9 rows OpenAI, Anthropic.

### G9 Premium TTS and STT (P1): T16, T17

- Depends on: G8 (withTimeout, fallback logging), G5 (synth, recognizer), G6 (useCall).
- Files: per spec T16 and T17.
- Acceptance: AC-45 (mock only); AC-53 (config part verifiable; Wispr adapter depends on B-2).
- Spec: 1.7 D-21, D-27, D-44; 1.8 OQ-4; 1.10 AC-45, AC-53; 2.6 `SttProvider`, `TtsProvider`, `TtsRole`, the Wispr bullet, role bullet; 2.8 rows STT_MODEL, TTS_MODEL, SARVAM_TTS_SPEAKERS, ELEVENLABS_VOICE_IDS and the paragraph after the table; 2.9 rows POST /api/stt, POST /api/tts; 4.2 role table; 6 rows STT and TTS provider failure.
- Clarifications: none beyond the common pack.
- Design: none.
- Architecture: 0.4 AD-7; 5.2 rows stt, tts; 5.3 row S6 keyed; 9.

### G10 Flow 1: owner creates a situation (P1): T18, T19

- Depends on: G4 (O1, S4), G8 (LLM adapters, withTimeout), G5 (voice wrappers).
- Files: per spec T18 and T19.
- Acceptance: AC-46; AC-47 (mock only, UNVERIFIABLE against a real LLM); AC-33 (prompt part, for 5.3 and 5.4).
- Spec: 1.4 (no editing after save); 1.7 D-19, D-20, D-21, D-35; 1.10 AC-33, AC-46, AC-47; 2.5 `Situation`, `Persona`; 2.9 rows POST /api/situations, PATCH /api/situations/:id, POST /api/owner/extract, POST /api/owner/personas, and Draft and PersonaDraft; 3.3 O1, O2, S4 (owner situation cards); 3.5 `owner.*` keys and the spoken hinglishDeva table; 4.2 generated persona rows; 4.10 rows yes, keepAll, pickEasy, pickMedium, pickHard and the last paragraph; 4.13; 5 intro; 5.3; 5.4; 6 row "Provider failure or timeout (Flow 1)".
- Clarifications: 0.1 PM-3, PM-4, PM-13, PM-15, PM-16; 3 Q-1 (O2 part), Q-8, Q-12; 4 U-1, U-3.
- Design: 1.3; 2.2; 4 O1, O2, S4.
- Architecture: 0.4 AD-1, AD-3, AD-4, AD-5; 4.1 situation and persona rows; 5.2 rows situations POST and PATCH, owner extract, owner personas; 5.3 rows O1, O2.

### G11 Live link code and config only (P1): T20

- Depends on: G2 (storage interface), G10 (the two Flow 1 route files, for `maxDuration`).
- Files: per spec T20. No Vercel project, store or deployment (A-20).
- Acceptance: AC-51 (vercel-blob part, against an in-memory fake of the Blob SDK; and STORAGE=vercel-blob with no token gives health `"db":"error"` and `storage_error`). AC-48: UNVERIFIABLE (no deployment).
- Spec: 1.7 D-41, D-43; 1.10 AC-48, AC-51; 2.6 `Storage`; 2.8 rows STORAGE, BLOB_READ_WRITE_TOKEN; 2.12; 6 row "Storage failure (live link)"; 8 "Live link" section.
- Clarifications: 4 Q-A1, Q-A2.
- Design: none.
- Architecture: 0.2 IR-5, IR-6; 0.4 AD-12; 0.5 N-1; 4.3; 7 item 3; 8 rows STORAGE, BLOB_READ_WRITE_TOKEN; 10.3.

### G12 P2: owner dashboard and WhatsApp share: T21, T22

- Depends on: G6 (attempts, Scorecard), G4 (O1).
- Files: per spec T21 and T22 (see Q-3 for the O1 `owner.dashboard` link).
- Acceptance: AC-49.
- Spec: 1.10 AC-49; 2.9 row GET /api/dashboard; 3.3 O1 (`owner.dashboard` link), O3, S7 (`result.share`); 3.5 `dash.*`, `owner.dashboard`, `result.share`, `common.yes`, `common.no`, the WhatsApp summary block; 4.12 (miss selection, for `{miss}`).
- Clarifications: 0.1 PM-7 (O3 loading).
- Design: 2.3; 4 O1, O3, S7 (`result.share`).
- Architecture: 0.4 AD-11; 5.2 row dashboard; 5.3 row O3.

### G13 Release check (P0): T23 without the push

- Depends on: all groups.
- Steps: per spec T23, except the push (A-8). The fresh clone is made from the local repo into a scratch folder. Docker parts depend on B-1; real-voice calls need the user (A-22).
- Acceptance: AC-1 to AC-42, AC-50, AC-51 (file part), AC-52, AC-54, as far as A-20 to A-22 and B-1 allow.
- Spec: 1.9; 1.10 (full); 7 T23; 8.
- Clarifications: 4.
- Architecture: 0.2 IR-11.

---

## 3. Blockers and questions

Each item says what BUILD assumes meanwhile and whether it truly blocks.

### 3.1 Blockers (environment)

- B-1 Docker daemon not running (E-4). Assume meanwhile: all code and tests are built and run on the host with Node 24; at the first Docker verification (G1, G7, G13) BUILD tries to start the daemon once (`dockerd` is installed). If it cannot start, the Docker parts of AC-1 to AC-6 and AC-50 are reported UNVERIFIABLE and the same checks are run on the host instead (`npm run build`, `node .next/standalone/server.js`). Blocks: Docker verification only, not the code. The main session may need to change the environment.
- B-2 Wispr docs unreachable (E-5). Spec D-44 and T17 say: if the official Wispr docs cannot be reached, stop the Wispr part and report; do not guess. Assume meanwhile: config resolution for `wispr` is built (already in spec 2.7, T2), the Wispr adapter file is not written, `STT_PROVIDER=wispr` with a key resolves as active per 2.7, and a Wispr call fails and falls back per D-27 as "provider not implemented". Blocks: the Wispr adapter and the adapter part of AC-53. Needs the main session to allow api-docs.wisprflow.ai or decide otherwise.
- B-3 Vercel docs unreachable (E-5). T20 must check Blob access modes, the token name and read-after-write (AD-12) against Vercel docs; AD-12 says stop if the docs offer no way. Assume meanwhile: use the `@vercel/blob` package's own README and TypeScript types from the npm registry (reachable) as the documentation source, and cite the package version. If they do not show how to get read-after-write, T20 stops on AD-12 and reports. Blocks: possibly AD-12 only. PM to confirm that the package's bundled docs count as "Vercel docs".
- B-4 Provider docs unreachable (E-5). T16 and T17 must check default model and speaker names (spec 2.8) against provider docs. Assume meanwhile: use the spec 2.8 defaults as given and mark them "not checked against provider docs" in code comments and the task report; the spec already covers a rejected default (adapter fails, fallback applies, README tells users to set STT_MODEL or TTS_MODEL). Not blocking.
- B-5 Playwright browser download blocked (E-5, E-6). Spec 4.15 says "headless Chromium". Assume meanwhile: try `npx playwright install chromium` once; if blocked, point Playwright at the installed `/usr/bin/google-chrome` (headless, `channel: "chrome"` or `executablePath`) in playwright.config.ts. PM to confirm this is acceptable. Blocks: running AC-52 only if neither works.

### 3.2 Questions (spec gaps or conflicts)

- Q-1 Commits in BUILD. Spec 7 says commit at the end of every task; the main session said "Commit nothing" for this run. Assume meanwhile: BUILD makes local commits per task only if the main session says so; otherwise it leaves changes uncommitted for the main session. Never pushes. Not blocking.
- Q-2 Task range. The prompt says "T1 to T20" but also "the WHOLE spec (P0, P1 and P2)". Spec 7 also has T21, T22 (P2), T23 (release) and T24 (P0 sim tests, runs after T13). Assume meanwhile: all of T1 to T24 are in scope, as in section 2. Not blocking.
- Q-3 Owner of the O1 situation list and the `owner.dashboard` link. Spec 3.2 marks O1 "P0 shell, P1 content"; T7 lists `src/app/owner/page.tsx` as a shell with `owner.new` and the badge; no later task lists that file, so no task owns the O1 situation list (with `owner.personaCount`), the "LLM active: N1 or O2" tap branch, or the P2 `owner.dashboard` link. Assume meanwhile: T7 builds the whole O1 page as specified except the dashboard link (all of it uses existing routes and is fully specified in spec 3.3 and des O1), and T21 adds the `owner.dashboard` link to `src/app/owner/page.tsx`. Not blocking.
- Q-4 Client logging before T10. T7 shows N1 and N2, which spec 6 and 2.10 say log `unsupported_browser` and `insecure_context`, but `src/lib/client/log.ts` and `/api/log` are T10 files. Assume meanwhile: move those two files forward into G4 (built at the start of T7, exactly per spec 2.9 log row, 2.10 and AD-10), so T7 can log without later editing T7 files from T10. Not blocking.
- Q-5 Fetch helpers before T12. `src/lib/client/api.ts` is a T12 file, but T7 and T10 pages already load data. Assume meanwhile: T7 and T10 pages call `fetch` directly; T12 creates `api.ts` for the attempts calls and does not refactor earlier pages (rule 3). Not blocking.
- Q-6 FullScreenNotice ownership. T7 and T11 both list `FullScreenNotice.tsx`. S3, S4 and O1 need N4 (`error.load`) in T7 (PM-7, PM-9). Assume meanwhile: T7 builds the component with the N1, N2 and N4 variants; T11 adds N3 and the voice-screen uses of N4. Not blocking.
- Q-7 README `cd abhyaas`. The repo is `Abhyas`, so the Quick start command differs (arch N-4). T13 allows changing a README command only together with spec section 8, but spec.md must not be edited. Assume meanwhile: README is exactly spec 8 with the Node 24 change (clar 4 Q-A1), keeping `cd abhyaas` and the `<live link URL>` placeholder, until the PM decides. Not blocking.
- Q-8 Vercel Node version. Clar 4 Q-A1 says Vercel uses Node 24, but no listed file sets it (it is usually a project setting or a `package.json` `engines` field). Assume meanwhile: no `engines` field is added (not in any task's file list); T20's report states that the Vercel project must be set to Node 24. Not blocking.
- Q-9 Local unit tests and Node version. Assume meanwhile: all `npm` commands run with Node 24 from `/opt/node24/bin` (E-2), so host results match the Docker runtime. Not blocking.
- Q-10 Headphones localStorage helper. `abhyaas.headphones` (D-17) has no named module; `lib/lang.ts` is "language helpers, localStorage". Assume meanwhile: the read and write live in `src/app/practice/page.tsx` (a T10 file), with try/catch as for `abhyaas.lang`. Not blocking.

### 3.3 Unrelated problems noticed (reported, not fixed)

- N-a `.dockerignore` in spec 2.11 omits `.env.local` (arch N-3). Built exactly as the spec says.
- N-b The live link exposes all attempts and any keys set on Vercel (arch N-1, N-2). No change.
