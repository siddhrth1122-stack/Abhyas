# Abhyaas: design

Source: spec.md (approved 28 November 2026), sections 1 to 6. Sections 2 and 3 of the spec are binding; this file only fills layout gaps the spec leaves open and does not change anything the spec fixes. All UI text is referenced by its copy key from spec 3.5; no new copy is introduced. Writing style: no em-dashes, no emojis.

Round 2 note: sections 0 to 4 are the round-1 design. Their "spec" is now `spec-round1.md`, amended by `spec-clarifications.md`. They stay valid except where Round 2 (section R2 at the end, source: `spec.md` approved 9 December 2026) changes them.

---

## 0. Read this first

### 0.1 IRREVERSIBLE decisions

This design introduces no irreversible decisions. The items below are fixed by the spec (not by this design) and would be costly to change after build, because tests, stored data or user devices depend on them:

| Item | Fixed by | Why it is hard to change later |
|---|---|---|
| Routes and query parameter names: `/`, `/staff`, `/staff/language?staff=`, `/staff/situations?staff=&lang=`, `/practice?staff=&lang=&situation=&persona=`, `/owner`, `/owner/new`, `/owner/dashboard` | spec 3.2, D-39 | Shared links and the simulated user tests use them |
| localStorage keys `abhyaas.lang` (default Hinglish) and `abhyaas.headphones` (default off) | D-5, D-17 | Values already stored on user devices |
| `data-voice-state` attribute values: `idle`, `listening`, `thinking`, `speaking`, `unclear`, `paused`, `ended`, `error` | spec 3.1, 3.4 | The SIM-1 to SIM-5 runs wait on them |
| Copy keys in spec 3.5 | spec 3.5 | lib/copy.ts and AC-11 depend on them |
| Attempt shape saved to db.json | spec 2.5 | Stored attempts and D-30 measurement depend on it |

### 0.2 Answered questions Q-1 to Q-12 (from spec-clarifications.md)

The answers come from spec-clarifications.md and are designed below. Every place that uses one names its source:
- "spec": answered from spec.md. No decision is needed.
- "PM decision PM-n": not stated in the spec. PM-1 to PM-15 were approved without change by the user on 28 November 2026 (spec-clarifications.md section 4).
- "user decision": decided by the user on 28 November 2026.

- Q-1 "Peeche" on S6, S7, O2 and N1 to N4. Shown on all of them (spec 3.1, 3.2). S6: does what End does (PM decision PM-1). S7: goes to S4 (PM decision PM-2). O2: goes to O1 in every phase (PM decision PM-3). After "Haan" the situation stays saved with no personas (spec D-20, 2.9, 1.4; accepted as is by the user, spec-clarifications.md section 4 U-3). Voice screens cancel speech and stop the recogniser first (PM decision PM-4). Overlays: see PM decision PM-5.
- Q-2 Mode badge: none until GET /api/config returns, and none if it fails (PM decision PM-6).
- Q-3 Loading: `common.loading` in place of the content (PM decision PM-7). Load error: N4 with `error.load` (spec 6, 3.3 N4). Empty: not reachable (spec 1.4, D-26, 2.5 seed). If a list is empty anyway, the heading shows with no items and no message (PM decision PM-8).
- Q-4 Missing or invalid query parameter on S3, S4 or /practice: N4 with `error.load` (PM decision PM-9).
- Q-5 `call.bannerUnclear` stays until the next clear staff turn ends or the call ends (PM decision PM-10).
- Q-6 Display: unclear turns with text stay as normal staff bubbles. Empty-transcript turns have no bubble (PM decision PM-11). Undo: no `call.undo` while the latest staff turn is `unclear` (user decision, option (a), amending the spec 4.3 TAP_UNDO guard).
- Q-7 A replay on S7 cancels speech, stops the recogniser, speaks the line, then starts a new 30 s listening window (spec D-17 for stop and 300 ms restart; PM decision PM-12 for the cancel and the new window).
- Q-8 "Agla" goes to the next existing persona in the order easy, medium, hard, wrapping around (spec D-13, 2.5).
- Q-9 `voice.noHindi` fires once per session at the first fallback speech, on any voice screen (spec 4.2, AC-41). It shows as a `Banner` on that screen (PM decision PM-13).
- Q-10 Header title: `app.name` in the UI language (spec 3.1, 3.5, D-5).
- Q-11 The caption list always scrolls to the newest bubble (PM decision PM-14).
- Q-12 `owner.speakAgain` cancels the speech and opens the mic at once. While the mic is on it is disabled (PM decision PM-15).

### 0.3 Assumptions

Each is backed by the spec or the instructions; none is a guess.

- A-1 There is no interface code yet (the repo holds only spec.md, CLAUDE.md, WORKFLOW.md and .claude/). The design system to reuse is the one fixed in spec 3.1 (Tailwind, the named colours) and the component list in spec 2.3. No other components or colours are introduced.
- A-2 UI text is only from spec 3.5 copy keys, in the language set per D-5. Badge texts are English in all languages (D-5).
- A-3 S5, S6 and S7 are phases of one client page `/practice` (spec 3.2).
- A-4 On S5, tapping `briefing.start` while the briefing is still being spoken cancels the speech and opens S6. Backed by spec 3.3 S5 ("tap skips speech") and AC-13 ("tapping the start button opens the call screen").
- A-5 "Peeche" on the plain (non-voice) screens goes to the previous screen in the flow: S2 to S1, S3 to S2, S4 to S3, O1 to S1, O3 to O1, and S5 to S4 (S5 has no call running yet). Backed by the copy meaning ("Back") and the flow order in spec 3.2. For S6, S7, O2 and the overlays, see Q-1 (PM decisions PM-1 to PM-5).
- A-6 `result.home` goes to S1 (`/`). Backed by the copy text ("Shuruaat par jaayein", "Home").
- A-7 Layout choices marked "Layout" below are design gaps the spec leaves open (spec 1.5 allows the designer to fill these). They add no screens, features or behaviour.
- A-8 P1 and P2 screens (O2, O3, share button) are designed because spec 3.3 defines them; they are built only in their tasks (T18, T19, T21, T22).

---

## 1. Global layout and shared components

### 1.1 Page frame (every screen)

```
+------------------------------------------+  max width 480 px, centred, white
| Abhyaas                      [mode badge]|  header
| < Peeche                                 |  (not on S1)
|------------------------------------------|
|                                          |
|   screen content                         |
|                                          |
+------------------------------------------+
```

- Header: title left, `ModeBadge` right. Title text: `app.name` in the UI language, so "Abhyaas" in Hinglish and English and "अभ्यास" in Hindi (Q-10, spec 3.1, 3.5, D-5).
- `ModeBadge`: demo shows `badge.demo`. Keyed shows `badge.keyed` on line 1 and the active providers on line 2, for example "LLM: openai, STT: browser, TTS: browser" (spec 3.1). PM decision PM-6 (Q-2): no badge until /api/config returns, and no badge if it fails. After a successful load the badge follows D-23.
- "Peeche" (`common.back`): Layout: text link under the header on the left, tap target at least 48 px high. Destinations per A-5 and Q-1 (PM decisions PM-1 to PM-5).
- Body text at least 16 px; every tap target at least 48 px high (spec 3.1).

### 1.2 Reused components (from spec 2.3) and their look

| Component | Used on | Look (spec 3.1 unless marked Layout) |
|---|---|---|
| ModeBadge | header, all screens | Small text block, right of header. Layout: slate text, no colour fill beyond the neutral palette |
| KeyNotSetBadge | S4 persona cards, O1 "Nayi situation" | Text `badge.keyNotSet`. Layout: small inline label next to the element it qualifies |
| LanguageSwitch | S1, O1 | Layout: three-segment control "हिन्दी" / "Hinglish" / "English"; the active segment uses the primary style (slate-900, white text); sets `abhyaas.lang` |
| BigButton | S1, S2, S3, S5, S7, O1, O2 | Primary: slate-900 background, white text, full column width, at least 48 px high; optional subtitle line below the label |
| MicIndicator | S5, S6, S7, O2 | Dot plus label: `mic.on` green, `mic.off` grey |
| Banner | S1, S6, S7; S5 and O2 for `voice.noHindi` only (PM decision PM-13, Q-9) | amber-100 background, amber-900 text |
| FullScreenNotice | N1, N2, N3, N4 | Full-screen overlay over the screen, white background, title, body, actions |
| SituationCard | S4 | Card with the situation title in the UI language. Selected: Layout: the same check outline as S3 |
| PersonaCard | S4 | Name, difficulty label, description, `persona.speaks`; disabled variant for owner situations without LLM |
| CallHeader | S6 | Persona name, difficulty label, timer "m:ss / 4:00" |
| CaptionList, CaptionBubble | S6 | Guest left slate-100, staff right sky-50, interim staff text slate-400 italic |
| PushToTalkButton | S6 | BigButton style, hold to talk |
| PausedOverlay | S6 | Overlay with title, body, two buttons |
| CoachPanel | S7 | Label, feedback text, replay button |
| Scorecard, ScoreRow | S7 | Score, pass label, rows with inline SVG icons |
| OwnerChecklist | O2 (P1) | Three titled lists |
| OwnerPersonaPicker | O2 (P1) | Three persona cards with keep buttons |
| DashboardTable | O3 (P2) | Five-column table |

Layout rules shared by all screens:
- Secondary text links ("Peeche", `call.undo`, `owner.dashboard`, `result.home` on N4): underlined slate-900 text, 48 px tap target.
- Small action buttons (`result.replay`, `result.replayFeedback`, `common.micOn`, `owner.keepOne`): primary colours (slate-900, white text), auto width, at least 48 px high. No new colour is introduced.
- Disabled elements: reduced opacity, not tappable, no hover state.
- "Check outline" (S3 current language, S4 selected situation): 2 px slate-900 border plus an inline SVG check at the right edge.
- Icons are inline SVG only (D-38).

### 1.3 Voice screen rules (S5, S6, S7, O2)

Before any voice work starts, the screen runs these checks in this order. The first that fails shows its overlay and nothing else starts:
1. Support (D-36): SpeechRecognition and speechSynthesis present, else N1.
2. Secure context (D-37): else N2.
3. Mic permission (4.1): permissions query `denied` goes to N3.

Then:
- Root element carries `data-voice-state` with the current state name (3.4).
- `MicIndicator` is always visible. It shows `mic.on` only while the recogniser is running.
- Half duplex (D-17): while the app, guest or coach speaks, the mic is off (unless headphones on, S6 only).

---

## 2. User flows

### 2.1 Flow 2: staff practice call (P0)

1. S1: staff taps "Staff". If unsupported, N1 appears; flow stops. Else S2.
2. S2: staff taps their name. Goes to S3 with `?staff=`.
3. S3: staff taps a language. It is saved to `abhyaas.lang`, and S4 opens with `?staff=&lang=`.
4. S4: the first situation is selected. Staff taps another situation to select it (optional), then taps a persona card. Goes to /practice (S5).
5. S5: voice checks (1.3). The app voice reads the briefing. Staff may set the headphones toggle. Staff says "shuru karo" or taps `briefing.start`. Goes to S6.
6. S6: the guest speaks first. Staff and guest take turns; captions show both. Edge cases on the same screen: unclear audio, push-to-talk, silence nudge and pause, "Yeh nahi bola", tap to cut the guest, Hard interruption.
7. The call ends (guest closes, "call khatam", End, or 4:00). `ended.title` and the reason show for 1.5 s. Goes to S7.
8. S7: `result.scoring` while the attempt is saved and scored. The coach speaks the feedback; the scorecard shows.
9. Staff says "phir se" or taps `result.retry`: S5 for the same persona. Says "agla" or taps `result.next`: S5 for the next persona (Easy, Medium, Hard, Easy). Taps `result.home`: S1.

### 2.2 Flow 1: owner creates a situation by voice (P1)

1. S1: owner taps "Owner". Goes to O1.
2. O1: owner taps `owner.new`.
   - LLM inactive: inline `owner.keyNotSetBody` under the button; stays on O1; seed situation unchanged.
   - LLM active and unsupported: N1.
   - LLM active: O2.
3. O2: the app says `owner.prompt`. The owner describes the situation; live captions and a 90 s countdown show. Recording ends on `owner.done`, 4 s after the last result, or at 90 s.
4. Empty result: the app says `owner.empty`, back to listening. Extraction unclear: the app says `owner.unclear`, back to listening.
5. Checklist shows; the read-back is spoken (4.13). The owner says "Haan" (or taps `owner.yes`): the situation is saved. Anything else is a correction: the checklist updates and only the changes are read back; repeat this step.
6. Three personas are generated and shown; the app says `owner.personasPrompt`. The owner says "Teeno rakho" or a difficulty or name, or taps `owner.keepAll` or a card's `owner.keepOne`.
7. The app says `owner.saved`. The owner taps `owner.backHome` to go to O1. The situation now shows on S4.

### 2.3 Owner dashboard (P2)

1. O1: owner taps the `owner.dashboard` link. Goes to O3.
2. O3: the table shows one row per staff member and situation with at least one attempt.

---

## 3. Screen list

| Id | Route | Priority | Voice screen |
|---|---|---|---|
| S1 Start | / | P0 | no |
| S2 Staff picker | /staff | P0 | no |
| S3 Language | /staff/language?staff= | P0 | no |
| S4 Situation and persona | /staff/situations?staff=&lang= | P0 | no |
| S5 Briefing | /practice (phase briefing) | P0 | yes |
| S6 Call | /practice (phase call) | P0 | yes |
| S7 Result | /practice (phase result) | P0 | yes |
| N1 Unsupported | overlay | P0 | n/a |
| N2 Insecure | overlay | P0 | n/a |
| N3 Mic denied | overlay | P0 | n/a |
| N4 Error | overlay | P0 | n/a |
| O1 Owner home | /owner | P0 shell, P1 content | no |
| O2 New situation | /owner/new | P1 | yes |
| O3 Dashboard | /owner/dashboard | P2 | no |

No other screens.

---

## 4. Screen details

### S1 Start

Purpose: choose Owner or Staff; set the UI language.

```
| Abhyaas                      [mode badge]|
|              [हिन्दी|Hinglish|English]   |  LanguageSwitch
|  [Banner: unsupported.banner]            |  only if unsupported
|                                          |
|  app.name (large)                        |
|  app.tagline                             |
|                                          |
|  [ Owner                               ] |  BigButton
|  [ start.ownerSub                      ] |
|  [ Staff                               ] |  BigButton
|  [ start.staffSub                      ] |
```

- Elements: header, `LanguageSwitch`, title `app.name`, `app.tagline`, BigButton `start.owner` with subtitle `start.ownerSub`, BigButton `start.staff` with subtitle `start.staffSub`, `Banner` `unsupported.banner` when unsupported (D-36). No "Peeche".
- Actions: Owner goes to O1. Staff goes to S2, or shows N1 if unsupported. LanguageSwitch changes all copy at once.
- States: the page always loads (D-36). Mode badge loading or failure: no badge (PM decision PM-6, Q-2). No empty, loading or error state of its own.

### S2 Staff picker

Purpose: staff identify themselves.

```
|  < Peeche                                |
|  staff.title                             |
|  staff.subtitle                          |
|  [ Ravi                                ] |
|  [ Pooja                               ] |
```

- Elements: `staff.title`, `staff.subtitle`, one BigButton per staff member from GET /api/staff in db order.
- Actions: name goes to S3 with `?staff=<id>`. Peeche goes to S1.
- States:
  - loading: `common.loading` in place of the buttons.
  - error: `error.load` (errors red-600) and a BigButton `common.retry` that reloads the list.
  - success: the name buttons.
  - empty: not reachable, because staff cannot be added or deleted and the seed has Ravi and Pooja (Q-3, spec 1.4, 2.5, D-26). If it happens anyway, the heading shows with no buttons and no message (PM decision PM-8).

### S3 Language

Purpose: choose the language for briefings, feedback and UI.

```
|  < Peeche                                |
|  lang.title                              |
|  [ हिन्दी                               ] |
|  [ Hinglish                          (v)] |  check outline on current
|  [ English                             ] |
```

- Elements: `lang.title`; three BigButtons "हिन्दी", "Hinglish", "English" (fixed names, D-5). The current `abhyaas.lang` has the check outline.
- Actions: tap sets `abhyaas.lang` and goes to S4 with `?staff=&lang=`. Peeche goes to S2.
- Validation (PM decision PM-9, Q-4): `staff` must be present and must be an id returned by GET /api/staff. If not, N4 with `error.load`: `common.retry` reloads the page and `result.home` goes to S1.
- States (PM decision PM-9, Q-4): loading: `common.loading` while GET /api/staff runs, as on S2. Invalid or failed: N4 with `error.load` as above. No empty state.

### S4 Situation and persona

Purpose: choose what to practise and with which guest.

```
|  < Peeche                                |
|  situ.title                              |
|  [ Early check-in, room not ready   (v)] |  SituationCard, selected
|  [ (other situations)                  ] |
|                                          |
|  persona.title                           |
|  +------------------------------------+  |
|  | Emma                   Easy        |  |  PersonaCard
|  | Tourist from the UK, English only  |  |
|  | Speaks: English                    |  |
|  +------------------------------------+  |
|  | Mrs. Gupta             Medium      |  |
|  | ...                                |  |
|  +------------------------------------+  |
|  | Mr. Sharma             Hard        |  |
|  | ...                                |  |
|  +------------------------------------+  |
```

- Elements: `situ.title`; one `SituationCard` per situation that has at least one persona, title in the UI language; the first is selected by default. Layout: the persona section appears directly below the situation list, for the selected situation only: `persona.title` and `PersonaCard`s in order easy, medium, hard.
- PersonaCard: name; difficulty label (`difficulty.easy`, `difficulty.medium`, `difficulty.hard`); description in the UI language; `persona.speaks` with the persona's language name ("हिन्दी", "Hinglish", "English").
- Owner situation while the LLM is inactive: each card shows `KeyNotSetBadge` and `situ.needsKey`, and is disabled (spec 3.3).
- Actions: tap a situation card to select it (persona section updates). Tap an enabled persona card to go to /practice with `?staff=&lang=&situation=&persona=`. Peeche goes to S3.
- Validation (PM decision PM-9, Q-4): the S3 check, plus `lang` must be `hi`, `hinglish` or `en`. If not, N4 with `error.load`: `common.retry` reloads the page and `result.home` goes to S1.
- States:
  - loading: `common.loading` in place of the situation and persona lists (PM decision PM-7, Q-3).
  - error: N4 with `error.load`, `common.retry` (repeats the load) and `result.home` (to S1) (Q-3, spec 6, 3.3 N4).
  - empty: not reachable, because situations cannot be deleted and the seed situation has 3 personas (Q-3, spec 1.4, 2.5, D-26). If it happens anyway, the headings show with no items and no message (PM decision PM-8).
  - success: as drawn.
  - GET /api/config failed (user decision U-1, spec-clarifications.md section 4): a `Banner` at the top of the screen content shows `error.load` and a `common.retry` button. It is not the N4 overlay, and it has no `result.home` and no extra "Peeche" (the screen's own "Peeche" stays). The situation and persona lists stay visible. Owner persona cards show `KeyNotSetBadge` and are disabled. Tapping `common.retry` calls GET /api/config again. Other load failures still use N4 as above.

### S5 Briefing (phase of /practice)

Purpose: tell staff the situation, then start the call by voice.

```
|  < Peeche                                |
|  briefing.title                          |
|  briefing.guest  (Guest: Emma (Easy))    |
|                                          |
|  situation.briefing text                 |
|                                          |
|  [toggle] briefing.headphones            |
|           briefing.headphonesHint        |
|                                          |
|  (o) Mic band      status line           |  MicIndicator + status
|  [ briefing.start                      ] |  BigButton
|  [ common.micOn ]                        |  only in idle
```

- Elements: Layout: `briefing.title` as the heading. Persona summary `briefing.guest` with name and difficulty label. Briefing text (situation.briefing in the UI language). Toggle `briefing.headphones` with hint `briefing.headphonesHint`, off by default, stored in `abhyaas.headphones`. `MicIndicator`. Status line. BigButton `briefing.start`. Mic button `common.micOn` in idle only.
- Actions:
  - `briefing.start`, or saying a start command (4.10): goes to S6. While speaking, the tap cancels the briefing speech first (A-4).
  - `common.micOn`: back to listening for another 30 s.
  - Headphones toggle: saves the value; used on S6.
  - Peeche: S4 (A-5). Any speech is cancelled and the recogniser is stopped first (PM decision PM-4, Q-1).
- States (`data-voice-state`):
  - loading the situation: `common.loading` in place of the S5 content. Nothing is spoken, the recogniser does not start and `data-voice-state` is `idle` until GET /api/situations/:id succeeds (PM decision PM-7, Q-3). A load error shows N4 with `error.load`, `common.retry` (repeats the load) and `result.home` (to S1) (Q-3, spec 6, 3.3 N4).
  - invalid query (PM decision PM-9, Q-4): the S4 checks, plus GET /api/situations/:id must succeed (404 `not_found` counts as invalid), plus `persona` must be an id in that situation's `personas`. If not, N4 with `error.load`: `common.retry` reloads the page and `result.home` goes to S1. Nothing is spoken and the recogniser does not start. User decision U-2 (spec-clarifications.md section 4): there is no server-side block. An owner-created persona opened from a /practice URL while the LLM is inactive is not invalid and proceeds.
  - `speaking`: the app voice reads the briefing; status `briefing.speaking`; mic indicator `mic.off`; start enabled.
  - `listening`: status `briefing.listening`; `mic.on`; up to 30 s (D-40).
  - `idle`: after 30 s; status `briefing.micOff`; `mic.off`; `common.micOn` shown.
  - `error`: N3 (mic denied) or N4 (`error.network` or other).
- No-Hindi-voice notice (Q-9): if the first fallback speech of the session happens here, `voice.noHindi` fires here, once per session (spec 4.2, AC-41). PM decision PM-13: it shows as a `Banner` at the top of the content under "Peeche" until the screen is left.

### S6 Call (phase of /practice)

Purpose: the practice conversation.

```
|  < Peeche   (PM-1: same as End)          |
|  Mr. Sharma   Hard            1:23 / 4:00|  CallHeader
|  [Banner area]                           |  unclear, ptt, no-Hindi
|  +------------------------------------+  |
|  | Mr. Sharma                         |  |  guest bubble, left
|  | Main Sharma, booking mere ...      |  |
|  +------------------------------------+  |
|            +-------------------------+   |
|            | Aap                     |   |  staff bubble, right
|            | Sorry sir, room ...     |   |
|            | Yeh nahi bola           |   |  undo link, latest only
|            +-------------------------+   |
|  ...                                     |  CaptionList scrolls (PM-14)
|------------------------------------------|
|  (o) Mic chalu    status line            |
|  call.endHint                            |
|  [ call.pttButton                      ] |  only in push-to-talk mode
|  [ End                                 ] |  always visible
```

- Elements:
  - `CallHeader`: persona name, difficulty label, timer "m:ss / 4:00" counting up from 0:00 when the opening starts (D-18), frozen while paused.
  - Banner area. Layout: between CallHeader and the captions, so it never covers a bubble. Holds `call.bannerUnclear`, `call.pttNotice` (once), `voice.noHindi` (once per session).
  - `CaptionList` with `CaptionBubble`s. Guest: label persona name, Roman text, slate-100, left. Staff: label `call.you`, sky-50, right; interim text slate-400 italic, replaced by the final text at turn end (AC-16). PM decision PM-14 (Q-11): the list always scrolls to the newest bubble when a bubble is added and when the newest bubble's text changes (interim updates), even if the user has scrolled up. The user can still scroll up between updates.
  - `call.undo` link on the latest final staff bubble until the next staff turn starts. User decision (Q-6 part 2, option (a), amends spec 4.3 TAP_UNDO): while the latest staff turn is `unclear`, no bubble shows `call.undo`.
  - Bottom area (Layout: fixed to the bottom of the column): `MicIndicator`, status line, `call.endHint` under the status line, `PushToTalkButton` (push-to-talk mode only), End button `call.end` (BigButton, always visible).
- Actions:
  - Tap the guest bubble while the guest speaks: guest speech stops, state `listening` within 500 ms, guest turn saved as `cut`. Layout: only the bubble currently being spoken is tappable.
  - `call.undo`: removes that staff turn and the guest reply after it from the captions; mic opens; state `listening`.
  - Push-to-talk: mic on only while held (pointer down to pointer up). Layout: shown disabled while the state is not `listening`.
  - End: ends the call with `end_button`. Saying an end command ends with `staff_command`.
  - Peeche (PM decision PM-1, Q-1): does exactly what End does. TAP_END, `cancelSpeech`, `stopRecognizer`, endReason `end_button`, the attempt is saved, `ended.title` and `ended.end_button` show for 1.5 s, then S7. This applies in `idle`, `speaking`, `listening`, `thinking`, `unclear` and `paused`. In `ended` it is disabled, like End.
- States (`data-voice-state`):
  - `idle`: before the opening (under 1 s); status empty.
  - `speaking`: status `call.speaking`; the bubble being spoken has a pulsing outline; `mic.off` (or `mic.on` with headphones on).
  - `listening`: status `call.listening`; `mic.on`.
  - `thinking`: status `call.thinking`.
  - `unclear`: banner `call.bannerUnclear`; status `call.unclear`; then the guest speaks its unclear line. After 3 in a row: banner `call.pttNotice` once and the push-to-talk button for the rest of the call.
    - Banner lifetime (PM decision PM-10, Q-5): it shows when the state becomes `unclear` and stays through the guest's unclear line and any following unclear turns. It hides when the next clear staff turn ends (status `ok` or `interrupted`) or when the call ends.
    - Captions (PM decision PM-11, Q-6): an unclear staff turn with text (rule 2 short, rule 3 low confidence) stays as a normal staff bubble with the final heard text and no special style. An empty-transcript turn (rule 1) has no bubble. The guest's unclear line is a normal guest bubble.
    - Undo (user decision, Q-6 part 2): no `call.undo` while the latest staff turn is `unclear`.
  - `paused`: `PausedOverlay` over the call with `paused.title`, `paused.body`, BigButtons `paused.resume` (back to `listening`, timer resumes) and `paused.end` (ends with `end_button`). Voice resume is not offered (D-14).
  - `ended`: status shows `ended.title` and `ended.<reason>` for 1.5 s; End, push-to-talk, undo and bubble taps are disabled; then S7.
  - `error`: N3 or N4 overlay.
- Hard interruption (D-2): no extra element. The staff bubble finalises at 20 s and the guest bubble starts with "Ek minute, ek minute.".

### S7 Result (phase of /practice)

Purpose: spoken coach feedback and scorecard; retry or next by voice.

```
|  < Peeche   (PM-2: to S4)                |
|  [Banner: error.save]                    |  only if save failed
|  +------------------------------------+  |
|  | result.coach                       |  |  CoachPanel
|  | feedback text                      |  |
|  | [ result.replayFeedback ]          |  |
|  +------------------------------------+  |
|                                          |
|       85/100                             |  large score
|       result.pass / result.fail          |
|       result.passRule                    |
|                                          |
|  result.actionsTitle                     |
|  [tick] Sorry bolna                      |  ScoreRow, done
|     result.yourLine "Sorry sir ..."      |
|     [ result.replay ]                    |
|  [cross] Exact time batana               |  ScoreRow, missed
|     result.suggested "Sir, room 2 ..."   |
|     [ result.replay ]                    |
|                                          |
|  result.bannedTitle                      |
|  pata nahi            -15   (red)        |
|     result.yourLine "Pata nahi sir"      |
|     [ result.replay ]                    |
|  (or result.noBanned)                    |
|                                          |
|  [interruption note, slate]              |  one per interrupted turn
|     result.interrupted "line" / result.interruptedNoReply
|     result.notScored  [ result.replay ]  |
|                                          |
|  (o) Mic band     status line            |
|  result.voiceHint                        |
|  [ result.retry                        ] |
|  [ result.next                         ] |
|  [ result.share ]   (P2)                 |
|  result.home  (link)                     |
|  [ common.micOn ]   only in idle         |
```

- Elements:
  - `CoachPanel`: label `result.coach`, feedback text, button `result.replayFeedback`.
  - `Scorecard`: score "{score}/100" (Layout: largest text on the screen), `result.pass` or `result.fail`, small `result.passRule`.
  - Section `result.actionsTitle`: one `ScoreRow` per action in situation order. Done: green-600 tick, action label, `result.yourLine` and the staff line. Missed: amber-600 cross, action label, `result.suggested` and the suggested line. Each row has `result.replay` (speaks the line in the coach voice, D-11).
  - Section `result.bannedTitle`: each hit in red-600: phrase, `result.yourLine` and the staff line, "-15", `result.replay`. No hits: `result.noBanned`.
  - Interruption notes (D-45): Layout: after the banned section, one neutral slate note per `interrupted` staff turn: `result.interrupted` and the next counted staff line, or `result.interruptedNoReply`; label `result.notScored`; `result.replay` only when there is a line.
  - Bottom (Layout: after the scorecard): `MicIndicator`, status line, `result.voiceHint`, BigButtons `result.retry` and `result.next`, P2 button `result.share`, link `result.home`, `common.micOn` in idle.
  - No-Hindi-voice notice (Q-9): if the first fallback speech of the session happens here, `voice.noHindi` fires here, once per session (spec 4.2, AC-41). PM decision PM-13: it shows as a `Banner` at the top of the content under "Peeche", where `error.save` goes, until the screen is left.
- Actions:
  - `result.retry` or "phir se": S5, same persona. If both retry and next match, retry wins.
  - `result.next` or "agla": S5, next persona (Easy, Medium, Hard, Easy). Owner situations with fewer personas (Q-8, spec D-13, 2.5, D-20, 4.13 step 7): the next persona in the situation's own list, sorted easy, medium, hard, wrapping from the last back to the first. Difficulties the situation does not have are skipped. With one persona, "Agla" opens S5 for that same persona.
  - `result.home`: S1.
  - `result.replayFeedback`, `result.replay` (Q-7). Tapping one in `speaking`, `listening` or `idle`:
    1. cancels any speech that is playing, and the interrupted feedback is not resumed (PM decision PM-12).
    2. stops the recogniser if it is running (spec D-17).
    3. speaks the text in the coach voice (state `speaking`, `mic.off`).
    4. when that speech ends, waits 300 ms and starts the recogniser (spec D-17), with a new 30 s window for "phir se" or "agla" (state `listening`, PM decision PM-12). After 30 s it goes to `idle` as in D-40.
  - `result.share` (P2): opens `https://wa.me/?text=` with the 3.5 summary.
  - `common.micOn`: listen again for 30 s.
  - Peeche (PM decision PM-2, Q-1): goes to S4 (`/staff/situations?staff=&lang=` with the same values). Any speech is cancelled and the recogniser is stopped first (PM decision PM-4).
- States (`data-voice-state`):
  - `thinking`: `result.scoring` in place of the coach panel and scorecard while POST /api/attempts runs.
  - `speaking`: coach speaks the feedback; text and scorecard shown; `mic.off`.
  - `listening`: waits for "phir se" or "agla" for up to 30 s after the feedback ends; `mic.on`.
  - `idle`: mic off; `common.micOn` shown.
  - `error` (save failed): scorecard and feedback from client scoring are still shown, with banner `error.save` at the top; flow continues as above. Mic denied or recogniser failure: N3 or N4.

### N1 Unsupported (overlay)

- Purpose: tell the user to open the app in Chrome.
- Shown: on tapping Staff (S1) or `owner.new` (O1, LLM active) when support fails, and on any voice screen when support fails.
- Elements: `unsupported.title`, `unsupported.body`, the current URL in a copyable box (Layout: read-only text field, full width, selectable). Peeche is shown (spec 3.1, 3.2). PM decision PM-5 (Q-1): after a tap on Staff (S1) or `owner.new` (O1), Peeche closes the overlay and the user stays on S1 or O1. On any other screen it does what that screen's Peeche does.
- States: static.

### N2 Insecure (overlay)

- Purpose: tell the user the mic needs https or localhost.
- Shown: on voice screens when `window.isSecureContext` is false.
- Elements: `insecure.title`, `insecure.body`. Peeche is shown (spec 3.1, 3.2) and does what the underlying screen's Peeche does (PM decision PM-5, Q-1).
- States: static.

### N3 Mic denied (overlay)

- Purpose: help the user allow the mic.
- Elements: `mic.title`; heading `mic.desktopTitle` with `mic.desktop1` to `mic.desktop3`; heading `mic.androidTitle` with `mic.android1` to `mic.android4`; BigButton `mic.retry`.
- Actions: `mic.retry` re-checks permission. Granted: the overlay closes and the screen resumes. Still denied: the overlay stays. Peeche is shown (spec 3.1, 3.2) and does what the underlying screen's Peeche does. For example, N3 on S5 goes to S4, and N3 on S6 ends the call as in PM-1 (PM decision PM-5, Q-1).

### N4 Error (overlay)

- Purpose: show a failure with a way out.
- Elements: `error.title`; one message: `error.network` (recogniser network error), `error.load` (data load failure), or `error.generic`; BigButton `common.retry`; link `result.home` (to S1).
- Actions: `common.retry` repeats the failed action. `result.home` goes to S1. Peeche is shown (spec 3.1, 3.2) and does what the underlying screen's Peeche does (PM decision PM-5, Q-1).

### O1 Owner home

Purpose: see situations; start creating one.

```
|  < Peeche                                |
|              [हिन्दी|Hinglish|English]   |
|  owner.title                             |
|  owner.situations                        |
|  Early check-in, room ready nahi  3 guest|  list rows, not tappable
|  [ owner.new           key not set     ] |  BigButton + badge
|  owner.keyNotSetBody                     |  only after tap, LLM inactive
|  owner.dashboard (link)   (P2)           |
```

- Elements: `LanguageSwitch`, `owner.title`, Layout: section heading `owner.situations`, list of situations (title in UI language, `owner.personaCount`), BigButton `owner.new` with `KeyNotSetBadge` when the LLM is inactive, P2 link `owner.dashboard`.
- Actions: `owner.new` per flow 2.2 step 2. `owner.dashboard` goes to O3. Peeche goes to S1. List rows are display only (no editing, spec 1.4).
- States of the list:
  - loading: `common.loading` in place of the situation list (PM decision PM-7, Q-3).
  - error: N4 with `error.load`, `common.retry` (repeats the load) and `result.home` (to S1) (Q-3, spec 6, 3.3 N4).
  - empty: not reachable, because situations cannot be deleted and the seed situation always exists (Q-3, spec 1.4, 2.5, D-26). If it happens anyway, `owner.situations` shows with no rows and no message (PM decision PM-8).
  - An owner situation saved with no personas (O2 left after "Haan") is listed with `owner.personaCount` showing 0 (Q-1, spec D-20, 2.9; accepted as is by the user, spec-clarifications.md section 4 U-3).
  - GET /api/config failed (user decision U-1, spec-clarifications.md section 4): a `Banner` at the top of the screen content shows `error.load` and a `common.retry` button. It is not the N4 overlay, and it has no `result.home` and no extra "Peeche" (the screen's own "Peeche" stays). The situation list stays visible. `owner.new` is disabled and shows `KeyNotSetBadge`. Tapping `common.retry` calls GET /api/config again. Other load failures still use N4 as above.

### O2 New situation (P1)

Purpose: the owner creates a situation by voice.

```
|  < Peeche   (PM-3: to O1)                |
|  (o) Mic chalu    status line            |
|  [ prompt text / live captions box     ] |
|  owner.listening  (Listening. 74 seconds left.)
|  [ owner.done                          ] |
|  ---- confirm phase ----                 |
|  owner.facts     - ...                   |  OwnerChecklist
|  owner.actions   - ...                   |
|  owner.banned    - ...                   |
|  owner.confirm                           |
|  [ owner.yes ]  [ owner.speakAgain ]     |
|  ---- personas phase ----                |
|  [card: name, difficulty, description,   |  OwnerPersonaPicker
|         opening line, owner.keepOne ]  x3|
|  [ owner.keepAll                       ] |
```

- Elements by phase: see states. `MicIndicator` and status line always visible.
- States (`data-voice-state` uses the 3.4 names where they apply):
  - speaking (prompt): the app says `owner.prompt`; the text is shown.
  - listening (description): live captions box, countdown `owner.listening` from 90, BigButton `owner.done`.
  - thinking (extraction): `owner.thinking`, up to 30 s.
  - unclear: empty transcript, the app says `owner.empty`; extraction `unclear: true`, the app says `owner.unclear`; back to listening.
  - confirm: `OwnerChecklist` with sections `owner.facts`, `owner.actions` (at most 6), `owner.banned`; read-back spoken (4.13), then listening; status `owner.confirm`; BigButtons `owner.yes` (same as saying "Haan") and `owner.speakAgain`.
    - `owner.speakAgain` (PM decision PM-15, Q-12): while the read-back, the changes-only read-back or `owner.unclear` is being spoken, the tap cancels the speech and starts the recogniser at once (state `listening`). The next turn is handled by 4.13 step 5 as usual. While the state is already `listening`, the button does nothing and is shown disabled (existing disabled style, 1.2).
  - correction thinking: `owner.thinking`; after it, the checklist updates and only the changes are spoken.
  - personas thinking: `owner.personasThinking`.
  - personas choose: three cards (name, difficulty label, description, opening line, `owner.keepOne`); the app says `owner.personasPrompt`; BigButton `owner.keepAll`.
  - saved: the app says `owner.saved`; text `owner.saved`; BigButton `owner.backHome` (to O1).
  - error: `owner.error` with BigButton `common.retry` (repeats the failed request, D-21).
- No-Hindi-voice notice (Q-9): if the first fallback speech of the session happens here, `voice.noHindi` fires here, once per session (spec 4.2, AC-41). PM decision PM-13: it shows as a `Banner` at the top of the content under "Peeche" until the phase is left.
- Peeche (PM decision PM-3, Q-1): goes to O1 in every phase. Any speech is cancelled and the recogniser is stopped first (PM decision PM-4).
  - Before "Haan": nothing is saved, because POST /api/situations runs only on the yes command or `owner.yes` (spec 4.13 steps 5 and 6). Any request still running is ignored.
  - After "Haan": the situation stays saved with `personas: []` (spec D-20). Staff do not see it (spec D-20, 2.9). O1 lists it with 0 guests (accepted as is by the user, spec-clarifications.md section 4 U-3).

### O3 Dashboard (P2)

Purpose: the owner sees staff progress.

- Elements: Layout: heading `dash.title`. `DashboardTable` with columns `dash.staff`, `dash.situation`, `dash.best`, `dash.passed` (`common.yes` / `common.no`), `dash.attempts`. Layout: the table scrolls horizontally inside the 480 px column if it does not fit.
- Actions: Peeche goes to O1. Rows are display only.
- States: empty `dash.empty`. Loading: `common.loading` in place of the table (PM decision PM-7, Q-3). Error: N4 with `error.load`, `common.retry` (repeats the load) and `result.home` (to S1) (Q-3, spec 6, 3.3 N4).

---

# R2. Round 2 design

Source: `spec.md` (Round 2, approved 9 December 2026). Where it is silent, round-1 behaviour (sections 0 to 4 above, `spec-round1.md`, `spec-clarifications.md`) stays. Sections R2-1 to R2-8 match the spec build steps 1 to 8, so each can be built by a different developer. Cross-step dependencies are named where they exist.

## R2-0. Read this first

### R2-0.1 Assumptions

- RA-1 Design system: the existing one only. Tailwind, the spec-round1 3.1 colours, the 480 px column with the `lg` widths of clarifications 17.2 (720 px single column, 1120 px list and table screens, white panel on slate-100). Reused components: `BigButton` (also with `checked` for single choice, as on S3), `Banner`, `FullScreenNotice` (N4), `LanguageSwitch`, `ModeBadge`, `KeyNotSetBadge`, `SituationCard`, `PersonaCard`, `DashboardTable`, the native checkbox of the S5 headphones toggle (`h-6 w-6`).
- RA-2 New UI text goes in `src/lib/copy.ts` as new keys with `hinglish`, `hi`, `en`, written below. The spec asks the designer for the copy (5.7 WhatsApp; 5.3 "sign-in is off" and "check spam"; all other new screens need text to exist).
- RA-3 Labels that spec.md quotes in English in an acceptance criterion keep that exact English text in all three UI languages, as round 1 did for "Owner", "Staff" and the badges (D-5). This keeps the ACs true in the default Hinglish UI. They are marked "(fixed)" below. Confirmed by spec OQ-39.
- RA-4 Routes below are proposals for the architect, who fixes them (round-1 IR-8). Round-1 routes and query names do not change.
- RA-5 Dates and month names: `Intl.DateTimeFormat`, time zone `Asia/Kolkata`, locale `hi-IN` for Hindi and `en-IN` for Hinglish and English, format day, short month, year (for example "12 Dec 2026"; month names in long form in `usage.blocked`).
- RA-6 No round-1 copy changes except those named in R2-2 (pass mark 60, and the "customer" wording for every type except Hotel, spec 5.1, OQ-37). Hotel keeps its round-1 wording. Screens with no business in context (A1) keep the round-1 text.

### R2-0.2 Design decisions (inside the designer's remit, not in the spec)

- DD-1 Where a signed-in person lands: owner on O1, staff on S3, a device in Staff mode on M1. Opening `/` while signed in goes there too. A signed-out person on `/` sees A1.
- DD-2 "Home" per context (round-1 `result.home`, Peeche from S2): demo path goes to D1 of that business; Staff mode goes to M1; signed-in staff go to S3.
- DD-3 Signed-in O1 and signed-in S3 have no "Peeche" (they are home, like round-1 S1). S3 shows `auth.logout` in its place for signed-in staff.
- DD-4 Any 401 on a signed-in screen opens A5 with a `Banner` `auth.sessionEnded`. Any 403 in Staff mode goes to M1.
- DD-5 Forms: each field is a label (16 px, semibold), a native input (full width, min 48 px high, `rounded-lg border border-slate-300 px-4`, focus `ring-2 ring-slate-900`), an optional hint (slate-600) and an error line (red-600, spec-round1 3.1) under the field. The submit `BigButton` is disabled while its request runs, with `common.loading` under it. A failed request shows `error.generic` in red-600 under the button.
- DD-6 Single choices (business type, plan, role) are lists of `BigButton` with `checked`, the S3 pattern. Filters and the customer language use a native `<select>` styled as DD-5.
- DD-7 Overlays that need input (PIN) use the `FullScreenNotice` frame (white full screen, title, body, actions, Peeche).

### R2-0.3 Screen list (new and changed)

| Id | Screen | Proposed route | Step | New or changed |
|---|---|---|---|---|
| A1 | Start | `/` | 1 | replaces round-1 S1 as the start |
| D1 | Demo business start | `/demo?biz=` | 1 | round-1 S1 for one business |
| A2 | Sign up: phone, email, consent | `/signup` | 1 | new |
| A3 | Code entry (phase of A2, A5, O6) | same page | 1 | new |
| A4 | Sign up: business | `/signup` phase | 1 (type 2, plan 3) | new |
| A5 | Log in | `/login` | 1 | new |
| A7 | Consent (staff first login, and first pick in Staff mode) | `/consent` | 1 | new |
| O1 | Owner home | `/owner` | 1, 3 | changed |
| O4 | Staff list, add, remove | `/owner/staff` | 1 | new |
| O6 | Settings | `/owner/settings` | 1, 3 | new |
| M1 | Staff mode picker | `/staff-mode` | 1 | new (S2 layout) |
| M2 | PIN overlay | overlay on M1 | 1 | new |
| S3, S4 | Language, situation | round-1 routes | 1, 5 | changed |
| S5 | Briefing | `/practice` | 3, 7 | changed |
| S7 | Result | `/practice` | 2 | changed (copy) |
| O3 | Dashboard | `/owner/dashboard` | 3, 5, 6 | changed |
| P1 | Progress | `/progress` | 5 | new |
| C1 | Certificate | `/certificate` | 5 | new |

Demo path: every round-1 route also carries the demo business id (spec section 0: "the demo path keeps URL query state"). Parameter name is the architect's.

### R2-0.4 User flows

- F1 Jury demo: A1, tap a demo business, D1, then round-1 Flow 2 (Staff, S2 to S7) or Owner (O1, O2, O3, P1). No login.
- F2 Owner signup: A1, Sign up, A2 (phone, email, tick consent, Continue), A3 (code), A4 (business name, type, Custom name, plan, PIN, Create), O1 listing the starter situations.
- F3 Owner login: A1, Log in, A5 (phone), A3, O1.
- F4 Staff login: A5, A3, A7 at first login (consent), S3, S4, S5 to S7.
- F5 Staff mode: O1, Staff mode, M1, tap a name, A7 the first time that staff member is picked without earlier consent (OQ-33), S3, S4, S5 to S7, home is M1. Leave: M1, Leave Staff mode, M2 PIN, O1. No log out in Staff mode.
- F6 Owner manages: O1 to O4 (add, remove), O6 (email, plan, delete, log out), O3 (filters, remind, CSV), P1 and C1 for each staff member (OQ-30).
- F7 Staff progress: S4, My progress, P1 (own), C1 when earned, Share.

---

## R2-1. Step 1: database, login, security, consent

### A1 Start

```
| Abhyaas                      [mode badge]|
|              [हिन्दी|Hinglish|English]   |
|  [Banner: unsupported.banner]            |  only if unsupported (as round-1 S1)
|  app.name (large)                        |
|  app.tagline                             |
|  Try a demo                (h2, fixed)   |
|  start.demoSub                           |
|  [ Hotel Kesar, Jaipur                 ] |  BigButton, subtitle = type label
|  [ Swad Restaurant, Lucknow            ] |
|  ... 7 cards in 5.1 type order           |
|  [ Sign up             start.signupSub ] |  BigButton
|  [ Log in              start.loginSub  ] |  BigButton
|  Install Android app (link, step 4)      |  hidden if the APK is deferred (OQ-28)
```

- `app.tagline` here is the round-1 text (no business in context, RA-6).
- Demo cards: label "{name}, {city}", subtitle the type label (R2-2) or, for Custom, the type name ("Mobile repair"). Tap: D1 for that business. Cards of cut types (spec section 3) are not shown.
- Sign up: A2. Log in: A5. No Peeche.
- States: the demo list comes from the server. Loading: `common.loading` in place of the cards. Error: `error.load` with BigButton `common.retry` in place of the cards (the S2 pattern); Sign up and Log in stay usable. Empty: not reachable (seed).

### D1 Demo business start

- Round-1 S1 unchanged (LanguageSwitch, unsupported banner, Owner and Staff BigButtons), plus a heading with the business name and city under `app.name`. Peeche goes to A1.
- Owner: O1 of the demo business. Staff: S2 of the demo business (Hotel shows Ravi and Pooja, R1 AC-10).
- Unknown or missing business id: N4 with `error.load`, `result.home` goes to A1.

### A2 Sign up (phone, email, consent)

```
|  < Peeche                                |
|  Sign up (h1, fixed)                     |
|  auth.phone                              |
|  [+91][__________]  auth.phoneHint       |
|  auth.email                              |
|  [________________] auth.emailHint       |
|  consent.title (h2)                      |
|  consent.p1 to consent.p6 (list)         |
|  consent.version (small, slate-600)      |
|  [x] consent.check                       |
|  [ auth.continue                       ] |  disabled until ticked
```

- "+91" is fixed text left of the input. Input: `inputMode="numeric"`, 10 digits, `autocomplete="tel-national"`.
- Continue: disabled until the consent box is ticked (AC-4). On tap: phone not 10 digits starting 6 to 9: `auth.phoneInvalid`. Email not valid: `auth.emailInvalid`. The "phone in use" check does not run here; it runs after the code (A3, OQ-32). Send limit hit (per phone or per IP, OQ-25): `otp.tooMany`. Lock: `otp.locked`. Send failed: `otp.sendFailed`. Success: A3.
- Sign-in off (AC-8): the screen shows only the header, Peeche, a `Banner` with `auth.signinOff` and a BigButton `auth.toDemo` (to A1). Same on A5.
- Peeche: A1.

### A3 Code entry (phase of A2, A5 and the O6 email change)

```
|  < Peeche                                |
|  otp.title                               |
|  [Banner: otp.demoCode]   demo mode only |
|  otp.checkSpam / auth.loginSent  email mode only|
|  otp.label                               |
|  [______]                                |
|  [ otp.verify                          ] |
|  otp.resend (link)                       |
```

- Input: 6 digits, `inputMode="numeric"`, `autocomplete="one-time-code"`. Verify is disabled until 6 digits are entered.
- Demo OTP mode: the code shows in a `Banner` as `otp.demoCode` (AC-5). Email mode: plain text above the field, `auth.loginSent` when reached from A5 (the one generic message, OQ-31, AC-7, AC-13), `otp.checkSpam` when reached from A2. The email address is never shown or typed at login. A number that cannot log in still reaches A3 with the same text; any code it enters gets `otp.wrong`.
- Errors under the field: `otp.wrong` (wrong or already used), `otp.expired`, `otp.locked` (Verify disabled until the page is left), `error.generic`.
- Sign up only: right code but the phone is already used by any user: `auth.phoneInUse` under the field, Verify disabled, nothing created (AC-11, OQ-32). Peeche goes to A2 to change the number.
- Resend link: sends a new code, shows `otp.resent`; on the limit (per phone or per IP), `otp.tooMany`.
- Success: from sign up to A4; from log in to O1 (owner) or S3 or A7 (staff); from O6 back to O6 with `settings.emailSaved`.
- Peeche: back to the phase before (A2, A5 or O6), keeping typed values.

### A4 Sign up: business

```
|  signup.bizTitle                         |
|  signup.bizName   [________________]     |
|  signup.type                             |
|  [ Hotel                            (v)] |  BigButton checked, R2-2 labels
|  [ Restaurant/cafe ...                 ] |
|  [ Custom                              ] |
|  signup.customName [__________]          |  only when Custom is chosen
|  signup.plan                             |
|  PlanPicker (R2-3), Lite preselected     |
|  signup.pin  [____]  signup.pinHint      |
|  [ signup.create                       ] |
```

- No type is preselected. Errors on Create: empty name, no type, empty Custom name: `signup.required`. PIN not 4 digits: `signup.pinInvalid`. PIN input: `inputMode="numeric"`, masked.
- Success: O1 of the new business (AC-4). No Peeche (the code is already used); the header has no back link.
- Dependencies: type list from R2-2, PlanPicker from R2-3. Until those are built, the screen can ship with the types and plans that exist.

### A5 Log in

- Header, Peeche (A1), h1 "Log in" (fixed), phone field as A2, BigButton `auth.continue`.
- Errors: `auth.phoneInvalid`, `otp.tooMany`, `otp.locked`, `otp.sendFailed`. In email mode no error says whether the number is registered or has an email: any valid phone goes to A3 with `auth.loginSent` (OQ-31, AC-13). The same rate limits apply to every number. In demo OTP mode, what an unregistered number or a staff number with no email sees is open (RQ-8).
- Optional `Banner` `auth.sessionEnded` at the top when opened by DD-4.
- Sign-in off: as A2.

### A7 Consent (staff first login, and first pick in Staff mode)

- Header, no Peeche, `consent.title`, `consent.p1` to `consent.p6`, `consent.version`, checkbox `consent.check`, BigButton `auth.continue` (disabled until ticked), link `auth.logout`.
- Every other route sends the staff member back here until consent is saved (AC-13). Success: S3.
- In Staff mode (OQ-33, AC-14): shown after a name tap on M1 when that staff member has no earlier consent. Same content, with the fixed label "Staff mode" under the header and the staff member's name as a heading above `consent.title`. No `auth.logout` link (log out is blocked in Staff mode). Peeche goes to M1 and saves nothing. Practice routes send that staff member back here until consent is saved. Success: the consent is stored for that staff member, then S3. Later picks of the same staff member skip A7.

### O1 Owner home (signed in; demo O1 differences at the end)

```
| Abhyaas                      [mode badge]|
|              [हिन्दी|Hinglish|English]   |
|  <business name> (h1)                    |
|  <type label or Custom type name>        |
|  usage line / Banner (R2-3)              |
|  owner.situations                        |
|  (round-1 situation list)                |
|  [ owner.new                           ] |  round-1 rules
|  [ Staff mode     owner.staffModeSub   ] |  BigButton, "Staff mode" fixed
|  owner.staffLink (link)  -> O4           |
|  owner.dashboard (link)  -> O3           |
|  progress.title (link)   -> P1 (step 5)  |
|  owner.settings (link)   -> O6           |
|  Install Android app (link, step 4)      |  hidden if the APK is deferred (OQ-28)
```

- Round-1 O1 states and the config Banner stay. No Peeche (DD-3). `owner.title` is replaced by the business name.
- Demo O1: as round-1 O1 (Peeche to D1) plus the business heading, usage line (shared demo cap), Dashboard and Progress links, and the Install Android app link. No Staff mode, no Staff link, no Settings (spec 5.2).

### O4 Staff list

```
|  < Peeche  (to O1)                       |
|  staffm.title                            |
|  Ravi                   Front desk       |
|  98xxxxxx10   staffm.noEmail             |  only when no email
|                         [staffm.remove]  |
|  ...                                     |
|  staffm.addTitle (h2)                    |
|  staffm.name  [__________]               |
|  auth.phone   [+91][__________]          |
|  staffm.emailOptional [__________]       |
|  staffm.emailHint                        |
|  staffm.role  [BigButton checked x1..2]  |  first role preselected
|  [ staffm.add                          ] |
```

- Rows: name, role label, full phone, `staffm.noEmail` when there is no email. Remove (small action button, round-1 1.2 style) turns the row into `staffm.removeConfirm` with small buttons `common.yes` and `common.no`. After removal: `staffm.removed` as a `Banner`; the row goes.
- Add errors: `signup.required` (name), `auth.phoneInvalid`, `auth.emailInvalid`, `auth.phoneInUse` (AC-11). Success: `staffm.added` Banner, form cleared, row added.
- States: loading `common.loading` for the list; error N4 `error.load` (Peeche to O1); empty `staffm.empty`.
- Not reachable for demo businesses and in Staff mode.

### O6 Settings

Sections top to bottom, each with an h2:
1. Email: `settings.emailNow`, field `settings.newEmail`, BigButton `settings.sendCode`, then A3 as a phase on this screen with `settings.codeToNew` in place of `otp.checkSpam` (demo mode shows `otp.demoCode`). Saved: Banner `settings.emailSaved` (AC-10). Errors as A3 plus `auth.emailInvalid`.
2. Plan: R2-3.
3. Log out: BigButton `auth.logout`, then A1.
4. Delete business: `settings.deleteTitle`, `settings.deleteBody` with the name, a text field, BigButton `settings.deleteButton` in red-600 background, enabled only when the field equals the business name exactly (case and spaces included). Success: A1 with Banner `settings.deleted`.

Peeche: O1. Not reachable for demo businesses (API gives 403, AC-22) and in Staff mode.

### M1 Staff mode picker and M2 PIN overlay

- M1 is round-1 S2 (`staff.title`, `staff.subtitle`, one BigButton per staff, subtitle the role label) with a fixed label "Staff mode" under the header and, at the bottom, a link `smode.exit`. No Peeche. Empty: `smode.empty`.
- Name tap: A7 if that staff member has no earlier consent (OQ-33), else S3 for that staff member, then the round-1 flow. Home is M1 (DD-2).
- Log out is blocked in Staff mode (AD-R2-19, AC-14): no screen shows `auth.logout` in Staff mode, and a 403 goes to M1 (DD-4).
- M2 on `smode.exit`: `smode.pinTitle`, 4-digit masked field, BigButton `auth.continue` and Peeche (closes M2). Wrong: `smode.pinWrong`. Fifth wrong: `smode.locked`, field and button disabled (AC-14). Right: O1.
- While in Staff mode, opening any owner route goes to M1 (DD-4).

### S3 and S4 changes (step 1)

- Signed-in staff: S3 has no Peeche and shows link `auth.logout` (DD-3). The staff id comes from the session, not the URL.
- Staff mode and demo: S3 Peeche goes to M1 or S2 as before.

### OTP email (step 1)

English only, plain text, for every code email (login, sign up, email change), exactly as spec 5.3 (OQ-24, AC-7):
- Subject: `Abhyaas code: {code}`
- Body: `Your Abhyaas login code is {code}. It expires in 5 minutes. If you did not ask for it, ignore this email.`

### Copy (step 1)

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| start.demoTitle (fixed) | Try a demo | Try a demo | Try a demo |
| start.demoSub | Bina sign up ke, har business type ka ek demo. | बिना साइन अप के, हर बिज़नेस प्रकार का एक डेमो। | One demo per business type, no sign-up needed. |
| start.signup (fixed) | Sign up | Sign up | Sign up |
| start.signupSub | Apna business jodiye | अपना बिज़नेस जोड़िए | Add your business |
| start.login (fixed) | Log in | Log in | Log in |
| start.loginSub | Phone number se | फ़ोन नंबर से | With your phone number |
| auth.phone | Mobile number | मोबाइल नंबर | Mobile number |
| auth.phoneHint | 10 digit ka number | 10 अंकों का नंबर | 10-digit number |
| auth.email | Email | ईमेल | Email |
| auth.emailHint | Login code is email par aayega. | लॉग इन कोड इस ईमेल पर आएगा। | Your login codes are sent here. |
| auth.continue | Aage badhiye | आगे बढ़िए | Continue |
| auth.phoneInvalid | 10 digit ka mobile number daaliye jo 6, 7, 8 ya 9 se shuru ho. | 10 अंकों का मोबाइल नंबर डालिए जो 6, 7, 8 या 9 से शुरू हो। | Enter a 10-digit mobile number starting with 6, 7, 8 or 9. |
| auth.emailInvalid | Sahi email daaliye. | सही ईमेल डालिए। | Enter a valid email. |
| auth.phoneInUse | Yeh number pehle se kisi business mein hai. | यह नंबर पहले से किसी बिज़नेस में है। | This number is already used by a business. |
| auth.noAccount (never in email mode; demo OTP mode use open, RQ-8) | Is number ka koi account nahi hai. | इस नंबर का कोई खाता नहीं है। | No account uses this number. |
| auth.staffNoEmail (never in email mode; demo OTP mode use open, RQ-8) | Aapka email set nahi hai. Owner ke phone par Staff mode mein practice kijiye. | आपका ईमेल सेट नहीं है। Owner के फ़ोन पर स्टाफ़ मोड में अभ्यास कीजिए। | You have no email set. Practise in Staff mode on your owner's phone. |
| auth.loginSent | Agar yeh number log in kar sakta hai, toh code uske saved email par bheja gaya hai. Inbox mein na mile toh Spam folder dekhiye. Jin staff ka email nahi hai, woh owner ke phone par Staff mode mein practice karein. | अगर यह नंबर लॉग इन कर सकता है, तो कोड उसके सेव किए गए ईमेल पर भेजा गया है। इनबॉक्स में न मिले तो स्पैम फ़ोल्डर देखिए। जिन स्टाफ़ का ईमेल नहीं है, वे owner के फ़ोन पर स्टाफ़ मोड में अभ्यास करें। | If this number can log in, we sent a code to its saved email. If it is not in your inbox, check the Spam folder. Staff without an email practise in Staff mode on the owner's phone. |
| auth.signinOff | Abhi sign-in band hai. Aap demo business try kar sakte hain. | अभी साइन-इन बंद है। आप डेमो बिज़नेस आज़मा सकते हैं। | Sign-in is off right now. You can try a demo business. |
| auth.toDemo | Demo dekhiye | डेमो देखिए | See the demos |
| auth.sessionEnded | Aapka session khatam ho gaya. Phir se log in kijiye. | आपका सेशन खत्म हो गया। फिर से लॉग इन कीजिए। | Your session has ended. Please log in again. |
| auth.logout | Log out | लॉग आउट | Log out |
| otp.title | Code daaliye | कोड डालिए | Enter the code |
| otp.label | 6 digit ka code | 6 अंकों का कोड | 6-digit code |
| otp.demoCode | Demo code: {code} | डेमो कोड: {code} | Demo code: {code} |
| otp.checkSpam | Code aapke email par bheja hai. Inbox mein na mile toh Spam folder dekhiye. | कोड आपके ईमेल पर भेजा है। इनबॉक्स में न मिले तो स्पैम फ़ोल्डर देखिए। | We sent the code to your email. If it is not in your inbox, check the Spam folder. |
| otp.verify | Verify kijiye | जाँचिए | Verify |
| otp.resend | Naya code bhejiye | नया कोड भेजिए | Send a new code |
| otp.resent | Naya code bheja gaya. | नया कोड भेजा गया। | A new code was sent. |
| otp.wrong | Code galat hai. | कोड गलत है। | That code is wrong. |
| otp.expired | Code purana ho gaya. Naya code mangaiye. | कोड पुराना हो गया। नया कोड मँगाइए। | That code has expired. Ask for a new one. |
| otp.tooMany | Bahut zyada code maange gaye. Kuch der baad koshish kijiye. | बहुत ज़्यादा कोड माँगे गए। कुछ देर बाद कोशिश कीजिए। | Too many codes requested. Try again later. |
| otp.locked | 5 baar galat code. Yeh number 15 minute ke liye ruka hai. | 5 बार गलत कोड। यह नंबर 15 मिनट के लिए रुका है। | 5 wrong codes. This number is locked for 15 minutes. |
| otp.sendFailed | Code nahi bhej paaye. Dobara koshish karein. | कोड नहीं भेज पाए। दोबारा कोशिश करें। | Could not send the code. Please try again. |
| consent.title | Privacy notice | प्राइवेसी नोटिस | Privacy notice |
| consent.p1 | Hum rakhte hain: phone number, email, naam, business ki jaankari, practice ka likha hua text aur score. | हम रखते हैं: फ़ोन नंबर, ईमेल, नाम, बिज़नेस की जानकारी, अभ्यास का लिखा हुआ टेक्स्ट और स्कोर। | We store: phone number, email, name, business details, practice text and scores. |
| consent.p2 | Practice ki awaaz kabhi save nahi hoti. Call chalane ke liye aapki awaaz aur uska text speech aur AI services (Sarvam aur Anthropic) ko bheja ja sakta hai. | अभ्यास की आवाज़ कभी सेव नहीं होती। कॉल चलाने के लिए आपकी आवाज़ और उसका टेक्स्ट स्पीच और AI सेवाओं (Sarvam और Anthropic) को भेजा जा सकता है। | Practice audio is never stored. To run a call, your speech and its text may be sent to speech and AI services (Sarvam and Anthropic). |
| consent.p3 | Email sirf login code ke liye use hota hai. | ईमेल सिर्फ़ लॉग इन कोड के लिए इस्तेमाल होता है। | Your email is used only for login codes. |
| consent.p4 | Business ke owner har staff ke practice result dekh sakte hain, practice mein kahi gayi baatein bhi, aur unke certificate bhi. | बिज़नेस के owner हर स्टाफ़ के अभ्यास के नतीजे देख सकते हैं, अभ्यास में कही गई बातें भी, और उनके प्रमाणपत्र भी। | The business owner can see each staff member's practice results, including what they said in practice, and their certificates. |
| consent.p5 | Owner settings mein business ka saara data delete kar sakte hain. Backup se yeh 7 din mein hat jaata hai. | Owner सेटिंग्स में बिज़नेस का सारा डेटा मिटा सकते हैं। बैकअप से यह 7 दिन में हट जाता है। | The owner can delete all business data in settings. Backups holding it are removed within 7 days. |
| consent.p6 | Kisi staff ko hataya jaaye toh unki purani practice business ke paas rehti hai, jab tak owner business delete na karein. | किसी स्टाफ़ को हटाया जाए तो उनका पुराना अभ्यास बिज़नेस के पास रहता है, जब तक owner बिज़नेस न मिटाएँ। | If a staff member is removed, their past practice stays with the business until the owner deletes the business. |
| consent.version | Notice version 1 | नोटिस संस्करण 1 | Notice version 1 |
| consent.check | Maine notice padh liya hai aur main sahmat hoon. | मैंने नोटिस पढ़ लिया है और मैं सहमत हूँ। | I have read the notice and I agree. |
| signup.bizTitle | Business ki jaankari | बिज़नेस की जानकारी | Business details |
| signup.bizName | Business ka naam | बिज़नेस का नाम | Business name |
| signup.type | Business type | बिज़नेस का प्रकार | Business type |
| signup.customName | Aapka business type (jaise "Mobile repair") | आपके बिज़नेस का प्रकार (जैसे "Mobile repair") | Your business type (for example "Mobile repair") |
| signup.plan | Plan | प्लान | Plan |
| signup.pin | 4 digit owner PIN | 4 अंकों का owner PIN | 4-digit owner PIN |
| signup.pinHint | Staff mode band karne ke liye. | स्टाफ़ मोड बंद करने के लिए। | Needed to leave Staff mode. |
| signup.create | Business banaiye | बिज़नेस बनाइए | Create business |
| signup.required | Yeh zaroori hai. | यह ज़रूरी है। | This is required. |
| signup.pinInvalid | Sirf 4 ank daaliye. | सिर्फ़ 4 अंक डालिए। | Enter exactly 4 digits. |
| owner.staffMode (fixed) | Staff mode | Staff mode | Staff mode |
| owner.staffModeSub | Staff isi phone par apne naam se practice karein | स्टाफ़ इसी फ़ोन पर अपने नाम से अभ्यास करें | Staff practise on this phone as themselves |
| owner.staffLink | Staff jodiye ya hataiye | स्टाफ़ जोड़िए या हटाइए | Add or remove staff |
| owner.settings | Settings | सेटिंग्स | Settings |
| staffm.title | Staff | स्टाफ़ | Staff |
| staffm.empty | Abhi koi staff nahi. Neeche jodiye. | अभी कोई स्टाफ़ नहीं। नीचे जोड़िए। | No staff yet. Add someone below. |
| staffm.addTitle | Staff jodiye | स्टाफ़ जोड़िए | Add staff |
| staffm.name | Naam | नाम | Name |
| staffm.emailOptional | Email (zaroori nahi) | ईमेल (ज़रूरी नहीं) | Email (optional) |
| staffm.emailHint | Email ho toh staff apne phone se log in kar sakte hain. Na ho toh sirf Staff mode. | ईमेल हो तो स्टाफ़ अपने फ़ोन से लॉग इन कर सकते हैं। न हो तो सिर्फ़ स्टाफ़ मोड। | With an email, staff can log in on their own phone. Without one, they use Staff mode only. |
| staffm.role | Role | भूमिका | Role |
| staffm.add | Jodiye | जोड़िए | Add |
| staffm.added | {name} jud gaye. | {name} जुड़ गए। | {name} was added. |
| staffm.remove | Hataiye | हटाइए | Remove |
| staffm.removeConfirm | {name} ko hatana hai? Unke purane score rahenge. | {name} को हटाना है? उनके पुराने स्कोर रहेंगे। | Remove {name}? Their past scores are kept. |
| staffm.removed | {name} hata diye gaye. | {name} हटा दिए गए। | {name} was removed. |
| staffm.noEmail | Sirf Staff mode | सिर्फ़ स्टाफ़ मोड | Staff mode only |
| settings.title | Settings | सेटिंग्स | Settings |
| settings.emailNow | Abhi: {email} | अभी: {email} | Current: {email} |
| settings.newEmail | Naya email | नया ईमेल | New email |
| settings.sendCode | Code bhejiye | कोड भेजिए | Send code |
| settings.codeToNew | Code naye email par bheja hai. Inbox mein na mile toh Spam folder dekhiye. | कोड नए ईमेल पर भेजा है। इनबॉक्स में न मिले तो स्पैम फ़ोल्डर देखिए। | We sent the code to the new email. If it is not in your inbox, check the Spam folder. |
| settings.emailSaved | Naya email save ho gaya. | नया ईमेल सेव हो गया। | New email saved. |
| settings.deleteTitle | Business delete kijiye | बिज़नेस मिटाइए | Delete business |
| settings.deleteBody | Isse business, staff, situations, saari practice aur aapka account hamesha ke liye hat jaayega. Pakka karne ke liye business ka naam bilkul waisa hi likhiye: {name} | इससे बिज़नेस, स्टाफ़, स्थितियाँ, सारा अभ्यास और आपका खाता हमेशा के लिए हट जाएगा। पक्का करने के लिए बिज़नेस का नाम बिल्कुल वैसा ही लिखिए: {name} | This permanently removes the business, staff, situations, all practice and your account. To confirm, type the business name exactly: {name} |
| settings.deleteButton | Hamesha ke liye delete kijiye | हमेशा के लिए मिटाइए | Delete permanently |
| settings.deleted | Business delete ho gaya. | बिज़नेस मिट गया। | The business was deleted. |
| smode.label (fixed) | Staff mode | Staff mode | Staff mode |
| smode.exit | Staff mode band kijiye | स्टाफ़ मोड बंद कीजिए | Leave Staff mode |
| smode.pinTitle | Owner PIN daaliye | Owner PIN डालिए | Enter the owner PIN |
| smode.pinWrong | PIN galat hai. | PIN गलत है। | Wrong PIN. |
| smode.locked | 5 baar galat PIN. 15 minute baad koshish kijiye. | 5 बार गलत PIN। 15 मिनट बाद कोशिश कीजिए। | 5 wrong PINs. Try again in 15 minutes. |
| smode.empty | Abhi koi staff nahi. Staff mode band karke staff jodiye. | अभी कोई स्टाफ़ नहीं। स्टाफ़ मोड बंद करके स्टाफ़ जोड़िए। | No staff yet. Leave Staff mode and add staff first. |

---

## R2-2. Step 2: business types, starter packs, demo businesses, pass mark 60

No new screens. Changes:
- Type labels on A1 demo cards, A4 type picker, O1 heading, C1. Role labels on O4, M1, S2. Custom shows the owner's type name as typed (no translation).
- S4: a starter situation without a script is shown like a round-1 owner situation: with the LLM inactive its persona cards show `KeyNotSetBadge` and `situ.needsKey` and are disabled (AC-27; generalises clarifications PM-68).
- Pass mark copy: `result.passRule` becomes "Pass ke liye 60" / "पास के लिए 60" / "60 needed to pass". The feedback pass line in `src/lib/feedback/templates.ts` becomes "Pass ke liye 60 chahiye." / "पास के लिए 60 चाहिए।" (also hinglishDeva) / "You need 60 to pass." (AC-31).
- Demo reset (3 AM) and starter content: no UI.
- Customer wording (spec 5.1, OQ-37, AC-63): on every screen that has a business in context (D1, demo and signed-in screens), when the business type is not Hotel, the round-1 copy keys below use the "customer" text; Hotel uses the round-1 text unchanged. Round-1 copy has no "hotel" word, so no "business" replacement is needed. Copy keys and voice commands do not change.

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| app.tagline | Customer se baat ki practice, awaaz se. | ग्राहक से बात का अभ्यास, आवाज़ से। | Practise customer conversations by voice. |
| start.staffSub | (round-1) | (round-1) | Practise a customer call |
| persona.title | Customer chuniye | ग्राहक चुनिए | Pick a customer |
| briefing.guest | Customer: {name} ({difficulty}) | ग्राहक: {name} ({difficulty}) | Customer: {name} ({difficulty}) |
| briefing.headphonesHint | On karne par aap customer ki baat beech mein kaat sakte hain. | चालू करने पर आप ग्राहक की बात बीच में काट सकते हैं। | When on, you can talk over the customer. |
| call.thinking | Customer soch rahe hain | ग्राहक सोच रहे हैं | Customer is thinking |
| call.speaking | Customer bol rahe hain. Beech mein bolne ke liye bubble dabaiye. | ग्राहक बोल रहे हैं। बीच में बोलने के लिए बबल दबाइए। | Customer is speaking. Tap the bubble to cut in. |
| ended.guest_closed | Customer maan gaye | ग्राहक मान गए | The customer agreed |
| ended.guest_unhappy | Customer naraz hokar chale gaye | ग्राहक नाराज़ होकर चले गए | The customer left unhappy |
| result.interrupted | Customer ne beech mein toka. Uske baad aapne kaha: | ग्राहक ने बीच में टोका। उसके बाद आपने कहा: | The customer cut in. After that you said: |
| result.interruptedNoReply | Customer ne beech mein toka. Uske baad aapne kuch nahi kaha. | ग्राहक ने बीच में टोका। उसके बाद आपने कुछ नहीं कहा। | The customer cut in. You did not speak after that. |
| result.next | (round-1) | (round-1) | Next customer |
| result.voiceHint | (round-1) | (round-1) | Say 'Phir se' to retry or 'Agla' for the next customer |
| owner.personaCount | {n} customer | {n} ग्राहक | {n} customers |
| owner.personasThinking | Customer bana rahe hain | ग्राहक बना रहे हैं | Creating customers |
| owner.personasPrompt | Teen customer taiyaar hain. 'Teeno rakho' boliye ya ek ka naam boliye. | तीन ग्राहक तैयार हैं। 'तीनों रखो' बोलिए या एक का नाम बोलिए। | Three customers are ready. Say 'Teeno rakho' or say one name. |

- `owner.personasPrompt` hinglishDeva: "तीन कस्टमर तैयार हैं। 'तीनों रखो' बोलिए या एक का नाम बोलिए।"
- Feedback templates (`src/lib/feedback/templates.ts`, both the miss line and the all-done line): "agle guest ke liye" becomes "agle customer ke liye"; hinglishDeva "अगले गेस्ट के लिए" becomes "अगले कस्टमर के लिए"; hi "अगले मेहमान के लिए" becomes "अगले ग्राहक के लिए"; en "for the next guest" becomes "for the next customer".

Type labels (order as spec 5.1):

| Type | Hinglish | Hindi | English |
|---|---|---|---|
| Hotel | Hotel | होटल | Hotel |
| Restaurant/cafe | Restaurant/cafe | रेस्टोरेंट/कैफ़े | Restaurant/cafe |
| Retail/shop | Dukaan/retail | दुकान/रिटेल | Retail/shop |
| Salon & spa | Salon aur spa | सैलून और स्पा | Salon & spa |
| Clinic & pharmacy | Clinic aur pharmacy | क्लिनिक और फ़ार्मेसी | Clinic & pharmacy |
| Gym & fitness | Gym aur fitness | जिम और फ़िटनेस | Gym & fitness |
| Custom | Custom (apna type) | कस्टम (अपना प्रकार) | Custom (your own type) |

Role labels:

| Role | Hinglish | Hindi | English |
|---|---|---|---|
| Front desk | Front desk | फ़्रंट डेस्क | Front desk |
| Waiter | Waiter | वेटर | Waiter |
| Counter staff | Counter staff | काउंटर स्टाफ़ | Counter staff |
| Cashier | Cashier | कैशियर | Cashier |
| Floor and stock staff | Floor aur stock staff | फ़्लोर और स्टॉक स्टाफ़ | Floor and stock staff |
| Receptionist | Receptionist | रिसेप्शनिस्ट | Receptionist |
| Stylist/therapist | Stylist/therapist | स्टाइलिस्ट/थेरेपिस्ट | Stylist/therapist |
| Pharmacy counter | Pharmacy counter | फ़ार्मेसी काउंटर | Pharmacy counter |
| Trainer | Trainer | ट्रेनर | Trainer |
| Staff | Staff | स्टाफ़ | Staff |

---

## R2-3. Step 3: plans and minutes

### PlanPicker (A4 and O6)

Three BigButtons with `checked`, order Lite, Starter, Growth. Text is fixed English in all UI languages (RA-3, AC-33):
- Label "Lite", subtitle "₹1,500/month, 150 minutes per month, ₹8/min above plan".
- Label "Starter", subtitle "₹5,000/month, 500 minutes per month, ₹8/min above plan".
- Label "Growth", subtitle "₹10,000/month, 1,000 minutes per month, ₹8/min above plan".
- A4: Lite checked at first. O6: the current plan checked, BigButton `settings.planSave` enabled only when a different plan is checked; success Banner `settings.planSaved`. No payment step.

### Usage on O1 and O3

- Line `usage.line` (demo: `usage.demoLine`) under the business heading on O1 and the title on O3.
- Usage >= 80% and < 100%: `Banner` `usage.warn` under the line (AC-35). Usage >= 100%: `Banner` `usage.blocked` instead.
- Loading: the line is hidden until the value is known. Load error: the line is hidden (the screen's own error rules stay).

### Call refused at 100% (S5)

- Tapping `briefing.start` (or saying "shuru karo") when the server answers `minutes_used_up`: stay on S5, state `idle`, `Banner` `usage.blocked` at the top of the content, Start disabled until the screen is left. `{month}` is the next IST month (RA-5). A call already running is not interrupted (AC-36).

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| usage.line | Is mahine: {used} / {included} minute | इस महीने: {used} / {included} मिनट | This month: {used} of {included} minutes |
| usage.demoLine | Sab demo milakar, is mahine: {used} / {included} minute | सभी डेमो मिलाकर, इस महीने: {used} / {included} मिनट | All demos together, this month: {used} of {included} minutes |
| usage.warn | Is mahine ke 80% ya usse zyada minute use ho chuke hain. | इस महीने के 80% या उससे ज़्यादा मिनट इस्तेमाल हो चुके हैं। | 80% or more of this month's minutes are used. |
| usage.blocked | Is mahine ke practice minute khatam ho gaye. 1 {month} se phir practice kar sakte hain. | इस महीने के अभ्यास मिनट खत्म हो गए। 1 {month} से फिर अभ्यास कर सकते हैं। | This month's practice minutes are used up. You can practise again from 1 {month}. |
| settings.planSave | Plan badliye | प्लान बदलिए | Change plan |
| settings.planSaved | Plan badal gaya. Naye minute abhi se lagu hain. | प्लान बदल गया। नए मिनट अभी से लागू हैं। | Plan changed. The new minutes apply now. |

---

## R2-4. Step 4: phone app

- A1 bottom and O1 bottom (signed-in and demo): text link "Install Android app" (fixed, AC-40), round-1 secondary link style, downloads the APK (OQ-26). If the APK is deferred (OQ-28), the link is not shown on either screen.
- App icon (192 and 512 px): slate-900 square, white Devanagari "अ" centred, no other text. Manifest `name` "Abhyaas", `theme_color` and `background_color` white.
- Standalone mode needs no other UI: every screen already has Peeche or a home link.

---

## R2-5. Step 5: progress, reminders, certificates

### S4 additions

- Link `progress.mine` under the persona list (all staff contexts), to P1 for this staff member.
- Reminder box (signed-in staff only, when push is configured and the app runs installed, display-mode standalone; never in Staff mode or demo): `remind.title`, `remind.body`, small button `remind.allow`. After allowing: `remind.on`. Browser blocked: `remind.denied`. Failure: `error.generic`. With VAPID keys empty the box is not shown (AC-45).

### P1 Progress

```
|  < Peeche  (owner: O1, staff: S4)        |
|  progress.title                          |
|  Ravi (h2)          (owner: one per staff)|
|  +----------------+--------+--------+    |
|  | dash.situation | 1 Dec  | 8 Dec  |    |  progress.week headers
|  | Early check-in |   45   |   80   |    |  best score that week
|  | Noise complaint|   -    |   65   |    |
|  +----------------+--------+--------+    |
|  [ cert.view ]  or  cert.notYet          |  under each staff member's table
```

- One table per staff member (owner) or only their own (staff). Under each table: `cert.view` (to C1 for that staff member) when earned, else `cert.notYet`. The owner sees this for every staff member (OQ-30). Rows: situations with at least one attempt by that staff member, title in UI language. Columns: IST weeks (Monday start) with attempts, oldest left. Cell: best score, or "-" when none that week. Table style and horizontal scroll as `DashboardTable`.
- States: loading `common.loading`; error N4 `error.load`; empty `dash.empty` (per staff for the owner).

### C1 Certificate

- Peeche to P1. A preview of the PNG (full column width), then one BigButton: `cert.share` when `navigator.canShare({ files })` is true, else `cert.download` (AC-43).
- PNG layout (landscape, white, 8 px slate-900 border, text centred, slate-900): `app.name`; `cert.heading`; staff name (largest); `cert.business`; `cert.date`; `cert.passed` and one line per starter situation title. Text in the staff member's interface language (spec 5.7). When the staff member opens C1, that is the current UI language. When the owner opens C1 (OQ-30, AC-43), the same screen, PNG and Share or Download button are shown; which language the owner's device uses is open (RQ-9). It must render Devanagari.
- States: loading `common.loading` while the PNG is made; error N4 `error.load`. Not earned (URL opened directly): `cert.notYet` and no button.

### O3 per-staff WhatsApp button (built here; the O3 staff list is R2-6)

- On each staff row: small button "Remind on WhatsApp" (fixed, AC-46). Opens `https://wa.me/91<phone>?text=` plus the URL-encoded `wa.remind` in the owner's UI language. `{link}` is the app origin plus "/". Hidden when the staff member has no phone.

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| progress.title | Haftawar progress | साप्ताहिक प्रगति | Weekly progress |
| progress.mine | Meri progress | मेरी प्रगति | My progress |
| progress.week | {date} wala hafta | {date} वाला हफ़्ता | Week of {date} |
| cert.view | Certificate dekhiye | प्रमाणपत्र देखिए | View certificate |
| cert.notYet | Certificate ke liye har starter situation mein ek baar 60 ya zyada laaiye. {done} / {total} ho gaye. | प्रमाणपत्र के लिए हर स्टार्टर स्थिति में एक बार 60 या ज़्यादा लाइए। {done} / {total} हो गए। | To earn the certificate, score 60 or more once in every starter situation. {done} of {total} done. |
| cert.heading | Training certificate | प्रशिक्षण प्रमाणपत्र | Training certificate |
| cert.business | {business} ({type}) | {business} ({type}) | {business} ({type}) |
| cert.date | Tareekh: {date} | तारीख: {date} | Date: {date} |
| cert.passed | Pass ki gayi situations: | पास की गई स्थितियाँ: | Situations passed: |
| cert.share | Share kijiye | शेयर कीजिए | Share |
| cert.download | Download kijiye | डाउनलोड कीजिए | Download |
| remind.title | Practice reminder | अभ्यास रिमाइंडर | Practice reminders |
| remind.body | Kuch din practice na ho toh hum yaad dilayenge. | कुछ दिन अभ्यास न हो तो हम याद दिलाएँगे। | We remind you when you have not practised for a few days. |
| remind.allow | Reminder chalu kijiye | रिमाइंडर चालू कीजिए | Turn on reminders |
| remind.on | Reminder chalu hain. | रिमाइंडर चालू हैं। | Reminders are on. |
| remind.denied | Notification ki permission band hai. Phone settings mein chalu kijiye. | नोटिफ़िकेशन की अनुमति बंद है। फ़ोन सेटिंग्स में चालू कीजिए। | Notifications are blocked. Turn them on in phone settings. |
| push.body | {name}, kuch din se practice nahi hui. Aaj ek chhoti call kar lijiye. | {name}, कुछ दिनों से अभ्यास नहीं हुआ। आज एक छोटी कॉल कर लीजिए। | {name}, you have not practised for a few days. Try a short call today. |
| wa.remind | Namaste {name}, Abhyaas par aaj ek practice call kar lijiye. Yahan kholiye: {link} | नमस्ते {name}, आज अभ्यास पर एक प्रैक्टिस कॉल कर लीजिए। यहाँ खोलिए: {link} | Hello {name}, please do one practice call on Abhyaas today. Open it here: {link} |

Push notification title: `app.name`. Its text uses the UI language saved when the staff member tapped `remind.allow` (RQ-5).

---

## R2-6. Step 6: dashboard and CSV export (owner only)

```
|  < Peeche  (to O1)                       |
|  dash.title                              |
|  usage.line  [+ Banner]   (R2-3)         |
|  dash.staff [All v] dash.situation [All v]|  native selects
|  dash.from [date]  dash.to [date]        |
|  dash.staffTitle (h2)                    |
|  Ravi   dash.lastPractice: 8 Dec 2026    |
|         [Remind on WhatsApp] (R2-5)      |
|  Pooja  dash.lastPractice: dash.never    |
|  DashboardTable (round-1, filtered)      |
|  [ dash.export                         ] |
```

- Filters apply at once on change. Defaults: All, All, empty dates (no limit). Staff list rows ignore the filters.
- Errors: From after To: `dash.dateOrder` under the dates; table not reloaded. Export with a date empty: `dash.exportNeedsDates`. Export downloads the CSV for the chosen range (staff and situation filters do not apply; spec 5.8).
- States: loading `common.loading` for the table; error N4 `error.load`; no attempts at all `dash.empty`; none for the filter `dash.noMatch`.
- Demo businesses: same screen.

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| dash.all | Sab | सभी | All |
| dash.from | Se | से | From |
| dash.to | Tak | तक | To |
| dash.staffTitle | Staff ki aakhri practice | स्टाफ़ का आखिरी अभ्यास | Staff last practice |
| dash.lastPractice | Aakhri practice: {date} | आखिरी अभ्यास: {date} | Last practice: {date} |
| dash.never | Abhi tak koi practice nahi | अभी तक कोई अभ्यास नहीं | No practice yet |
| dash.export | CSV download kijiye | CSV डाउनलोड कीजिए | Download CSV |
| dash.exportNeedsDates | CSV ke liye dono tareekh chuniye. | CSV के लिए दोनों तारीखें चुनिए। | Choose both dates to download the CSV. |
| dash.dateOrder | "Se" wali tareekh "Tak" ke baad nahi ho sakti. | "से" वाली तारीख "तक" के बाद नहीं हो सकती। | The From date cannot be after the To date. |
| dash.noMatch | Is filter mein koi practice nahi. | इस फ़िल्टर में कोई अभ्यास नहीं। | No practice matches these filters. |

---

## R2-7. Step 7: customer languages

- S5, under the briefing text: label "Customer language" (fixed, spec 5.9) and a native select with "Default", "Tamil (தமிழ்)", "Telugu (తెలుగు)", "Marathi (मराठी)", "Bengali (বাংলা)" (fixed, AC-50), plus hint `custlang.hint`. Default is selected each time S5 opens from S4; "Phir se" and "Agla" keep the choice.
- The select is shown only when Sarvam STT, Sarvam TTS and the LLM are all active. Otherwise nothing is shown (not disabled).
- S6: guest bubbles show the guest text as received. S7: the CoachPanel feedback text is in the customer language (it is what the coach speaks); every other S7 text stays in the UI language (spec 5.9).

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| custlang.hint | Customer is bhasha mein bolenge. Coach ka feedback bhi isi bhasha mein hoga. | ग्राहक इस भाषा में बोलेंगे। कोच का फ़ीडबैक भी इसी भाषा में होगा। | The customer speaks this language. The coach feedback uses it too. |

---

## R2-8. Step 8: analytics, monitoring, backups

No screens and no copy. Analytics, Sentry and backups are invisible to users.

---

## R2-9. Open questions

- RQ-1 Answered (OQ-26): "Install Android app" on A1 and O1.
- RQ-2 Answered (OQ-27): only the LLM prompts name the business type; `owner.prompt` unchanged.
- RQ-3 Answered (OQ-35): notice approved with p2 and p4 changed and p6 added; version stays 1.
- RQ-4 Answered (OQ-39): AC-quoted labels stay English in all three UI languages.
- RQ-5 Answered (OQ-29): push text in the UI language saved at `remind.allow`.
- RQ-6 Answered (OQ-30): the owner also sees, shares and downloads each staff member's certificate.
- RQ-7 Answered (OQ-31, OQ-32): one generic login message (`auth.loginSent`); "phone in use" at signup only after the code.
- RQ-8 Open. Spec 5.3 says login never reveals whether a number has an account or an email, but defines the generic message only for `email` mode. In `demo` OTP mode (Docker, code shown on screen), what does A5 show for an unregistered number, and for a staff number with no email: `auth.noAccount` / `auth.staffNoEmail` as before, or A3 with no code?
- RQ-9 Open. Spec 5.7 says the certificate PNG is in the staff member's interface language. That language lives on the staff member's device (`abhyaas.lang`), and GET /api/certificate (architecture.md) returns no language. When the owner opens C1, which language is used: the owner's current UI language, or a language stored for the staff member (which would need a new stored value)?

