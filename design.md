# Abhyaas: design

Source: spec.md (approved 28 November 2026), sections 1 to 6. Sections 2 and 3 of the spec are binding; this file only fills layout gaps the spec leaves open and does not change anything the spec fixes. All UI text is referenced by its copy key from spec 3.5; no new copy is introduced. Writing style: no em-dashes, no emojis.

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

### 0.2 Open questions (behaviour the spec does not define)

These are not designed below. Each place that depends on one is marked "OPEN Q-n". Options are listed only to make answering quick; none is chosen.

- Q-1 "Peeche" on the practice phases and overlays. Spec 3.1 says every screen except S1 has "Peeche". Where does it lead, and what happens to a running call?
  - S6 (during a call): (a) end the call with `end_button` and save the attempt, (b) discard the call without saving, (c) no Peeche on S6.
  - S7: (a) back to S4, (b) back to S5 for the same persona.
  - O2 after "Haan" (situation saved, no personas yet): leaving leaves a situation with no personas, which staff never see. Is that acceptable, or should Peeche be absent in that phase?
  - N1 to N4 overlays: is Peeche shown on overlays, and does it close the overlay or go to the previous route?
- Q-2 Mode badge before GET /api/config returns, and if it fails. Spec 3.1 defines only the two loaded texts. Options: (a) show nothing until loaded and nothing on failure, (b) show `badge.demo` until loaded.
- Q-3 Loading, error and empty states not given in spec 3.3. Spec gives them only for S2 (`common.loading`; `error.load` with `common.retry`). Spec 6 says storage failure on load shows N4 with `error.load`. Which applies to S4 (GET /api/situations), the /practice load (GET /api/situations/:id), O1 (situation list) and O3 (GET /api/dashboard): the inline S2 pattern or the N4 overlay? Also, S2 (no staff), S4 (no situation with a persona) and O1 (no situations) have no empty copy key; none is reachable with the seed. Should they have an empty state, and with which copy?
- Q-4 Invalid or missing query parameters (unknown `staff`, `lang`, `situation` or `persona`, or a persona not in the situation) on S3, S4 and /practice. What does the user see?
- Q-5 `call.bannerUnclear` banner lifetime. When is it hidden: when the guest's unclear line ends, at the next clear staff turn, or after a fixed time?
- Q-6 Unclear staff turns in the caption list. Are they shown as staff bubbles (and if so, styled differently from clear turns)? Does "Yeh nahi bola" apply to an unclear turn?
- Q-7 Replay buttons on S7 versus the mic. When `result.replayFeedback` or a `result.replay` button is tapped while the coach is speaking or while S7 is listening for "phir se"/"agla": does it cancel the coach, stop the recogniser (half duplex, D-17), and does the 30 second listening window restart after the replay ends?
- Q-8 "Agla" (D-13) for an owner-created situation with fewer than 3 personas (P1, "Sirf yeh rakho"). Next persona in the order Easy, Medium, Hard skipping missing ones (so one persona repeats itself), or something else?
- Q-9 Where is `voice.noHindi` shown when the first fallback speech happens on S5 (briefing) or O2, not S6? Spec 3.3 lists it under S6 only; spec 4.2 says once per session.
- Q-10 Header title: spec 3.1 says the header shows "Abhyaas". Is that the fixed text "Abhyaas" in every language, or `app.name` in the UI language (which is "अभ्यास" in Hindi)?
- Q-11 Caption list scrolling on S6: should it auto-scroll to the newest bubble? If the user has scrolled up, does a new bubble still pull the view down?
- Q-12 O2 confirm phase, `owner.speakAgain` ("Badlaav boliye"). Spec 4.13 step 5 already listens for a confirm or correction turn after the read-back. What does tapping this button do: (a) cancel the read-back if still speaking and open the mic for a correction turn, (b) only open the mic again after the listening window has ended, (c) something else?

### 0.3 Assumptions

Each is backed by the spec or the instructions; none is a guess.

- A-1 There is no interface code yet (the repo holds only spec.md, CLAUDE.md, WORKFLOW.md and .claude/). The design system to reuse is the one fixed in spec 3.1 (Tailwind, the named colours) and the component list in spec 2.3. No other components or colours are introduced.
- A-2 UI text is only from spec 3.5 copy keys, in the language set per D-5. Badge texts are English in all languages (D-5).
- A-3 S5, S6 and S7 are phases of one client page `/practice` (spec 3.2).
- A-4 On S5, tapping `briefing.start` while the briefing is still being spoken cancels the speech and opens S6. Backed by spec 3.3 S5 ("tap skips speech") and AC-13 ("tapping the start button opens the call screen").
- A-5 "Peeche" on the plain (non-voice) screens goes to the previous screen in the flow: S2 to S1, S3 to S2, S4 to S3, O1 to S1, O3 to O1, and S5 to S4 (S5 has no call running yet). Backed by the copy meaning ("Back") and the flow order in spec 3.2. Practice phases after S5, O2 and overlays are OPEN Q-1.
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

- Header: title left (text OPEN Q-10), `ModeBadge` right.
- `ModeBadge`: demo shows `badge.demo`. Keyed shows `badge.keyed` on line 1 and the active providers on line 2, for example "LLM: openai, STT: browser, TTS: browser" (spec 3.1). Before /api/config loads or if it fails: OPEN Q-2.
- "Peeche" (`common.back`): Layout: text link under the header on the left, tap target at least 48 px high. Destinations per A-5 and OPEN Q-1.
- Body text at least 16 px; every tap target at least 48 px high (spec 3.1).

### 1.2 Reused components (from spec 2.3) and their look

| Component | Used on | Look (spec 3.1 unless marked Layout) |
|---|---|---|
| ModeBadge | header, all screens | Small text block, right of header. Layout: slate text, no colour fill beyond the neutral palette |
| KeyNotSetBadge | S4 persona cards, O1 "Nayi situation" | Text `badge.keyNotSet`. Layout: small inline label next to the element it qualifies |
| LanguageSwitch | S1, O1 | Layout: three-segment control "हिन्दी" / "Hinglish" / "English"; the active segment uses the primary style (slate-900, white text); sets `abhyaas.lang` |
| BigButton | S1, S2, S3, S5, S7, O1, O2 | Primary: slate-900 background, white text, full column width, at least 48 px high; optional subtitle line below the label |
| MicIndicator | S5, S6, S7, O2 | Dot plus label: `mic.on` green, `mic.off` grey |
| Banner | S1, S6, S7 | amber-100 background, amber-900 text |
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
- States: the page always loads (D-36). Mode badge loading or failure: OPEN Q-2. No empty, loading or error state of its own.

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
  - empty: OPEN Q-3.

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
- Validation: missing or unknown `staff`: OPEN Q-4.
- States: no data load; no loading, error or empty state.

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
- Validation: invalid query: OPEN Q-4.
- States: loading, error and empty: OPEN Q-3. Success: as drawn.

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
  - Peeche: S4 (A-5).
- States (`data-voice-state`):
  - loading the situation: OPEN Q-3.
  - `speaking`: the app voice reads the briefing; status `briefing.speaking`; mic indicator `mic.off`; start enabled.
  - `listening`: status `briefing.listening`; `mic.on`; up to 30 s (D-40).
  - `idle`: after 30 s; status `briefing.micOff`; `mic.off`; `common.micOn` shown.
  - `error`: N3 (mic denied) or N4 (`error.network` or other).
- No-Hindi-voice notice here: OPEN Q-9.

### S6 Call (phase of /practice)

Purpose: the practice conversation.

```
|  < Peeche   (OPEN Q-1)                   |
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
|  ...                                     |  CaptionList scrolls (OPEN Q-11)
|------------------------------------------|
|  (o) Mic chalu    status line            |
|  call.endHint                            |
|  [ call.pttButton                      ] |  only in push-to-talk mode
|  [ End                                 ] |  always visible
```

- Elements:
  - `CallHeader`: persona name, difficulty label, timer "m:ss / 4:00" counting up from 0:00 when the opening starts (D-18), frozen while paused.
  - Banner area. Layout: between CallHeader and the captions, so it never covers a bubble. Holds `call.bannerUnclear`, `call.pttNotice` (once), `voice.noHindi` (once per session).
  - `CaptionList` with `CaptionBubble`s. Guest: label persona name, Roman text, slate-100, left. Staff: label `call.you`, sky-50, right; interim text slate-400 italic, replaced by the final text at turn end (AC-16).
  - `call.undo` link on the latest final staff bubble until the next staff turn starts.
  - Bottom area (Layout: fixed to the bottom of the column): `MicIndicator`, status line, `call.endHint` under the status line, `PushToTalkButton` (push-to-talk mode only), End button `call.end` (BigButton, always visible).
- Actions:
  - Tap the guest bubble while the guest speaks: guest speech stops, state `listening` within 500 ms, guest turn saved as `cut`. Layout: only the bubble currently being spoken is tappable.
  - `call.undo`: removes that staff turn and the guest reply after it from the captions; mic opens; state `listening`.
  - Push-to-talk: mic on only while held (pointer down to pointer up). Layout: shown disabled while the state is not `listening`.
  - End: ends the call with `end_button`. Saying an end command ends with `staff_command`.
  - Peeche: OPEN Q-1.
- States (`data-voice-state`):
  - `idle`: before the opening (under 1 s); status empty.
  - `speaking`: status `call.speaking`; the bubble being spoken has a pulsing outline; `mic.off` (or `mic.on` with headphones on).
  - `listening`: status `call.listening`; `mic.on`.
  - `thinking`: status `call.thinking`.
  - `unclear`: banner `call.bannerUnclear` (lifetime OPEN Q-5); status `call.unclear`; then the guest speaks its unclear line. After 3 in a row: banner `call.pttNotice` once and the push-to-talk button for the rest of the call. How the unclear staff turn appears in captions: OPEN Q-6.
  - `paused`: `PausedOverlay` over the call with `paused.title`, `paused.body`, BigButtons `paused.resume` (back to `listening`, timer resumes) and `paused.end` (ends with `end_button`). Voice resume is not offered (D-14).
  - `ended`: status shows `ended.title` and `ended.<reason>` for 1.5 s; End, push-to-talk, undo and bubble taps are disabled; then S7.
  - `error`: N3 or N4 overlay.
- Hard interruption (D-2): no extra element. The staff bubble finalises at 20 s and the guest bubble starts with "Ek minute, ek minute.".

### S7 Result (phase of /practice)

Purpose: spoken coach feedback and scorecard; retry or next by voice.

```
|  < Peeche   (OPEN Q-1)                   |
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
- Actions:
  - `result.retry` or "phir se": S5, same persona. If both retry and next match, retry wins.
  - `result.next` or "agla": S5, next persona (Easy, Medium, Hard, Easy). Owner situations with fewer personas: OPEN Q-8.
  - `result.home`: S1.
  - `result.replayFeedback`, `result.replay`: speak the text in the coach voice. Interaction with the mic and listening window: OPEN Q-7.
  - `result.share` (P2): opens `https://wa.me/?text=` with the 3.5 summary.
  - `common.micOn`: listen again for 30 s.
  - Peeche: OPEN Q-1.
- States (`data-voice-state`):
  - `thinking`: `result.scoring` in place of the coach panel and scorecard while POST /api/attempts runs.
  - `speaking`: coach speaks the feedback; text and scorecard shown; `mic.off`.
  - `listening`: waits for "phir se" or "agla" for up to 30 s after the feedback ends; `mic.on`.
  - `idle`: mic off; `common.micOn` shown.
  - `error` (save failed): scorecard and feedback from client scoring are still shown, with banner `error.save` at the top; flow continues as above. Mic denied or recogniser failure: N3 or N4.

### N1 Unsupported (overlay)

- Purpose: tell the user to open the app in Chrome.
- Shown: on tapping Staff (S1) or `owner.new` (O1, LLM active) when support fails, and on any voice screen when support fails.
- Elements: `unsupported.title`, `unsupported.body`, the current URL in a copyable box (Layout: read-only text field, full width, selectable). Peeche: OPEN Q-1.
- States: static.

### N2 Insecure (overlay)

- Purpose: tell the user the mic needs https or localhost.
- Shown: on voice screens when `window.isSecureContext` is false.
- Elements: `insecure.title`, `insecure.body`. Peeche: OPEN Q-1.
- States: static.

### N3 Mic denied (overlay)

- Purpose: help the user allow the mic.
- Elements: `mic.title`; heading `mic.desktopTitle` with `mic.desktop1` to `mic.desktop3`; heading `mic.androidTitle` with `mic.android1` to `mic.android4`; BigButton `mic.retry`.
- Actions: `mic.retry` re-checks permission. Granted: the overlay closes and the screen resumes. Still denied: the overlay stays. Peeche: OPEN Q-1.

### N4 Error (overlay)

- Purpose: show a failure with a way out.
- Elements: `error.title`; one message: `error.network` (recogniser network error), `error.load` (data load failure), or `error.generic`; BigButton `common.retry`; link `result.home` (to S1).
- Actions: `common.retry` repeats the failed action. `result.home` goes to S1.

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
- States: loading, error and empty of the list: OPEN Q-3.

### O2 New situation (P1)

Purpose: the owner creates a situation by voice.

```
|  < Peeche   (OPEN Q-1)                   |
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
  - confirm: `OwnerChecklist` with sections `owner.facts`, `owner.actions` (at most 6), `owner.banned`; read-back spoken (4.13), then listening; status `owner.confirm`; BigButtons `owner.yes` (same as saying "Haan") and `owner.speakAgain` (what it does: OPEN Q-12).
  - correction thinking: `owner.thinking`; after it, the checklist updates and only the changes are spoken.
  - personas thinking: `owner.personasThinking`.
  - personas choose: three cards (name, difficulty label, description, opening line, `owner.keepOne`); the app says `owner.personasPrompt`; BigButton `owner.keepAll`.
  - saved: the app says `owner.saved`; text `owner.saved`; BigButton `owner.backHome` (to O1).
  - error: `owner.error` with BigButton `common.retry` (repeats the failed request, D-21).
- Peeche: OPEN Q-1.

### O3 Dashboard (P2)

Purpose: the owner sees staff progress.

- Elements: Layout: heading `dash.title`. `DashboardTable` with columns `dash.staff`, `dash.situation`, `dash.best`, `dash.passed` (`common.yes` / `common.no`), `dash.attempts`. Layout: the table scrolls horizontally inside the 480 px column if it does not fit.
- Actions: Peeche goes to O1. Rows are display only.
- States: empty `dash.empty`. Loading and error: OPEN Q-3.
