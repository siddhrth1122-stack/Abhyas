# Abhyaas: architecture

Sources: spec.md (approved 28 November 2026), spec-clarifications.md (PM answers and one user decision that amends spec 4.3), design.md. None of these files is changed by this document. Spec sections 2 and 3 are binding (spec 1.5); this document records them in one place for the build, and only fills technical gaps the spec leaves open. Every gap it fills is listed in 0.4 as an architect decision (AD-n) for the user to confirm or change. Writing style: no em-dashes, no emojis. No code is written here.

---

## 0. Read this first

### 0.1 Questions for the user

None of these blocks the P0 build in Docker. Q-A1 must be answered before T1 pins versions. Q-A2 must be answered before T20 connects the Blob store.

- **Q-A1 Node.js version.** Spec 2.1, 2.2 and 2.11 fix Node 20 (`node:20-alpine`). D-32 also requires the latest stable Next.js major available on 28 November 2026. Node 20 reached end of life on 30 April 2026, which is before the spec date. Two things are not verified by this agent (no web access) and could make the approved spec impossible to follow:
  1. The latest stable Next.js major may require a Node version newer than 20.
  2. Vercel may no longer offer Node 20 for new deployments (relevant to the live link, D-41).

  Options:
  - (a) Keep Node 20 everywhere as approved. T1 checks that the chosen Next.js major supports Node 20, and T20 checks that Vercel still offers Node 20. If either check fails, that task stops and reports to the main session. This option changes nothing in the spec.
  - (b) Move Docker and Vercel to a current Node LTS chosen by you. This changes the text of spec 2.1, 2.2, 2.11 and the README.
  - (c) Keep Node 20 in Docker, and let Vercel use the oldest Node version it offers. The two runtimes would then differ.
- **Q-A2 Blob store for preview and production on Vercel.** D-41 and the /deploy workflow deploy a preview first and production later. D-43 fixes one pathname, `abhyaas/db.json`, in "a Vercel Blob store connected to the Vercel project". The spec does not say whether preview and production deployments share that store. Options:
  - (a) One store shared by preview and production. This is simpler. Attempts made while testing previews show up on the live link, and a preview running newer code writes into production data.
  - (b) One store for production and a separate one for preview. Preview data stays out of the live link, and production is seeded fresh on its first read.

  This cannot easily be undone once data exists (see IR-6).

Open questions carried over from design.md 0.0 (raised by the PM, not resolved, not designed here):
- U-1 and U-3 have no storage or API impact beyond what is written below. U-3: an owner situation saved without personas stays in the database for good. The API in section 5 has no route that can delete it or add personas later except the single PATCH (AD-3).
- U-2 (an owner persona opened straight from a `/practice` URL while the LLM is inactive) is unresolved. The spec gives the server no rule for this case, so this architecture adds no server-side block: GET /api/situations/:id and POST /api/attempts accept owner situations whatever the LLM state. If the user's answer to U-2 needs a server check, it is added then.

### 0.2 IRREVERSIBLE decisions

Each of these is hard to reverse once data exists, links are shared or the repo is public. Every item except IR-10 is fixed by the spec. IR-10 is an architect decision (AD-1).

| Id | Decision | Fixed by | Why it is hard to reverse |
|---|---|---|---|
| IR-1 | **IRREVERSIBLE** Database document shape `Db` version 1 and every field name in spec 2.5 (one JSON document holding hotel, staff, situations and attempts) | spec 2.5, D-25, D-43 | Stored attempts on Docker volumes and in Blob depend on it. D-30 measures adoption from `startedAt` and `endedAt`. The sim tests read attempts through GET /api/attempts |
| IR-2 | **IRREVERSIBLE** Seed ids: `hotel-kesar`, `staff-ravi`, `staff-pooja`, `sit-early-checkin`, `p-emma`, `p-gupta`, `p-sharma`, action ids `apologise`, `offer_tea`, `keep_luggage`, `exact_time`, banned id `pata_nahi` | spec 2.5, 4.9, AC-5 | Stored attempts and URLs (D-39) reference them |
| IR-3 | **IRREVERSIBLE** Seed content is copied into the store on first start or first read. After that the app reads situations, personas and scripts only from the store, never from `lib/seed`. A later change to the seed does not reach an existing store unless it is reset | spec 2.5 (scripts in `Persona.script`), 2.9 (GET /api/situations/:id "including scripts"), D-26 | Volumes and the Blob keep the old seed. Reset means data loss (section 7) |
| IR-4 | **IRREVERSIBLE** File storage path `data/db.json` under the working directory (`/app/data/db.json` in the container), and the Docker named volume `abhyaas-data` | D-25, 2.11 | Renaming the volume or the path orphans every saved attempt on judges' and users' machines |
| IR-5 | **IRREVERSIBLE** Blob pathname `abhyaas/db.json`, one document overwritten on every write | D-43 | Live-link data lives only there. There are no transactions and no history |
| IR-6 | **IRREVERSIBLE** Blob store wiring for preview and production (Q-A2) and the access mode chosen in T20 | D-43, Q-A2 | Mixed preview and production data cannot be separated afterwards. Anything written while access is public may already have been read or cached; that exposure cannot be undone |
| IR-7 | **IRREVERSIBLE** Situations are immutable after save. Personas are added once, by PATCH, after save (AD-3). Attempts are append-only. Nothing is deleted through the app | spec 1.4, D-20 | Mistakes in saved owner situations cannot be fixed through the app (see U-3) |
| IR-8 | **IRREVERSIBLE** API paths, query names and response field names in spec 2.9, and page routes and query names in spec 3.2 and D-39 | spec 2.9, 3.2, D-39 | The client, the sim tests (4.15) and shared links depend on them |
| IR-9 | **IRREVERSIBLE** Environment variable names in spec 2.8 | spec 2.8, 2.11, 2.12 | .env files, docker-compose.yml and the Vercel project settings use them |
| IR-10 | **IRREVERSIBLE** Generated id formats: attempt `att_` + random (spec 2.5), owner persona `p-` + random (spec 5.4), owner situation `sit-` + random (AD-1) | spec 2.5, 5.4, AD-1 | Stored and used in URLs |
| IR-11 | **IRREVERSIBLE** The public GitHub repo. A key committed once is exposed for good, even after it is removed | AC-7, T23 | Git history is public |
| IR-12 | **IRREVERSIBLE** Production deployment and production data on Vercel | D-41, /deploy | Production changes happen only with the user's explicit OK for that action (WORKFLOW.md) |

### 0.3 Assumptions

Each assumption is backed by the named source. No assumption here is a guess.

- AA-1 No app code exists. The repo holds only Markdown files, `.claude/` and `.git/` (checked with Glob). The existing stack is therefore the one the approved spec fixes (D-32, 2.2). No new stack is proposed (see 1).
- AA-2 Spec sections 2 and 3 are binding (spec 1.5). Where this document repeats them, the spec wins if the two ever differ.
- AA-3 spec-clarifications.md 0.3 (user decision, Q-6 option (a)) amends only the spec 4.3 TAP_UNDO guard. It changes no stored field, endpoint or variable. Undone turns are still absent from the saved attempt (D-16).
- AA-4 The PM decisions PM-1 to PM-15 are not yet confirmed by the user (spec-clarifications.md AS-C6). Only PM-7 and PM-9 touch the API: they use GET /api/staff, GET /api/situations and GET /api/situations/:id, which already exist. No PM decision needs a new route or field.
- AA-5 GET /api/health on storage failure keeps its normal body with `"db": "error"` and HTTP 500, not the general error envelope. This is the literal reading of the spec 2.9 health row. `status` describes the server process and `db` describes the storage.
- AA-6 The `features` flags in /api/config follow from spec 1.3, 2.7 and D-20: `ownerFlow`, `llmGuest` and `llmScoring` equal `llm.active`; `premiumStt` equals `stt.active`; `premiumTts` equals `tts.active`.
- AA-7 The remote repo is named `Abhyas` (from .git/config). This matters only for the README note in 0.5.

### 0.4 Architect decisions (proposals, not yet confirmed by the user)

Each one fills a technical gap the spec leaves open (spec 1.5 allows this) and reuses a pattern the spec already defines. Please confirm or change them.

- **AD-1 Owner situation id.** POST /api/situations creates the id `sit-` + random. This mirrors the persona rule `p-` + random (spec 5.4) and the seed `sit-early-checkin`. Random values come from Node's built-in crypto module. This decision is also **IRREVERSIBLE** (IR-10).
- **AD-2 Bad references in request bodies.** If a request body names an unknown `staffId` or `situationId`, or a `personaId` that is not in that situation, the response is 400 `bad_request`. Unknown ids in the URL path (`/api/situations/:id`) are 404 `not_found` (spec 2.9, clarifications Q-4). This applies to POST /api/attempts and POST /api/guest/reply.
- **AD-3 PATCH /api/situations/:id rules.** PATCH is accepted only when the situation has `source: "owner"` and `personas` is empty. The body must hold 1 to 3 personas with at most one per difficulty. The server sets `personas` to the kept list and fills the fields in spec 5.4. Otherwise the response is 400 `bad_request` (404 if the id is unknown). This rule keeps the seed situation unchanged (AC-46) and keeps the non-goal "no editing after saving" (1.4).
  - Known limit: if a PATCH succeeds but its response is lost, the `common.retry` on `owner.error` gets 400. The situation already has its personas, so going back to O1 shows the right state.
  - Not chosen: replacing personas on every PATCH, which would be editing after saving.
- **AD-4 POST /api/situations validation.** zod checks the Draft: facts 0 to 5, actions 1 to 6, banned 0 to 5 (spec 2.5, 5.3), action ids unique within the draft, banned ids unique within the draft. A failure returns 400 `bad_request`. The server sets `id` (AD-1), `personas: []`, `source: "owner"` and `createdAt` (now, ISO UTC). The route does not check whether the LLM is active, because spec 2.9 lists no 409 for it.
- **AD-5 Owner LLM routes when the LLM is inactive.** POST /api/owner/extract and POST /api/owner/personas return 409 `key_not_set`, the same as POST /api/guest/reply (spec 2.9).
- **AD-6 D-34 guard response.** When the D-34 guard rejects an LLM `accept`, POST /api/guest/reply returns 502 `provider_failed` and logs `provider_fallback` with reason `guard`. The client then uses the keyless line (spec 2.9: "502 or 504 on failure (client falls back)").
- **AD-7 TTS role with no ElevenLabs voice id.** POST /api/tts returns 409 `key_not_set` for that role, and the client uses browser speech (spec 2.8: "a role without a voice id uses browser speech"). This is not logged as `provider_fallback`, because nothing failed.
- **AD-8 GET /api/attempts order and filters.** "Newest first" means the reverse of the order attempts were saved, which is the order the server sees. The client's `endedAt` is not used for sorting. The filters `staffId` and `situationId` match exactly. An unknown value returns an empty list, not 404.
- **AD-9 /api/config reason order.** When LLM_PROVIDER is set and both the key and LLM_MODEL are empty, `reason` is "key not set". When only LLM_MODEL is empty, it is "LLM_MODEL not set". If a variable has an unknown value, `requested` shows the default the server falls back to, and the raw value appears only in the `config_invalid_value` log line (spec 2.7).
- **AD-10 POST /api/log limits.** More than 50 events, or a malformed event, returns 400 `bad_request` and nothing is logged. Events are copied to stdout with `source: "client"` (spec 2.10). They are never stored in the database.
- **AD-11 Dashboard row order (P2).** Rows follow staff in database order, then situations in database order.
- **AD-12 Blob read-after-write.** The `vercel-blob` adapter's `read()` must return the most recent completed `write()`, not a cached copy. Without this, one person's second call can read a stale document and overwrite the first attempt. That would break AC-37 and AC-48, and it is not the concurrent last-write-wins case that D-43 accepts. How to achieve it (SDK option, access mode or another documented mechanism) is checked against the Vercel Blob docs in T20. If the docs offer no way, T20 stops and reports instead of guessing.

### 0.5 Notes for the user (risks and unrelated problems, no change made)

- N-1 Live-link data is readable by anyone with the URL, whatever the Blob access mode. There is no login (spec 1.4), so GET /api/attempts returns every attempt, including staff transcripts. If you run your real-staff tests (OQ-5) on the live link, their transcripts are exposed this way. Docker on a local machine does not have this problem.
- N-2 If provider keys are set on the Vercel project, anyone with the live link can use them (no auth and no rate limit, both non-goals). Spec 2.12 says keys are optional on Vercel. Leaving them unset keeps the live link in demo mode.
- N-3 Unrelated, spec 2.11 (binding): `.dockerignore` lists `.env` but not `.env.local`. A developer's local `.env.local` would be sent in the Docker build context, and Next.js reads it at build time. Fresh clones are not affected, because `.gitignore` excludes `.env.local`. Reported only.
- N-4 Unrelated, spec 8 README: Quick start says `cd abhyaas`, but the remote repo is named `Abhyas`, so `git clone` creates a folder named `Abhyas`. T13 may update the README only if a command differs (spec T13). Reported only.

---

## 1. Tech stack

The stack is fixed by the approved spec (D-32, 2.2). No alternative is proposed, so this is not raised as a stack question, except for the Node version in Q-A1.

| Part | Choice | Source |
|---|---|---|
| Runtime | Node 20, `node:20-alpine` image (see Q-A1) | 2.1, 2.2, 2.11 |
| Framework | Next.js, latest stable major on 28 November 2026, App Router, `output: "standalone"` | D-32 |
| UI | React (version required by that Next.js), Tailwind CSS latest stable | D-32 |
| Language | TypeScript, strict mode | D-32 |
| Validation | zod, on every request body and every LLM output | 2.9, 5 |
| Unit tests | Vitest | D-32 |
| Simulated user tests | `@playwright/test` (dev only), headless Chromium | 2.2, D-42 |
| Storage SDK | `@vercel/blob` (runtime, used only by the `vercel-blob` adapter) | 2.2, D-43 |
| Package manager | npm, exact versions pinned, package-lock.json committed | D-32 |
| Database | none. One JSON document behind a storage interface | D-25, D-43 |

Versions are chosen and pinned in T1 (Next.js, React, Tailwind, zod, Vitest), T20 (`@vercel/blob`) and T24 (`@playwright/test`). No other runtime dependency is added unless a task needs it, and each one is named in that task's commit message (2.2).

---

## 2. Entities

All shapes are the TypeScript types in `src/lib/types.ts`, exactly as in spec 2.5, which is normative for field names. Everything is stored in one document. "Embedded" means the entity is stored inside its parent and has no separate collection.

### 2.1 Value types (used inside entities)

| Type | Fields and types |
|---|---|
| Lang | one of `hi`, `hinglish`, `en` |
| Difficulty | one of `easy`, `medium`, `hard` |
| Text3 | `hi` string, `hinglish` string, `hinglishDeva` string, `en` string |
| Line | `roman` string, `deva` string or null |
| KeywordSet | `roman` string list, `deva` string list |

### 2.2 Stored entities

**Db** (the root document, one per store)

| Field | Type |
|---|---|
| version | the number 1 |
| hotel | Hotel |
| staff | Staff list |
| situations | Situation list |
| attempts | Attempt list |

**Hotel** (exactly one)

| Field | Type |
|---|---|
| id | string |
| name | string |
| city | string |

**Staff**

| Field | Type |
|---|---|
| id | string |
| name | string |

**Situation**

| Field | Type |
|---|---|
| id | string |
| title | Text3 |
| facts | Text3 list |
| briefing | Text3 |
| actions | Action list (embedded) |
| banned | Banned list (embedded) |
| personas | Persona list (embedded) |
| source | `seed` or `owner` |
| createdAt | string, ISO 8601 UTC |

**Action** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| label | Text3 |
| keywords | KeywordSet |
| suggestedLine | Text3 |
| praise | Text3 |
| miss | Text3 |

**Banned** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| phrase | object: `roman` string, `deva` string |
| keywords | KeywordSet |
| suggestedLine | Text3 |
| miss | Text3 |

**Persona** (embedded in Situation)

| Field | Type |
|---|---|
| id | string |
| name | string |
| description | Text3 |
| difficulty | Difficulty |
| language | Lang |
| englishOnly | boolean |
| gender | `male` or `female` |
| pushbacks | 1, 2 or 3 |
| interruptAfterSec | number or null |
| voice | object: `pitch` number, `rate` number, `prefer` one of `hi-IN`, `en-GB`, `en-IN` |
| opening | Line |
| script | Script or null |

**Script** (embedded in Persona, seed personas only)

| Field | Type |
|---|---|
| opening | Line |
| pushbacks | Line list |
| escalations | exactly 2 Lines |
| insist | Line |
| acceptance | Line |
| unhappyClose | Line |
| silenceNudge | Line |
| unclear | Line |
| interrupt | Line or null |

**Attempt**

| Field | Type |
|---|---|
| id | string |
| staffId | string |
| situationId | string |
| personaId | string |
| lang | Lang |
| mode | `demo` or `keyed` |
| startedAt | string, ISO 8601 UTC |
| endedAt | string, ISO 8601 UTC |
| durationSec | number (excludes paused time) |
| endReason | one of `guest_closed`, `guest_unhappy`, `staff_command`, `end_button`, `timeout` |
| pushToTalkUsed | boolean |
| turns | Turn list (embedded) |
| result | Result (embedded) |
| feedback | object: `text` string, `lang` Lang |
| scoringSource | `keyword` or `llm` |

**Turn** (embedded in Attempt)

| Field | Type |
|---|---|
| id | string (`t1`, `t2`, ...) |
| speaker | `staff` or `guest` |
| text | string |
| textDeva | string or null (guest only) |
| status | `ok`, `unclear`, `interrupted` (staff) or `ok`, `cut` (guest) |
| kind | one of `staff`, `opening`, `pushback`, `escalation`, `insist`, `acceptance`, `unhappy_close`, `nudge`, `unclear`, `fallback`, `llm` |
| atMs | number (offset from call start) |
| durationMs | number |
| confidence | number or null (staff only) |
| sttSource | one of `browser`, `wispr`, `sarvam`, `elevenlabs`, `openai`, or null |
| replySource | one of `script`, `llm`, `fallback`, or null (guest only) |
| ttsSource | one of `browser`, `sarvam`, `elevenlabs`, or null (guest only) |

**Result** (embedded in Attempt)

| Field | Type |
|---|---|
| actions | list of ResultAction |
| banned | list of ResultBanned |
| score | integer 0 to 100 |
| passed | boolean |

**ResultAction**: `actionId` string, `done` boolean, `turnId` string or null, `line` string or null.

**ResultBanned**: `bannedId` string, `turnId` string, `line` string.

### 2.3 Transient shapes (sent over the API, never stored as such)

| Shape | Fields | Source |
|---|---|---|
| Draft | Situation without `id`, `personas`, `source`, `createdAt` | spec 2.9 |
| PersonaDraft | Persona without `id`, `script`, `pushbacks`, `interruptAfterSec`, `voice` | spec 2.9 |
| Guest engine state (in /api/guest/reply) | `pushbacksDone` number, `escalationsUsed` number, `insistsUsed` number | spec 2.9 |
| Config | see 5.2 | spec 2.9 |
| Client log event | `event` string, `t` number, `data` object | spec 2.9, 2.10 |

---

## 3. Relationships

References between entities are by id inside the one document. There are no database-enforced foreign keys; the API checks them (section 4).

```mermaid
erDiagram
    DB ||--|| HOTEL : "has one"
    DB ||--|{ STAFF : lists
    DB ||--|{ SITUATION : lists
    DB ||--o{ ATTEMPT : lists
    SITUATION ||--|{ ACTION : "requires 1 to 6"
    SITUATION ||--o{ BANNED : "forbids 0 to 5"
    SITUATION ||--o{ PERSONA : "has 0 to 3"
    PERSONA ||--o| SCRIPT : "seed personas only"
    STAFF ||--o{ ATTEMPT : "staffId"
    SITUATION ||--o{ ATTEMPT : "situationId"
    PERSONA ||--o{ ATTEMPT : "personaId"
    ATTEMPT ||--o{ TURN : contains
    ATTEMPT ||--|| RESULT : has
    ATTEMPT ||--|| FEEDBACK : has
    RESULT ||--|{ RESULT_ACTION : "one per action"
    RESULT ||--o{ RESULT_BANNED : "one per hit"
    ACTION ||--o{ RESULT_ACTION : "actionId"
    BANNED ||--o{ RESULT_BANNED : "bannedId"
    TURN |o--o{ RESULT_ACTION : "turnId, nullable"
    TURN ||--o{ RESULT_BANNED : "turnId"

    DB {
        number version "always 1"
    }
    HOTEL {
        string id PK
        string name
        string city
    }
    STAFF {
        string id PK
        string name
    }
    SITUATION {
        string id PK
        Text3 title
        Text3 facts "list"
        Text3 briefing
        string source "seed or owner"
        string createdAt "ISO UTC"
    }
    ACTION {
        string id PK "unique within situation"
        Text3 label
        KeywordSet keywords
        Text3 suggestedLine
        Text3 praise
        Text3 miss
    }
    BANNED {
        string id PK "unique within situation"
        string phraseRoman
        string phraseDeva
        KeywordSet keywords
        Text3 suggestedLine
        Text3 miss
    }
    PERSONA {
        string id PK "unique within situation"
        string name
        Text3 description
        string difficulty
        string language
        boolean englishOnly
        string gender
        number pushbacks
        number interruptAfterSec "nullable"
        number voicePitch
        number voiceRate
        string voicePrefer
        Line opening
    }
    SCRIPT {
        Line opening
        Line pushbacks "list"
        Line escalations "exactly 2"
        Line insist
        Line acceptance
        Line unhappyClose
        Line silenceNudge
        Line unclear
        Line interrupt "nullable"
    }
    ATTEMPT {
        string id PK "att_ + random"
        string staffId FK
        string situationId FK
        string personaId FK "persona of that situation"
        string lang
        string mode
        string startedAt "ISO UTC"
        string endedAt "ISO UTC"
        number durationSec
        string endReason
        boolean pushToTalkUsed
        string scoringSource
    }
    TURN {
        string id PK "unique within attempt"
        string speaker
        string text
        string textDeva "nullable"
        string status
        string kind
        number atMs
        number durationMs
        number confidence "nullable"
        string sttSource "nullable"
        string replySource "nullable"
        string ttsSource "nullable"
    }
    RESULT {
        number score "0 to 100"
        boolean passed "score >= 80"
    }
    RESULT_ACTION {
        string actionId FK
        boolean done
        string turnId FK "nullable"
        string line "nullable"
    }
    RESULT_BANNED {
        string bannedId FK
        string turnId FK
        string line
    }
    FEEDBACK {
        string text
        string lang
    }
```

In the diagram, Banned `phrase` is shown as `phraseRoman` and `phraseDeva`, and Persona `voice` as `voicePitch`, `voiceRate` and `voicePrefer`, because Mermaid has no nested attributes. The stored field names are those in 2.2 and spec 2.5.

---

## 4. Constraints and indexes

### 4.1 Constraints

Rules marked "spec" are fixed by spec.md. Rules marked "AD-n" are architect decisions (0.4). "Checked by" names where a rule is enforced.

| Rule | Basis | Checked by |
|---|---|---|
| `version` is 1 | spec 2.5 | seed |
| Exactly one hotel: Hotel Kesar, Jaipur | spec 1.4, 2.5 | seed, no write route |
| Staff list is fixed (Ravi, Pooja); no add, edit or delete | spec 1.4 | no write route exists |
| Situation ids unique in the db | spec 2.5, AD-1 | generated server-side |
| Situation has 1 to 6 actions, 0 to 5 banned, 0 to 5 facts (owner) | spec 2.5, 5.3 | zod on POST /api/situations (AD-4) |
| Action ids unique within a situation; banned ids unique within a situation | needed by Result references; AD-4 | zod on POST /api/situations |
| Personas: 0 to 3 per situation, at most one per difficulty, ids unique within the situation | spec 4.13 step 7, 5.4, AD-3 | PATCH check |
| `pushbacks` is 1, 2, 3 for easy, medium, hard; `interruptAfterSec` is 20 for hard, else null | spec 2.5, 5.4 | server fills on PATCH; seed |
| `script` is non-null only for seed personas | spec 2.5, 5.4 | server sets `script: null` on PATCH |
| Seed situation is never changed | spec AC-46, 1.4 | PATCH rejects `source: "seed"` (AD-3) |
| Owner situation: saved once, personas added once, then immutable | spec D-20, 1.4, AD-3 | no other write route |
| Staff screens show only situations with at least one persona | spec D-20, 2.9 | client filter (GET returns all) |
| Attempts are append-only; never edited or deleted | spec 1.4, 2.9 (no route) | no route exists |
| Attempt `staffId` exists; `situationId` exists; `personaId` is in that situation | AD-2 | POST /api/attempts |
| Attempt turns: undone turns absent; unclear turns kept with status `unclear` | spec D-16, 4.5, clarifications 0.3 | client builds `turns`; server stores as sent |
| Turn ids unique within the attempt | spec 2.5 (`t1`, `t2`, ...) | zod refine on POST /api/attempts |
| `result`, `feedback`, `scoringSource` are computed by the server, never taken from the client | spec 2.9, D-33 | POST /api/attempts: the request schema has no such fields, so any sent by a client are dropped by validation |
| `result.actions` has one entry per situation action, in situation order | spec 2.5, 4.11 | scoring module |
| Only staff turns with status `ok` or `interrupted` are scored | spec D-9 | scoring module |
| `score` integer 0 to 100; `passed` is `score >= 80` | spec D-9 | scoring module |
| All times ISO 8601 UTC | spec D-25 | server sets `createdAt`; zod checks `startedAt`, `endedAt` format |
| No API key, audio or transcript text in logs | spec D-24 | log module |
| No key in any response or in `.next/static` | spec 2.9, AC-4 | only `lib/server/config.ts` reads keys; `server-only` imports |

### 4.2 Indexes

None. The store is one JSON document read whole (D-25, D-43). Every lookup is a linear scan over small lists: 2 staff, a handful of situations, and attempts in the hundreds at most for one hotel. No index is designed, because the spec needs none.

### 4.3 Concurrency

- File adapter: one in-process lock serialises every `updateDb(fn)` (read, change, write). Writes are atomic: a temp file in the same directory, then rename (D-25, AS-4). Reads do not take the lock.
- Vercel Blob adapter: the same lock runs inside each serverless instance only. Instances do not share it, so concurrent writes are last-write-wins, which spec D-43 accepts for the demo link. Sequential writes must not lose data (AD-12).

---

## 5. API

### 5.1 Common rules (spec 2.9)

- Every route exports `runtime = "nodejs"` and `dynamic = "force-dynamic"`. All bodies are JSON except POST /api/stt (multipart) and the POST /api/tts response (audio bytes).
- Request bodies are validated with zod. Errors are an HTTP status plus `{ "error": { "code", "message" } }`, with these codes: `bad_request` 400, `not_found` 404, `key_not_set` 409, `provider_failed` 502, `provider_timeout` 504, `internal` 500.
- A storage failure in any route except /api/health returns 500 `internal` and logs `storage_error` (2.10). The client shows N4 `error.load` on loads and the banner `error.save` on save (spec 6).
- Provider timeouts on the server: 8 s for guest reply, STT, TTS and scoring; 30 s for Flow 1 (D-21). Client aborts are at 9 s and 31 s (4.4). Every provider failure or timeout logs `provider_fallback` with kind, provider, reason and ms (2.10).
- Flow 1 routes export `maxDuration = 35` (D-43, 2.12).
- No route needs authentication (section 6).

### 5.2 Endpoints

| Method and path | Pri | Request | Response 200 | Errors | Storage |
|---|---|---|---|---|---|
| GET /api/health | P0 | none | `{ status: "ok", db: "ok", time: ISO }` | storage cannot read: HTTP 500 with `{ status: "ok", db: "error", time }` (AA-5), and `storage_error` is logged | read (seeds lazily if missing, D-26) |
| GET /api/config | P0 | none | see below | none (reads env only) | none |
| GET /api/staff | P0 | none | `{ staff: Staff[] }` in db order | 500 | read |
| GET /api/situations | P0 | none | `{ situations: Situation[] }`, all situations, personas without `script` | 500 | read |
| GET /api/situations/:id | P0 | none | `{ situation: Situation }` including scripts | 404 `not_found`, 500 | read |
| POST /api/situations | P1 | `{ draft: Draft }` | `{ situation: Situation }` with `personas: []`, `source: "owner"` | 400 (AD-4), 500 | update |
| PATCH /api/situations/:id | P1 | `{ personas: PersonaDraft[] }` (1 to 3) | `{ situation: Situation }` | 400 (AD-3), 404, 500 | update |
| POST /api/attempts | P0 | `{ staffId, situationId, personaId, lang, mode, startedAt, endedAt, durationSec, endReason, pushToTalkUsed, turns: Turn[] }` | `{ attempt: Attempt }` with server `result`, `feedback`, `scoringSource`; logs `attempt_saved` | 400 (zod, AD-2), 500. LLM scoring failure is not an error: keyword fallback plus `provider_fallback` kind `llm_scoring` | read situation, then update |
| GET /api/attempts | P0 | query `staffId`, `situationId`, both optional | `{ attempts: Attempt[] }` newest first (AD-8) | 500 | read |
| POST /api/guest/reply | P1 | `{ situationId, personaId, lang, turns: {speaker, text}[], state: { pushbacksDone, escalationsUsed, insistsUsed } }` | `{ text, deva: string or null, kind: "pushback" or "escalate" or "insist" or "accept" or "unhappy_close" or "other", source: "llm" }` | 400 (AD-2), 409 if LLM inactive, 502 (http_status, invalid_json, guard per AD-6), 504 | read |
| POST /api/stt | P1 | multipart: `audio` (webm or ogg), `lang` (`hi-IN` or `en-IN`) | `{ text, confidence: number or null, source: "wispr" or "sarvam" or "elevenlabs" or "openai" }` | 400, 409 if STT inactive, 502, 504 | none |
| POST /api/tts | P1 | `{ text, lang: "hi-IN" or "en-IN", role: TtsRole }` | audio bytes, `Content-Type` from the provider | 400, 409 if TTS inactive or no voice for the role (AD-7), 502, 504 | none |
| POST /api/owner/extract | P1 | `{ transcript, lang, previousDraft: Draft or null, correction: string or null }` | `{ draft: Draft, readBack: { text, tts }, changes: Text3[], unclear: boolean }` | 400, 409 (AD-5), 502, 504 (30 s) | none (the 5.3 prompt uses only the request fields) |
| POST /api/owner/personas | P1 | `{ draft: Draft }` | `{ personas: PersonaDraft[] }`, exactly 3: easy, medium, hard | 400, 409 (AD-5), 502, 504 (30 s) | none |
| GET /api/dashboard | P2 | none | `{ rows: [ { staffId, staffName, situationId, situationTitle: Text3, bestScore, passed, attempts } ] }`, one row per staff and situation pair with at least one attempt; `passed` is true if any attempt passed (AC-49); order per AD-11 | 500 | read |
| POST /api/log | P0 | `{ events: { event, t, data }[] }`, at most 50 | `{ ok: true }` | 400 (AD-10) | none |

/api/config response fields (spec 2.9): `mode` (`demo` or `keyed`); `stt`, `tts` and `llm`, each with `provider`, `requested`, `active` and `reason` (`llm` also has `model`, string or null); `storage` (`file` or `vercel-blob`); `features` with `ownerFlow`, `llmGuest`, `llmScoring`, `premiumStt` and `premiumTts` (AA-6). Provider resolution follows spec 2.7, with reason order per AD-9. The response never contains a key or any part of one (AC-4).

### 5.3 What the screens in design.md need from the API

| Screen (design.md) | Routes | Fields used | On failure |
|---|---|---|---|
| Header, all screens | GET /api/config | `mode`, provider names for the badge | no badge (PM-6) |
| S1 Start | GET /api/config | as header | as header |
| S2 Staff picker | GET /api/staff | `staff` in db order | `error.load` with `common.retry` |
| S3 Language | GET /api/staff | `staff[].id` to check `?staff=` (PM-9) | N4 `error.load` |
| S4 Situation and persona | GET /api/staff, GET /api/situations, GET /api/config | situations with at least one persona (client filter); `source`; `llm.active` to disable owner persona cards (D-20) | N4 `error.load` (PM-7, PM-9) |
| /practice load (S5) | GET /api/staff, GET /api/situations/:id, GET /api/config | full situation with scripts; `persona` must be in `personas` (PM-9); `mode` and `features` for the call | 404 or other failure: N4 `error.load` |
| S6 Call, demo mode | POST /api/log | `turn_end`, `guest_audio_start` and the other client events | logging failures are ignored by the UI |
| S6 Call, keyed mode | POST /api/guest/reply, POST /api/stt, POST /api/tts | as 5.2 | per-turn fallback to keyless (D-21) |
| S7 Result | POST /api/attempts; POST /api/tts for the coach voice in keyed mode | `attempt.result`, `attempt.feedback` | client keyword scoring, banner `error.save`, `attempt_save_failed` (D-33) |
| O1 Owner home | GET /api/situations, GET /api/config | all situations including those with 0 personas; `features.ownerFlow` for the `owner.new` badge | N4 `error.load` |
| O2 New situation | POST /api/owner/extract, POST /api/situations, POST /api/owner/personas, PATCH /api/situations/:id | as 5.2 | `owner.error` with `common.retry` (D-21) |
| O3 Dashboard | GET /api/dashboard | `rows` | N4 `error.load` |
| SIM-1 to SIM-5 (4.15) | GET /api/attempts | `endReason`, `result.score`, `result.passed`, `pushToTalkUsed`, `turns[].status` | test fails |

---

## 6. Authentication and permission model

- There is none, by design (spec 1.4: no login, accounts, passwords or roles).
  - Owner and Staff are buttons on S1, not roles.
  - The staff member is identified only by the `staff` query parameter (D-39).
  - There are no cookies, sessions or tokens for app users.
- Every page and every /api route is open to anyone who can reach the server: localhost in Docker, the public URL on Vercel. Notes N-1 and N-2 in 0.5 describe what this means on the live link.
- The only enforced boundary is the secret boundary:
  - Provider keys and the Blob token exist only in server environment variables.
  - Only `src/lib/server/config.ts` reads the key variables (2.4). The Blob adapter reads the Blob token.
  - Every file under `src/lib/server/` starts with `import "server-only";` and is never imported by a client component (2.3).
  - No secret uses the `NEXT_PUBLIC_` prefix. The only `NEXT_PUBLIC_` variable is the sim flag.
  - The browser never calls a provider directly, and Wispr client-side tokens are not used (D-44).
  - Keys never appear in responses, logs, `.next/static` or the repo (AC-4, AC-7, D-24).
- Write protection is by route design only. There is no route to edit staff or the hotel, to delete anything, or to edit attempts. The single PATCH has the guard in AD-3.

---

## 7. Migration plan

1. There is no existing data or schema; the first release creates `Db` version 1 (IR-1).
2. Docker and local development (`file` adapter):
   - `instrumentation.ts` (Node runtime only) seeds `data/db.json` at server start if it is missing.
   - Any read seeds again lazily if the file is missing (D-26).
   - Seeding never overwrites an existing file.
   - The file lives in the `abhyaas-data` volume. It survives `docker compose down` and `up` (AC-6) and is removed only by `docker compose down -v`.
3. Live link (`vercel-blob` adapter):
   - No seeding at server start.
   - The first read that finds no blob at `abhyaas/db.json` writes the seed (D-26).
   - Which deployments share that blob depends on Q-A2.
4. Seed changes during the build: a store that already exists keeps the old seed (IR-3). Developers reset with `docker compose down -v`. `npm run test:sim` deletes `./data/db.json` itself (4.15). Resetting the live-link blob is a production data action and needs the user's explicit OK (IR-12).
5. No data is copied between the `file` and `vercel-blob` stores. They are independent.
6. Task order: T3 builds the storage interface, the `file` adapter, `db.ts` and seeding (P0). T20 adds the `vercel-blob` adapter behind the same interface (P1). Nothing above the interface changes in T20 (D-43).
7. Later schema changes are not planned. If one is ever needed, it needs a version bump and a migration step in `db.ts`; none is designed now because the spec needs none.

---

## 8. Environment variables

Names only. Allowed values and defaults are in spec 2.8, and `.env.example` content is fixed there. No value appears in this document.

| Name | Secret | Read when | Read by | Set in Docker | Set on Vercel |
|---|---|---|---|---|---|
| STT_PROVIDER | no | runtime | lib/server/config.ts | docker-compose.yml from .env or default | optional |
| TTS_PROVIDER | no | runtime | lib/server/config.ts | as above | optional |
| LLM_PROVIDER | no | runtime | lib/server/config.ts | as above | optional |
| LLM_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| WISPR_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| OPENAI_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| ANTHROPIC_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| SARVAM_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| ELEVENLABS_API_KEY | yes | runtime | lib/server/config.ts | as above | optional (N-2) |
| STT_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| TTS_MODEL | no | runtime | lib/server/config.ts | as above | optional |
| SARVAM_TTS_SPEAKERS | no | runtime | lib/server/config.ts | as above | optional |
| ELEVENLABS_VOICE_IDS | no | runtime | lib/server/config.ts | as above | optional |
| STORAGE | no | runtime | lib/server/storage/index.ts via config.ts | fixed by docker-compose.yml to the file adapter | required, set to the vercel-blob adapter |
| BLOB_READ_WRITE_TOKEN | yes | runtime | lib/server/storage/vercelBlob.ts | not set | required; set by Vercel when a Blob store is connected (name confirmed in T20) |
| NEXT_PUBLIC_SIM_SPEECH | no | build time (inlined) | lib/voice/simFeed.ts selection | never set | never set (2.12) |

Docker passes no build-time variables. `NEXT_PUBLIC_SIM_SPEECH` is set only by `npm run test:sim` (D-42), so `window.__abhyaasSim` is undefined in the Docker build and on Vercel (AC-52).

---

## 9. External services

| Service | Used for | Mode | Called from | Data sent | Failure handling |
|---|---|---|---|---|---|
| Google speech service (through Chrome Web Speech API) | browser speech-to-text | demo and keyed (captions and turn timing) | browser only | staff and owner audio, by Chrome (AS-2) | recogniser errors per 4.1; `network` shows N4 |
| Browser speechSynthesis voices | browser text-to-speech | demo and keyed fallback | browser only | line text, handled by the browser | no-Hindi fallback per 4.2 |
| OpenAI | LLM (guest, scoring, Flow 1); STT | keyed, optional | server only | transcripts and situation text (LLM); turn audio (STT) | 8 s or 30 s timeout, fallback, `provider_fallback` |
| Anthropic | LLM (guest, scoring, Flow 1) | keyed, optional | server only | transcripts and situation text | as above |
| Sarvam | STT and TTS | keyed, optional | server only | turn audio; line text | as above |
| ElevenLabs | STT and TTS | keyed, optional | server only | turn audio; line text | as above |
| Wispr | STT only | keyed, optional | server only, server-side key | turn audio | as above. Endpoint, auth, request format, language codes and model come from the official Wispr docs in T17; if the docs cannot be reached, T17 stops for Wispr (D-44) |
| Vercel (hosting) | live link | P1 | n/a | the deployed app | /deploy workflow |
| Vercel Blob | live-link storage | live link only | server only, `@vercel/blob` | the whole db document | `storage_error`; health `db: "error"`; N4 or `error.save` (spec 6) |
| WhatsApp (`wa.me` link) | share summary (P2) | any | browser link only, no API call | the 3.5 summary text in the URL | none |
| GitHub | public repo for judges; source for Vercel builds | n/a | n/a | source code | n/a |
| Docker Hub, npm registry | base image and packages at build time | build | Docker build | none | build fails |

Adapter default model and speaker names (spec 2.8) are checked against provider docs in T16 and T17. If a provider rejects a default, the adapter fails, the fallback applies, and the README tells users to set STT_MODEL or TTS_MODEL.

No audio is recorded or stored by the app in any mode. In keyed mode with premium STT, turn audio is sent to the provider and not kept (D-11, D-27, 1.4).

---

## 10. Hosting targets and what they need

### 10.1 Docker (reference for judges, P0)

- Exactly as spec 2.11: one service `app`, one container, a multi-stage `node:20-alpine` build (see Q-A1), standalone output, `node server.js` as the non-root `node` user, port 3000, named volume `abhyaas-data` mounted at `/app/data`, `restart: unless-stopped`, healthcheck with `wget` on /api/health.
- The working directory is `/app`, so the `file` adapter path resolves to `/app/data/db.json` (D-25). The image creates `/app/data` owned by `node` before the volume is mounted, so a new volume is writable.
- `STORAGE` is fixed to the file adapter in docker-compose.yml. Every other variable comes from an optional .env with defaults, so `docker compose up --build` works with no .env (AC-1, AC-3).
- The host needs Docker with Compose, internet at build time (base image, `npm ci`) and at runtime for Chrome's speech service, port 3000 free, and desktop Chrome on `http://localhost:3000` (AS-1, D-37).

### 10.2 Local development and simulated tests

- `npm run dev` uses `./data/db.json` with the `file` adapter.
- `npm run test:sim` deletes `./data/db.json`, builds with `NEXT_PUBLIC_SIM_SPEECH=1`, starts on port 3100 and runs Playwright in headless Chromium (4.15).

### 10.3 Vercel (live link, P1)

Requirements, all checked in T20 against Vercel docs. This agent has not verified them.

1. A Vercel project building this repo with `npm run build`. No code differs from Docker except the adapter chosen by STORAGE (2.12).
2. Environment variables: STORAGE set to the vercel-blob adapter, and the Blob token from a connected Blob store (variable name confirmed in T20). Which environments get the token depends on Q-A2. Provider keys are optional (N-2). `NEXT_PUBLIC_SIM_SPEECH` is never set.
3. Blob store access: the most restrictive mode the SDK offers. If only public access exists, the README states that live-link data is demo data (D-43). Reads must reflect the latest write (AD-12).
4. Node version: per Q-A1.
5. Function duration: the plan must allow `maxDuration = 35` for the two Flow 1 routes (D-43, 2.12).
6. Request body size: the Vercel request size limit must allow one turn of webm or ogg audio for POST /api/stt (P1). This is checked in T20; no limit is set in the app.
7. The Vercel function filesystem is not used. If STORAGE is missing on Vercel, the `file` adapter cannot persist data and /api/health reports `db: "error"`, so STORAGE is required there.
8. HTTPS is provided by Vercel, so the mic works on desktop and Android and the insecure-context notice does not show (2.12).
9. Preview first, production only with the user's explicit OK (/deploy, IR-12). T20 checks whether preview deployments are behind Vercel login protection. If they are, testing a preview on Android Chrome needs either a logged-in browser or a decision from the user; T20 asks rather than changing protection settings.
10. Logs: the JSON lines on stdout appear in Vercel's runtime logs. Nothing extra is needed.
