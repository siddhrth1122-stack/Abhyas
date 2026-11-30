# Abhyaas: spec clarifications

Answers to the open design questions Q-1 to Q-12 in design.md section 0.2. Sources: spec.md (approved 28 November 2026, not changed) and design.md (not changed). No new copy keys are introduced by any answer. Writing style: no em-dashes, no emojis.

---

## 0. For quick review

### 0.1 PM decisions (please confirm or change)

Each item is not stated in the spec. It is the simplest option that reuses a pattern the spec already defines. Details and basis are in section 3.

- PM-1 (Q-1, S6) "Peeche" during a call does exactly what End does: TAP_END, endReason `end_button`, attempt saved, `ended` for 1.5 s, then S7. Not chosen: discarding the call, because the call machine (4.3) has no unsaved exit.
- PM-2 (Q-1, S7) "Peeche" on S7 goes to S4 with the same `staff` and `lang`.
- PM-3 (Q-1, O2) "Peeche" on O2 goes to O1 in every phase.
- PM-4 (Q-1, S5 to S7 and O2) Leaving a voice screen by "Peeche" first cancels any speech and stops the recogniser.
- PM-5 (Q-1, N1 to N4) "Peeche" on N1 shown after a tap on S1 or O1 closes the overlay. On any other screen, "Peeche" on an overlay does what that screen's "Peeche" does.
- PM-6 (Q-2) No mode badge until GET /api/config returns, and no badge if it fails.
- PM-7 (Q-3) Loading on S4, /practice, O1 and O3 shows `common.loading` in place of the content being loaded. On /practice nothing is spoken, the recogniser does not start and `data-voice-state` is `idle` until the load succeeds.
- PM-8 (Q-3) If a list on S2, S4 or O1 is ever empty (not reachable under spec rules), the screen shows its heading and no items, with no message.
- PM-9 (Q-4) A missing or invalid query parameter on S3, S4 or /practice shows N4 with `error.load`.
- PM-10 (Q-5) `call.bannerUnclear` stays visible until the next clear staff turn ends or the call ends.
- PM-11 (Q-6, display part) Unclear staff turns that have text stay in the caption list as normal staff bubbles. A turn with an empty transcript has no bubble.
- PM-12 (Q-7) Tapping any replay on S7 cancels current speech, stops the recogniser and speaks the line. When it ends, a new 30 s listening window starts.
- PM-13 (Q-9) `voice.noHindi` is shown as a Banner on whichever voice screen (S5, S6, S7 or O2) the first fallback speech happens.
- PM-14 (Q-11) The caption list always scrolls to the newest bubble.
- PM-15 (Q-12) `owner.speakAgain` cancels the read-back and opens the mic at once. While the mic is already on it does nothing and is shown disabled.

### 0.2 Answered from the spec (no decision needed)

- Q-1 (parts): S6, S7, O2 and N1 to N4 all have "Peeche" (spec 3.1, 3.2). Leaving O2 after "Haan" leaves a situation with no personas, which the spec already allows (D-20).
- Q-3 (error part): load failures show N4 with `error.load` (spec 6, 3.3 N4).
- Q-8: "Agla" goes to the next existing persona in the order easy, medium, hard, wrapping around (D-13, 2.5).
- Q-10: the header shows `app.name` in the UI language (spec 3.1, D-5).

### 0.3 Decided by the user (Q-6 part 2)

- Q-6 (undo part): DECIDED by the user on 28 November 2026, option (a). "Yeh nahi bola" does not apply to an unclear staff turn. While the latest staff turn is `unclear`, no bubble shows `call.undo`. This amends spec 4.3: the TAP_UNDO guard gains the condition "and the latest staff turn is not unclear". spec.md itself is not edited; this file is the amendment and takes precedence over spec 4.3 for this one condition. Section 1 below keeps the original question for the record.

---

## 1. Escalated question

### Q-6 (part 2): Does "Yeh nahi bola" apply to an unclear staff turn?

Not answered, because the spec contradicts itself for this case:
- D-16 says the link is on the latest staff bubble and that undo "restores the guest engine to its state before that turn".
- 4.3 TAP_UNDO always does "pop `engineHistory`". Only REPLY_READY pushes to `engineHistory`. An unclear turn never reaches the engine (4.5) and its guest reply comes from the `unclear` entry, which pushes nothing.
- So undoing an unclear turn would pop the state saved by the previous clear turn. The engine would go back one step too far, which breaks D-16 and AC-30.
- 4.3 also does not say whether undo changes `unclearStreak`.

Options for the user (each needs a small change to spec 4.3):
- (a) No undo on unclear turns. While the latest staff turn is `unclear`, no bubble shows `call.undo`. This adds "and the latest staff turn is not unclear" to the TAP_UNDO guard. This option changes the least.
- (b) Undo is allowed on unclear turns. It removes the unclear turn and the guest's unclear line and does not pop `engineHistory`. The user also decides whether `unclearStreak` goes down by 1. This changes the TAP_UNDO effects.

---

## 2. Assumptions

- AS-C1: spec.md is the approved source. Sections 2 and 3 are binding (spec 1.5). Neither spec.md nor design.md is edited. Answers go only in this file.
- AS-C2: "Small" means the answer adds no screen, feature, copy key, data field, state name, endpoint or log event, and does not change a rule the spec already fixes. Anything else is returned to the main session (section 1).
- AS-C3: The question wording below is shortened from design.md 0.2. The options listed there were used only as a starting point.
- AS-C4: "Existing pattern" means behaviour the spec already defines for a similar element. Each PM decision names the pattern it reuses.
- AS-C5: No app code exists yet (design.md A-1; the repo has only Markdown files and .claude/), so no answer depends on existing code.
- AS-C6: The user has not seen the PM decisions. They are proposals until the user confirms them (section 0.1).

---

## 3. Answers

### Q-1 "Peeche" on the practice phases, O2 and overlays

Question: Where does "Peeche" lead on S6, S7, O2 (after "Haan") and the N1 to N4 overlays, and what happens to a running call?

Answer:
- Shown or not: "Peeche" is shown on S6, S7, O2 in every phase, and on N1 to N4. It is not removed anywhere except S1.
- S6 (PM-1): "Peeche" does exactly what the End button does. TAP_END, `cancelSpeech`, `stopRecognizer`, endReason `end_button`, the attempt is saved, `ended.title` and `ended.end_button` show for 1.5 s, then S7. This applies in `idle`, `speaking`, `listening`, `thinking`, `unclear` and `paused`. In `ended` it is disabled, like End.
- S7 (PM-2): "Peeche" goes to S4 (`/staff/situations?staff=&lang=` with the same values). S5 for the same persona is already reached through `result.retry`.
- O2 (PM-3): "Peeche" goes to O1 in every phase.
  - Before "Haan": nothing is saved, because POST /api/situations runs only on the yes command or `owner.yes` (4.13 steps 5 and 6). Any request still running is ignored.
  - After "Haan": the situation stays saved with `personas: []`. The spec already allows this state (D-20: saved "with no personas yet"). Staff do not see it (D-20; 2.9 "staff screens filter out situations with no personas"). O1 lists it with `owner.personaCount` showing 0, because O1 is not a staff screen. For the user's awareness: personas cannot be added later and the situation cannot be deleted (spec 1.4). It stays on O1 with 0 guests. This follows from the approved spec. It is not a new decision.
- All voice screens (PM-4): before navigating, "Peeche" cancels any speech and stops the recogniser.
- Overlays (PM-5):
  - N1 shown after a tap on Staff (S1) or `owner.new` (O1): "Peeche" closes the overlay and the user stays on S1 or O1.
  - An overlay on any other screen: "Peeche" does what that screen's "Peeche" does. For example, N3 on S5 goes to S4, and N3 on S6 ends the call as in PM-1.

Basis: Spec 3.1 ("Every screen except S1 has a 'Peeche' (Back) link") and 3.2 (N1 to N4 are in the screen list), so option (c) "no Peeche on S6" would break 3.1. O2 after "Haan": D-20, 2.9, 1.4. Everything else is a PM decision. PM-1 reuses the TAP_END transition in 4.3 ("any except ended"). PM-2 and PM-3 reuse the design's "previous screen in the flow" rule (design A-5: S5 to S4, O-screens to O1). PM-4 reuses the TAP_END effects (cancel speech, stop recogniser).

### Q-2 Mode badge before /api/config returns, and on failure

Question: What does the mode badge show before GET /api/config returns, and if it fails?

Answer (PM-6): Nothing. The header shows the title only until the config loads. If the request fails, no badge is shown. After a successful load the badge follows D-23.

Basis: PM decision. D-23 defines the badge only from the resolved mode. Showing `badge.demo` early would show the wrong mode in a keyed setup. AC-9 still passes because it checks the loaded state.

### Q-3 Loading, error and empty states (S4, /practice, O1, O3)

Question: Which loading and error pattern applies to S4, the /practice load, O1 and O3, and do S2, S4 and O1 need an empty state?

Answer:
- Loading (PM-7): `common.loading` in place of the content being loaded.
  - S4: in place of the situation and persona lists.
  - /practice: in place of the S5 content. Nothing is spoken, the recogniser does not start and `data-voice-state` is `idle` until GET /api/situations/:id succeeds.
  - O1: in place of the situation list.
  - O3: in place of the table.
- Error: N4 with `error.load`. `common.retry` repeats the failed load and `result.home` goes to S1. This applies to S4, /practice, O1 and O3.
- Empty: none is needed, and no copy is added.
  - S2 can never be empty: staff cannot be added or deleted (1.4) and the seed holds Ravi and Pooja.
  - S4 and O1 can never be empty: situations cannot be deleted (1.4), and the seed situation always has 3 personas.
  - If db.json is missing it is re-seeded (D-26).
  - PM-8: if a list is empty anyway (for example a hand-edited db.json), the screen shows its heading and no items, with no message.
  - O3 keeps its spec empty state `dash.empty`.

Basis:
- Error: spec 6, row "Storage failure", says "N4 with `error.load` on load". Spec 3.3 N4 lists `error.load`, `common.retry` and `result.home`.
- Empty states being unreachable: spec 1.4, D-26, 2.5 seed.
- Loading text and the empty fallback: PM decisions. `common.loading` is the only loading copy key (used on S2 in 3.3).

### Q-4 Invalid or missing query parameters

Question: What does the user see when `staff`, `lang`, `situation` or `persona` is missing or unknown on S3, S4 or /practice?

Answer (PM-9): The screen shows N4 with `error.load`. `common.retry` reloads the page and `result.home` goes to S1. Nothing is spoken and the recogniser does not start. The checks per screen:
- S3: `staff` is present and is an id returned by GET /api/staff. S3 shows `common.loading` while it loads, as S2 does.
- S4: the S3 check, plus `lang` is `hi`, `hinglish` or `en`.
- /practice: the S4 checks, plus GET /api/situations/:id succeeds (404 `not_found` counts as invalid), plus `persona` is an id in that situation's `personas`.

Basis: PM decision. It reuses N4 with `error.load` (spec 3.3 N4), the same pattern as Q-3, and the 404 `not_found` error of GET /api/situations/:id (spec 2.9). It adds no screen or copy.

### Q-5 `call.bannerUnclear` lifetime

Question: When is the unclear banner hidden?

Answer (PM-10): The banner shows when the state becomes `unclear`. It stays visible through the guest's unclear line and the following unclear turns. It hides when the next clear staff turn ends (status `ok` or `interrupted`) or when the call ends.

Basis: PM decision. It hides at the same moment the spec resets `unclearStreak` ("A clear staff turn sets `unclearStreak = 0`", 4.3 notes). AC-27 and SIM-4 only need it shown during unclear turns.

### Q-6 Unclear staff turns in the caption list

Question: Are unclear staff turns shown as staff bubbles, styled differently? Does "Yeh nahi bola" apply to them?

Answer:
- Display (PM-11): an unclear turn with text (rule 2 short, rule 3 low confidence) stays in the caption list as a normal staff bubble. It shows the final heard text and has no special style. An empty-transcript turn (rule 1) never produced a result, so it never had a bubble and none is added. The guest's unclear line appears as a normal guest bubble.
- "Yeh nahi bola" on an unclear turn: not answered. Returned to the main session (section 1).

Basis (display): PM decision. AC-16 already puts interim text in a staff bubble that the final text replaces at turn end. Keeping that bubble, and adding no new style, is the smallest change. Unclear turns are kept in the attempt (4.5).

### Q-7 Replay buttons on S7 versus the mic

Question: Does a replay tap cancel the coach, stop the recogniser, and restart the 30 second listening window?

Answer (PM-12): Tapping `result.replayFeedback` or any `result.replay` in `speaking`, `listening` or `idle`:
1. cancels any speech that is playing. The interrupted feedback is not resumed.
2. stops the recogniser if it is running.
3. speaks the text in the coach voice (state `speaking`, `mic.off`).
4. when that speech ends, waits 300 ms, then starts the recogniser and a new 30 s window for "phir se" or "agla" (state `listening`). After 30 s it goes to `idle` as in D-40.

Basis:
- Steps 2 and 4 (stop before speech, start 300 ms after): spec D-17 ("The recogniser is stopped before any app speech starts and restarted 300 ms after the speech ends").
- Cancel and the new 30 s window: PM decision. Cancel reuses "tap skips speech" (3.3 S5) and TAP_GUEST_BUBBLE "cancel speech" (4.3). The new window reuses D-40, which listens for 30 s after the feedback ends.

### Q-8 "Agla" for an owner situation with fewer than 3 personas

Question: What does "Agla" do when the situation has fewer than 3 personas?

Answer: It opens S5 for the next persona in the situation's own list, sorted easy, medium, hard, wrapping from the last back to the first. Difficulties the situation does not have are skipped. With one persona, "Agla" opens S5 for that same persona, so it works like "Phir se". The seed situation is unaffected (AC-36).

Basis: Spec D-13 (next persona of the same situation in the order Easy, Medium, Hard, then back to Easy), 2.5 ("Persona sort order everywhere: easy, medium, hard"), D-20 and 4.13 step 7 (an owner may keep one persona).

### Q-9 Where `voice.noHindi` is shown when the first fallback is on S5, S7 or O2

Question: Where is the no-Hindi-voice notice shown when the first fallback speech happens outside S6?

Answer:
- It fires once per session, at the first fallback speech, on whichever voice screen that happens: S5 briefing, S6 guest, S7 coach or O2 owner prompt. It is not repeated later in the session.
- PM-13: it is shown with the existing `Banner` component on that screen. On S6 it uses the banner area. On S5, S7 and O2 it goes at the top of the content under "Peeche", where S7 already places `error.save`. It stays until that screen or phase is left.

Basis:
- When it fires: spec 4.2 ("the `voice.noHindi` notice and `no_hindi_voice` log fire once per session") and AC-41. If it were shown only on S6, a first fallback on S5 would use up the "once" and the notice would never appear, which fails AC-41.
- Placement on S5, S7 and O2: PM decision, reusing `Banner` (spec 2.3, 3.1 colours). No new copy.

### Q-10 Header title text

Question: Is the header title the fixed text "Abhyaas", or `app.name` in the UI language?

Answer: `app.name` in the UI language: "Abhyaas" in Hinglish and English, "अभ्यास" in Hindi.

Basis: Spec 3.1 says "UI copy comes only from lib/copy.ts", and spec 3.5 gives `app.name` per language. D-5 lists the only texts that stay English in all languages (the three badges and the language names), and the header is not one of them. Spec 3.1 quotes other localised keys by their Hinglish text in the same way ("Peeche", "Mic chalu"). AC-1 still passes because the default language is Hinglish.

### Q-11 Caption list scrolling on S6

Question: Should the caption list auto-scroll to the newest bubble, even if the user has scrolled up?

Answer (PM-14): Yes, always. The list scrolls to the newest bubble when a bubble is added and when the newest bubble's text changes (interim updates), even if the user has scrolled up. The user can still scroll up between updates.

Basis: PM decision, the simplest option because it needs no tracking of the scroll position. It keeps two spec controls in view: the bubble being spoken, which is tappable to cut in (3.3 S6), and the latest staff bubble's `call.undo` link (D-16).

### Q-12 O2 `owner.speakAgain` ("Badlaav boliye")

Question: What does tapping `owner.speakAgain` do in the confirm phase?

Answer (PM-15):
- While the read-back, the changes-only read-back or `owner.unclear` is being spoken, the tap cancels the speech and starts the recogniser at once (state `listening`).
- The next turn is handled by 4.13 step 5 as usual: a yes command of 3 words or fewer saves, and anything else is a correction.
- While the state is already `listening`, the button does nothing and is shown disabled, using the existing disabled style.

Basis: PM decision. It reuses "tap skips speech" (3.3 S5) and TAP_GUEST_BUBBLE "cancel speech ... start recogniser at once" (4.3). Option (b) "open the mic after the listening window has ended" does not apply: the spec gives O2 no listening window. D-19 only ends each turn after 2 s, and the D-40 windows are for S5 and S7 only.

---

## 4. Final user decisions (28 November 2026)

These come from the user and take precedence over spec.md and over any earlier text in this file or in design.md and architecture.md.

- Q-A1 (Node version): option (b). Docker and Vercel use Node 24, not Node 20. This amends spec 2.1, 2.2, 2.11 and the README text in section 8 (every place that says Node 20 or node:20 now says Node 24 or node:24). The T1 and T20 checks still apply: if the latest Next.js or Vercel does not support Node 24, stop and report.
- Q-A2 (Vercel blob stores): separate stores for preview and production. Each environment has its own blob store and its own `BLOB_READ_WRITE_TOKEN`.
- U-1: when GET /api/config fails, owner home (O1) and the persona picker (S4) show `common.retry` ("Try again."). Tapping it calls GET /api/config again.
- U-2: no server-side block. A persona opened from a /practice URL while the LLM is off is allowed to proceed.
- U-3: accepted as is. An owner situation left with no personas after "Haan" stays on O1 with 0 guests.
- Approved without change: PM-1 to PM-15, AD-1 to AD-12, AA-5 and IR-1 to IR-12.
- U-1 (details, decided by the user): when GET /api/config fails on O1 and S4, the retry shows as the N4 overlay with `error.load` and `common.retry`; the overlay is placed at the top of the screen content. While the config is unknown, the situation and persona lists stay visible, owner persona cards show `KeyNotSetBadge` and are disabled, and `owner.new` is disabled with `KeyNotSetBadge`. Tapping `common.retry` calls GET /api/config again.
- U-1 (final, supersedes the U-1 details bullet above, decided by the user): when GET /api/config fails on O1 and S4, a Banner (existing component) at the top of the screen content shows `error.load` and a `common.retry` button. It is not the N4 overlay. Only `error.load` and `common.retry` show: no `result.home` and no extra "Peeche" (the screen's own "Peeche" stays as it is). The situation and persona lists stay visible; owner persona cards show `KeyNotSetBadge` and are disabled; `owner.new` is disabled with `KeyNotSetBadge`. Tapping `common.retry` calls GET /api/config again. Other load failures still use N4 as already decided.

---

## 5. PM decisions made overnight

Made on 28 November 2026 while the user was away, under the user's delegation of small product decisions. They fill three gaps left by user decision U-1 (section 4) on O1 and S4. spec.md, design.md and architecture.md are not edited. For these three points this section adds to design.md. No new copy keys, features, screens, states, endpoints or log events are added. PM-16 and PM-17 are proposals until the user confirms them (as AS-C6).

### 5.1 Assumptions

- AS-C7: AS-C1, AS-C2 and AS-C4 apply unchanged. Sources read: design.md sections 0 to 1.2, S2, S4, N4 and O1; spec.md 2.9 (endpoints) and 3.3 (S2, S4, N4, O1); section 4 of this file.
- AS-C8: The final U-1 bullet in section 4 covers only a failed GET /api/config. It says nothing about the time while the request is still running, so that time is an open gap. The superseded U-1 details bullet ("while the config is unknown") is not used.
- AS-C9: The S4 lists and the O1 list come from GET /api/situations (spec 2.9), a separate request from GET /api/config. U-1 keeps them visible when the config fails. Their own loading and error states (PM-7, Q-3) are not changed here.
- AS-C10: Seed persona cards do not depend on the LLM. Spec 3.3 S4 disables only cards of owner situations when the LLM is inactive.

### 5.2 Answers

#### G-1 O1 and S4 while GET /api/config is still loading (not failed)

Answer (PM-16):
- The lists follow their own load as before (PM-7). They do not wait for the config.
- S4: until GET /api/config returns, each owner persona card is shown disabled, without `KeyNotSetBadge` and without `situ.needsKey`. Seed persona cards are enabled as usual.
- O1: until GET /api/config returns, `owner.new` is shown disabled, without `KeyNotSetBadge`. `owner.keyNotSetBody` is not shown, because the button cannot be tapped.
- No Banner, no `common.loading` and no N4 is shown for the config request itself.
- When it returns: on success, S4 and O1 follow spec 3.3 (PersonaCard, `owner.new`) and the badge follows D-23. On failure, the U-1 Banner shows (section 4).

Basis: PM decision. It reuses PM-6: nothing that depends on the mode is shown until /api/config returns, because it can be wrong in a keyed setup. "key not set" is such a text. It also reuses the disabled style in design 1.2 ("reduced opacity, not tappable, no hover state"). Because the items are disabled, no tap has to be handled before the LLM state is known (spec 3.3 O1 "Tap `owner.new` with LLM inactive ..."). The lists stay visible as in U-1. Not chosen: (a) `common.loading` in place of all content, because it would hide seed personas that do not need the config, and U-1 keeps the lists visible while the config is unknown; (b) the U-1 look with `KeyNotSetBadge` while loading, because it would show "key not set" in a keyed setup, which PM-6 avoids.

#### G-2 Look of the `common.retry` button in the config-failure Banner

Answer (PM-17): a BigButton (design 1.2: slate-900 background, white text, full width of the Banner content, at least 48 px high), after `error.load` inside the Banner. This is the same pair as the S2 error state: `error.load` and a BigButton `common.retry`.

Basis: PM decision. Every place that shows `common.retry` today uses a BigButton: S2 (design S2 states; spec 3.3 S2) and N4 (design N4 "BigButton `common.retry`"; spec 3.3 N4 "button `common.retry`"). The small action button rule in design 1.2 names four keys (`result.replay`, `result.replayFeedback`, `common.micOn`, `owner.keepOne`) and `common.retry` is not one of them. Keeping one look per key adds no rule. Consequence: the design 1.2 BigButton row "Used on" also gains S4 (config-failure Banner only). O1 is already listed.

#### G-3 design 1.2 Banner row "Used on"

Answer: the row reads "S1, S6, S7; S5 and O2 for `voice.noHindi` only (PM decision PM-13, Q-9); S4 and O1 for the GET /api/config failure only (user decision U-1, section 4)". The look column is unchanged (amber-100 background, amber-900 text).

Basis: user decision U-1 (section 4, final bullet), already designed in the design.md S4 and O1 states. Only the 1.2 table row was not updated. No decision is needed. design.md is read-only, so the change is recorded here.

---

## 6. PM review of assumptions.md

Made on 28 November 2026 while the user was asleep, under the user's delegation (only true blockers go to the user). Reviewed: assumptions.md sections 1 to 3, against spec.md, sections 0 to 5 of this file and architecture.md. spec.md, design.md, architecture.md and assumptions.md are not edited. No features, copy keys, screens, states, endpoints, log events or log field values are added. New PM decisions PM-18 to PM-28 are proposals until the user confirms them (as AS-C6). BUILD uses them.

### 6.1 Assumptions

- AS-C11: AS-C1, AS-C2 and AS-C4 apply unchanged.
- AS-C12: The user's fixed constraints (passed on by the main session) take precedence over spec.md and over earlier text in this file. They are: only the main session pushes, only to `ready-for-live`, never to `main`; the developer may commit locally on the current branch after each task group and never pushes; T20 is code and config only (no Vercel project, store or deployment); no provider keys exist, so keyed mode is built with mocks and marked UNVERIFIABLE; Node 24 replaces Node 20; QA reads the whole spec; the user tests and deploys after QA and review pass.
- AS-C13: Environment facts E-1 to E-6 are as the developer reported them. The PM did not re-check them.
- AS-C14: Network access is not changed (main session).
- AS-C15: In task reports, UNVERIFIABLE means a criterion that cannot be checked in this environment. BLOCKED means a part that is not built because a spec stop rule applies (D-44, AD-12). Neither is reported as PASS.

### 6.2 Blockers B-1 to B-5

B-1 Docker daemon not running. APPROVED (PM-18).
- BUILD may try once to start the installed Docker daemon. It does not edit daemon configuration, install packages or change network settings to do so.
- If the daemon does not start, the plan applies as written: code and tests run on the host with Node 24; the Docker parts of AC-1 to AC-6 and AC-50, and the Docker steps in the T2, T3, T13, T20 and T23 verify lines, are reported UNVERIFIABLE, each next to the host check that was run instead.
- Basis: spec T2, T3, T13, T20 and T23 verify steps; AS-C12 (the user tests after QA); PM decision for the single start attempt. Not a true blocker.

B-2 Wispr docs unreachable. DECIDED (PM-19). Item for the user at 6 am.
- No Wispr endpoint, authentication, request or response format, language code or model is written from memory, search results or another provider's format (D-44, T17, 2.6 Wispr bullet).
- Correction to the plan: no new `provider_fallback` reason such as "provider not implemented". Spec 2.10 fixes the reasons to `timeout`, `http_status`, `invalid_json` and `guard`.
- Interim build (the main session allows the build to continue with the Wispr config and fallback):
  - Config resolution for `wispr` exactly per 2.7 (built in T2): STT_PROVIDER=wispr with WISPR_API_KEY set gives `stt.provider` "wispr" with `active` true. TTS_PROVIDER does not accept "wispr".
  - `src/lib/server/providers/stt/wispr.ts` (a T17 file) implements `SttProvider` with `name: "wispr"`. Its `transcribe` rejects at once and makes no network request. A code comment states that the official Wispr docs could not be reached at build time and that the adapter must be written from them (D-44).
  - POST /api/stt handles that rejection like any other adapter failure: 502 `provider_failed`, and `provider_fallback` with kind `stt`, provider `wispr` and reason `http_status` (the 502 the route returns; no new reason value). The client keeps the browser transcript (D-27; spec 6 row "Provider failure or timeout (STT, including Wispr)").
  - The T17 task report records OQ-4 as "official Wispr docs not reached".
- Reporting: the AC-53 config part and "TTS_PROVIDER does not accept wispr" are verifiable. The AC-53 invalid-key part and docs-citation part are BLOCKED, not PASS, even though a `provider_fallback` line with provider `wispr` appears.
- Best way to unblock without a network change: the user saves the official Wispr docs pages for server-side REST speech-to-text (endpoint, authentication, request and response format, language codes, model) as text or PDF files, together with their URLs, outside the repo, and gives the path to the main session. The developer then replaces the stand-in in `wispr.ts` only, cites the page URLs in a code comment, records OQ-4 from the docs and re-runs the AC-53 checks. Allowing api-docs.wisprflow.ai on the network is the user's choice only and is not assumed.
- Basis: D-44, T17, 2.6, 2.7, 2.10, spec 6, AC-53; PM decision for the stand-in and the log reason. True blocker for the real Wispr adapter only.

B-3 Vercel docs unreachable. APPROVED with limits (PM-20).
- The README and TypeScript type definitions shipped inside the pinned `@vercel/blob` package (published by Vercel, from the npm registry) count as Vercel docs for the SDK options, access modes, token variable name and read-after-write (AD-12). The adapter code comment and the T20 report cite the package name, exact version and file.
- If they show no documented way for `read()` to return the latest completed `write()`, T20 stops the `vercel-blob` adapter and reports, per AD-12. That is a true blocker for that adapter only. The rest of the build continues.
- The package cannot show these, so they are reported UNVERIFIABLE for the user: the function duration limit of the plan (`maxDuration = 35` is still exported, D-43), Vercel support for Node 24 (arch 10.3 item 4), the request body size limit for POST /api/stt (arch 10.3 item 6) and preview login protection (arch 10.3 item 9).
- Basis: spec T20 ("against Vercel docs"), D-43, arch AD-12 and 10.3, AS-C12; PM decision for the package docs as a source.

B-4 Provider docs unreachable. APPROVED.
- The spec 2.8 defaults are used as given. The adapter code comments and task reports say "not checked against provider docs". A rejected default is already covered: the adapter fails, the fallback applies, and the README text from spec 8 stays as is.
- Basis: spec 2.8 (paragraph after the table), AS-5, T16, T17, AS-C12. Not a blocker.

B-5 Playwright browser download blocked. APPROVED with one correction (PM-21).
- Try `npx playwright install chromium` once. If it is blocked, playwright.config.ts uses Playwright's `channel: "chrome"` (the installed Google Chrome, headless).
- Correction: no hard-coded `executablePath` such as `/usr/bin/google-chrome` in a committed file, because the user runs `npm run test:sim` on their own machine, and spec 8 already requires Google Chrome there.
- The text "headless Chromium" in spec 4.15 and the README stays unchanged. Google Chrome is a Chromium browser. The T24 report states which browser ran.
- If neither works, AC-52 is reported UNVERIFIABLE.
- Basis: spec 4.15, D-42, spec 8 ("You need Docker and Google Chrome"); PM decision.

### 6.3 Questions Q-1 to Q-10

- Q-1 Commits. CORRECTED by the user's constraint (AS-C12). The developer commits locally on the current branch (`ready-for-live`, E-1) at the end of each task group G1 to G13. It never pushes, and never commits to or switches to `main`. Each commit message names its tasks and lists any dependency added (spec 2.2). The T1 check "`git log` shows the commit" is met by the G1 commit. The T23 result goes in the G13 commit message (T23 verify). Basis: AS-C12, spec 7 rules, T1, T23.
- Q-2 Task range. APPROVED: T1 to T24, as in assumptions.md section 2, with T20 code and config only and T23 without the push. Basis: spec 7; main session instruction (the whole spec); AS-C12.
- Q-3 O1 ownership. APPROVED (PM-22). T7 builds O1 as specified in spec 3.3 O1, design O1, U-1 (section 4, final bullet), PM-16 and PM-17, except the P2 `owner.dashboard` link. T21 adds that link to `src/app/owner/page.tsx`, and this file is added to T21's file list for that link only. Basis: spec 3.2 (O1 "P0 shell, P1 content"), 3.3 O1, T7 and T21 file lists; PM decision for file ownership.
- Q-4 Client logging before T10. APPROVED (PM-23). `src/lib/client/log.ts` and `src/app/api/log/route.ts` are built at the start of T7, exactly per spec 2.9 (log row), 2.10 and AD-10. T10 uses them and does not rebuild them. Basis: spec 6 rows "Unsupported browser" and "Insecure context", 2.10; PM decision.
- Q-5 Fetch helpers before T12. APPROVED. T7 and T10 call `fetch` directly. T12 creates `src/lib/client/api.ts` per spec 2.3 ("fetch helpers with timeouts") and does not refactor earlier pages. Basis: T12 file list; CLAUDE.md rule 3.
- Q-6 FullScreenNotice ownership. APPROVED (PM-24). T7 builds the component with the N1, N2 and N4 variants. T11 adds N3 and the N4 uses on voice screens. Basis: spec 2.3 (FullScreenNotice row), T7 and T11 file lists, PM-7, PM-9.
- Q-7 README `cd abhyaas`. DECIDED (PM-25): keep the spec 8 text as written, including `cd abhyaas` and the `<live link URL>` placeholder. The only change is Node 20 to Node 24 (section 4, Q-A1). QA treats this line as matching the spec. Reason: T13 allows a README command change only together with spec section 8 in the same commit, and agents do not edit spec.md. Note for the user: cloning the repo named `Abhyas` creates a folder named `Abhyas`, so `cd abhyaas` fails as written (arch N-4). Basis: spec T13, spec 8, arch N-4; PM decision.
- Q-8 Vercel Node version. APPROVED. No `engines` field is added (it is in no task's file list, and T20 lists package.json only for `@vercel/blob`). The T20 report states that the Vercel project must be set to Node 24 and that Vercel support for Node 24 was not checked (UNVERIFIABLE, B-3). Basis: T20 file list, arch 10.3 item 4, section 4 Q-A1.
- Q-9 Node version for local commands. APPROVED. Every `npm` command runs with Node 24 from `/opt/node24/bin`. Basis: section 4 Q-A1, E-2.
- Q-10 Headphones localStorage. APPROVED (PM-26). Reading and writing `abhyaas.headphones` live in `src/app/practice/page.tsx` (T10), with try/catch as for `abhyaas.lang`. Basis: D-17; spec 2.3 (`lang.ts` holds language helpers); PM decision.

### 6.4 Assumptions corrected or clarified

All other assumptions (E-1 to E-6, A-1 to A-30) are approved as written.

- A-7: replaced for BUILD by Q-1 above.
- A-20 (correction, PM-27): T20 leaves the README "Live link" section exactly as in spec 8. No deployment is made, so no step can be found to differ (T20: "only if a step differs"). The T20 verify steps that need a deployment are not run. "Re-run demo setup in Docker and check AC-1 to AC-6" is still run, subject to B-1. Basis: T20, AS-C12; PM decision.
- A-28 (clarification, PM-28): the `server-only` mock in vitest.config.ts is added in the first task that has a test importing a `src/lib/server/` file, and that file is added to that task's file list for this mock only. If `npm run build` cannot resolve `import "server-only"` without the `server-only` package, adding that package is allowed ("unless a task needs one"): its version is pinned exactly and it is named in the commit message. Basis: spec 2.2, 2.3, AC-51; PM decision for the file.

### 6.5 Items for the user at 6 am

1. Wispr (B-2, PM-19): the real Wispr adapter is not built. The AC-53 invalid-key part and docs-citation part are BLOCKED. To unblock without a network change, save the official Wispr REST speech-to-text docs pages, with their URLs, outside the repo and give the path. Please also confirm the stand-in (502 `provider_failed`, reason `http_status`).
2. README (Q-7, PM-25): `cd abhyaas` is kept as in spec 8, but it fails after cloning a repo named `Abhyas`. Decide whether spec 8 and README.md should change together.
3. Vercel (B-3, Q-8, A-20): AC-48 is UNVERIFIABLE. Before you deploy: set the project to Node 24, and check that the plan allows `maxDuration = 35`, that POST /api/stt fits the request body limit, and whether previews are behind login protection. If the `@vercel/blob` package docs show no read-after-write method, the `vercel-blob` adapter is stopped (AD-12) and needs your decision.
4. Docker (B-1): if the daemon could not be started, every Docker check is UNVERIFIABLE. Run `docker compose up --build` yourself.
5. Keyed mode (A-21, B-4): built and tested with mocks only. Default model and speaker names are not checked against provider docs.
6. Real voice (A-22): calls by voice in desktop Chrome and on Android need you.
7. Confirm or change PM-18 to PM-28.

---

## 7. PM review of build questions G1 to G5

Made on 28 November 2026 while the user was asleep, under the user's delegation (only true blockers go to the user). Reviewed: build-notes.md sections G1 to G5, against spec.md and sections 0 to 6 of this file. spec.md, design.md, architecture.md, assumptions.md, build-notes.md and the code are not edited. No features, copy keys, screens, states, endpoints, log events or log field values are added. New PM decisions PM-29 to PM-39 are proposals until the user confirms them (as AS-C6). BUILD uses them. Each item is APPROVED, CORRECTED or TRUE BLOCKER. No item is a true blocker.

### 7.1 Assumptions

- AS-C16: AS-C1, AS-C2, AS-C4 and AS-C12 apply unchanged.
- AS-C17: Sources read: build-notes.md G1 to G5; sections 0 to 6 of this file; spec.md 1.7, 1.10, 2.3 to 2.5, 2.9, 2.10, 3.1 to 3.3, 3.5 (seed briefing, WhatsApp summary), 4.1 to 4.7, 4.10 to 4.12, 4.15, 5.1, 5.4, 6 and the section 7 task file lists; architecture.md AD-10. `src/lib/call/callMachine.ts` and `src/lib/voice/recognizer.ts` were read only, to check G5-Q1 and G5-Q6.
- AS-C18: What build-notes.md says was built is accurate. The PM ran no code or tests.
- AS-C19: "Owner persona" means a persona with `script: null` (2.5, 5.4). Every seed persona has a script.
- AS-C20: U-2 (section 4) stands: an owner persona can run from a /practice URL while the LLM is inactive. So G5-Q6 needs a rule for both LLM active and LLM inactive.
- AS-C21: Only the listed items are reviewed (G1-Q1, G1-Q2, G2-A1 to A3, G3-Q1, G3-Q2, G4-Q1 to Q5, G5-Q1 to Q14). G3-A4 is covered only because G5-Q6 depends on it.
- AS-C22: APPROVED means the build stays as it is. CORRECTED means the described change is made in files of the task that owns them, with a test written and run first, then re-run after the change.

### 7.2 Priority items

G5-Q6 Owner personas (no script) in a call. DECIDED (PM-29).

Scope: every persona with `script: null`, with the LLM active or inactive (AS-C20).

1. Opening: `persona.opening`, as built (2.5). No change.
2. The "owner line" in this section is the D-35 text in the persona's language:
   - Hinglish: roman "Achha, aur bataiye.", deva "अच्छा, और बताइए।"
   - Hindi: roman "Achha, aur bataiye.", deva "अच्छा, और बताइए।"
   - English: roman "Okay, please go on.", deva null
   - Language: `persona.language`, but English when `persona.englishOnly` is true.
   - It is a guest line like the 4.7 scripts, not UI copy, so it is not a copy key.
3. Guest reply after a clear staff turn:
   - LLM active: POST /api/guest/reply as for seed personas (4.3 last note, 5.1). The reply is passed as `reply` on REPLY_READY, as built. Approved.
   - Request fails, times out or hits the D-34 guard, or the LLM is inactive (then no request is made, because useCall calls keyed routes only when active, 2.4): the owner line, kind `fallback`, replySource `fallback`, ends false. Engine state does not change (D-35 "does not advance the pushback count"). It is still pushed to `engineHistory`, as on every REPLY_READY, so "Yeh nahi bola" stays in step (4.3, AC-30).
4. Silence nudge at 8 s: the owner line, kind `nudge`, replySource `fallback`. All other 4.3 effects as built (stop recogniser, `nudged = true`, `silence_nudge`, pause at 20 s). The LLM is not asked: 4.6 (last paragraph) says the call machine speaks the nudge and unclear lines directly, and 2.9 and 5.1 define no LLM request for them.
5. Unclear turn: the owner line, kind `unclear`, replySource `fallback`. All other 4.3 unclear entry effects as built (banner `call.bannerUnclear`, `unclearStreak`, push-to-talk switch, `unclear_turn`, silence reset). Nothing goes to the LLM (4.5 "never passed to the engine"; 5.1 "excluding unclear turns").
6. Hard owner persona (interruptAfterSec 20, 5.4): the turn ends `interrupted` as in 4.3 and is scored. With the LLM, the request says `interrupted: true` and the LLM writes its own cut-in (5.1 user message and schema). When the owner line is used instead (rule 3), no prefix is added, because the prefix is the Script field `interrupt` (2.5, 4.6 step 7) and owner personas have none. The D-45 note still shows.
7. Ending: the owner line never ends the call. An owner persona call ends after an LLM `accept` line (endReason `guest_closed`) or `unhappy_close` line (`guest_unhappy`) is spoken (5.1; endReason names as in 4.6 steps 4 and 6), or on the end command, End or 4:00 (AC-23 b to d). With the LLM inactive, only the last three apply.
8. Engine: `nextGuestReply` is unchanged and still throws on `script: null` (G3-A4 approved). The call machine never calls it, or `scriptLine`, for an owner persona.

Where and when: `src/lib/call/callMachine.ts` and `tests/callMachine.test.ts` (both T9 files), as a G5 follow-up before T10 is verified. First add unit tests that show the throw for an owner persona (keyless REPLY_READY, the 8 s nudge, an unclear turn). Then make the change and re-run them. They check the owner line in the persona's language, the kind and replySource above, that the engine state is unchanged and that the call continues.

Basis: D-35 is the only spec rule for the lines owner personas lack ("Keyless fallback for owner-created situations (they have no script)"); 4.3, 4.5, 4.6, 5.1; D-6 (Devanagari twin for Hinglish, none for English); D-3 (a keyless guest speaks its own language); 4.2 (englishOnly uses the en-GB voice); 2.5 Turn kind `fallback`; AC-44. PM decision: the owner line for the nudge and unclear lines (D-35 names replies only), the Hinglish deva taken from the D-35 Hindi entry (same Roman text), englishOnly first, replySource `fallback`, no prefix on the owner line. Not chosen: an LLM request for the nudge or unclear line (a request type that is not in 2.9 or 5.1); skipping the nudge or unclear line (changes the 4.3 transitions). Known limit: "Okay, please go on." as an unclear line does not ask the staff to repeat; only the banner does. A better line needs new text in the spec (7.7 item 1).

G5-Q5 Tap on the guest bubble (or, with headphones on, a speech result) during the closing line. APPROVED as built.
- The closing line is cut like any guest line: turn status `cut`, state `listening`, the pending close is dropped, and the call goes on.
- Keyless result: the engine state is already at the close, so the next clear staff turn gets the same closing line again (4.6 step 4 or 6; step 2 escalation first if a banned phrase is said). The call ends when that line finishes. With the LLM, the next reply is the LLM's.
- Basis: 4.3 (the TAP_GUEST_BUBBLE row and the H-on STT_RESULT row have no guard); 3.3 S6 (guest bubble "tappable while speaking (cuts the guest)", no exception); spec 6 Barge-in row; AC-25. AC-23 (a) ends the call "after the guest's acceptance or unhappy closing line finishes"; a cut line has not finished, so D-8 and AC-23 still hold. Not chosen: an uncuttable closing line, or ending the call on the cut, because each needs a change to 4.3 (7.7 item 2).

### 7.3 G1 and G2

- G1-Q1 APPROVED. T3 logs `server_start` from `src/instrumentation.ts`, which is already in T3's file list. `config_invalid_value` now fires at start (G2-A3). Basis: 2.10, D-26 (instrumentation.ts runs at server start), T3 file list.
- G1-Q2 APPROVED. `llm.model` is the LLM_MODEL value only when the LLM is active, else null. Basis: 2.9 (example `"provider": "none"` with `"model": null`; an inactive provider reports its fallback), D-22, D-23.
- G2-A1 APPROVED (PM-30). The rejecting stand-in stays until T20 replaces it. If T20 stops the adapter under AD-12 (PM-20), the stand-in stays and the T20 report says so. Basis: D-43 ("the token is missing or the blob cannot be read or written": `"db":"error"` and `storage_error`), AC-51; PM decision for the stand-in.
- G2-A2 APPROVED. Basis: 2.9 ("personas without `script`"). GET /api/situations/:id keeps `script`, which is null for owner personas (2.9 "including scripts", 5.4).
- G2-A3 APPROVED, as G1-Q1.

### 7.4 G3

- G3-Q1 APPROVED (PM-31). Optional fifth argument `opts: { interrupted?: boolean }`; the four-argument call works as in 2.4; the prefix is applied to roman and deva. All seed lines have deva (4.7), so the null case does not occur for seed personas, and owner personas never reach the engine (PM-29). Basis: 4.6 step 7, 2.4; PM decision for the signature.
- G3-Q2 APPROVED (PM-32). Optional fourth argument `opts: { noCountedTurns?: boolean }`; template C takes precedence. T12 passes `countedTurns(turns).length === 0` in POST /api/attempts and in the client-side scoring fallback, so both give the same feedback. Basis: 4.12 ("If there are no counted staff turns: template C"), 4.11, D-33 ("the same shared module"), 2.4; PM decision for the signature.

### 7.5 G4

- G4-Q1 APPROVED (PM-33). No header component (none in 2.3 or the T7 file list); each page renders the header inline. `useConfig()` and `ClientConfig` stay in `ModeBadge.tsx`; T12 does not move them (6.3 Q-5). Basis: 3.1 (header), 2.3, T7 file list, CLAUDE.md rule 3; PM decision for where the hook lives.
- G4-Q2 APPROVED. S4 uses the validated `lang` query value for its copy. The same rule applies to /practice (S5 to S7), which also gets `lang` from the query. Basis: D-3 (the staff's chosen language controls briefings, coach feedback and UI copy), D-39 (practice state is in the URL), PM-9.
- G4-Q3 APPROVED. An unknown event name is accepted and logged at `info`. Only malformed shapes and more than 50 events get 400. Basis: 2.9 (`event: string`), 2.10, AD-10.
- G4-Q4 APPROVED (PM-34). `unsupported_browser` and `insecure_context` are logged each time N1 or N2 is shown. The S1 banner alone logs nothing. Basis: spec 6 rows "Unsupported browser" and "Insecure context", 2.10; PM decision for when they are logged.
- G4-Q5 CORRECTED (PM-35).
  - Approved: copy.ts holds the copy table and the spoken table, and the seed briefing stays as `situation.briefing` data in seed.ts (2.5; 3.5 "Seed briefing (situation.briefing ...)").
  - Correction: T22 adds no copy key. The three WhatsApp summary templates from 3.5 are written verbatim in `src/components/Scorecard.tsx`, T22's only listed file.
  - Basis: 3.5 gives the summary as templates, not keys, like the 4.12 feedback templates that live in `feedback/templates.ts` (2.3); T22 file list; AS-C2 (no new copy keys); PM decision for the file.

### 7.6 G5 (other questions)

- G5-Q1 APPROVED with one check (PM-36). Storing the recogniser-built `text` and `confidence` in `currentTurn` meets 4.1. Check (suspected by the PM from reading recognizer.ts, not reproduced): `start()` clears the earlier finals. In push-to-talk, a PTT_DOWN within 1200 ms of PTT_UP continues the same turn, because the turn-end timer is cleared. The new `start()` would then drop the first press's text, against 4.1 ("all final results of the turn"). The developer first reproduces this with a test (rule 5). Only if the test fails, the developer fixes it in the T8 or T10 file that owns the behaviour and re-runs the test. Basis: 4.1, 4.3 PTT rows; PM decision for the field shape.
- G5-Q2 APPROVED (PM-37). "Once per session" means once per page load (module flag). A full reload can show the notice again. No storage key is added. Basis: 4.2, AC-41, PM-13.
- G5-Q3 APPROVED. Basis: spec 6 row "Mic denied" (`mic_denied` with error code), 2.10, 4.1.
- G5-Q4 CORRECTED (PM-38).
  - A recogniser error code not named in 4.1 (for example `language-not-supported` or `bad-grammar`) is logged as `recognizer_error` with its code and is a fatal recogniser error: state `error`, N4 with `error.generic`, `common.retry` and `result.home`.
  - Reason: 4.1 names only `no-speech` and `aborted` as ignored. An ignored error in `listening` restarts the recogniser at once (4.1 auto restart), and this can repeat with no end.
  - Changed files: `src/lib/voice/recognizer.ts` (T8) and the machine's error kind in `src/lib/call/callMachine.ts` (T9), each with a unit test written first.
  - Basis: 4.1, 4.3 ("fatal recogniser error": `error`, "show N3 or N4"), 3.3 N4 (`error.generic`); PM decision for the message.
- G5-Q5: see 7.2.
- G5-Q6: see 7.2.
- G5-Q7 APPROVED. Only finalised turns are saved. TAP_END and CALL_TIMER have no "finalise turn" effect. Basis: 4.3 rows, AC-37 (the attempt holds its non-deleted turns).
- G5-Q8 APPROVED. Basis: D-14 ("It resets when a staff turn ends (clear or unclear)"); 4.3 notes (a clear turn resets `silentListenMs` and `nudged`); 4.3 TAP_RESUME resets both.
- G5-Q9 APPROVED. Basis: 4.3 notes ("no speech result yet in the current turn"), the more specific rule; D-2 also measures from the first speech result.
- G5-Q10 APPROVED. Basis: 3.3 S6 (unclear: "status `call.unclear`; then the guest speaks its unclear line"), 3.4, 3.1 (`data-voice-state`).
- G5-Q11 APPROVED. Basis: 4.3 PTT_DOWN and PTT_UP rows; 3.3 S6 ("mic is on only while held"); 4.5 rule 1 (empty turn); 4.3 notes (silence counts while the button is not held).
- G5-Q12 APPROVED. Basis: D-17 and AC-24 (the 300 ms guard applies with headphones off); 4.3 H-on STT_RESULT row; AC-26; 3.3 S6 speaking ("Mic chalu" if headphones on); spec 6 Echo row ("headphones off").
- G5-Q13 APPROVED. Basis: 4.3 (`guest_audio_start` is an effect of REPLY_READY only, which also gives the closing lines); 2.10 fields; AC-18 and the 4.15 common checks (each reply against its `turn_end`); 2.5 (`interruptAfterSec` 20 for hard, the 20,000 ms of 4.3).
- G5-Q14 APPROVED (PM-39).
  - The `Line` argument is needed for the 4.2 text choice, and `onStart` is needed for SPEECH_STARTED and `guest_audio_start`.
  - Resolving on cancel follows PM-12 and 4.2 (`cancel()` stops the queue).
  - Treating "no voices within 2 s" as "no hi voice" follows the 2 s wait in 4.2.
  - The coach avoids the last guest voice used on the page. On S7 that is the guest of the call that just ended, which is the "current guest" in 4.2.
  - Basis: 2.4 synth row, 4.2, PM-12; PM decision for the signature.

### 7.7 Items for the user at 6 am

1. Owner personas in a call (G5-Q6, PM-29): their silence nudge and unclear line, and their reply when the LLM fails or is off, are the D-35 line ("Achha, aur bataiye." / "Okay, please go on."). As an unclear line it does not ask the staff to repeat (only the banner does). A Hard owner persona gets no "Ek minute" prefix on that line. Better lines need new text in the spec.
2. Closing line can be cut (G5-Q5): tapping the guest bubble during the acceptance or unhappy closing line keeps the call going, and the guest says the closing line again after the next staff turn. Say if you want it uncuttable, or the call to end on the cut (either changes spec 4.3).
3. Unknown mic errors (G5-Q4, PM-38): now shown as the error screen with retry instead of being ignored.
4. Push-to-talk text (G5-Q1, PM-36): a suspected loss of the first part of a turn when the button is pressed twice within 1.2 s. The developer reproduces it before any fix.
5. Confirm or change PM-29 to PM-39.

---

## 8. PM review of build questions G6 to G12

Made on 29 November 2026 while the user was asleep, under the user's delegation (only true blockers go to the user). Reviewed: the "Questions" items of build-notes.md sections G6, G7, G8, G9, G10 and G12, against spec.md, design.md, architecture.md, assumptions.md and sections 0 to 7 of this file. spec.md, design.md, architecture.md, assumptions.md, build-notes.md and the code are not edited. No features, copy keys, screens, states, endpoints, log events or log field values are added. New PM decisions PM-40 to PM-57 are proposals until the user confirms them (as AS-C6). BUILD uses them. Each item is APPROVED, CORRECTED or ESCALATE. No item is escalated.

### 8.1 Assumptions

- AS-C23: AS-C1, AS-C2, AS-C4, AS-C12 and AS-C22 apply unchanged. Sections 4 to 7 of this file take precedence over spec.md where they differ.
- AS-C24: Sources read: build-notes.md in full; this file in full; spec.md 1.7, 2.5, 2.6 to 2.10, 3.3, 3.5 (WhatsApp summary), 4.1 to 4.6, 4.8, 4.10, 4.12, 4.13, 4.15, 5.1 to 5.4, 6 and 7; architecture.md AD-4, AD-5, AD-7, IR-8 and the timeout lines; design.md S7; assumptions.md A-20. `src/lib/call/callMachine.ts` (REPLY_READY), `src/lib/call/useCall.ts` (counters), `src/app/owner/new/page.tsx` (timeouts) and `playwright.config.ts` (webServer) were read only, to check G8-Q3, G10-Q9 and G7-Q5.
- AS-C25: What build-notes.md says was built is accurate. The PM ran no code or tests.
- AS-C26: Only the "Questions" items are reviewed: G6-Q1 to Q3, G7-Q1 to Q6, G8-Q1 to Q6, G9-Q1 to Q5, G10-Q1 to Q9, G12-Q1 to Q4. "Assumed" lines and notes are not reviewed, except where a question depends on them.
- AS-C27: Next.js does not let a `.env` file override a variable that is already set in the process environment. This is general Next.js behaviour, not checked against the docs in this environment (B-4 style); PM-44 depends on it and its test checks it.

### 8.2 G6

- G6-Q1 APPROVED (PM-40). On S6, `mic.retry` (N3) and `common.retry` (N4) re-run the voice checks and, if they pass, start a new call for the same persona with a fresh machine and the guest opening. Nothing is saved for the failed call. On S5 and S7, retry re-checks and listens again. Basis: 3.3 N3 ("re-checks permission and resumes the screen"), N4 (`common.retry`); 4.3 (`error` has no exit, and its effect "stop everything" has no save); PM decision for "resume" on S6.
- G6-Q2 APPROVED (PM-41). `call.pttNotice` shows from the switch to push-to-talk until the call ends, and is not shown again in that call. Basis: 3.3 S6 ("banner `call.pttNotice` once"), spec 6 Noise row; push-to-talk stays on for the rest of the call (D-15); PM decision for the lifetime.
- G6-Q3 APPROVED. Not a change request. In T24 the unclear step may wait on `call.bannerUnclear` and the guest bubble, because `unclear` lasts only until the unclear line starts (G5-Q10, approved). Each `say` still waits on `data-voice-state` (`listening`). Basis: 4.15 (tests wait on `data-voice-state` before each `say`), 3.3 S6 unclear.

### 8.3 G7

- G7-Q1 APPROVED (PM-42). The one `simSetRole()` call in `synth.ts` (sim builds only) is needed so `__abhyaasSim.spoken` holds `{ role, text }`. It counts as "feed selection" for the T24 file list. Basis: 4.15 synthesis bullet, T24 file list, D-42 (sim code only with NEXT_PUBLIC_SIM_SPEECH=1).
- G7-Q2 APPROVED (PM-42). `__abhyaasSim.overlaps` is a test-only observable for the common check "the recogniser was not running while any guest or app utterance was being spoken". It exists only in sim builds and is not used by the app. Basis: 4.15 common checks, D-42; PM decision for the field.
- G7-Q3 APPROVED. Every 4.15 check uses call events (`turn_end`, `guest_audio_start` and later), which are all logged after the /practice chunk loads. Basis: 4.15 common checks, 2.10.
- G7-Q4 APPROVED (PM-43). Exact window: the pause comes when `silentListenMs` reaches 20,000 ms. The counter runs only in `listening` and is not reset by the nudge (D-14, 4.3 notes), so the paused overlay shows 20 s of listening time after the recogniser restarts following the interrupt reply, plus the time the nudge was spoken and its 300 ms guard. The check "at least 20 s after the silence began, nudge at 7 to 10 s" is enough. No upper bound is required. Basis: 4.3, 4.4 (pause, same counter), D-14, D-17.
- G7-Q5 CORRECTED (PM-44). `npm run test:sim` always runs demo mode with file storage, whatever a local `.env` holds. In `playwright.config.ts` (T24), `webServer.env` also sets `STT_PROVIDER=browser`, `TTS_PROVIDER=browser`, `LLM_PROVIDER=none` and `STORAGE=file`, next to `NEXT_PUBLIC_SIM_SPEECH=1`. Reason: the 4.15 expected results are scripted keyless results, and with `STORAGE=vercel-blob` in `.env` the sim calls would write to the live blob store. Check first (rule 5): with a scratch `.env` holding `LLM_PROVIDER=openai`, `LLM_MODEL=x` and `OPENAI_API_KEY=x`, start the sim server and show that GET /api/config reports `"mode":"keyed"`; after the change it reports `"mode":"demo"`; then re-run `npm run test:sim`. The scratch `.env` is deleted and never committed. Basis: 4.15 (expected results), T23 ("no .env", `npm run test:sim` passes), D-42, D-43; PM decision.
- G7-Q6 APPROVED. Results go to the OS temp folder, so `.gitignore` (not in the T24 list) is not changed. Basis: T24 file list, CLAUDE.md rule 3.

### 8.4 G8

- G8-Q1 APPROVED. (a) The 3 prop lines in `src/app/practice/page.tsx` that pass `lang` and `config.features.llmGuest` to `useCall` are added to T15's file list for those lines only. (b) Relative imports are fine. vitest.config.ts later got an `@` alias in G12; existing imports are not changed (CLAUDE.md rule 3). Basis: 2.9 (POST /api/guest/reply needs `lang`), 2.4 (keyed routes only when active).
- G8-Q2 APPROVED. A keyed guest turn is saved with `kind: "llm"` and `replySource: "llm"`. The LLM's own kind is not stored on the turn. Basis: 2.5 Turn (`kind` has `llm`; no field for the LLM kind).
- G8-Q3 CORRECTED (PM-45). The engine state, not a side map in `useCall`, holds the LLM counters.
  - `src/lib/call/callMachine.ts` (T9): REPLY_READY with `reply` also carries the LLM reply kind. Before the reply is spoken, the machine pushes the current engine state to `engineHistory` (as now) and sets the new engine state to the current one plus: `pushbacksDone + 1` for `pushback`, `escalationsUsed + 1` for `escalate`, `insistsUsed + 1` for `insist`, nothing for `accept`, `unhappy_close` or `other`. It also adds `detectActions(staffText)` to `actionsSeen` (no duplicates), as 4.6 step 1 does, so a later scripted fallback sees the actions said in LLM turns.
  - `src/lib/call/useCall.ts` (T15): the POST /api/guest/reply `state` is the three counters of the machine's `engineState`. `llmKinds` and `guestCounters` are removed. Undo then restores the counters by the normal `engineHistory` pop.
  - Test first (rule 5), in `tests/callMachine.test.ts`: a Medium seed call where the first staff turn gets an LLM `pushback`, and the second turn falls back to the script. Today the fallback repeats pushback 1; after the change it gives pushback 2. A second test: undo after an LLM pushback restores `pushbacksDone`. Re-run both after the change.
  - Owner personas are covered by the same change (their prompt and the D-34 guard get the right counts). The D-35 owner line still does not change engine state (PM-29).
  - Basis: 5.1 ("The client increments `pushbacksDone` for `pushback`, `escalationsUsed` for `escalate`, `insistsUsed` for `insist`"); 4.3 notes (on failure "the scripted engine line ... is used"); 4.6 state; D-7 (actions "detected so far in the call"); D-16 and AC-30 (undo restores the engine state); D-34. PM decision: updating `actionsSeen` on LLM turns (5.1 names only the three counters; D-7 needs it for the fallback). `callMachine.ts` and its test are added to T15's file list for this change only.
- G8-Q4 APPROVED. `interrupted` is an optional boolean in the POST /api/guest/reply body, default false. Adding a field does not rename any field (IR-8). Basis: 5.1 user message ("Was the last staff turn cut off ..."), PM-29 item 6.
- G8-Q5 APPROVED (PM-46). All the 5.2 readings stand as built: an unknown action id or turn id, or a turn id that is not one of the counted staff turns sent, fails validation (keyword scoring, `invalid_json`); `done` with `turn_id` null, or evidence that is not an exact substring, is not done (banned: not a hit); `line` holds the turn text; a trailing ".", "!" or "।" is removed from `well_done` and `biggest_miss` before template A; templates B and C are used as written; an empty LLM slot in template A gives the template feedback; LLM scoring also runs with no counted turns. Basis: 5.2 server checks, 4.11, 4.12 (last paragraph), 2.5 Result, D-33.
- G8-Q6 APPROVED. Any other adapter error (for example a network error) is logged with reason `http_status`. Basis: 2.10 (the four reason values are fixed), PM-19 (same choice for Wispr).

### 8.5 G9

- G9-Q1 APPROVED. (a) `src/lib/call/callMachine.ts`: the optional `stt` on REPLY_READY and `ttsSource` on SPEECH_STARTED are added to T17's and T16's file lists for those fields only. (b) The prop and `setPremiumTts(...)` lines in `src/app/practice/page.tsx` are added for those lines only (as G8-Q1). (c) `getTtsProvider()` in `src/lib/server/config.ts` stays there (T14 and T17 list config.ts; it is the only module that reads keys). Basis: D-27 ("replaces the browser transcript for that turn"), 2.5 Turn `sttSource` and `ttsSource`, 2.6, D-24.
- G9-Q2 APPROVED (PM-47). Each `role:value` entry replaces the default for its role; roles not listed keep the 2.8 default (Sarvam) or use browser speech (ElevenLabs, AD-7). Entries with no ":" or an unknown role are skipped and not logged. Basis: 2.8 rows SARVAM_TTS_SPEAKERS and ELEVENLABS_VOICE_IDS, 2.6 TtsRole, AD-7; PM decision for partial and malformed lists.
- G9-Q3 APPROVED (PM-48). One POST /api/tts per line. hi-IN lines send the Devanagari text when there is one; en-GB and en-IN lines send Roman text with `lang` "en-IN". Roles: `app`, `coach`, and the 2.6 guest role. Basis: 2.9 (`lang` only hi-IN or en-IN), 2.6 role bullet, 4.2 text choice (sentence splitting is for browser speech).
- G9-Q4 APPROVED (PM-49). Premium STT is posted only for a turn that goes to `thinking` (clear or interrupted). Unclear and end-command turns are decided on the browser transcript and are not sent. An empty premium transcript does not replace the browser one. The reply waits for the STT answer (client abort 9 s), then for the reply. Basis: D-27 (the browser recogniser gives turn timing; premium text replaces the browser text "for that turn"), 4.5 (the unclear check and end command run at turn end), 4.4 (8 s server, 9 s client). Known limit in 8.9 item 4.
- G9-Q5 APPROVED. The per-turn MediaRecorder lives in `useCall.ts` (a T17 file), with its own `getUserMedia` stream; if that or MediaRecorder fails, the browser transcript is used. `recognizer.ts` is not changed. Basis: D-27 ("If MediaRecorder cannot start, the browser transcript is used"), T17 file list.

### 8.6 G10

- G10-Q1 APPROVED (PM-50). Changes-only read-back when `previousDraft` and `correction` are set and `changes` is not empty, else the full read-back. The missing Hinglish Devanagari frames come from the Hindi frames: `{labels}। सही है?` and `बदलाव: {changes}। सही है?`. Basis: 4.13 steps 4 and 5, D-6 (every spoken Hinglish string has a Devanagari twin), 2.9 `readBack.tts`; PM decision for the two frames.
- G10-Q2 APPROVED (PM-51). A non-unclear output needs at least one action; actions are trimmed to 6; more than 5 facts or banned phrases fail; action ids and banned ids must be unique; the 3 to 15 keyword count is not checked. Basis: 5 intro (invalid output is `invalid_json`), 5.3 (actions 1 to 6, trim to 6, facts and banned up to 5), AD-4 (the later save would fail on duplicates); PM decision not to fail on keyword counts (a prompt hint, not a schema limit).
- G10-Q3 APPROVED (PM-52). A correction that returns `unclear: true` is handled like empty `changes`: speak `owner.unclear`, keep the previous draft and checklist, listen again. Basis: 4.13 step 5 (empty `changes`), 3.3 O2 unclear state; 5.3 (an unclear output has empty lists, so it must not replace the draft).
- G10-Q4 APPROVED. Commands and names are matched on every recogniser result with no time limit; a name matches as whole normalised tokens. Basis: 4.10 (last paragraph), 4.8, 4.13 step 7. Known limit: names are Roman only, so a name heard in Devanagari does not match; `owner.keepOne` and the difficulty commands still work.
- G10-Q5 CORRECTED in one part (PM-53).
  - Approved: `owner.personasThinking` during POST /api/situations and persona generation; during the PATCH the cards are disabled and the state is `thinking` with no added text.
  - Correction: a confirm or correction turn with only blank text speaks `owner.unclear`, keeps the checklist, and listens again. It does not reopen the mic silently. Change in `src/app/owner/new/page.tsx` (T18). Reproduce first (rule 5) with the fake recogniser used in the G10 browser check: a blank final result in the confirm phase gives no `owner.unclear` today; re-run after the change.
  - Basis: 3.3 O2 unclear state ("extraction returned `unclear: true` or empty transcript: app says `owner.unclear`, back to listening"); 4.13 step 5. `owner.empty` stays for the description step only (4.13 step 2).
- G10-Q6 APPROVED. `maxDuration = 35` on the two Flow 1 routes is added by T20 (G11). Basis: T20 file list ("`maxDuration` only"), A-20, D-43.
- G10-Q7 APPROVED. Basis: D-20, U-1, PM-16, PM-29.
- G10-Q8 APPROVED. The 5.3 and 5.4 schemas are sent with `$defs` and `$ref`. The 5.4 `"$defs": { "T3": "same as 5.3" }` is spec shorthand: the sent schema holds the full 5.3 `T3` object. Whether each provider accepts `$ref` is UNVERIFIABLE (B-4); if one does not, its adapter inlines the definition. Basis: 5.3 last paragraph, 5.4 schema, B-4.
- G10-Q9 CORRECTED (PM-54). The O2 client timeout for POST /api/owner/extract and POST /api/owner/personas is 31,000 ms, not 35,000 ms: change `FLOW1_CLIENT_TIMEOUT_MS` in `src/app/owner/new/page.tsx` (T18) to 31000 and its comment to cite 4.4. Approved: 10 s for POST and PATCH /api/situations (the `api.ts` default; no spec value); O2 opened by URL with the LLM inactive shows `owner.error` (409, AD-5), no client block (as U-2). Basis: 4.4 ("Provider timeout (Flow 1 extraction, personas) 30,000 ms server, 31,000 ms client"), architecture timeout line ("Client aborts are at 9 s and 31 s"). `maxDuration = 35` is the server function limit, not the client wait.

### 8.7 G12

- G12-Q1 APPROVED (PM-55). Templates, `{miss}` selection, `shareUrl` and `ShareButton` stay in `src/components/Scorecard.tsx`. `src/app/practice/page.tsx` is added to T22's file list for the 5 places listed (staff name, prop, `ShareButton` after `result.next`, hidden during `result.scoring`). Basis: design S7 (`result.share` after `result.next`, outside the scorecard), 3.5 (`{staff}`), PM-35.
- G12-Q2 APPROVED (PM-56). `{miss}` uses the 4.12 selection over the saved `result` (first banned hit, else first missed action in situation order, else "koi nahi" / "कोई नहीं" / "none"), in the summary language. With LLM scoring the `result` comes from the LLM, so the shared miss matches the scorecard, but its wording may differ from the coach's LLM `biggest_miss`, which is not stored. Storing it would add a data field (AS-C2). Basis: 3.5 last bullet, 4.12 selection, 2.5 Attempt `feedback` (text and lang only). Item 2 in 8.9.
- G12-Q3 APPROVED (PM-56). With no counted turns the selection runs as written, so the first missed action's miss is shared. "koi nahi" would wrongly say nothing was missed. Basis: 4.12 selection (the miss rules come before the template C rule), 3.5.
- G12-Q4 APPROVED (PM-57). `{difficulty}` is the `difficulty.<level>` label and `{situation}` the situation title, both in the summary language; `{persona}` and `{staff}` are names as stored. Basis: 3.5 ("built in the chosen language"), D-5, 3.5 `difficulty.*` keys.

### 8.8 Corrections for BUILD (summary)

1. PM-44 (G7-Q5): `playwright.config.ts`: `webServer.env` adds `STT_PROVIDER=browser`, `TTS_PROVIDER=browser`, `LLM_PROVIDER=none`, `STORAGE=file`.
2. PM-45 (G8-Q3): `src/lib/call/callMachine.ts`: REPLY_READY with an LLM reply updates the engine state counters by LLM kind and `actionsSeen`; `src/lib/call/useCall.ts`: send `engineState` counters, remove `llmKinds` and `guestCounters`; tests in `tests/callMachine.test.ts` first.
3. PM-53 (G10-Q5): `src/app/owner/new/page.tsx`: a blank confirm or correction turn speaks `owner.unclear`.
4. PM-54 (G10-Q9): `src/app/owner/new/page.tsx`: Flow 1 client timeout 31,000 ms.

### 8.9 Items for the user at 6 am

1. Sim tests (PM-44): `npm run test:sim` now always runs in demo mode with file storage, even if your `.env` has keys or `STORAGE=vercel-blob`.
2. WhatsApp summary (PM-56): with LLM scoring, the shared "biggest miss" follows the scorecard and may be worded differently from what the coach said.
3. Keyed schemas (G10-Q8): whether OpenAI and Anthropic accept `$ref` in the Flow 1 schemas was not checked (no provider docs). Check it with a real key.
4. Premium STT (PM-49): unclear turns and "call khatam" are decided on the browser transcript, so a turn the browser heard badly is not rescued by the premium transcript.
5. Owner persona names (G10-Q4): a persona name heard in Devanagari does not pick that persona; the buttons and "easy / medium / hard" still work.
6. Confirm or change PM-40 to PM-57.

---

## 9. PM rulings on review items

Made on 29 November 2026 under the user's delegation (only true blockers go to the user). Reviewed: review.md (BLOCKING and NON-BLOCKING items) against spec.md, architecture.md and sections 0 to 8 of this file. spec.md, review.md and the code are not edited. No features, copy keys, screens, states, endpoints, log events or stored data fields are added. New PM decisions PM-58 to PM-62 are proposals until the user confirms them (as AS-C6). BUILD uses them. Each item is CORRECTED (code must change, test first per rule 5) or NO CHANGE. No item is escalated.

### 9.1 Assumptions

- AS-C28: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22 and AS-C23 apply unchanged.
- AS-C29: What review.md says about the code is accurate. `src/lib/call/callMachine.ts` (the shared transitions at the top of the reducer) and `src/app/practice/page.tsx` (S4 link and `onBack` wiring) were read only, to check N-3 and N-4. The PM ran no code or tests.
- AS-C30: B-1 needs no PM ruling. The spec is clear (D-15 push-to-talk for the rest of the call, D-2, D-14, AC-22, AC-28, AC-29) and the reviewer's fix stands.
- AS-C31: Adding a field to an API response, without renaming one and without storing it, does not break IR-8 (same reading as G8-Q4 for a request field). A stored field would break AS-C2.

### 9.2 Rulings

- N-1 CORRECTED (PM-58). LLM-scored Hinglish feedback must be spoken from Devanagari on a hi voice.
  - `src/lib/server/llmScoring.ts`: for Hinglish, also fill the 4.12 Hinglish Devanagari frame from the `*_devanagari` slots. If any of those slots is null or empty, the Devanagari text is null.
  - `src/app/api/attempts/route.ts`: the POST response adds `feedbackTts: string | null` next to `attempt`. It is not stored and not on the Attempt type. It is null for keyword scoring, Hindi and English.
  - `src/app/practice/page.tsx`: on a hi voice, the coach speaks `feedbackTts` when it is set; otherwise it keeps the current path (shared `buildFeedback` `ttsText`, else the saved text).
  - Test first: an LLM-scored Hinglish attempt with mocked LLM output returns no Devanagari text today.
  - Basis: 4.12 rules (the coach speaks the Devanagari form for Hinglish on a hi voice), 5.2 `feedbackLanguageRule` (Hinglish asks for the Devanagari transliteration), 4.12 last paragraph (same frame, LLM slots), D-6, AS-C31. PM decision: an extra response field instead of a stored one.
- N-2 CORRECTED (PM-59). In `src/lib/server/db.ts`, `storage_error` never logs `err.message`. A JSON parse failure logs reason `invalid_json`. Any other error logs `err.name` or the error code (for example `ENOENT`). Test first: a corrupt db.json in a temp folder shows part of its text in the logged reason today. Basis: D-24 ("Logs never contain ... transcript text"), 2.10 (`reason` is a short value).
- N-3 CORRECTED (PM-60). This amends PM-1 for two states only.
  - A TAP_END from `idle` (before CALL_START, so the opening has not started and the call timer has not run, D-18) or from `error` (PM-40: nothing is saved for a failed call) saves no attempt, shows no `ended` banner and does not open S7.
  - "Peeche" or End then goes to S4 with the same `staff` and `lang`, after cancelling speech and stopping the recogniser (PM-4). This is the same target as "Peeche" on N3 over S5 (PM-5).
  - From every other state, PM-1 stands: the attempt is saved, the `ended` banner shows for 1.5 s, then S7.
  - Files: `src/lib/call/callMachine.ts` (TAP_END in `idle` and `error`: no save effect) and `src/app/practice/page.tsx` (go to S4 when no attempt is saved).
  - Test first in `tests/callMachine.test.ts`: TAP_END in `idle` and in `error` gives a save effect today.
  - Basis: PM-40, D-18, 4.3 (`error`: "stop everything", no save), PM-4, PM-5. Not chosen: saving empty attempts, which put a score of 0 on the dashboard (AC-49) for a call that never ran.
- N-4 CORRECTED (PM-61). Once the call is `ended`, MIC_DENIED and fatal recogniser errors do not change the state. The error is still logged as `recognizer_error` (and `mic_denied` where 4.1 says so). In `src/lib/call/callMachine.ts`, the `ended` check comes before the error branch. Test first: a FATAL_ERROR after the call ended gives state `error` today. Basis: 4.3 (`ended` is final: TAP_END and CALL_TIMER apply to "any except ended"), D-8, 3.3 S6 ended ("then S7"), 2.10.
- N-5 NO CHANGE (PM-62). No size limits are added in this build. The spec sets none (2.9), the routes are open by design (architecture section 6), and a limit would add new 400 rules. Item 2 in 9.3. Basis: 2.9, architecture section 6, AS-C2.
- N-6 NO CHANGE. S6 is reached only through S5, which runs the voice checks and shows N1 first (D-36, design 1.3). An unsupported browser cannot reach S6 in the normal flow. Basis: CLAUDE.md rule 3 (no unrequested changes).
- N-7 NO CHANGE. The Docker build and Vercel build fresh (`.dockerignore` excludes `.next`), so AC-52 and D-42 hold. The T24 report states that, after `npm run test:sim`, a local `npm run start` needs `npm run build` first. Basis: D-42, AC-52, T24 file list.
- N-8 NO CHANGE. These items are already covered by PM-19, B-3, B-4 and G10-Q8.

### 9.3 Items for the user at 6 am

1. Empty calls (PM-60): leaving the call screen before the guest speaks, or after a mic or network error, now saves nothing and goes back to the guest list.
2. Open routes (PM-62): with provider keys set on the live link, anyone with the link can send large requests to the paid STT, TTS and LLM routes. Say if you want size limits added. That would need a spec change.
3. Confirm or change PM-58 to PM-62.

---

## 10. PM decisions on open items

Made on 29 November 2026 at the user's request: the user asked the PM to decide the open items from the overnight build. Reviewed: sections 8 and 9 of this file, qa-report.md, review.md (NON-BLOCKING N-5, N-6, N-7 and F-1) and build-notes.md G11-Q2, against spec.md and architecture.md. spec.md, design.md, architecture.md, assumptions.md, build-notes.md, qa-report.md, review.md and the code are not edited. No features, copy keys, screens, states, endpoints, log events, error codes, response fields or stored data fields are added. Each item is FIX NOW, DOCUMENT ONLY or DO NOTHING. New PM decisions PM-63 to PM-65 are proposals until the user confirms them (as AS-C6). BUILD uses them. No item is escalated.

### 10.1 Assumptions

- AS-C32: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22 and AS-C23 apply unchanged. Sections 4 to 9 of this file take precedence over spec.md where they differ.
- AS-C33: Sources read: sections 8 and 9 (and the rest of this file); qa-report.md; review.md; build-notes.md G11-Q2 and its lines on `maxDuration`; spec.md 1.4, 1.7 (D-11, D-21, D-27, D-32, D-36, D-39, D-43), 2.2, 2.5 (Draft types), 2.9, 2.12, 4.4, 4.13, 5.3, 6 and 8 (Quick start); architecture.md AD-4, AD-10, N-2, N-4, section 6 and 10.3 item 6. Read only: the six route files named in PM-63 (body schemas, order of checks, `maxDuration`), the MediaRecorder lines of `src/lib/call/useCall.ts`, the route imports in `tests/`, and README.md line 15. The PM ran no code or tests.
- AS-C34: The two user decisions in 10.2 are as passed on by the main session. The PM did not receive them from the user directly.
- AS-C35: What review.md and build-notes.md say about the code is accurate, including that each client falls back on any non-200 response as the spec 6 rows say.
- AS-C36: "Characters" means JavaScript string length (UTF-16 code units), which is what zod `.max()` counts.
- AS-C37: The PM-63 values use a generous speech bound: nobody speaks faster than 4 words per second, and a word plus its space is at most 10 characters. This bound is a PM assumption, not a spec fact. It is used only to keep each limit well above what a real call or owner flow can send.

### 10.2 Decided by the user (not the PM)

- U-4 README clone step: the README Quick start step is `cd Abhyas`, not `cd abhyaas`.
  - This amends spec 8 (Quick start) and supersedes PM-25 (6.3 Q-7) and item 2 of 6.5. spec.md itself is not edited; this file is the amendment, as for Q-6 in 0.3.
  - QA treats `cd Abhyas` in README.md as matching spec 8. README.md already reads `cd Abhyas` (line 15, read only).
  - Basis: user decision; arch N-4 (cloning the repo `Abhyas` creates a folder named `Abhyas`).
- U-5 Function duration:
  - `/api/owner/extract` and `/api/owner/personas` keep `export const maxDuration = 35` (spec 1.7 storage notes, 2.12).
  - The main session sets `export const maxDuration = 15` on `/api/guest/reply`, `/api/attempts`, `/api/stt` and `/api/tts`. Their provider calls time out at 8 s (D-21, 4.4).
  - This adds to spec 2.12, which names `maxDuration` only for the Flow 1 routes. The four route files already export 15 and the two Flow 1 routes export 35 (read only).
  - Whether the Vercel plan allows 15 and 35 is still UNVERIFIABLE (B-3, PM-20).
  - Basis: user decision; D-21, 4.4.

### 10.3 PM decisions

N-5 No size limits on open routes. FIX NOW (PM-63). This supersedes PM-62 (9.2) and item 2 of 9.3.
- Why: with provider keys set on the live link, any caller can send a large body that is forwarded to a paid provider (arch N-2, section 6). A size limit per request is the smallest change that bounds the cost of one request. It does not limit the number of requests: there is still no login (spec 1.4) and no rate limit (arch N-2), and this is not changed.
- Routes and limits. A request over the limit gets 400. A request exactly at the limit is not rejected by the limit.

| Route | Rejected when | Largest real request the value is based on |
|---|---|---|
| POST /api/stt | the `audio` part is larger than 1,000,000 bytes | One staff turn. The app does not set the MediaRecorder bitrate (`useCall.ts`), so the turn length that fits in 1,000,000 bytes was not measured. A larger turn keeps the browser transcript (D-27). |
| POST /api/tts | `text` is longer than 1,000 characters after trim | One line (PM-48): guest lines are under 25 words (AC-19, 5.1), feedback is at most 75 words (D-10), a briefing is 2 or 3 short sentences (5.3, 3.5). At most about 750 characters under AS-C37. A longer staff line replayed on S7 (D-11) is spoken in browser voice. |
| POST /api/guest/reply | the lengths of all `turns[].text` add up to more than 100,000 characters | A call has at most 240 s of unpaused time (4.4). Staff speech: at most about 9,600 characters (AS-C37). Guest lines: at most one per staff turn, and a staff turn ends at least 1,200 ms after its last result (4.4), so at most about 200 lines of under 25 words, about 50,000 characters even if every line is cut and keeps its full text. Opening and nudges add a few thousand. Total about 65,000. |
| POST /api/attempts | the lengths of all `turns[].text` add up to more than 100,000 characters | The same turns as the row above, plus unclear turns and unclear lines, which have the same bounds. |
| POST /api/owner/extract | `transcript` or `correction` is longer than 10,000 characters, or the JSON text of `previousDraft` is longer than 100,000 characters | The description ends at 90 s (4.4): about 3,600 characters (AS-C37). A correction turn has no time cap (4.4: it ends 2 s after the last result); 10,000 characters is over 4 minutes of talk under AS-C37. A Draft holds at most 41 Text3 values, 5 banned phrases and 11 keyword sets (2.5, AD-4, 5.3): about 36,000 characters of JSON at 150 characters per text and 15 keywords of 20 characters per list. |
| POST /api/owner/personas | the JSON text of `draft` is longer than 100,000 characters | As `previousDraft` above. |

- Response: HTTP 400 with `{ "error": { "code": "bad_request", "message": <the route's existing invalid-body message> } }` (spec 2.9). The messages already in the routes are "Invalid STT request.", "Invalid TTS request.", "Invalid guest reply request.", "Invalid attempt.", "Invalid extraction request." and "Invalid personas request.". The limit is checked together with the existing body checks, so it comes before the 409 `key_not_set` check and before any provider call, database read or write. Nothing new is logged. This is the AD-4 and AD-10 pattern: a body over a limit is 400 `bad_request`.
- What the user sees: nothing new. Each client already handles a non-200 response with its spec 6 row:
  - STT: the browser transcript stays (row "Provider failure or timeout (STT, including Wispr)", D-27).
  - TTS: the same line in browser voice (row "Provider failure or timeout (TTS)").
  - Guest reply: the keyless scripted line or the D-35 line (row "Provider failure or timeout (guest reply)", 4.3 last note).
  - Attempts: client-side scoring feedback and banner `error.save` (row "Attempt save fails").
  - Flow 1: `owner.error` with retry (row "Provider failure or timeout (Flow 1)").
- How (smallest change):
  - `src/app/api/stt/route.ts`: add "or `audio.size` > 1,000,000" to the existing audio check.
  - `src/app/api/tts/route.ts`: `.max(1000)` on the existing `text` field.
  - `src/app/api/guest/reply/route.ts` and `src/app/api/attempts/route.ts`: a `.refine` on the existing `turns` field for the sum of `text` lengths.
  - `src/app/api/owner/extract/route.ts`: `.max(10000)` on `transcript` and `correction`, and a `.refine` on `previousDraft` for its JSON text length.
  - `src/app/api/owner/personas/route.ts`: a `.refine` on `draft` for its JSON text length.
  - The shared `DraftSchema` is not changed, so POST /api/situations is not changed.
- Not changed: POST /api/log (not a paid route; AD-10 already limits it to 50 events), POST and PATCH /api/situations and every GET route (no provider call).
- Test first (rule 5), in the existing route tests (`tests/premium.test.ts` for STT and TTS, `tests/llmGuest.test.ts`, `tests/attemptsRoute.test.ts`, `tests/flow1.test.ts`): for each limit, a request 1 over the limit with the LLM and premium speech inactive. Today it gets 409 `key_not_set` (STT, TTS, guest reply, Flow 1) or 200 with the attempt saved (attempts). Record that result, make the change, then re-run the same tests.
- Checks (each is pass or fail):
  - L-1: each over-limit request in the table gets HTTP 400 with code `bad_request` and the route's existing message, and no provider adapter is called.
  - L-2: POST /api/attempts over the limit stores nothing: the attempt count in storage is unchanged.
  - L-3: each request exactly at the limit gets the same status as today (409 `key_not_set` with the LLM and premium speech inactive; 200 for POST /api/attempts).
  - L-4: `npm test` passes, with all tests that passed before still passing.
  - L-5: no copy key, log event, error code, response field or stored field is added (diff of `src/lib/copy.ts`, 2.10 event names and the 2.5 types shows no change).
- Basis: spec 2.9 (zod validation; 400 `bad_request`), spec 6 rows above, arch AD-4 and AD-10 (limit pattern), arch N-2 and section 6, D-21, D-27, 4.4. PM decision: the values, the routes chosen, and limiting total text rather than the number of turns. Not chosen: a rate limit or any login, because no login is a non-goal (spec 1.4) and either would need new state or a new dependency; limits on the number of turns, because the total text is what the providers are paid for.

N-6 Call screen creates the recogniser before the voice checks. DO NOTHING. The 9.2 ruling stands.
- S6 is reached only through S5, which runs the voice checks and shows N1 first. The /practice URL holds no phase (D-39), so S6 cannot be opened directly.
- Basis: 9.2 N-6; D-36, D-39, design 1.3; CLAUDE.md rule 3.

N-7 `npm run test:sim` leaves a sim build in `.next`. DOCUMENT ONLY. This section is the record.
- After `npm run test:sim`, a local `npm run start` needs `npm run build` first. Otherwise it serves the sim build, which has `window.__abhyaasSim`.
- Docker and Vercel are not affected: they build fresh, and `.dockerignore` excludes `.next` (review N-7). AC-52 and D-42 hold. README.md is not changed (spec 8 text, T13).
- Basis: D-42, AC-52, T24 file list; 9.2 N-7.

F-1 `end()` on /practice reads the rendered state. DOCUMENT ONLY (PM-64).
- In the short time between dispatching CALL_START and the next render, a tap on End or "Peeche" leaves to S4 while the machine saves and ends normally. That attempt is lost, because the save runs on S7.
- At that moment the opening has not been spoken and no staff turn exists, so the lost attempt has no counted turns. That is the same empty attempt PM-60 already chose not to save for `idle`. QA saw the call reach `speaking` within about 300 ms of "Shuru karo" (qa-report.md, re-check).
- No code change. The review calls it harmless in practice.
- Basis: PM decision; PM-60, review F-1, CLAUDE.md rule 3.

G11-Q2 `npm audit` reports 4 high findings. DO NOTHING to package versions, DOCUMENT ONLY (PM-65).
- The findings are from `zod` copies below 4.6.6 (GHSA-mrhx-c7xc-m3w5) inside `@vercel/oidc` and `@vercel/cli-config`, which `@vercel/blob` 2.9.0 pulls in. The only fix npm offers is `npm audit fix --force`, which downgrades to `@vercel/blob` 2.4.0, a breaking change (build-notes G11-Q2).
- `@vercel/blob` stays at 2.9.0. The app's own `zod` 4.6.7, which validates every request body, is not affected (build-notes G11-Q2). `@vercel/blob` is used only by the `vercel-blob` adapter on the live link (spec 2.2, D-43); Docker always uses STORAGE=file (spec 2.8).
- The PM did not check whether the vulnerable code in those nested copies can be reached through the app.
- Basis: D-32 (latest stable, pinned exactly); PM-20 (the adapter was written against the 2.9.0 package docs); T20 file list; CLAUDE.md rule 3. PM decision. Not chosen: the downgrade to 2.4.0, because it is breaking and the adapter would need to be re-checked against older package docs (AD-12). Also not chosen: an npm `overrides` entry for the nested `zod`. It was not tried or checked and is not in the T20 file list.

### 10.4 Changes for BUILD (summary)

1. PM-63 (N-5): request size limits on POST /api/stt, /api/tts, /api/guest/reply, /api/attempts, /api/owner/extract and /api/owner/personas, per the table in 10.3. Tests come first, in the four existing route test files.
2. U-5 (user decision): `maxDuration = 15` on /api/guest/reply, /api/attempts, /api/stt and /api/tts (main session); `maxDuration = 35` stays on the two Flow 1 routes.
3. U-4 (user decision): README.md `cd Abhyas` (already in README.md line 15).

### 10.5 Items for the user

1. Size limits (PM-63): confirm or change the values: 1,000,000 bytes of audio for STT, 1,000 characters per TTS line, 100,000 characters of turn text for guest reply and attempts, 10,000 characters for the owner description or correction, and 100,000 characters for a draft. They cap the size of each request but not the number of requests. Anyone with the live link can still send many requests while keys are set there. Leaving the keys unset keeps the live link in demo mode (spec 2.12, arch N-2).
2. STT limit (PM-63): the turn length that fits in 1,000,000 bytes was not measured. A longer turn keeps the browser transcript.
3. npm audit (PM-65): the 4 high findings stay. `@vercel/blob` is not downgraded to 2.4.0. Say if you want the downgrade (breaking, and the adapter must be re-checked) or another approach.
4. F-1 (PM-64): a tap on End or "Peeche" in the first moment after "Shuru karo" can lose that call's empty attempt. No change is made.
5. N-7: after `npm run test:sim`, run `npm run build` before a local `npm run start`.
6. U-4 and U-5 are recorded as your decisions. Before you deploy, check that the Vercel plan allows `maxDuration` 15 and 35 (still UNVERIFIABLE).
7. Confirm or change PM-63 to PM-65.

---

## 11. Additional default situations

Made on 29 November 2026 at the user's request (passed on by the main session): the app has only one default situation ("Early check-in, room not ready"), and the user asked for at least 5 to 6 more. spec.md, design.md, architecture.md and the code are not edited by this section. It adds six seed situations (data), one S4 rule and one database read rule. No copy keys, screens, states, endpoints, log events, error codes, response fields or stored field names are added. New PM decisions PM-66 to PM-70 are proposals until the user confirms them (as AS-C6). BUILD uses them. PM-69 amends IR-3, which the user approved (section 4), so it is item 2 in 11.9.

### 11.1 Assumptions

- AS-C38: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22 and AS-C23 apply unchanged. Sections 4 to 10 of this file take precedence over spec.md where they differ.
- AS-C39: Sources read: spec.md 1.1 to 1.3, 1.7 (D-3, D-5, D-7, D-9, D-13, D-20, D-26, D-29, D-35, D-43), 1.10, 2.5, 3.3 (S4, O1), 3.5 (`situ.needsKey`, `owner.keyNotSetBody`, seed briefing), 4.2, 4.6 to 4.12, 4.14, 4.15, 5.1; architecture.md 0.2 (IR-1 to IR-12), AD-3 and section 7; sections 4 to 10 of this file. Code read only: `src/lib/seed/seed.ts`, `src/lib/seed/keywords.ts`, `src/lib/types.ts`, `src/lib/server/db.ts`, `src/lib/server/prompts/extraction.ts` (Draft schema), `src/lib/server/prompts/personas.ts` (`toPersona`), `src/lib/detection/*`, `src/lib/feedback/build.ts`, `src/app/staff/situations/page.tsx`, `src/lib/call/callMachine.ts` (handling of `script: null`), `tests/db.test.ts`, `tests/flow1.test.ts`, `tests/feedback.test.ts` and `sim/sim.spec.ts`. The PM ran no code or tests.
- AS-C40: The request is "at least 5 to 6 more default situations". Six are added, one for each example the main session named. The user did not say whether the new situations must be playable without keys. PM-67 decides this under the main session's rule (the smallest option that keeps AC-1 to AC-6 passing). It is item 1 in 11.9.
- AS-C41: "Default situation" means a seed situation: defined in `src/lib/seed/`, `source: "seed"`, present in every store, and never changed through the app (AD-3 rejects PATCH on `source: "seed"`), like `sit-early-checkin`.
- AS-C42: The facts, room numbers, amounts, times and rules in 11.3 (for example "refunds take 5 to 7 working days" and "check-in needs a photo ID") are training content written by the PM for the fictional Hotel Kesar. The user did not supply them. They are item 3 in 11.9.
- AS-C43: The main session called the copy-once seeding rule "IR-2". In architecture.md 0.2 that rule is IR-3; IR-2 is the list of seed ids. This section touches both.
- AS-C44: Keyed mode is built and tested with mocks only (AS-C12). LLM-driven calls on the new situations therefore cannot be checked against a real provider here (UNVERIFIABLE).
- AS-C45: In `sim/sim.spec.ts`, the situation and persona taps use Playwright `getByRole` name matching, which matches substrings. No new title contains a seed title (line 19), and no new persona name or description contains "Emma", "Mrs. Gupta" or "Mr. Sharma" (line 83). So the AC-52 taps stay unique. This was checked by reading the file, not by running it.

### 11.2 Decisions (summary)

- PM-66: six new seed situations with the exact content in 11.3.
- PM-67: their personas are LLM-driven (`script: null`), like owner personas. No scripts are written (11.4).
- PM-68: on S4, a situation in `LLM_SEED_SITUATION_IDS` is handled like an owner situation (11.5).
- PM-69: seed situations that are missing by id are added in memory on every read. They are stored with the next normal write. Nothing is overwritten or deleted (11.6).
- PM-70: acceptance criteria AC-55 to AC-61, the AC-5 amendment and the test vectors in 11.7.

### 11.3 Situation data (PM-66)

Rules that apply to all six situations:
- Shape: `Situation` from spec 2.5, with `source: "seed"` and `createdAt: "2026-11-29T00:00:00.000Z"`. Seed order: `sit-early-checkin` first (unchanged), then 11.3.1 to 11.3.6 in that order.
- Action `apologise`: `id`, `label`, `praise`, `miss` and `keywords` are exactly those of the seed action `apologise` (4.9, `apologiseKeywords`). Only `suggestedLine` differs, as given per situation.
- Keyword lists follow 4.8 and 4.9: lower case, matched as whole normalised tokens, and both lists are checked against every turn. A nukta variant is the same keyword after normalisation, so it is listed once. Digits match in both scripts, because "२०४" normalises to "204". Known limits as in D-29: no negation handling, and some words can over-match (for example "kal" or "room is available").
- Personas: `pushbacks` 1, 2, 3 and `interruptAfterSec` null, null, 20 for easy, medium and hard (2.5). `script: null`. `voice` uses the 4.2 "generated persona" rows (as `toPersona` in `personas.ts`): male pitch 0.75, rate 1.05; female pitch 1.3, rate 0.95; `prefer` "en-GB" if `englishOnly`, else "hi-IN". The description's `hinglishDeva` equals `hi` (2.5). `opening.deva` is null for English and set for Hindi and Hinglish. Every opening has fewer than 25 words (`MAX_OPENING_WORDS`). Each situation has, like the seed, one English-only easy persona, one Hindi medium persona and one Hinglish hard persona.
- Pushback behaviour: as for owner personas. The LLM gets the persona's `description.en`, `difficulty` and `pushbacks` (5.1 rules 4 to 7), the D-34 guard applies, and the hard persona interrupts at 20 s (D-2). Without a working LLM, PM-29 applies.
- Text lengths (word budget for AC-31): each `praise` is at most 8 words, each `miss` at most 12 and each `suggestedLine` at most 16.

Ids (become IRREVERSIBLE once stored or used in a URL, as IR-2):

| Situation id | Action ids (in order) | Banned id | Persona ids (easy, medium, hard) |
|---|---|---|---|
| sit-noise-complaint | apologise, talk_to_room, offer_room_change, call_back | adjust_kar_lijiye | p-nair, p-verma, p-rohit |
| sit-room-not-as-booked | apologise, check_booking, offer_booked_room, give_wait_time | galti_nahi | p-david, p-joshi, p-malhotra |
| sit-billing-dispute | apologise, check_register, remove_charge | dena_padega | p-rao, p-agarwal, p-chauhan |
| sit-late-no-booking | apologise, ask_booking_id, offer_room_tonight, ask_id | kahin_aur | p-sophie, p-yadav, p-kapoor |
| sit-refund-after-cancel | apologise, refund_timeline, share_reference | bank_se_poochiye | p-das, p-saxena, p-bansal |
| sit-walkin-full | apologise, suggest_nearby, call_ahead, offer_tomorrow | kuch_nahi_kar_sakte | p-fernandes, p-mishra, p-vikram |

None of these ids can collide with the random owner ids (`sit-` or `p-` + hex, AD-1, 5.4), because each one contains letters that are not hex.

Persona fields (all `script: null`):

| id | name | difficulty | language | englishOnly | gender | pushbacks | interruptAfterSec | voice.pitch | voice.rate | voice.prefer |
|---|---|---|---|---|---|---|---|---|---|---|
| p-nair | Ms. Nair | easy | en | true | female | 1 | null | 1.3 | 0.95 | en-GB |
| p-verma | Mr. Verma | medium | hi | false | male | 2 | null | 0.75 | 1.05 | hi-IN |
| p-rohit | Rohit | hard | hinglish | false | male | 3 | 20 | 0.75 | 1.05 | hi-IN |
| p-david | David | easy | en | true | male | 1 | null | 0.75 | 1.05 | en-GB |
| p-joshi | Mrs. Joshi | medium | hi | false | female | 2 | null | 1.3 | 0.95 | hi-IN |
| p-malhotra | Mr. Malhotra | hard | hinglish | false | male | 3 | 20 | 0.75 | 1.05 | hi-IN |
| p-rao | Mr. Rao | easy | en | true | male | 1 | null | 0.75 | 1.05 | en-GB |
| p-agarwal | Mrs. Agarwal | medium | hi | false | female | 2 | null | 1.3 | 0.95 | hi-IN |
| p-chauhan | Mr. Chauhan | hard | hinglish | false | male | 3 | 20 | 0.75 | 1.05 | hi-IN |
| p-sophie | Sophie | easy | en | true | female | 1 | null | 1.3 | 0.95 | en-GB |
| p-yadav | Mr. Yadav | medium | hi | false | male | 2 | null | 0.75 | 1.05 | hi-IN |
| p-kapoor | Mrs. Kapoor | hard | hinglish | false | female | 3 | 20 | 1.3 | 0.95 | hi-IN |
| p-das | Mr. Das | easy | en | true | male | 1 | null | 0.75 | 1.05 | en-GB |
| p-saxena | Mrs. Saxena | medium | hi | false | female | 2 | null | 1.3 | 0.95 | hi-IN |
| p-bansal | Mr. Bansal | hard | hinglish | false | male | 3 | 20 | 0.75 | 1.05 | hi-IN |
| p-fernandes | Mr. Fernandes | easy | en | true | male | 1 | null | 0.75 | 1.05 | en-GB |
| p-mishra | Mrs. Mishra | medium | hi | false | female | 2 | null | 1.3 | 0.95 | hi-IN |
| p-vikram | Vikram | hard | hinglish | false | male | 3 | 20 | 0.75 | 1.05 | hi-IN |

#### 11.3.1 `sit-noise-complaint`

Title: hi "रात में शोर की शिकायत", hinglish "Raat mein noise complaint", hinglishDeva "रात में नॉइज़ कंप्लेंट", en "Noise complaint at night".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | रात के 11 बजे हैं। कमरा 204 में पार्टी का शोर है। | Raat ke 11 baje hain. Room 204 mein party ka shor hai. | रात के ग्यारह बजे हैं। रूम दो सौ चार में पार्टी का शोर है। | It is 11 pm. There is a loud party in room 204. |
| 2 | मेहमान कमरा 203 में हैं और सोना चाहते हैं। | Guest room 203 mein hain aur sona chahte hain. | गेस्ट रूम दो सौ तीन में हैं और सोना चाहते हैं। | The guest is in room 203 and wants to sleep. |
| 3 | कमरा 108 खाली है और शांत है। | Room 108 khaali hai aur shaant hai. | रूम एक सौ आठ खाली है और शांत है। | Room 108 is free and quiet. |

Briefing:
- hinglish: Guest bagal ke room ke shor se pareshaan hain. Room 108 khaali hai. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट बगल के रूम के शोर से परेशान हैं। रूम एक सौ आठ खाली है। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान बगल के कमरे के शोर से परेशान हैं। कमरा 108 खाली है। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest is upset about noise from the next room. Room 108 is free. When you are ready, say 'shuru karo'.

Keywords:
- `talk_to_room` Roman: 204, room 204, unse baat, unko bolta, unko bolti, unhe bolta, unhe bolti, awaaz kam, aawaz kam, awaz kam, shor band, band karwata, band karwati, talk to them, speak to them, ask them
- `talk_to_room` Devanagari: दो सौ चार, उनसे बात, उनको बोलता, उनको बोलती, उन्हें बोलता, उन्हें बोलती, आवाज कम, शोर बंद, बंद करवाता, बंद करवाती
- `offer_room_change` Roman: 108, room 108, doosra room, dusra room, doosre room, dusre room, doosra kamra, dusra kamra, room change, shift kar, shift karwa, another room, different room, move you, quiet room
- `offer_room_change` Devanagari: एक सौ आठ, दूसरा रूम, दूसरे रूम, दूसरा कमरा, दूसरे कमरे, रूम चेंज, शिफ्ट कर, शिफ्ट करवा
- `call_back` Roman: 10 minute, 10 minutes, das minute, ten minutes, 5 minute, 5 minutes, paanch minute, five minutes, call back, callback, call karke, call karta, call karti, phone karke, phone karta, phone karti, call you back
- `call_back` Devanagari: 10 मिनट, दस मिनट, 5 मिनट, पांच मिनट, कॉल बैक, कॉल करके, कॉल करता, कॉल करती, फोन करके, फोन करता, फोन करती
- Banned `adjust_kar_lijiye` (phrase: adjust kar lijiye / एडजस्ट कर लीजिए) Roman: adjust kar lijiye, adjust kar lijie, adjust kar lo, adjust kar lena, adjust kijiye, adjust karo, thoda adjust, please adjust
- Banned `adjust_kar_lijiye` Devanagari: एडजस्ट कर लीजिए, एडजस्ट कर लो, एडजस्ट कीजिए, एडजस्ट करो, थोड़ा एडजस्ट

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, shor se aapko pareshaani hui. | सॉरी सर, शोर से आपको परेशानी हुई। | माफ़ कीजिए, शोर से आपको परेशानी हुई। | I am sorry the noise has disturbed you. |
| talk_to_room | label | Shor wale room se baat karna | शोर वाले रूम से बात करना | शोर वाले कमरे से बात करना | Speak to the noisy room |
| talk_to_room | praise | Shor wale room se baat karna achha tha | शोर वाले रूम से बात करना अच्छा था | शोर वाले कमरे से बात करना अच्छा था | Speaking to the noisy room was good |
| talk_to_room | miss | shor wale room se baat karne ko nahi kaha | शोर वाले रूम से बात करने को नहीं कहा | शोर वाले कमरे से बात करने को नहीं कहा | you did not offer to speak to the noisy room |
| talk_to_room | suggestedLine | Sir, main abhi room 204 mein jaakar shor band karwata hoon. | सर, मैं अभी रूम दो सौ चार में जाकर शोर बंद करवाता हूँ। | मैं अभी कमरा 204 में जाकर शोर बंद करवाता हूँ। | I will go to room 204 right now and ask them to keep it down. |
| offer_room_change | label | Doosra room offer karna | दूसरा रूम ऑफ़र करना | दूसरा कमरा देना | Offer another room |
| offer_room_change | praise | Doosra room offer karna achha tha | दूसरा रूम ऑफ़र करना अच्छा था | दूसरा कमरा देना अच्छा था | Offering another room was good |
| offer_room_change | miss | doosra room offer nahi kiya | दूसरा रूम ऑफ़र नहीं किया | दूसरा कमरा नहीं दिया | you did not offer another room |
| offer_room_change | suggestedLine | Sir, chahein toh aapko room 108 mein shift kar dete hain, wahan shaanti hai. | सर, चाहें तो आपको रूम एक सौ आठ में शिफ़्ट कर देते हैं, वहाँ शांति है। | चाहें तो आपको कमरा 108 में भेज देते हैं, वहाँ शांति है। | If you like, we can move you to room 108, which is quiet. |
| call_back | label | Call back ka time batana | कॉल बैक का टाइम बताना | वापस फ़ोन का समय बताना | Give a call-back time |
| call_back | praise | Call back ka time achha bataya | कॉल बैक का टाइम अच्छा बताया | वापस फ़ोन का समय अच्छे से बताया | Giving a call-back time was good |
| call_back | miss | call back ka time nahi bataya | कॉल बैक का टाइम नहीं बताया | वापस फ़ोन का समय नहीं बताया | you did not say when you would call back |
| call_back | suggestedLine | Sir, main 10 minute mein aapko call karke batata hoon. | सर, मैं दस मिनट में आपको कॉल करके बताता हूँ। | मैं 10 मिनट में आपको फ़ोन करके बताता हूँ। | I will call you back in 10 minutes. |
| adjust_kar_lijiye | miss | 'adjust kar lijiye' bola, isse guest aur naraz hota hai | 'एडजस्ट कर लीजिए' बोला, इससे गेस्ट और नाराज़ होता है | 'एडजस्ट कर लीजिए' बोला, इससे मेहमान और नाराज़ होते हैं | you asked the guest to 'adjust', which makes guests angrier |
| adjust_kar_lijiye | suggestedLine | Sir, aap pareshaan na hon, main abhi kuch karta hoon. | सर, आप परेशान न हों, मैं अभी कुछ करता हूँ। | आप परेशान न हों, मैं अभी कुछ करता हूँ। | Please do not worry, I will sort this out right now. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-nair | कोच्चि से इंजीनियर, सिर्फ़ अंग्रेज़ी | Kochi se engineer, sirf English | Engineer from Kochi, English only | Hi, this is room 203. There is a loud party next door and I can't sleep. Please do something. | null |
| p-verma | नींद के लिए परेशान बुज़ुर्ग | Neend ke liye pareshaan buzurg | Elderly guest who cannot sleep | Hello, main kamra 203 se Verma bol raha hoon. Bagal mein bahut shor hai, neend nahi aa rahi. | हैलो, मैं कमरा दो सौ तीन से वर्मा बोल रहा हूँ। बगल में बहुत शोर है, नींद नहीं आ रही। |
| p-rohit | सुबह की फ़्लाइट, बहुत चिढ़े हुए | Subah ki flight, bahut chidhe hue | Early flight tomorrow, very irritated | Room 203 se Rohit. Bagal mein party chal rahi hai, subah 6 baje ki flight hai. Abhi band karwao. | रूम दो सौ तीन से रोहित। बगल में पार्टी चल रही है, सुबह छह बजे की फ़्लाइट है। अभी बंद करवाओ। |

#### 11.3.2 `sit-room-not-as-booked`

Title: hi "बुक किया कमरा नहीं मिला", hinglish "Booking wala room nahi mila", hinglishDeva "बुकिंग वाला रूम नहीं मिला", en "Room not as booked".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | मेहमान ने एसी डीलक्स कमरा बुक किया था, पर उन्हें नॉन-एसी कमरा मिला। | Guest ne AC deluxe room book kiya tha, par non-AC room mila. | गेस्ट ने एसी डीलक्स रूम बुक किया था, पर नॉन एसी रूम मिला। | The guest booked an AC deluxe room but was given a non-AC room. |
| 2 | एसी डीलक्स कमरा 305 आधे घंटे में तैयार होगा। | AC deluxe room 305 aadhe ghante mein ready hoga. | एसी डीलक्स रूम तीन सौ पाँच आधे घंटे में रेडी होगा। | AC deluxe room 305 will be ready in 30 minutes. |

Briefing:
- hinglish: Guest ko booking wala AC room nahi mila. Room 305 aadhe ghante mein ready hoga. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट को बुकिंग वाला एसी रूम नहीं मिला। रूम तीन सौ पाँच आधे घंटे में रेडी होगा। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान को बुक किया एसी कमरा नहीं मिला। कमरा 305 आधे घंटे में तैयार होगा। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest did not get the AC room they booked. Room 305 will be ready in 30 minutes. When you are ready, say 'shuru karo'.

Keywords:
- `check_booking` Roman: booking check, booking dekh, booking dekhta, booking dekhti, check kar, check karta, check karti, check karke, let me check, check your booking, check the booking, booking details, confirmation
- `check_booking` Devanagari: बुकिंग चेक, बुकिंग देख, बुकिंग देखता, बुकिंग देखती, चेक कर, चेक करता, चेक करती, चेक करके, जांच, कन्फर्मेशन
- `offer_booked_room` Roman: 305, room 305, ac deluxe, a c deluxe, deluxe, booked room, wahi room, jo book kiya, the room you booked
- `offer_booked_room` Devanagari: तीन सौ पांच, एसी डीलक्स, डीलक्स, वही रूम, वही कमरा, जो बुक किया
- `give_wait_time` Roman: aadhe ghante, adhe ghante, aadha ghanta, adha ghanta, half an hour, half hour, 30 minute, 30 minutes, tees minute, thirty minute, thirty minutes
- `give_wait_time` Devanagari: आधे घंटे, आधा घंटा, 30 मिनट, तीस मिनट, हाफ आवर
- Banned `galti_nahi` (phrase: hamari galti nahi / हमारी गलती नहीं) Roman: hamari galti nahi, humari galti nahi, hamari galti nahin, humari galti nahin, hamari koi galti nahi, humari koi galti nahi, not our fault, not our mistake
- Banned `galti_nahi` Devanagari: हमारी गलती नहीं, हमारी गलती नही, हमारी कोई गलती नहीं, हमारी कोई गलती नही

Note: "ac room" is left out on purpose, because "non ac room" would match it.

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, aapko galat room de diya gaya. | सॉरी सर, आपको गलत रूम दे दिया गया। | माफ़ कीजिए, आपको गलत कमरा दे दिया गया। | I am sorry, you were given the wrong room. |
| check_booking | label | Booking check karna | बुकिंग चेक करना | बुकिंग जाँचना | Check the booking |
| check_booking | praise | Booking check karna achha tha | बुकिंग चेक करना अच्छा था | बुकिंग जाँचना अच्छा था | Checking the booking was good |
| check_booking | miss | booking check nahi ki | बुकिंग चेक नहीं की | बुकिंग नहीं जाँची | you did not check the booking |
| check_booking | suggestedLine | Sir, main abhi aapki booking check kar leta hoon. | सर, मैं अभी आपकी बुकिंग चेक कर लेता हूँ। | मैं अभी आपकी बुकिंग जाँच लेता हूँ। | Let me check your booking right now. |
| offer_booked_room | label | Booking wala room dena | बुकिंग वाला रूम देना | बुक किया कमरा देना | Give the booked room |
| offer_booked_room | praise | Booking wala room dena achha tha | बुकिंग वाला रूम देना अच्छा था | बुक किया कमरा देना अच्छा था | Offering the booked room was good |
| offer_booked_room | miss | booking wala room offer nahi kiya | बुकिंग वाला रूम ऑफ़र नहीं किया | बुक किया कमरा नहीं दिया | you did not offer the room that was booked |
| offer_booked_room | suggestedLine | Sir, aapka AC deluxe room 305 ready kiya ja raha hai. | सर, आपका एसी डीलक्स रूम तीन सौ पाँच रेडी किया जा रहा है। | आपका एसी डीलक्स कमरा 305 तैयार किया जा रहा है। | Your AC deluxe room, 305, is being made ready for you. |
| give_wait_time | label | Wait ka time batana | वेट का टाइम बताना | इंतज़ार का समय बताना | Give the waiting time |
| give_wait_time | praise | Wait ka time achha bataya | वेट का टाइम अच्छा बताया | इंतज़ार का समय अच्छे से बताया | You gave the waiting time clearly |
| give_wait_time | miss | wait ka time nahi bataya | वेट का टाइम नहीं बताया | इंतज़ार का समय नहीं बताया | you did not say how long the wait is |
| give_wait_time | suggestedLine | Sir, room aadhe ghante mein ready ho jayega. | सर, रूम आधे घंटे में रेडी हो जाएगा। | कमरा आधे घंटे में तैयार हो जाएगा। | The room will be ready in 30 minutes. |
| galti_nahi | miss | 'hamari galti nahi' bola, isse guest aur naraz hota hai | 'हमारी गलती नहीं' बोला, इससे गेस्ट और नाराज़ होता है | 'हमारी गलती नहीं' बोला, इससे मेहमान और नाराज़ होते हैं | you said 'not our fault', which makes guests angrier |
| galti_nahi | suggestedLine | Sir, jo bhi hua, main abhi theek karta hoon. | सर, जो भी हुआ, मैं अभी ठीक करता हूँ। | जो भी हुआ, मैं अभी ठीक करता हूँ। | Whatever happened, I will put it right now. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-david | ऑस्ट्रेलिया से पर्यटक, सिर्फ़ अंग्रेज़ी | Australia se tourist, sirf English | Tourist from Australia, English only | Hi, I'm David. I booked an AC deluxe room, but this room has no AC. Can you help? | null |
| p-joshi | पूरे पैसे दिए, ठगा हुआ महसूस | Poore paise diye, thaga hua mehsoos | Paid in full, feels cheated | Namaste, main Joshi. Humne AC deluxe kamra book kiya tha, yeh toh non-AC hai. Yeh kya hai? | नमस्ते, मैं जोशी। हमने एसी डीलक्स कमरा बुक किया था, ये तो नॉन एसी है। ये क्या है? |
| p-malhotra | ऑनलाइन बुकिंग, गुस्से में, रिव्यू की धमकी | Online booking, gusse mein, review ki dhamki | Booked online, angry, threatens a bad review | Main Malhotra. Online AC deluxe book kiya tha, aapne non-AC room de diya. Yeh dhokha hai. | मैं मल्होत्रा। ऑनलाइन एसी डीलक्स बुक किया था, आपने नॉन एसी रूम दे दिया। ये धोखा है। |

#### 11.3.3 `sit-billing-dispute`

Title: hi "बिल में ज़्यादा चार्ज", hinglish "Bill mein extra charge", hinglishDeva "बिल में एक्स्ट्रा चार्ज", en "Extra charges on the bill".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | चेकआउट के बिल में 2 नाश्ते के 400 रुपये जुड़े हैं। | Checkout bill mein 2 breakfast ke 400 rupaye jude hain. | चेकआउट बिल में दो ब्रेकफ़ास्ट के चार सौ रुपये जुड़े हैं। | The checkout bill has 400 rupees for 2 breakfasts. |
| 2 | मेहमान कहते हैं कि उन्होंने नाश्ता नहीं किया। | Guest kehte hain ki unhone breakfast nahi kiya. | गेस्ट कहते हैं कि उन्होंने ब्रेकफ़ास्ट नहीं किया। | The guest says they did not have breakfast. |
| 3 | रेस्टोरेंट के रजिस्टर से जाँच हो सकती है। | Restaurant register se check ho sakta hai. | रेस्टोरेंट रजिस्टर से चेक हो सकता है। | The restaurant register can be checked. |

Briefing:
- hinglish: Guest bill mein breakfast ke 400 rupaye se naraz hain. Restaurant register se check ho sakta hai. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट बिल में ब्रेकफ़ास्ट के चार सौ रुपये से नाराज़ हैं। रेस्टोरेंट रजिस्टर से चेक हो सकता है। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान बिल में नाश्ते के 400 रुपये से नाराज़ हैं। रेस्टोरेंट के रजिस्टर से जाँच हो सकती है। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest is unhappy about 400 rupees for breakfast on the bill. The restaurant register can be checked. When you are ready, say 'shuru karo'.

Keywords:
- `check_register` Roman: register, record, records, entry, kot, check kar, check karta, check karti, check karke, let me check, dekhta hoon, dekhti hoon
- `check_register` Devanagari: रजिस्टर, रिकॉर्ड, एंट्री, चेक कर, चेक करता, चेक करती, चेक करके, देखता हूं, देखती हूं, जांच
- `remove_charge` Roman: hata, hatwa, remove, removed, kam kar, naya bill, new bill, correct bill, corrected bill, waive
- `remove_charge` Devanagari: हटा, हटवा, रिमूव, कम कर, नया बिल, बिल ठीक
- Banned `dena_padega` (phrase: dena padega / देना पड़ेगा) Roman: dena padega, dena hi padega, dena hoga, pay karna padega, pay karna hoga, have to pay, must pay
- Banned `dena_padega` Devanagari: देना पड़ेगा, देना ही पड़ेगा, देना होगा, पे करना पड़ेगा, पे करना होगा

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, aapko pareshaani hui. | सॉरी सर, आपको परेशानी हुई। | माफ़ कीजिए, आपको परेशानी हुई। | I am sorry for the trouble. |
| check_register | label | Register check karna | रजिस्टर चेक करना | रजिस्टर जाँचना | Check the register |
| check_register | praise | Register check karna achha tha | रजिस्टर चेक करना अच्छा था | रजिस्टर जाँचना अच्छा था | Checking the register was good |
| check_register | miss | register check nahi kiya | रजिस्टर चेक नहीं किया | रजिस्टर नहीं जाँचा | you did not offer to check the register |
| check_register | suggestedLine | Sir, main abhi restaurant register check karta hoon. | सर, मैं अभी रेस्टोरेंट रजिस्टर चेक करता हूँ। | मैं अभी रेस्टोरेंट का रजिस्टर देख लेता हूँ। | Let me check the restaurant register right now. |
| remove_charge | label | Galat charge hatana | गलत चार्ज हटाना | गलत चार्ज हटाना | Remove a wrong charge |
| remove_charge | praise | Galat charge hatane ki baat achhi thi | गलत चार्ज हटाने की बात अच्छी थी | गलत चार्ज हटाने की बात अच्छी थी | Offering to remove a wrong charge was good |
| remove_charge | miss | galat charge hatane ko nahi kaha | गलत चार्ज हटाने को नहीं कहा | गलत चार्ज हटाने को नहीं कहा | you did not offer to remove a wrong charge |
| remove_charge | suggestedLine | Sir, agar breakfast nahi hua, toh 400 rupaye bill se hata dunga. | सर, अगर ब्रेकफ़ास्ट नहीं हुआ, तो चार सौ रुपये बिल से हटा दूँगा। | अगर नाश्ता नहीं हुआ, तो 400 रुपये बिल से हटा दूँगा। | If you did not have breakfast, I will remove the 400 rupees from the bill. |
| dena_padega | miss | 'dena padega' bola, isse guest aur naraz hota hai | 'देना पड़ेगा' बोला, इससे गेस्ट और नाराज़ होता है | 'देना पड़ेगा' बोला, इससे मेहमान और नाराज़ होते हैं | you said 'you have to pay', which makes guests angrier |
| dena_padega | suggestedLine | Sir, pehle main check kar leta hoon, phir bill theek karte hain. | सर, पहले मैं चेक कर लेता हूँ, फिर बिल ठीक करते हैं। | पहले मैं जाँच लेता हूँ, फिर बिल ठीक करते हैं। | Let me check first, then we will correct the bill. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-rao | हैदराबाद से बिज़नेस मेहमान, सिर्फ़ अंग्रेज़ी | Hyderabad se business guest, sirf English | Business guest from Hyderabad, English only | Good morning. I'm checking out, but there's a 400 rupee breakfast charge. We never had breakfast. | null |
| p-agarwal | हर पैसे का हिसाब रखने वाली | Har paise ka hisaab rakhne wali | Careful with money, checks every line | Bhaiya, is bill mein 400 rupaye breakfast ke kyon hain? Humne toh nashta kiya hi nahi. | भैया, इस बिल में चार सौ रुपये ब्रेकफ़ास्ट के क्यों हैं? हमने तो नाश्ता किया ही नहीं। |
| p-chauhan | ट्रेन पकड़नी है, बिल पर शक | Train pakadni hai, bill par shak | Rushing for a train, suspicious of the bill | Yeh 400 rupaye kis cheez ke? Breakfast humne kiya hi nahi. Meri train hai, jaldi bill theek karo. | ये चार सौ रुपये किस चीज़ के? ब्रेकफ़ास्ट हमने किया ही नहीं। मेरी ट्रेन है, जल्दी बिल ठीक करो। |

#### 11.3.4 `sit-late-no-booking`

Title: hi "देर रात पहुँचे, बुकिंग नहीं मिली", hinglish "Late night arrival, booking nahi mili", hinglishDeva "लेट नाइट अराइवल, बुकिंग नहीं मिली", en "Late arrival, booking not found".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | रात के साढ़े 11 बजे हैं। मेहमान कहते हैं कि उन्होंने ऑनलाइन बुकिंग की थी। | Raat ke saadhe 11 baje hain. Guest kehte hain ki unhone online booking ki thi. | रात के साढ़े ग्यारह बजे हैं। गेस्ट कहते हैं कि उन्होंने ऑनलाइन बुकिंग की थी। | It is 11:30 pm. The guest says they booked online. |
| 2 | होटल की लिस्ट में उनके नाम की बुकिंग नहीं है। | Hotel ki list mein unke naam ki booking nahi hai. | होटल की लिस्ट में उनके नाम की बुकिंग नहीं है। | The hotel's list has no booking in their name. |
| 3 | एक कमरा खाली है। चेक-इन के लिए फ़ोटो आईडी चाहिए। | Ek room khaali hai. Check-in ke liye photo ID chahiye. | एक रूम खाली है। चेक-इन के लिए फ़ोटो आईडी चाहिए। | One room is free. Check-in needs a photo ID. |

Briefing:
- hinglish: Guest der raat pahunche hain aur unki booking nahi mil rahi. Ek room khaali hai. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट देर रात पहुँचे हैं और उनकी बुकिंग नहीं मिल रही। एक रूम खाली है। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान देर रात पहुँचे हैं और उनकी बुकिंग नहीं मिल रही। एक कमरा खाली है। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest has arrived late at night and their booking cannot be found. One room is free. When you are ready, say 'shuru karo'.

Keywords:
- `ask_booking_id` Roman: booking id, booking number, booking no, confirmation, confirmation message, booking message, sms, email, screenshot, reference number, pnr
- `ask_booking_id` Devanagari: बुकिंग आईडी, बुकिंग नंबर, कन्फर्मेशन, बुकिंग मैसेज, एसएमएस, ईमेल, स्क्रीनशॉट
- `offer_room_tonight` Roman: ek room, room khaali, room khali, room hai, room available, room is available, room is free, room for tonight, ek kamra, kamra khaali, kamra khali, kamra hai, free room
- `offer_room_tonight` Devanagari: एक रूम, रूम खाली, रूम है, रूम अवेलेबल, एक कमरा, कमरा खाली, कमरा है
- `ask_id` Roman: photo id, id proof, id card, identity card, aadhaar, aadhar, adhaar, adhar, driving licence, driving license, pan card, voter id, passport
- `ask_id` Devanagari: फोटो आईडी, आईडी प्रूफ, आईडी कार्ड, आधार, ड्राइविंग लाइसेंस, पैन कार्ड, वोटर आईडी, पासपोर्ट, पहचान पत्र
- Banned `kahin_aur` (phrase: kahin aur dekh lijiye / कहीं और देख लीजिए) Roman: kahin aur, kahi aur, kahin or, dusra hotel dekh, doosra hotel dekh, koi aur hotel, another hotel, somewhere else, elsewhere
- Banned `kahin_aur` Devanagari: कहीं और, कही और, दूसरा होटल देख, कोई और होटल

Note: "id" alone is not a keyword of `ask_id`, so "booking ID" counts only for `ask_booking_id`.

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, aapko wait karna pad raha hai. | सॉरी सर, आपको वेट करना पड़ रहा है। | माफ़ कीजिए, आपको इंतज़ार करना पड़ रहा है। | I am sorry you have to wait. |
| ask_booking_id | label | Booking ID maangna | बुकिंग आईडी माँगना | बुकिंग नंबर माँगना | Ask for the booking ID |
| ask_booking_id | praise | Booking ID maangna achha tha | बुकिंग आईडी माँगना अच्छा था | बुकिंग नंबर माँगना अच्छा था | Asking for the booking ID was good |
| ask_booking_id | miss | booking ID nahi maangi | बुकिंग आईडी नहीं माँगी | बुकिंग नंबर नहीं माँगा | you did not ask for the booking ID |
| ask_booking_id | suggestedLine | Sir, apna booking ID ya confirmation message dikhaiye. | सर, अपना बुकिंग आईडी या कन्फर्मेशन मैसेज दिखाइए। | कृपया अपना बुकिंग नंबर या बुकिंग मैसेज दिखाइए। | Could you show me your booking ID or confirmation message? |
| offer_room_tonight | label | Aaj raat ka room dena | आज रात का रूम देना | आज रात का कमरा देना | Offer a room for tonight |
| offer_room_tonight | praise | Aaj raat ka room dena achha tha | आज रात का रूम देना अच्छा था | आज रात का कमरा देना अच्छा था | Offering a room for tonight was good |
| offer_room_tonight | miss | aaj raat ka room offer nahi kiya | आज रात का रूम ऑफ़र नहीं किया | आज रात का कमरा नहीं दिया | you did not offer the free room for tonight |
| offer_room_tonight | suggestedLine | Sir, chinta mat kijiye, aaj raat ke liye ek room khaali hai. | सर, चिंता मत कीजिए, आज रात के लिए एक रूम खाली है। | चिंता मत कीजिए, आज रात के लिए एक कमरा खाली है। | Do not worry, one room is available for tonight. |
| ask_id | label | Photo ID maangna | फ़ोटो आईडी माँगना | फ़ोटो आईडी माँगना | Ask for a photo ID |
| ask_id | praise | Photo ID maangna achha tha | फ़ोटो आईडी माँगना अच्छा था | फ़ोटो आईडी माँगना अच्छा था | Asking for a photo ID was good |
| ask_id | miss | photo ID nahi maangi | फ़ोटो आईडी नहीं माँगी | फ़ोटो आईडी नहीं माँगी | you did not ask for a photo ID |
| ask_id | suggestedLine | Sir, check-in ke liye apna Aadhaar ya koi photo ID dijiye. | सर, चेक-इन के लिए अपना आधार या कोई फ़ोटो आईडी दीजिए। | चेक-इन के लिए अपना आधार या कोई फ़ोटो आईडी दीजिए। | For check-in, please give me your Aadhaar or any photo ID. |
| kahin_aur | miss | 'kahin aur dekh lijiye' bola, isse guest aur naraz hota hai | 'कहीं और देख लीजिए' बोला, इससे गेस्ट और नाराज़ होता है | 'कहीं और देख लीजिए' बोला, इससे मेहमान और नाराज़ होते हैं | you told the guest to look somewhere else, which makes guests angrier |
| kahin_aur | suggestedLine | Sir, aap baithiye, hum aapke liye intezaam karte hain. | सर, आप बैठिए, हम आपके लिए इंतज़ाम करते हैं। | आप बैठिए, हम आपके लिए इंतज़ाम करते हैं। | Please have a seat, we will sort this out for you. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-sophie | फ़्रांस से अकेली यात्री, सिर्फ़ अंग्रेज़ी | France se akeli traveller, sirf English | Solo traveller from France, English only | Hi, I'm Sophie. I have an online booking, but you can't find it? It's so late, please help. | null |
| p-yadav | लंबे बस सफ़र से थके हुए | Lambe bus safar se thake hue | Tired after a long bus journey | Namaste, main Yadav. Maine online booking ki thi, aap keh rahe ho booking nahi hai? Itni raat ko kahan jaoon? | नमस्ते, मैं यादव। मैंने ऑनलाइन बुकिंग की थी, आप कह रहे हो बुकिंग नहीं है? इतनी रात को कहाँ जाऊँ? |
| p-kapoor | बच्चे के साथ अकेली, परेशान और गुस्से में | Bachche ke saath akeli, pareshaan aur gusse mein | Alone with a child, worried and angry | Main Kapoor. Raat ke saadhe gyarah baje hain, bachcha saath hai. Booking ka screenshot hai, aap kaise mana kar sakte ho? | मैं कपूर। रात के साढ़े ग्यारह बजे हैं, बच्चा साथ है। बुकिंग का स्क्रीनशॉट है, आप कैसे मना कर सकते हो? |

#### 11.3.5 `sit-refund-after-cancel`

Title: hi "कैंसिल के बाद रिफ़ंड नहीं आया", hinglish "Cancel ke baad refund nahi aaya", hinglishDeva "कैंसल के बाद रिफ़ंड नहीं आया", en "Refund not received after cancelling".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | मेहमान ने 5 दिन पहले बुकिंग कैंसिल की थी। | Guest ne 5 din pehle booking cancel ki thi. | गेस्ट ने पाँच दिन पहले बुकिंग कैंसल की थी। | The guest cancelled the booking 5 days ago. |
| 2 | होटल ने 3 दिन पहले 2000 रुपये का रिफ़ंड भेजा था। | Hotel ne 3 din pehle 2000 rupaye ka refund bheja tha. | होटल ने तीन दिन पहले दो हज़ार रुपये का रिफ़ंड भेजा था। | The hotel sent a refund of 2000 rupees 3 days ago. |
| 3 | बैंक में पैसे आने में 5 से 7 वर्किंग दिन लगते हैं। | Bank mein paise aane mein 5 se 7 working din lagte hain. | बैंक में पैसे आने में पाँच से सात वर्किंग दिन लगते हैं। | It takes 5 to 7 working days for the money to reach the bank. |
| 4 | रिफ़ंड का रेफ़रेंस नंबर सिस्टम में है। | Refund ka reference number system mein hai. | रिफ़ंड का रेफ़रेंस नंबर सिस्टम में है। | The refund reference number is in the system. |

Briefing:
- hinglish: Guest ka refund abhi tak nahi aaya. Refund 3 din pehle bheja gaya tha, bank mein 5 se 7 working din lagte hain. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट का रिफ़ंड अभी तक नहीं आया। रिफ़ंड तीन दिन पहले भेजा गया था, बैंक में पाँच से सात वर्किंग दिन लगते हैं। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान का रिफ़ंड अभी तक नहीं आया। रिफ़ंड 3 दिन पहले भेजा गया था, बैंक में 5 से 7 वर्किंग दिन लगते हैं। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest has not received their refund. It was sent 3 days ago, and banks take 5 to 7 working days. When you are ready, say 'shuru karo'.

Keywords:
- `refund_timeline` Roman: 5 se 7, paanch se saat, panch se saat, 5 to 7, five to seven, 5 7, 7 din, saat din, 7 days, seven days, working days, working din
- `refund_timeline` Devanagari: 5 से 7, पांच से सात, 7 दिन, सात दिन, वर्किंग दिन, वर्किंग डेज
- `share_reference` Roman: reference, ref number, ref no, utr, transaction id, transaction number, txn
- `share_reference` Devanagari: रेफरेंस, यूटीआर, ट्रांजैक्शन, ट्रांजेक्शन
- Banned `bank_se_poochiye` (phrase: bank se poochiye / बैंक से पूछिए) Roman: bank se poochiye, bank se puchiye, bank se poocho, bank se pucho, bank se puchh, ask your bank, ask the bank, check with your bank, bank ka kaam
- Banned `bank_se_poochiye` Devanagari: बैंक से पूछिए, बैंक से पूछो, बैंक से पूछ, बैंक का काम

Note: "bank se pata" is left out on purpose, because "main bank se pata karta hoon" is a good line.

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, refund mein der se aapko pareshaani hui. | सॉरी सर, रिफ़ंड में देर से आपको परेशानी हुई। | माफ़ कीजिए, रिफ़ंड में देर से आपको परेशानी हुई। | I am sorry the refund is taking so long. |
| refund_timeline | label | Refund ka time batana | रिफ़ंड का टाइम बताना | रिफ़ंड का समय बताना | Give the refund timeline |
| refund_timeline | praise | Refund ka time achha bataya | रिफ़ंड का टाइम अच्छा बताया | रिफ़ंड का समय अच्छे से बताया | You explained the refund time clearly |
| refund_timeline | miss | refund ka time nahi bataya | रिफ़ंड का टाइम नहीं बताया | रिफ़ंड का समय नहीं बताया | you did not say when the refund will arrive |
| refund_timeline | suggestedLine | Sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain. | सर, रिफ़ंड तीन दिन पहले भेजा गया है, बैंक में पाँच से सात वर्किंग दिन लगते हैं। | रिफ़ंड 3 दिन पहले भेजा गया है, बैंक में 5 से 7 वर्किंग दिन लगते हैं। | Your refund was sent 3 days ago. Banks take 5 to 7 working days. |
| share_reference | label | Reference number dena | रेफ़रेंस नंबर देना | रेफ़रेंस नंबर देना | Share the reference number |
| share_reference | praise | Reference number dena achha tha | रेफ़रेंस नंबर देना अच्छा था | रेफ़रेंस नंबर देना अच्छा था | Sharing the reference number was good |
| share_reference | miss | reference number nahi diya | रेफ़रेंस नंबर नहीं दिया | रेफ़रेंस नंबर नहीं दिया | you did not offer the reference number |
| share_reference | suggestedLine | Sir, main aapko refund ka reference number abhi WhatsApp kar deta hoon. | सर, मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ। | मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ। | I will send you the refund reference number on WhatsApp right now. |
| bank_se_poochiye | miss | 'bank se poochiye' bola, isse guest aur naraz hota hai | 'बैंक से पूछिए' बोला, इससे गेस्ट और नाराज़ होता है | 'बैंक से पूछिए' बोला, इससे मेहमान और नाराज़ होते हैं | you told the guest to ask the bank, which makes guests angrier |
| bank_se_poochiye | suggestedLine | Sir, main khud dekhta hoon aur aapko batata hoon. | सर, मैं खुद देखता हूँ और आपको बताता हूँ। | मैं खुद देखता हूँ और आपको बताता हूँ। | I will look into it myself and get back to you. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-das | कोलकाता से प्रोफ़ेसर, सिर्फ़ अंग्रेज़ी | Kolkata se professor, sirf English | Professor from Kolkata, English only | Hello, this is Mr. Das. I cancelled my booking five days ago, but my refund has not come yet. | null |
| p-saxena | पैसे जल्दी वापस चाहिए | Paise jaldi wapas chahiye | Needs the money back soon | Namaste, main Saxena bol rahi hoon. Paanch din pehle booking cancel ki thi, abhi tak refund nahi aaya. | नमस्ते, मैं सक्सेना बोल रही हूँ। पाँच दिन पहले बुकिंग कैंसल की थी, अभी तक रिफ़ंड नहीं आया। |
| p-bansal | सोचते हैं होटल ने पैसे रख लिए | Sochte hain hotel ne paise rakh liye | Thinks the hotel kept his money | Main Bansal. Do hazaar ka refund kahan hai? Paanch din ho gaye, aap log paise rakh ke baithe ho. | मैं बंसल। दो हज़ार का रिफ़ंड कहाँ है? पाँच दिन हो गए, आप लोग पैसे रख के बैठे हो। |

#### 11.3.6 `sit-walkin-full`

Title: hi "बिना बुकिंग आए, होटल फ़ुल", hinglish "Walk-in guest, hotel full", hinglishDeva "वॉक-इन गेस्ट, होटल फ़ुल", en "Walk-in guest, hotel full".

Facts:

| # | Hindi | Hinglish | Hinglish Devanagari | English |
|---|---|---|---|---|
| 1 | आज रात होटल के सारे कमरे भरे हैं। | Aaj raat hotel ke saare room full hain. | आज रात होटल के सारे रूम फ़ुल हैं। | All rooms are full tonight. |
| 2 | 5 मिनट दूर एक गेस्टहाउस में कमरे खाली हैं। | 5 minute door ek guesthouse mein room khaali hain. | पाँच मिनट दूर एक गेस्टहाउस में रूम खाली हैं। | A guesthouse 5 minutes away has free rooms. |
| 3 | कल के लिए होटल में कमरे खाली हैं। | Kal ke liye hotel mein room khaali hain. | कल के लिए होटल में रूम खाली हैं। | The hotel has free rooms for tomorrow. |

Briefing:
- hinglish: Guest bina booking aaye hain aur aaj hotel full hai. 5 minute door ek guesthouse mein room khaali hain. Taiyaar ho toh 'shuru karo' boliye.
- hinglishDeva: गेस्ट बिना बुकिंग आए हैं और आज होटल फ़ुल है। पाँच मिनट दूर एक गेस्टहाउस में रूम खाली हैं। तैयार हो तो 'शुरू करो' बोलिए।
- hi: मेहमान बिना बुकिंग आए हैं और आज होटल फ़ुल है। 5 मिनट दूर एक गेस्टहाउस में कमरे खाली हैं। तैयार हों तो 'शुरू करो' बोलिए।
- en: The guest has walked in without a booking and the hotel is full tonight. A guesthouse 5 minutes away has free rooms. When you are ready, say 'shuru karo'.

Keywords:
- `suggest_nearby` Roman: guesthouse, guest house, paas mein, paas ka, paas wala, pass mein, nearby, near by, close by, 5 minute door, paanch minute door
- `suggest_nearby` Devanagari: गेस्टहाउस, गेस्ट हाउस, पास में, पास का, पास वाला, नियरबाय, 5 मिनट दूर, पांच मिनट दूर
- `call_ahead` Roman: call karta, call karti, call karke, call kar deta, call kar deti, phone karta, phone karti, phone karke, phone kar deta, phone kar deti, baat karta, baat karti, i will call, call them, book kar deta, book kar deti
- `call_ahead` Devanagari: कॉल करता, कॉल करती, कॉल करके, कॉल कर देता, कॉल कर देती, फोन करता, फोन करती, फोन करके, फोन कर देता, फोन कर देती, बात करता, बात करती, बुक कर देता, बुक कर देती
- `offer_tomorrow` Roman: kal, tomorrow, next day, agle din
- `offer_tomorrow` Devanagari: कल, टुमारो, अगले दिन
- Banned `kuch_nahi_kar_sakte` (phrase: kuch nahi kar sakte / कुछ नहीं कर सकते) Roman: kuch nahi kar sakte, kuchh nahi kar sakte, kuch nahi kar sakta, kuch nahi kar sakti, kuch nhi kar sakte, nothing we can do, nothing i can do, can t do anything, cannot do anything
- Banned `kuch_nahi_kar_sakte` Devanagari: कुछ नहीं कर सकते, कुछ नही कर सकते, कुछ नहीं कर सकता, कुछ नहीं कर सकती

Strings:

| Id | Field | Hinglish | Hinglish Devanagari | Hindi | English |
|---|---|---|---|---|---|
| apologise | suggestedLine | Sorry sir, aaj raat hamare saare room full hain. | सॉरी सर, आज रात हमारे सारे रूम फ़ुल हैं। | माफ़ कीजिए, आज रात हमारे सारे कमरे भरे हैं। | I am sorry, all our rooms are full tonight. |
| suggest_nearby | label | Paas ka guesthouse batana | पास का गेस्टहाउस बताना | पास का गेस्टहाउस बताना | Suggest the nearby guesthouse |
| suggest_nearby | praise | Paas ka guesthouse batana achha tha | पास का गेस्टहाउस बताना अच्छा था | पास का गेस्टहाउस बताना अच्छा था | Suggesting the nearby guesthouse was good |
| suggest_nearby | miss | paas ka guesthouse nahi bataya | पास का गेस्टहाउस नहीं बताया | पास का गेस्टहाउस नहीं बताया | you did not suggest the nearby guesthouse |
| suggest_nearby | suggestedLine | Sir, 5 minute door ek achha guesthouse hai, wahan room khaali hain. | सर, पाँच मिनट दूर एक अच्छा गेस्टहाउस है, वहाँ रूम खाली हैं। | 5 मिनट दूर एक अच्छा गेस्टहाउस है, वहाँ कमरे खाली हैं। | There is a good guesthouse 5 minutes away with free rooms. |
| call_ahead | label | Guesthouse ko call karna | गेस्टहाउस को कॉल करना | गेस्टहाउस को फ़ोन करना | Call the guesthouse for them |
| call_ahead | praise | Guesthouse ko call karne ki baat achhi thi | गेस्टहाउस को कॉल करने की बात अच्छी थी | गेस्टहाउस को फ़ोन करने की बात अच्छी थी | Offering to call the guesthouse was good |
| call_ahead | miss | guesthouse ko call karne ko nahi kaha | गेस्टहाउस को कॉल करने को नहीं कहा | गेस्टहाउस को फ़ोन करने को नहीं कहा | you did not offer to call the guesthouse |
| call_ahead | suggestedLine | Sir, main abhi unhe call karke aapka room confirm karta hoon. | सर, मैं अभी उन्हें कॉल करके आपका रूम कन्फर्म करता हूँ। | मैं अभी उन्हें फ़ोन करके आपका कमरा पक्का करता हूँ। | I will call them now and confirm a room for you. |
| offer_tomorrow | label | Kal ka room offer karna | कल का रूम ऑफ़र करना | कल का कमरा देना | Offer a room for tomorrow |
| offer_tomorrow | praise | Kal ka room offer karna achha tha | कल का रूम ऑफ़र करना अच्छा था | कल का कमरा देना अच्छा था | Offering a room for tomorrow was good |
| offer_tomorrow | miss | kal ka room offer nahi kiya | कल का रूम ऑफ़र नहीं किया | कल का कमरा नहीं दिया | you did not offer a room for tomorrow |
| offer_tomorrow | suggestedLine | Sir, kal ke liye hamare paas room hai, abhi book kar doon? | सर, कल के लिए हमारे पास रूम है, अभी बुक कर दूँ? | कल के लिए हमारे पास कमरा है, अभी बुक कर दूँ? | We have a room for tomorrow. Shall I book it for you now? |
| kuch_nahi_kar_sakte | miss | 'kuch nahi kar sakte' bola, isse guest aur naraz hota hai | 'कुछ नहीं कर सकते' बोला, इससे गेस्ट और नाराज़ होता है | 'कुछ नहीं कर सकते' बोला, इससे मेहमान और नाराज़ होते हैं | you said 'nothing we can do', which makes guests angrier |
| kuch_nahi_kar_sakte | suggestedLine | Sir, aaj room nahi hai, par main aapki madad karta hoon. | सर, आज रूम नहीं है, पर मैं आपकी मदद करता हूँ। | आज कमरा नहीं है, पर मैं आपकी मदद करता हूँ। | We are full tonight, but let me help you find a room. |

Personas:

| id | description hi (= hinglishDeva) | description hinglish | description en | opening roman | opening deva |
|---|---|---|---|---|---|
| p-fernandes | गोवा से सेल्समैन, सिर्फ़ अंग्रेज़ी | Goa se salesman, sirf English | Salesman from Goa, English only | Hello, I'm Mr. Fernandes. I don't have a booking. Do you have a room for tonight? | null |
| p-mishra | मंदिर दर्शन के लिए आईं, थकी हुई | Mandir darshan ke liye aayi, thaki hui | Here for a temple visit, tired | Namaste, main Mishra. Mandir darshan ke liye aaye hain, booking nahi ki. Ek kamra mil jayega? | नमस्ते, मैं मिश्रा। मंदिर दर्शन के लिए आए हैं, बुकिंग नहीं की। एक कमरा मिल जाएगा? |
| p-vikram | शादी में आए, देर से, ज़िद्दी | Shaadi mein aaye, der se, ziddi | Wedding guest, late and pushy | Main Vikram, shaadi mein aaya hoon. Koi bhi room chalega, extra paise de dunga. Bas room do. | मैं विक्रम, शादी में आया हूँ। कोई भी रूम चलेगा, एक्स्ट्रा पैसे दे दूँगा। बस रूम दो। |

### 11.4 Guest behaviour: LLM-driven, no scripts (PM-67)

Decision: every new persona has `script: null` and is driven by the LLM, exactly like an owner persona (D-20, D-35, PM-29, PM-45). No 4.7-style scripts are written for them.

- LLM active: POST /api/guest/reply with 5.1 as for any persona; LLM scoring with keyword fallback (D-33); the D-34 guard and the hard interrupt (D-2) apply as for every persona.
- LLM failing, or a call opened from a /practice URL while the LLM is inactive (U-2): PM-29 applies. Every reply, silence nudge and unclear line is the D-35 line ("Achha, aur bataiye." / "अच्छा, और बताइए।" / "Okay, please go on."). The guest never accepts, so the call ends only by "call khatam", End or 4:00 (PM-29 item 7). Keyword scoring and the 4.12 feedback work as usual.
- Basis: the main session's rule (the smallest option that keeps AC-1 to AC-6 passing). Both options keep AC-1 to AC-6 passing, because neither changes start-up, health, config, the early check-in seed content or persistence. The LLM-driven option needs no guest lines. The scripted option needs 18 scripts (2.5 `Script`: opening, 1 to 3 pushbacks, 2 escalations, insist, acceptance, unhappy close, silence nudge, unclear, interrupt for hard). That is about 165 Roman lines and about 110 Devanagari lines, each under 25 words, plus AC-19 and AC-20 style tests for every persona. Not chosen: scripted personas. They are item 1 in 11.9, because the new situations cannot be practised without a key.

What a user without an LLM key sees on S4 (Docker demo setup, or the live link with no LLM key):
- `situ.title`, then seven SituationCards in seed order, with titles in the chosen language: the early check-in situation first and selected by default, then 11.3.1 to 11.3.6. In a store that already holds owner situations, the six new cards come after them (PM-69).
- The early check-in situation is unchanged: Emma, Mrs. Gupta and Mr. Sharma are enabled, with no badge (AC-12).
- After selecting a new situation: three PersonaCards in the order easy, medium, hard (for example Ms. Nair, Mr. Verma, Rohit). Each shows its name, difficulty label, description and `persona.speaks` line, the `KeyNotSetBadge` "key not set" and `situ.needsKey` ("Is situation ke liye LLM key chahiye." / "इस स्थिति के लिए LLM key चाहिए।" / "This situation needs an LLM key."). Each card is disabled (design 1.2 disabled style), so a tap does nothing.
- This is exactly what spec 3.3 S4 already shows for an owner situation when the LLM is inactive. No new copy key or state is added.

### 11.5 S4 rule (PM-68)

- Rule: on S4, a situation is treated like an owner situation (spec 3.3 S4, PM-16, U-1) when `source` is "owner" or its id is in `LLM_SEED_SITUATION_IDS`.
- `LLM_SEED_SITUATION_IDS` is a new constant in the new file `src/lib/seed/llmSeedIds.ts`: `["sit-noise-complaint", "sit-room-not-as-booked", "sit-billing-dispute", "sit-late-no-booking", "sit-refund-after-cancel", "sit-walkin-full"]`. It is a separate file so the S4 client bundle does not import the full seed.
- Change in `src/app/staff/situations/page.tsx`: one import, and line 93 becomes `const owner = selected?.source === "owner" || (selected !== undefined && LLM_SEED_SITUATION_IDS.includes(selected.id));`. The variable name stays `owner` (rule 3). The `disabled`, `keyNotSet` and `needsKey` lines are not changed, so PM-16 (disabled with no badge while the config loads), U-1 (disabled with the badge when the config fails) and the LLM-inactive case all apply to the new situations unchanged.
- Why this is needed: GET /api/situations returns personas without `script` (2.9), so S4 cannot tell that a seed persona has no script. Without the rule, the new cards would be enabled with no key. A tap would then start a call that only ever hears the D-35 line (11.4), against the D-20 rule that script-less situations are practised only with the LLM.
- Not chosen: `source: "owner"` for the new situations (wrong data, and IR-1 field meaning); a new response field (IR-8, AS-C31); fetching every situation by id on S4 (more requests).
- Nothing else changes: /practice, the call machine (it already branches on `script === null`), O1 (lists all situations with `owner.personaCount`), O3 and the routes.

### 11.6 How the new situations reach existing stores (PM-69)

Problem: IR-3 and architecture section 7 item 4 copy the seed into the store only once. Existing Docker volumes and the live-link Blob (preview and production, Q-A2) already hold a seeded `db.json`, so a changed seed never reaches them unless the store is reset. A reset deletes attempts, and on the live link it also needs the user's explicit OK (IR-12).

Rule (amends IR-3 for seed situations that are missing by id only):
1. Every time a stored Db is loaded (in `readDb()` and in `loadOrSeed()` in `src/lib/server/db.ts`), each seed situation whose `id` is not in `db.situations` is appended to `db.situations` in memory, at the end, in seed order (deep copies from `createSeedDb()`).
2. Loading never writes. The appended situations are stored only by the next normal write (`updateDb`: an attempt save, or POST or PATCH /api/situations), because `updateDb` writes the loaded Db.
3. A situation that is already stored is never replaced, changed, reordered or removed. This holds even when it has a seed id but different content, including `sit-early-checkin`. Hotel, staff and attempts are never touched.
4. Fresh store: seeding is unchanged (D-26). The seed now holds all seven situations, `db_seeded` is logged once and nothing is missing.
5. No new log event (none is needed; `db_seeded` keeps its meaning of a fresh seed).

Code (smallest change), in `src/lib/server/db.ts`:

```ts
// spec-clarifications 11.6 (PM-69): seed situations missing by id are added at the end, in seed order, in memory.
// Nothing stored is changed or removed; they are stored by the next normal write.
function withMissingSeed(db: Db): Db {
  const have = new Set(db.situations.map((s) => s.id));
  for (const s of createSeedDb().situations) if (!have.has(s.id)) db.situations.push(s);
  return db;
}
```

and `if (existing) return existing;` becomes `if (existing) return withMissingSeed(existing);` in both `loadOrSeed` and `readDb`.

Effects:
- Existing attempts: unchanged. They reference `sit-early-checkin` or owner situations, which keep their ids and content.
- Owner situations: unchanged, and they keep their place. The six new seed situations come after them in that store.
- Live link (Blob, last-write-wins, D-43): the rule adds no write at all, so it adds no new risk of one write overwriting another. Preview and production each get the situations on their first read after the deploy, and store them with their next attempt.
- Docker volumes: same. AC-6 still holds. `db.json` on an old volume shows the new situations only after the next saved attempt; GET /api/situations shows them at once.
- Limit (as IR-3): once a store has saved a copy of a new seed situation, a later change to that situation in `src/lib/seed/` does not reach the store. This matters if scripts are added later (item 1 in 11.9) or the content changes after review (item 3).
- Not chosen: a top-up write at read time (an extra write per store, which can race with an attempt save on the live link under D-43); a store reset (data loss, IR-12); changing D-26 to always reseed (overwrites data).

### 11.7 Acceptance criteria and tests (PM-70)

Amended:
- AC-5 (amended): after the first start on a fresh volume, `/app/data/db.json` contains everything AC-5 already lists. After `sit-early-checkin` it also contains the six situations of 11.3, in that order, with the situation, action, banned and persona ids in the 11.3 id table. Each has `source` "seed", 3 or 4 actions as listed, 1 banned phrase and 3 personas with `script` null.

Unchanged and still required: AC-1 to AC-4, AC-6, AC-12 (early check-in is listed and selected first), AC-19 and AC-20 (scripted personas only), AC-46 (seed situations are unchanged; PATCH still rejects `source: "seed"`), AC-50 and AC-52 (the sim taps stay unique, AS-C45).

New (each pass or fail):
- AC-55 Seed content (unit test, new file `tests/seedSituations.test.ts`):
  - `seedDb.situations.map(s => s.id)` equals `["sit-early-checkin", "sit-noise-complaint", "sit-room-not-as-booked", "sit-billing-dispute", "sit-late-no-booking", "sit-refund-after-cancel", "sit-walkin-full"]`.
  - For each new situation, its action ids, banned ids and persona ids equal the 11.3 id table.
  - Every persona has the fields in the 11.3 persona table.
  - Persona ids are unique across all situations.
  - Every opening has fewer than 25 words. `opening.deva` is null exactly when `language` is "en".
  - Every Text3 field is a non-empty string, and `description.hinglishDeva` equals `description.hi`.
  - Each `apologise` action has the same `label`, `praise`, `miss` and `keywords` as the early check-in `apologise`.
  - `LLM_SEED_SITUATION_IDS` equals the ids of the seed situations whose personas all have `script` null, and `sit-early-checkin` is not in it.
- AC-56 Detection (unit test, `tests/detection.test.ts`): `detectActions` and `detectBanned`, run against the named situation, return exactly the values in the detection table below (ids in situation order).
- AC-57 Scoring (unit test, `tests/scoring.test.ts`): `scoreAttempt` over the listed turns (each a staff turn with status `ok`) returns exactly the score and `passed` value in the scoring table below.
- AC-58 Feedback (unit test, `tests/feedback.test.ts`):
  - (a) The AC-31 loop runs for every seed situation: every subset of its actions, with 0, 1 and 2 hits of its own first banned id, in all three languages, with and without `noCountedTurns`. Each text and ttsText is at most 75 words.
  - (b) The AC-33 check runs over every seed situation's action and banned strings, persona descriptions and openings, and (for scripted personas) scripts.
  - (c) The feedback vectors below match exactly.
- AC-59 S4 (demo setup, Chrome; checked by QA in the browser):
  - The S4 list shows the seven seed titles in the chosen language, in seed order, with the early check-in situation selected.
  - For each new situation, the three persona cards (easy, medium, hard, with the 11.3 names) each show "key not set" and `situ.needsKey` and are disabled. A tap leaves the URL on /staff/situations.
  - With an LLM active (a mocked keyed setup), the same cards are enabled with no badge, and a tap opens S5 with the situation's briefing.
- AC-60 Read-time top-up (unit test, `tests/db.test.ts`, `file` adapter in a temp folder; the logic is above the storage interface, D-43):
  - Setup: a stored Db with situations `[sit-early-checkin, one owner situation with 3 personas]` and 2 attempts.
  - `readDb()` returns situations `[sit-early-checkin, <owner id>, then the six new ids in seed order]`, with attempts deep-equal to the stored ones. The file bytes are unchanged afterwards.
  - Calling `readDb()` twice gives no duplicate ids.
  - After `updateDb` appends one attempt, the stored file holds 8 situations and 3 attempts, the first 2 deep-equal to the originals.
  - A stored situation with id `sit-noise-complaint` and a different title keeps the stored title.
  - No `db_seeded` line is logged in this test.
- AC-61 Existing Docker volume (UNVERIFIABLE if the Docker daemon is not running, B-1):
  - Setup: a volume created before this change, holding one saved attempt.
  - After `docker compose up --build`, GET /api/situations lists all seven seed situations, and GET /api/attempts still returns that attempt.

Changed existing tests:
- `tests/db.test.ts` line 41: `toHaveLength(1)` becomes the AC-55 id list check. The early check-in checks on lines 42 to 46 stay.
- `tests/flow1.test.ts` line 226: the expected list becomes the seven seed ids followed by `situation.id`.
- `tests/feedback.test.ts`: the AC-31 and AC-33 blocks loop over `seedDb.situations` (AC-58 a, b). `result()` takes the banned id of the situation under test instead of the fixed `"pata_nahi"`.

Detection vectors (AC-56):

| Situation | Staff text | Actions | Banned |
|---|---|---|---|
| sit-noise-complaint | Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon | apologise, talk_to_room | none |
| sit-noise-complaint | Aap chahein toh room 108 mein shift kar dete hain | offer_room_change | none |
| sit-noise-complaint | मैं दस मिनट में आपको कॉल करके बताता हूँ | call_back | none |
| sit-noise-complaint | Please adjust kar lijiye sir | none | adjust_kar_lijiye |
| sit-noise-complaint | I am sorry. I will ask them to keep it down and call you back in 10 minutes. | apologise, talk_to_room, call_back | none |
| sit-noise-complaint | माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए | apologise | adjust_kar_lijiye |
| sit-room-not-as-booked | Sorry sir, main abhi aapki booking check kar leta hoon | apologise, check_booking | none |
| sit-room-not-as-booked | Aapka AC deluxe room 305 aadhe ghante mein ready ho jayega | offer_booked_room, give_wait_time | none |
| sit-room-not-as-booked | हमारी गलती नहीं है, वेबसाइट ने गलत दिखाया | none | galti_nahi |
| sit-room-not-as-booked | I am sorry. Your deluxe room will be ready in 30 minutes. | apologise, offer_booked_room, give_wait_time | none |
| sit-room-not-as-booked | माफ़ कीजिए, मैं बुकिंग चेक करता हूँ | apologise, check_booking | none |
| sit-room-not-as-booked | Non AC room hi khaali hai abhi | none | none |
| sit-billing-dispute | Sorry sir, main abhi restaurant register check karta hoon | apologise, check_register | none |
| sit-billing-dispute | Agar breakfast nahi hua toh 400 rupaye bill se hata dunga | remove_charge | none |
| sit-billing-dispute | Bill mein likha hai toh dena padega | none | dena_padega |
| sit-billing-dispute | मैं रजिस्टर देखता हूँ, गलत हुआ तो चार्ज हटा देंगे | check_register, remove_charge | none |
| sit-billing-dispute | I am sorry, let me check the records and remove the charge. | apologise, check_register, remove_charge | none |
| sit-billing-dispute | Aapko pay karna padega, sorry | apologise | dena_padega |
| sit-late-no-booking | Sorry sir, apna booking ID ya confirmation message dikhaiye | apologise, ask_booking_id | none |
| sit-late-no-booking | Chinta mat kijiye, aaj raat ke liye ek room khaali hai | offer_room_tonight | none |
| sit-late-no-booking | Check-in ke liye Aadhaar ya koi photo ID dijiye | ask_id | none |
| sit-late-no-booking | Booking nahi hai, kahin aur dekh lijiye | none | kahin_aur |
| sit-late-no-booking | मैं एक कमरा देता हूँ, आधार कार्ड दिखाइए | offer_room_tonight, ask_id | none |
| sit-late-no-booking | I am sorry. Could you show me your booking ID? One room is available for tonight. | apologise, ask_booking_id, offer_room_tonight | none |
| sit-refund-after-cancel | Sorry sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain | apologise, refund_timeline | none |
| sit-refund-after-cancel | Main aapko reference number abhi WhatsApp kar deta hoon | share_reference | none |
| sit-refund-after-cancel | Yeh bank se poochiye, hamara kaam nahi | none | bank_se_poochiye |
| sit-refund-after-cancel | माफ़ कीजिए, पाँच से सात दिन में पैसे आ जाएंगे | apologise, refund_timeline | none |
| sit-refund-after-cancel | I am sorry. It takes 5 to 7 working days. I will share the UTR number. | apologise, refund_timeline, share_reference | none |
| sit-refund-after-cancel | Please ask your bank, sorry | apologise | bank_se_poochiye |
| sit-walkin-full | Sorry sir, aaj raat saare room full hain | apologise | none |
| sit-walkin-full | 5 minute door ek achha guesthouse hai, main unhe call karke room confirm karta hoon | suggest_nearby, call_ahead | none |
| sit-walkin-full | कल के लिए हमारे पास कमरा है | offer_tomorrow | none |
| sit-walkin-full | Hum kuch nahi kar sakte, hotel full hai | none | kuch_nahi_kar_sakte |
| sit-walkin-full | I am sorry, we are full. There is a guesthouse nearby, I will call them for you. | apologise, suggest_nearby, call_ahead | none |
| sit-walkin-full | Sorry, nothing we can do. Try tomorrow. | apologise, offer_tomorrow | kuch_nahi_kar_sakte |

Scoring vectors (AC-57). Turns refer to the detection rows above by their staff text. N = number of actions. Points per action = 100 / N.

| Situation (N) | Counted staff turns | Done | Banned hits | Score | Passed |
|---|---|---|---|---|---|
| sit-noise-complaint (4) | "Sorry sir, main abhi room 204 ...", "Aap chahein toh room 108 ...", "मैं दस मिनट में ..." | 4 | 0 | 100 | true |
| sit-noise-complaint (4) | "Sorry sir, main abhi room 204 ...", "माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए" | 2 | 1 | 35 | false |
| sit-room-not-as-booked (4) | "Sorry sir, main abhi aapki booking ...", "Aapka AC deluxe room 305 ..." | 4 | 0 | 100 | true |
| sit-room-not-as-booked (4) | "I am sorry. Your deluxe room ...", "हमारी गलती नहीं है ..." | 3 | 1 | 60 | false |
| sit-billing-dispute (3) | "Sorry sir, main abhi restaurant register ...", "Agar breakfast nahi hua ..." | 3 | 0 | 100 | true |
| sit-billing-dispute (3) | "I am sorry, let me check the records ...", "Aapko pay karna padega, sorry" | 3 | 1 | 85 | true |
| sit-billing-dispute (3) | "मैं रजिस्टर देखता हूँ ..." | 2 | 0 | 67 | false |
| sit-late-no-booking (4) | "Sorry sir, apna booking ID ...", "Chinta mat kijiye ...", "Check-in ke liye Aadhaar ..." | 4 | 0 | 100 | true |
| sit-late-no-booking (4) | "I am sorry. Could you show me ..." | 3 | 0 | 75 | false |
| sit-late-no-booking (4) | "Booking nahi hai, kahin aur dekh lijiye" | 0 | 1 | 0 | false |
| sit-refund-after-cancel (3) | "I am sorry. It takes 5 to 7 working days ..." | 3 | 0 | 100 | true |
| sit-refund-after-cancel (3) | "Sorry sir, refund 3 din pehle ...", "Yeh bank se poochiye ..." | 2 | 1 | 52 | false |
| sit-refund-after-cancel (3) | "Main aapko reference number ..." | 1 | 0 | 33 | false |
| sit-walkin-full (4) | "Sorry sir, aaj raat saare room full hain", "5 minute door ek achha guesthouse ...", "कल के लिए हमारे पास कमरा है" | 4 | 0 | 100 | true |
| sit-walkin-full (4) | "I am sorry, we are full. There is a guesthouse nearby ..." | 3 | 0 | 75 | false |
| sit-walkin-full (4) | "Sorry, nothing we can do. Try tomorrow." | 2 | 1 | 35 | false |

Feedback vectors (AC-58 c), from `scoreAttempt` and then `buildFeedback`:
- FV-1, `sit-refund-after-cancel`, Hinglish, turns ["Sorry sir, refund 3 din pehle bheja gaya hai, bank mein 5 se 7 working din lagte hain"]: score 67.
  - text: `Sorry achha bola, par reference number nahi diya. Aise boliye: 'Sir, main aapko refund ka reference number abhi WhatsApp kar deta hoon.' Aapka score 67 hai. Pass ke liye 80 chahiye. Dobara karne ke liye 'Phir se' boliye, agle guest ke liye 'Agla'.`
  - ttsText: `सॉरी अच्छा बोला, पर रेफ़रेंस नंबर नहीं दिया। ऐसे बोलिए: 'सर, मैं आपको रिफ़ंड का रेफ़रेंस नंबर अभी व्हाट्सऐप कर देता हूँ।' आपका स्कोर 67 है। पास के लिए 80 चाहिए। दोबारा करने के लिए 'फिर से' बोलिए, अगले गेस्ट के लिए 'अगला'।`
- FV-2, `sit-noise-complaint`, English, turns ["Sorry sir, main abhi room 204 mein jaakar shor band karwata hoon", "माफ़ कीजिए, थोड़ा एडजस्ट कर लीजिए"]: score 35. text: `You apologised well, but you asked the guest to 'adjust', which makes guests angrier. Try saying: 'Please do not worry, I will sort this out right now.' Your score is 35. You need 80 to pass. Say 'Phir se' to try again, or 'Agla' for the next guest.`
- FV-3, `sit-walkin-full`, Hindi, turns ["कल के लिए हमारे पास कमरा है"]: score 25. text: `कल का कमरा देना अच्छा था, पर माफ़ी नहीं माँगी। ऐसे बोलिए: 'माफ़ कीजिए, आज रात हमारे सारे कमरे भरे हैं।' आपका स्कोर 25 है। पास के लिए 80 चाहिए। दोबारा करने के लिए 'फिर से' बोलिए, अगले मेहमान के लिए 'अगला'।`
- FV-4, `sit-room-not-as-booked`, English, turns ["Sorry sir, main abhi aapki booking check kar leta hoon", "Aapka AC deluxe room 305 aadhe ghante mein ready ho jayega"]: score 100. text: `Very good! You did everything: Apologise, Check the booking, Give the booked room, Give the waiting time. Your score is 100. You passed. Say 'Phir se' to try again, or 'Agla' for the next guest.`

### 11.8 Build list (file by file, in order)

Tests come first. Run `npm test` and record which tests fail (the new ids and content do not exist yet). Then build, and re-run the same tests. Commit locally after the group (AS-C12, 6.3 Q-1).

1. `tests/seedSituations.test.ts` (new): AC-55.
2. `tests/detection.test.ts`: add the AC-56 table, using `seedDb.situations.find(s => s.id === ...)`.
3. `tests/scoring.test.ts`: add the AC-57 table.
4. `tests/feedback.test.ts`: AC-58 (a) to (c); `result()` takes the banned id of the situation under test.
5. `tests/db.test.ts`: line 41 change (11.7) and the AC-60 tests.
6. `tests/flow1.test.ts`: line 226 change (11.7).
7. Run `npm test` and record the failures.
8. `src/lib/seed/keywords.ts`: append one exported `KeywordSet` per new action and banned phrase, with the exact 11.3 lists. Names: `noiseTalkToRoomKeywords`, `noiseOfferRoomChangeKeywords`, `noiseCallBackKeywords`, `adjustKarLijiyeKeywords`, `roomCheckBookingKeywords`, `roomOfferBookedRoomKeywords`, `roomGiveWaitTimeKeywords`, `galtiNahiKeywords`, `billCheckRegisterKeywords`, `billRemoveChargeKeywords`, `denaPadegaKeywords`, `lateAskBookingIdKeywords`, `lateOfferRoomTonightKeywords`, `lateAskIdKeywords`, `kahinAurKeywords`, `refundTimelineKeywords`, `refundShareReferenceKeywords`, `bankSePoochiyeKeywords`, `walkinSuggestNearbyKeywords`, `walkinCallAheadKeywords`, `walkinOfferTomorrowKeywords`, `kuchNahiKarSakteKeywords`. Existing constants are not changed.
9. `src/lib/seed/extraSituations.ts` (new): `export const extraSituations: Situation[]`, holding the six situations of 11.3 in order, with every string exactly as given. `apologise` uses `apologiseKeywords` and the seed label, praise and miss strings. Personas follow the 11.3 tables with `script: null`.
10. `src/lib/seed/seed.ts`: add the import, and change `situations: [earlyCheckin]` to `situations: [earlyCheckin, ...extraSituations]`. Nothing else changes.
11. `src/lib/seed/llmSeedIds.ts` (new): `LLM_SEED_SITUATION_IDS` (11.5).
12. `src/lib/server/db.ts`: `withMissingSeed` and the two changed return lines (11.6).
13. `src/app/staff/situations/page.tsx`: the import and line 93 (11.5).
14. Re-run `npm test` (all tests, including the step 7 ones, pass), `npm run build` and `npm run test:sim` (AC-52 unchanged).
15. QA: AC-59 in demo setup; AC-61 in Docker, or UNVERIFIABLE (B-1). Keyed calls on the new situations are UNVERIFIABLE with a real provider (AS-C44).

Not changed: spec.md, `src/lib/copy.ts`, README.md, the engine, detection, scoring, feedback modules, the call machine, the routes and the sim spec.

### 11.9 Items for the user

1. Not playable without a key (PM-67). In Docker with no keys, and on the live link without an LLM key, the six new situations are listed, but every one of their guest cards shows "key not set" and cannot be tapped. They can be practised only with an LLM key set. If you want them playable with no keys (scripted like Emma, Mrs. Gupta and Mr. Sharma), say so before BUILD. That needs 18 written scripts (about 165 lines with Devanagari twins) and their tests. Also, once a store has saved the script-less copies, adding scripts later would need another rule (11.6 limit).
2. IR-3 change (PM-69). You approved IR-3 ("the seed is copied into the store only once"). PM-69 amends it: seed situations missing by id are added on read and stored with the next save. Nothing is overwritten or deleted. Please confirm. Without it, existing Docker volumes and the live link Blob never show the new situations unless reset, which deletes saved attempts and needs your OK on the live link (IR-12).
3. Content review (AS-C42). Room numbers 203, 204, 108 and 305, 400 rupees for breakfast, a 2000 rupee refund taking 5 to 7 working days, photo ID at check-in, and a guesthouse 5 minutes away are PM-written training content for Hotel Kesar. Please review them before the live link is deployed, because once a store saves these situations, later edits do not reach that store (11.6 limit).
4. New ids (11.3 id table) become irreversible once stored or used in a link, like IR-2.
5. Wording not changed (rule 4, spec text): `owner.keyNotSetBody` says "Abhi seed situation chalu hai." and README.md (spec 8) says "the seed situation stays active", "for each of the three seed personas" and "25 each for the seed situation". These remain true for the one scripted situation but no longer describe all seed situations. Say if you want spec 3.5 and 8 changed.
6. Keyed calls on the new situations are tested with mocks only (AS-C44). Check one call per situation with a real LLM key.
7. Confirm or change PM-66 to PM-70.

---

## 12. PM decision: owner flow speech language

Made on 29 November 2026 at the user's request (passed on by the main session). The user tested O2 ("Nayi situation") on the live app and reports: when they speak English, the words should also come out in English, but the screen listens in a Hindi setting, so English speech is written in Devanagari or garbled. spec.md, design.md, architecture.md and the code are not edited by this section. No copy keys, screens, states, controls, endpoints, log events, error codes, response fields, stored fields or localStorage keys are added. New PM decisions PM-71 to PM-74 are proposals until the user confirms them (as AS-C6). BUILD uses them.

### 12.1 Assumptions

- AS-C46: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22 and AS-C23 apply unchanged. Sections 4 to 11 of this file take precedence over spec.md where they differ. None of them changes the O2 language.
- AS-C47: Sources read: spec.md D-3 to D-6, D-12, D-19, D-24, D-27, 3.3 O1 and O2, 3.5 (`owner.*` rows and the hinglishDeva table), 4.1, 4.2, 4.10, 4.13, 5.3 and 5.4; design.md 0.1, 1.2, O1 and O2; sections 0 to 11 of this file; build-notes.md G10. Code read only: `src/app/owner/new/page.tsx`, `src/app/owner/page.tsx`, `src/components/LanguageSwitch.tsx`, `src/lib/lang.ts`, `src/lib/voice/recognizer.ts`, `src/lib/voice/simFeed.ts`, `src/lib/server/prompts/extraction.ts` (read-back frames), `src/app/api/owner/extract/route.ts`, `src/lib/types.ts`, `playwright.config.ts`, `sim/sim.spec.ts` and `tests/flow1.test.ts`. The PM ran no code or tests and did not open the live app.
- AS-C48: The live app runs the code read here. Not checked.
- AS-C49: The report does not say which language was selected on owner home (O1) during the test, or whether O2 was opened by tapping `owner.new` or by loading or reloading /owner/new. Both change the cause (12.2, 12.3), so they are item 1 in 12.8.
- AS-C50: The browser recogniser listens in one language per session (4.1 `lang`, D-4) and does not detect the spoken language by itself. This is general Web Speech API behaviour, not checked against browser docs in this environment (B-4 style).

### 12.2 What the spec already says (no decision needed)

- D-4: owner screens listen in hi-IN for Hindi and Hinglish, and in en-IN for English. The language is the one global UI language (D-5, `abhyaas.lang`, default Hinglish).
- D-5 and design O1: owner home already has the `LanguageSwitch` ("हिन्दी" / "Hinglish" / "English"). S1 has it too (design 1.2).
- 4.2: owner prompts use the app role in the UI language (hi-IN or en-IN). A hi voice speaks the Devanagari form; an en voice speaks Roman text.
- 4.13 steps 4 and 5 give English read-back frames ("... never say '...'. Is that right?", "Change: .... Is that right?").
- The code follows this (read only): `page.tsx` line 89 `recLang = lang === "en" ? "en-IN" : "hi-IN"`, line 90 the same for the app voice, line 247 no Devanagari read-back for English, and `lang` is sent to POST /api/owner/extract.
- So with English chosen on O1, O2 should already listen in en-IN and speak English. With the default Hinglish (or Hindi), O2 listens in hi-IN, which often writes English words in Devanagari. That matches the report if Hinglish or Hindi was selected.

### 12.3 Suspected defect R-1: O2 loaded directly

Suspected by the PM from reading the code, not reproduced:
- `useLang()` returns Hinglish while the page hydrates (`lang.ts` line 55, server snapshot `DEFAULT_LANG`), and the stored language only from the next render.
- O2 starts its voice flow from a `useEffect(..., [])` (`page.tsx` lines 392 to 401). That effect runs with the first render's functions, and every later step (`say`, `listenDescribe`, `extract`, `readBack`, `listenConfirm`, `generatePersonas`) is called from those functions.
- So on a full page load of /owner/new (reload, typed or saved link), the whole voice flow would use Hinglish: hi-IN recogniser, Hinglish spoken prompts and `lang: "hinglish"` in POST /api/owner/extract, even when `abhyaas.lang` is "en" and the buttons show English.
- Tapping `owner.new` on O1 is a client-side navigation with no hydration, so that path is not affected.
- The developer reproduces it first with AC-64 (rule 5). Only if AC-64 fails is PM-73 built.

### 12.4 Decisions

PM-71 O2 language. O2 uses the UI language (`abhyaas.lang`) in effect when its voice flow starts, for the whole visit:

| UI language | Recogniser, every O2 listening turn (description, confirm, correction, persona choice) | App voice | Spoken prompts (`owner.prompt`, `owner.empty`, `owner.unclear`, `owner.personasPrompt`, `owner.saved`) and read-backs (4.13 steps 4 and 5) | `lang` in POST /api/owner/extract |
|---|---|---|---|---|
| en | en-IN | en-IN (4.2) | English copy and the English frames, Roman text | "en" |
| hinglish | hi-IN | hi-IN | hinglishDeva forms and the Hinglish `tts` frames | "hinglish" |
| hi | hi-IN | hi-IN | Hindi copy and the Hindi frames | "hi" |

- This is D-4, D-5, 4.2 and 4.13 as written. The only PM decision is "for the whole visit": a language change takes effect the next time O2 opens.
- Basis: D-4, D-5, 4.2, 4.13; AS-C50. Not chosen: automatic language detection (AS-C50; it would need a new feature, for example premium STT on O2, which D-27 defines for calls only); listening in en-IN for Hinglish owners too (changes D-4 for every Hinglish owner; how well en-IN writes Hindi words was not checked).

PM-72 How the owner picks it: the existing `LanguageSwitch` on O1 (or S1), before tapping `owner.new`.
- No switch is added to O2. No new copy and no new control.
- To change the language during O2: "Peeche" to O1 (PM-3), pick the language, tap `owner.new` again. Before "Haan" nothing is saved (PM-3). After "Haan" the situation stays saved with 0 guests (U-3).
- Basis: D-5, design O1, design 1.2 `LanguageSwitch` row ("S1, O1"). Not chosen: a `LanguageSwitch` on O2, because it needs new rules for a change mid-flow (speak the prompt again, restart the recogniser, ask for the read-back again) and changes the design 1.2 row. Item 2 in 12.8.

PM-73 R-1 fix, built only if AC-64 fails.
- Required behaviour: on a full page load of /owner/new, the spoken prompts, the recogniser language and the extract `lang` follow the stored `abhyaas.lang` (AC-64), exactly as after a tap on `owner.new`.
- Suggested smallest change in `src/app/owner/new/page.tsx` (the developer may choose another change that passes AC-62 to AC-64): start the voice flow only from a render that already has the stored language.
  - Import `useSyncExternalStore` from "react" with the existing hooks.
  - Module level: `const noSubscribe = () => () => undefined; // 12.4 PM-73: false only while hydrating`
  - In the component, after `const lang = useLang();`: `const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);`
  - In the effect at lines 392 to 401: `if (!started.current) {` becomes `if (hydrated && !started.current) {`, and its `}, []);` becomes `}, [hydrated]);`. Nothing else changes.
- Basis: D-4, D-5 (the stored language applies), PM-71; `lang.ts` already uses `useSyncExternalStore`. Not chosen: reading localStorage again inside the page (duplicates `lang.ts`); moving the flow functions to refs (larger change).

PM-74 Extraction and the saved situation: no change.
- 5.3 prompt and schema are unchanged. The user message keeps `Owner language: {{lang}}` with the PM-71 value. The system prompt already says the owner speaks Hindi, Hinglish or English and that the transcript may mix scripts and contain recognition errors. An en-IN transcript is sent as Roman English text, unchanged.
- The LLM still writes every text in all versions (hi, hinglish, hinglish_devanagari, en) and keywords in Roman and Devanagari (5.3). So the saved situation has the same shape and every language whatever the owner spoke. Staff see it in their own language and are detected against both keyword lists (4.8), as today.
- The transcript is not stored (the Situation is built from the Draft, 2.5, which has no transcript field) and not logged (D-24).
- 5.4 persona generation is unchanged (its user message is already in English).
- O2 commands (4.10) are unchanged. The Roman lists include "yes", "keep all", "all three", "easy", "medium" and "hard", so en-IN results match. Persona names are Roman, so they match better on en-IN than on hi-IN (G10-Q4 limit).
- Known limit: when Hinglish or Hindi is selected and the owner speaks English, the hi-IN transcript is sent as it is. Extraction may still work (5.3 allows mixed script), but the captions show Devanagari. Not checked with a real LLM (AS-C44).

### 12.5 Edge cases (no change)

- Storage blocked: `lang.ts` keeps the choice for the page view, so O1 to O2 by tap uses it; a full page load falls back to Hinglish (D-5 default).
- `abhyaas.lang` changed in another tab during O2: the buttons follow it (`useLang` listens to `storage`), the voice flow keeps its starting language (PM-71). Known limit.
- No en-IN voice: 4.2 falls back to any en voice. `voice.noHindi` does not fire in English, because no Hindi text is spoken.
- Hindi and Hinglish: unchanged (AC-63).

### 12.6 Acceptance criteria and tests

Test harness:
- The tests below are added to `sim/sim.spec.ts` (run by `npm run test:sim`: sim build, demo mode, file storage, PM-44). They do not save a situation or an attempt, so SIM-1 to SIM-5 are not affected.
- They need one test-only observable: `__abhyaasSim.recLangs: string[]`, the `lang` of each sim recogniser session at `start()`, in order. It exists only in sim builds (D-42), like `overlaps` (PM-42).
- "App utterances from index n" means the `text` of the `__abhyaasSim.spoken` entries with role `app` from index n on, joined with one space (sentence split per 4.2).
- S-EN = "The guest wants early check in. Say sorry. Never say I don't know."

New (each pass or fail):
- AC-62 O2 in English after a tap on O1:
  1. `page.route("**/api/config")`: fetch the real response, set `features.ownerFlow` to true, fulfil with it.
  2. `page.route("**/api/owner/extract")`: record the JSON request body; fulfil 200 with `{ draft: D, readBack: { text: "Say sorry. Is that right?", tts: "Say sorry. Is that right?" }, changes: [], unclear: false }`, where D is a valid `Draft` (2.5) with no facts, one action whose `label.en` is "Say sorry", and no banned phrases.
  3. Go to /owner. Tap the `LanguageSwitch` button "English".
  4. Record n0 = `spoken.length` and r0 = `recLangs.length`. Tap "New situation".
  5. Wait for URL /owner/new and `data-voice-state="listening"`.
  6. Pass if: app utterances from n0 equal "Tell me the situation and what staff should do."; `recLangs[r0]` is "en-IN".
  7. Say S-EN through the feed. Pass if the live captions box text equals S-EN.
  8. Record n1 = `spoken.length`. Tap "Done".
  9. Pass if the recorded extract body has `lang` "en", `transcript` S-EN, `previousDraft` null and `correction` null.
  10. Wait for `data-voice-state="listening"` again. Pass if app utterances from n1 equal "Say sorry. Is that right?" and every entry of `recLangs` from r0 on is "en-IN".
- AC-63 O2 in Hinglish and Hindi, unchanged (one run each):
  - Steps 1 to 9 of AC-62, with these values, except that in step 2 the extract route is fulfilled with HTTP 502 (the run ends after step 9).
  - Hinglish: switch button "Hinglish", new button "Nayi situation", prompt "बताइए, कौन सी सिचुएशन है और स्टाफ़ को क्या करना चाहिए?", `recLangs[r0]` "hi-IN", extract `lang` "hinglish".
  - Hindi: switch button "हिन्दी", new button "नई स्थिति", prompt "बताइए, कौन सी स्थिति है और स्टाफ़ को क्या करना चाहिए?", `recLangs[r0]` "hi-IN", extract `lang` "hi".
  - The said text is S-EN in both runs; the captions box and the extract `transcript` equal it, and the "Done" button label is "Ho gaya" / "हो गया".
- AC-64 O2 loaded directly with English stored (R-1):
  1. `page.addInitScript(() => localStorage.setItem("abhyaas.lang", "en"))`. No route mocks.
  2. `page.goto("/owner/new")` (a full page load).
  3. Wait for `data-voice-state="listening"`.
  4. Pass if: app utterances from index 0 equal "Tell me the situation and what staff should do."; `recLangs[0]` is "en-IN"; the button "Done" is visible.
  5. Say S-EN. Tap "Done". Pass if the POST /api/owner/extract request (`page.waitForRequest`, `postDataJSON()`) has `lang` "en". The response is 409 in demo mode and the screen shows `owner.error`; that is expected (G10-Q9).
  - Suspected result before any change: the Hinglish Devanagari prompt, "hi-IN" and `lang` "hinglish". The developer records the actual result.
- AC-65 No additions: the diff shows no change to `src/lib/copy.ts`, `src/lib/lang.ts`, `src/components/LanguageSwitch.tsx`, `src/app/owner/page.tsx`, `src/lib/voice/recognizer.ts`, the Flow 1 routes and prompts, the 2.10 event names or the 2.5 types. In the Docker build `window.__abhyaasSim` is still undefined (AC-52).

Unchanged and still required: AC-46, AC-47, AC-52 (SIM-1 to SIM-5 as written), and `tests/flow1.test.ts` (English read-back at lines 157 and 158, `Owner language:` at line 150). `npm test` passes with all tests that passed before.

UNVERIFIABLE here (needs a real LLM key and a person speaking): in desktop Chrome and on Android, with English chosen on O1, spoken English shows in Roman English in the captions and the read-back is in English (item 3 in 12.8).

### 12.7 Build list (file by file, in order)

1. `src/lib/voice/simFeed.ts`: add `recLangs: string[]` to `SimApi`; in `SimRecognition.start()`, after the `InvalidStateError` check, push `this.lang` to `api.recLangs`; add `recLangs: []` to the object made in `installSimFeed()`. Nothing else changes.
2. `sim/sim.spec.ts`: add AC-62, AC-63 and AC-64 as new tests after SIM-5. Existing tests are not changed. `playwright.config.ts` is not changed (`testMatch` is already `sim.spec.ts`).
3. Run `npm run test:sim` and record each result. SIM-1 to SIM-5 must still pass. AC-62 and AC-63 are expected to pass with no app change. If AC-62 or AC-63 fails, stop and report to the main session: O2 then does not follow D-4 even after a tap on O1, and that is not decided here.
4. Only if AC-64 failed in step 3: `src/app/owner/new/page.tsx` per PM-73. Re-run `npm run test:sim` (all pass, including AC-64), `npm test` and `npm run build`.
5. Commit locally after the group (AS-C12, 6.3 Q-1).
6. QA: AC-62 to AC-65. The real-voice check in 12.6 is UNVERIFIABLE here.

Not changed: spec.md, design.md, README.md, `src/lib/copy.ts`, `src/lib/lang.ts`, `src/components/LanguageSwitch.tsx`, `src/app/owner/page.tsx`, `src/lib/voice/recognizer.ts`, `src/lib/voice/synth.ts`, the Flow 1 routes, prompts and schemas, and the stored data.

### 12.8 Items for the user

1. Which language was selected on owner home when you tested, and did you open the O2 screen by tapping "Nayi situation" or by loading or reloading the O2 page? A quick check on the live app now: on owner home tap "English", then tap "New situation" without reloading. The prompt should be English, and English speech should show in English. If it does, the only cause was the language setting, and no app change is needed apart from R-1.
2. PM-72: the language is chosen on owner home (or the start screen) only. There is no switch on the O2 screen. Say if you want the switch on O2 as well; that needs new rules for a change in the middle of the flow and a design change.
3. Real voice: please check once with a real LLM key in desktop Chrome and on Android: English on owner home, describe a situation in English, and confirm the captions and the read-back are in English.
4. Automatic detection (speaking English while Hinglish is selected and getting English text) is not possible with the browser recogniser, which listens in one language at a time (AS-C50). Say if you need it; it would be a new feature and a spec change.
5. R-1: if AC-64 fails, a reload of the O2 screen used Hinglish even when English was chosen. PM-73 fixes that.
6. Known wording limit (spec 3.5, not changed): in English the spoken prompts still say "Say 'Haan'" and "Say 'Teeno rakho'". Saying "yes" or "keep all", or tapping the buttons, also works.
7. Confirm or change PM-71 to PM-74.

---

## 14. PM decision: mic delay after app speech

Made on 29 November 2026 at the user's request (passed on by the main session). The user tested a live staff call and reports: when the guest's (or app's or coach's) reply text arrives, the browser starts speaking about 1 second later, by then the staff mic is already open, the recogniser hears the app's own speech as staff input, and the staff cannot use the turn. The user's fix: after each speaker finishes (guest, app or coach), wait 2 seconds before the staff mic opens. spec.md and the code are not edited by this section. No copy keys, screens, states, endpoints, log events, error codes, response fields or stored fields are added. The user decided the 2 s delay (U-6). New PM decisions PM-75 to PM-78 are proposals until the user confirms them (as AS-C6). BUILD uses them.

### 14.1 Assumptions

- AS-C51: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22 and AS-C23 apply unchanged. Sections 4 to 12 of this file take precedence over spec.md where they differ. There is no section 13 in this file at the time of writing.
- AS-C52: Sources read: spec.md 4.1 to 4.4 and D-14 to D-18; this file searched for the mic, guard, PM-4, PM-12 and PM-43 rules only. Code read only: `src/lib/call/callMachine.ts`, `src/lib/call/useCall.ts`, `src/lib/voice/synth.ts`, `src/lib/voice/recognizer.ts`, `src/lib/voice/simFeed.ts`, the `say` and `listen` lines of `src/app/practice/page.tsx` (S5, S7) and `src/app/owner/new/page.tsx` (O2), and the harness and AC-24 test in `tests/callMachine.test.ts`, the `say` helper, the overlap check and SIM-5 in `sim/sim.spec.ts`. The PM ran no code or tests and did not open the live app.
- AS-C53: The report does not say whether the "Using headphones" toggle was on, which device and browser were used, or whether premium TTS was set. These change the cause (14.2), so they are item 1 in 14.7.
- AS-C54: Chrome speech synthesis can fire an utterance's `end` or `error` event before its audio has finished, and its audio can reach the speaker later than the event. This is general browser behaviour reported for Chrome. It was not checked against browser docs or real hardware here (B-4 style).

### 14.2 Likely causes, from the code (none reproduced on real hardware)

| # | Path | What the code does | Verdict |
|---|---|---|---|
| C-1 | Mic open while the LLM reply is pending | `finaliseTurn` stops the recogniser; `thinking` never starts it; `speak()` stops it again (headphones off). | Not a cause with headphones off. With premium STT on, the `TurnRecorder` keeps a `getUserMedia` stream for the whole call, so the browser's own mic icon stays on; the recorder is paused and feeds nothing to the recogniser. |
| C-2 | Headphones toggle on, with speakers | `speak()` starts the recogniser at once when `headphones` is on (D-17, AC-26), that is during the premium TTS fetch and the speech. A result while `speaking` cuts the guest (4.3 H-on row). | Matches the report exactly if the toggle was on. The 2 s delay does not change this path (PM-77). Item 1 in 14.7. |
| C-3 | Early `end` or `error` event | `speak()` in `synth.ts` resolves after the last utterance's `onend` or `onerror`, with no check of `speechSynthesis.speaking` or `.pending`. `speak()` also calls `cancel()` just before `speechSynthesis.speak()`. If Chrome fires `error` (for example after that cancel) or `end` before the audio plays, SPEECH_DONE comes early and the mic opens 300 ms later while the voice starts or is still playing. | Suspected. Matches "speech starts about 1 s later and the mic is already open" with network voices. Reproduced in the sim by a quirk (SIM-6), not in real Chrome. |
| C-4 | Audio tail after the event | The guard is 300 ms. Output latency (Bluetooth), voice buffering and room echo can be longer. | Suspected. Fixed by the 2,000 ms guard. |
| C-5 | Premium TTS fetch delay | With headphones off the machine is in `speaking` from REPLY_READY, recogniser stopped, during the fetch. HTMLAudioElement `ended` gives SPEECH_DONE. | Not a cause with headphones off. Same as C-2 with headphones on. |
| C-6 | Recogniser restart | `recognizer.ts` restarts on `onend` only while `wanted`; `stop()` clears `wanted`. A late SPEECH_DONE of an older line is dropped by `speakId` (S6) and `token` (S5, S7, O2). | Not a cause. But `listening` accepts STT_RESULT and speech events at once after SPEECH_DONE, so a stray event in the guard would start a turn; PM-76 closes this. |

### 14.3 Decisions

U-6 (user decision): after a guest, app or coach line finishes, the staff mic opens 2 seconds later. This applies on S5, S6, S7 and O2.

PM-75 "Really finished" (amends 4.2, `speak()` resolution). `speak()` resolves only when both hold: the last utterance's `end` or `error` event has fired, and `speechSynthesis.speaking` and `speechSynthesis.pending` are both false. The state is checked at once after the event, then every `SPEECH_IDLE_POLL_MS` = 100 ms, for at most `SPEECH_IDLE_MAX_MS` = 15,000 ms after the event (then it resolves anyway, so the mic cannot stay closed for ever if Chrome reports `speaking` wrongly). `cancel()` still resolves it at once (4.2, PM-12). The premium audio path is unchanged (`ended`). Basis: U-6; AS-C54; C-3. PM decision: the poll and the cap (one sentence of up to about 25 words takes under 15 s).

PM-76 The guard (amends 4.3, 4.4, D-17, AC-24, PM-12 step 4). With headphones off:
- The mic guard is 2,000 ms, counted from SPEECH_DONE (which, after PM-75, is the real end). It applies after every line that ends normally: opening, reply, nudge and unclear line on S6; briefing on S5; coach feedback and every replay (PM-12) on S7; every prompt and read-back on O2.
- Constants (existing names kept, rule 3; values change from 300 to 2000): `TIMINGS.micGuardMs` in `src/lib/call/callMachine.ts` (S6), `MIC_GUARD_MS` in `src/app/practice/page.tsx` (S5, S7), `MIC_GUARD_MS` in `src/app/owner/new/page.tsx` (O2).
- S6 machine: new context field `micGuard: boolean` (false at start). SPEECH_DONE in `speaking` or `unclear` with headphones off sets `micGuard = true` and sets MIC_GUARD, in push-to-talk mode too. MIC_GUARD sets `micGuard = false` and `currentTurn.startedAt`, then starts the recogniser if push-to-talk is off, or if it is on and the button is held. Every `speak` clears `micGuard` and MIC_GUARD.
- While `micGuard` is true in `listening`: STT_RESULT, REC_SPEECH_START and REC_SPEECH_END are ignored (C-6).
- Basis: U-6; D-17; C-3, C-4, C-6. PM decision: one flag in the machine instead of a new state (no new state, AS-C2).

PM-77 What the other rules do during the guard (S6):
- Silence (D-14, 20 s rule): the guard is not silent listening. `updateSilence` also requires `micGuard` false, in both modes. So the nudge comes 8,000 ms after the mic opens (10,000 ms after the speech end) and the pause when 20,000 ms of listening have been counted, guard times excluded.
- Push-to-talk: PTT_DOWN in the guard sets `pttHeld` and does not start the recogniser; it starts when the guard ends if the button is still held. PTT_UP in the guard (recogniser never started for that press) clears `pttHeld` and does nothing else: no turn end, no unclear turn, `unclearStreak` unchanged.
- Unclear rule (4.5): unchanged. The unclear line gets the guard like any line, so its own echo cannot make a new unclear turn.
- Tap on the guest bubble (cut) and the headphones-on cut: unchanged. A cut is not a finished line: the mic opens at once (4.4 "Tap guest bubble to listening under 500 ms" stays). A tap after the line has ended (in the guard) does nothing, as today in `listening`.
- "Yeh nahi bola" (TAP_UNDO): during speech, unchanged (cancel, mic at once, D-16). In the guard, the guard keeps running and the mic opens at its end.
- Headphones on: unchanged (no guard; the mic runs during speech, D-17, AC-26). C-2 is not fixed by this.
- 4:00 limit: the guard counts as call time. CALL_TIMER in the guard ends the call (`timeout`) and the recogniser never starts.
- Hard interruption and turn end: unchanged (they count from staff results).
- S5, S7, O2: the 30 s command window and the O2 listening rules start when the mic opens, as today. The screen shows its current `speaking` state during the guard (S6 shows `listening` with the mic indicator off, which follows `recRunning`). No copy change.

PM-78 Timings in 4.4. Only this row changes: "Guard before mic restart after app speech | 300 ms" becomes "2,000 ms after the speech has really finished (4.2, PM-75); not counted as silent listening". Every other 4.4 row is unchanged. 4.15 SIM-5 and PM-43: the nudge check becomes "more than 9,000 ms and less than 12,000 ms after the voice state returns to listening".

### 14.4 Acceptance criteria and tests

Test-only sim additions (sim builds only, D-42, like `overlaps`, PM-42), in `src/lib/voice/simFeed.ts`:
- `timeline: { ev: "rec_start" | "rec_end" | "utt_start" | "utt_end"; t: number }[]`, `t` = `performance.now()`: `rec_start` when a session becomes running, `rec_end` when it ends, `utt_start` when an utterance starts playing, `utt_end` when it stops playing (end or cancel).
- `quirks: { earlyEndMs: number; errorFirst: boolean }`, default `{ earlyEndMs: 0, errorFirst: false }`. `earlyEndMs`: the utterance's `onend` fires that many ms before it stops playing (`speaking` stays true and `utt_end` is logged at the real end). `errorFirst`: the utterance fires `onerror` before `onstart`, then still plays to its end without `onend`.

Fake-clock machine tests, `tests/callMachine.test.ts` (headphones off unless stated; S = time of SPEECH_DONE):
- AC-66 (amends AC-24): for the opening, two replies, the nudge and an unclear line, every `startRecognizer` is exactly `TIMINGS.micGuardMs` = 2000 after S: `recOn` false at S + 1999, true at S + 2000.
- AC-67 Stray input in the guard: STT_RESULT at S + 1000 leaves `firstResultAt` null; no `turn_end` by S + 3200; a result at S + 2100 starts the turn as usual.
- AC-68 Silence: with no result, `silence_nudge` is logged at S + 10,000 and not at S + 9,999. After the nudge ends at S2, the state is `paused` at S2 + 14,000 and not at S2 + 13,999. In push-to-talk mode (button not held), the nudge is also at S + 10,000.
- AC-69 Push-to-talk: PTT_DOWN at S + 500, held: no `startRecognizer` before S + 2000, one at S + 2000. PTT_DOWN at S + 500 and PTT_UP at S + 900: no `turn_end`, no `unclear_turn`, `unclearStreak` unchanged, no `startRecognizer`.
- AC-70 Cuts: TAP_GUEST_BUBBLE in `speaking` gives `startRecognizer` at the same time; TAP_UNDO in `speaking` gives `startRecognizer` at the same time; TAP_UNDO at S + 500 gives no `startRecognizer` before S + 2000 and one at S + 2000. Headphones on: AC-26 unchanged.
- AC-71 Call limit: CALL_START at 0, opening SPEECH_DONE at 239,000; at 240,000 the state is `ended` with `timeout` and no `startRecognizer` follows 239,000.

Synth unit test, new file `tests/synth.test.ts` (fake timers, stub `window.speechSynthesis` with settable `speaking` and `pending`, stub `SpeechSynthesisUtterance`, a voice list with a hi voice):
- AC-72 PM-75: (a) `onend` fires with `speaking` still true; `speaking` goes false 1,500 ms later: the promise is unresolved at 1,400 ms and resolved by 1,600 ms. (b) Same with `onerror` before `onstart`. (c) `speaking` stays true: resolved at 15,000 ms after the event, not at 14,900. (d) `cancel()` during the wait resolves it at once. (e) `speaking` and `pending` false at the event: resolved without waiting a poll.

Sim tests, `sim/sim.spec.ts` (`npm run test:sim`, demo mode, PM-44):
- AC-73 Gap check, added to the common checks of SIM-1 to SIM-5 (S5, S6, S7): for every `rec_start` with an earlier `utt_end`, `rec_start.t - (latest utt_end.t)` is at least 2,000 and at most 3,000 ms. Exempt: a `rec_start` within 500 ms after a test click on the guest bubble or `call.undo` (the test records the click time). The existing `overlaps` = 0 check stays.
- AC-74 SIM-5 nudge bound per PM-78 (more than 9,000, less than 12,000 ms). The pause check (at least 20,000 ms) is unchanged.
- AC-75 SIM-6 Chrome quirks (reproduction of C-3): the SIM-1 run twice, once with `quirks.earlyEndMs = 1500` and once with `quirks.errorFirst = true`, set by `page.evaluate` after the briefing screen opens and before "shuru karo". Pass if `overlaps` = 0 and AC-73 holds. Expected before the change: `overlaps` above 0.
- AC-76 O2: with `/api/config` routed to `features.ownerFlow: true` (as AC-62 step 1), open /owner/new, wait for `data-voice-state="listening"`: the first `rec_start` is at least 2,000 ms after the prompt's last `utt_end`, and `overlaps` = 0.
- AC-77 No additions: the diff shows no change to `src/lib/copy.ts`, `src/lib/voice/recognizer.ts`, `src/lib/call/useCall.ts`, the 2.10 event names or the 2.5 types; `window.__abhyaasSim` is undefined in the Docker build (AC-52).

UNVERIFIABLE here (needs a real microphone and speaker): whether Chrome really fires the events early (C-3) on the user's device, whether 2,000 ms covers the user's speaker latency and room echo (C-4), and whether the reported bug is C-2. The sim only proves the timing rules. Item 2 in 14.7.

### 14.5 Build list (file by file, in order)

1. `src/lib/voice/simFeed.ts`: `timeline` and `quirks` (14.4). Nothing else changes.
2. `sim/sim.spec.ts`: AC-73 in the common checks, AC-74 bound, new tests AC-75 and AC-76.
3. `tests/callMachine.test.ts`: every `advance(300)` that waits for the mic guard (harness `open()` and `staffTurn()`, and the tests that use 300 after `speechDone`) becomes `advance(TIMINGS.micGuardMs)`; AC-24 becomes AC-66; add AC-67 to AC-71.
4. `tests/synth.test.ts` (new): AC-72.
5. Run `npm test` and `npm run test:sim` and record the failures (rule 5). Expected: AC-66 to AC-76 fail; AC-75 shows `overlaps` above 0.
6. `src/lib/voice/synth.ts`: PM-75 (`SPEECH_IDLE_POLL_MS`, `SPEECH_IDLE_MAX_MS`, the idle wait at the end of the browser-voice path of `speak()`, registered as `pending` so `cancel()` resolves it).
7. `src/lib/call/callMachine.ts`: `micGuardMs: 2000`; `micGuard` field; PM-76 and PM-77 rules.
8. `src/app/practice/page.tsx`: `MIC_GUARD_MS = 2000`, comment citing 14.3.
9. `src/app/owner/new/page.tsx`: `MIC_GUARD_MS = 2000`, comment citing 14.3.
10. Re-run `npm test`, `npm run test:sim` and `npm run build` (all pass). Commit locally (AS-C12).

Not changed: `src/lib/call/useCall.ts`, `src/lib/voice/recognizer.ts`, `src/lib/copy.ts`, spec.md, README.md.

### 14.6 Spec text amended by this section

- D-17 and AC-24: "300 ms" becomes "2,000 ms after the speech has really finished (PM-75)".
- 4.3 row "speaking | SPEECH_DONE | otherwise": "after 300 ms" becomes "after `micGuardMs` (2,000 ms)", plus PM-76 and PM-77.
- 4.4 one row (PM-78). PM-12 step 4 and PM-43: 300 ms becomes 2,000 ms.

### 14.7 Items for the user

1. Please tell us: was "Using headphones" on during your test, which device and browser did you use (desktop Chrome or Android, built-in speaker or Bluetooth), and was premium voice set? If the toggle was on while you used a speaker, the mic is open during guest speech by design and the 2 s delay does not change that (C-2). Turn it off when not using headphones.
2. Real-device check needed: the fix is proven only in the sim. Please test one call, the briefing, the scorecard and the owner flow on your device and say if 2 s is enough.
3. Each turn now has 2 s of quiet before the mic opens. The silence nudge now comes about 10 s after the guest stops speaking (8 s after the mic opens).
4. Cutting the guest by a tap (or "Yeh nahi bola" during speech) still opens the mic at once. Say if you want the 2 s there too.
5. In push-to-talk, a press within 2 s after the guest stops starts recording when the 2 s end; a press and release inside the 2 s is ignored.
6. Confirm or change PM-75 to PM-78, including the 15 s cap.

## 15. PM decision: push-to-talk default and Sarvam voice

Made on 30 November 2026 at the user's request (passed on by the main session). The user tested the live staff call twice: even with the 2 s guard (section 14), the app's own speech is picked up by the open mic on a laptop with built-in speakers. User decisions: U-7 the staff mic never opens by itself; after the guest or app has spoken it stays closed and the staff speaks only through a push-to-talk control. U-8 the control is click-to-talk (toggle), not hold: the first click starts recording and opens the mic, the second click stops recording and ends the turn, the audio then goes to speech-to-text automatically and the call continues with the transcript, with no confirmation step; a keyboard key (Space) is the same toggle on laptops. U-9 Sarvam is used for speech-to-text and text-to-speech (`STT_PROVIDER=sarvam`, `TTS_PROVIDER=sarvam`, `SARVAM_API_KEY`); the user adds these in Vercel. spec.md and the code are not edited by this section. New PM decisions PM-79 to PM-86 are proposals until the user confirms them (as AS-C6). BUILD uses them.

### 15.1 Assumptions

- AS-C55: AS-C1, AS-C2, AS-C4, AS-C12, AS-C22, AS-C23 and AS-C51 apply unchanged. Sections 4 to 14 of this file take precedence over spec.md where they differ; this section takes precedence over section 14 where they differ.
- AS-C56: Sources read (grep and partial reads only): spec.md 3.3 S5 to S7, 3.5 rows `briefing.*`, `call.*`, `result.*`, `common.micOn`, `mic.on`, `mic.off`, 4.3, 4.4, 4.5, 4.10, D-14 to D-18, AC-24, AC-26, AC-28, 2.8 Sarvam rows, 2.10 `provider_fallback`; this file at PM-12, PM-36, PM-41, PM-47, G5-Q11 and section 14. Code: `src/lib/call/callMachine.ts` (createCallState, speak, finaliseTurn, the speaking, listening, paused cases), `src/components/PushToTalkButton.tsx`, `src/lib/call/useCall.ts` (premiumTranscript, TurnRecorder, the effect runner), `src/app/practice/page.tsx` (useCommandVoice, S5 begin and retry, S6 banners and button, S7 retry and hint), `src/lib/server/providers/stt/sarvam.ts`, `stt/common.ts`, `tts/sarvam.ts`, `src/app/api/stt/route.ts`, `src/app/api/tts/route.ts`, `src/lib/server/timeout.ts`, the Sarvam lines of `src/lib/server/config.ts`. Nothing was run; the live app was not opened.
- AS-C57: The main session gave no CHECK or WRITE mode; it asked for an append to this file, as for sections 4 to 14. That is the only file written.
- AS-C58: The Sarvam docs host is blocked here (B-4). Every Sarvam request detail in 15.4 comes from the existing adapter code and general knowledge and is unverified.
- AS-C59: The echo the user reports cannot be reproduced on real hardware here. The reproduction for this change is AC-83 in the sim (a `rec_start` with no staff click), which fails on the current code (rule 5).
- AS-C60: The owner flow (O2) is not named by the user. It is out of scope and unchanged (item 6 in 15.9).

### 15.2 What the code does today (relevant facts)

- The machine already has a full push-to-talk mode: when `pushToTalk` is true, no path starts the recogniser except PTT_DOWN (and MIC_GUARD while `pttHeld`). `speak()` never starts it during speech in this mode, even with headphones on. TAP_GUEST_BUBBLE, TAP_UNDO and TAP_RESUME do not start it.
- `createCallState` sets `pushToTalk: false`; it becomes true only after 3 unclear turns. The S6 page shows `call.pttNotice` whenever `state.pushToTalk` is true, and the button is disabled when the state is not `listening`.
- The TurnRecorder (premium STT) records only between `startRecognizer` and `stopRecognizer`, so in push-to-talk it records only while the mic is on. Audio is posted to /api/stt only in the `requestReply` effect, that is only for a clear turn; unclear turns are never sent.
- S5 and S7 (`useCommandVoice.say`) open the recogniser `MIC_GUARD_MS` after every app or coach line, for 30 s. Their N3 and N4 retry also opens it.
- `provider_fallback` logs `kind`, `provider`, `reason`, `ms`. `reason` `http_status` also covers network errors; the HTTP status itself is not logged.

### 15.3 Decisions: S6 call (push-to-talk)

PM-79 Push-to-talk from the start (amends D-15, 3.3 S6, AC-28). Every S6 call starts with `pushToTalk = true`. Smallest change: `createCallState` gets an optional `pushToTalk?: boolean` (default `false`, so the existing open-mic machine tests stay valid), and `useCall` passes `pushToTalk: true`. The open-mic paths stay in the machine but are not reachable from the app (rule 3, no cleanup).

PM-80 Click toggle (U-8; amends 3.3 S6 push-to-talk line, 4.3 PTT rows). The machine events keep their names (rule 3): the first click sends PTT_DOWN, the second sends PTT_UP. `pttHeld` now means "recording". The machine logic of both rows is unchanged: PTT_DOWN starts the recogniser (and the recorder); PTT_UP stops them and the turn ends 1,200 ms after the last result, or at once if there is none. A click on the button picks the event from `state.pttHeld` (false: PTT_DOWN, true: PTT_UP).

PM-81 Button states (the `PushToTalkButton`, shown for the whole call in place of the open mic):

| State | When | Label | Look |
|---|---|---|---|
| ready | `listening`, `micGuard` false, not recording, no pending turn end | `call.pttButton` | as today (slate-900), enabled, `aria-pressed="false"` |
| recording | `pttHeld` true | `call.pttStop` (new key, 15.6) | `bg-red-600`, enabled, `aria-pressed="true"`; MicIndicator "Mic chalu" (follows `recRunning`, as today) |
| sending | `listening` with `pttHeld` false and `currentTurn.firstResultAt` set (the up-to-1,200 ms turn-end wait), or `thinking` (premium STT and reply) | `call.pttButton` | disabled (opacity-50, as today); status line `call.thinking` in `thinking` |
| off | any other state: `speaking`, `unclear`, the 2 s guard (`micGuard` true), `paused`, `ended`, `error` | `call.pttButton` | disabled |

Disabled rule for the page: `state.name !== "listening" || state.micGuard || (!state.pttHeld && state.currentTurn.firstResultAt !== null)`. A press on a disabled button does nothing. The PM-36 continuation (a new press within 1.2 s continues the turn) is no longer reachable from the UI; its code stays.

PM-82 Keyboard (laptops). While the button is on screen, a `keydown` listener on `window` (capture phase) for `e.code === "Space"`: calls `preventDefault()` always (so Space never activates a focused button such as End or Peeche, and never double-toggles a focused push-to-talk button), ignores `e.repeat`, ignores events whose target is an `input`, `textarea`, `select` or content-editable element, and toggles exactly as a click when the button is enabled. A `keyup` listener for Space only calls `preventDefault()`. The listener lives in `PushToTalkButton.tsx` and is removed on unmount.

PM-83 Rules around the toggle:
- Click while the app or guest is speaking: ignored (button disabled, Space ignored). Basis: U-7; the guest's own audio must not be recorded. Cutting in stays the existing rule: tap the guest bubble (TAP_GUEST_BUBBLE: speech cancelled, state `listening` at once, no guard); the staff then clicks the button. Two actions to cut in (item 3 in 15.9).
- Empty or very short recording: a recording with no browser speech result between the two clicks is an empty turn (4.5 rule 1, as G5-Q11): `unclear_turn` with rule `empty`, banner `call.bannerUnclear`, the persona's unclear line, `unclearStreak += 1`, and no POST /api/stt (unclear turns never reach `requestReply`). No new duration threshold is added. A recording with a result is judged by the existing 4.5 rules only.
- Recording limit: new timing `TIMINGS.pttMaxMs = 90000` (the value reused from 4.4 "Owner description ends at 90,000 ms", the longest single-utterance limit in the spec). New timer event `PTT_LIMIT`, set whenever the machine starts the recogniser with `pushToTalk` on (PTT_DOWN in `listening`, MIC_GUARD with `pttHeld`), cleared by PTT_UP, `finaliseTurn`, `speak` and `end` (add it to `ALL_TIMERS`). PTT_LIMIT in `listening` with `pttHeld` true runs the PTT_UP branch exactly: stop and send. No log event is added. To keep 90 s of audio under the PM-63 cap of 1,000,000 bytes, the TurnRecorder's `MediaRecorder` is created with `audioBitsPerSecond: 64000` (90 s x 8,000 bytes/s = 720,000 bytes plus container overhead). Whether every browser honours this bitrate is unverified; an over-cap upload still gets 400 from /api/stt and the browser transcript is kept (existing). A Hard persona's 20 s interruption still ends the turn first (unchanged).
- 3-unclear switch: no effect. The machine's `!s.pushToTalk` check already skips it, so `push_to_talk_on` is never logged. `call.pttNotice` ("Too much noise...") is not shown: the page's banner line `{state.pushToTalk ? <Banner>{t("call.pttNotice", lang)}</Banner> : null}` is deleted. The copy key stays in `copy.ts` (rule 3). Supersedes PM-41.
- 2 s guard: kept (U-6 is the user's decision). With push-to-talk it only keeps the button disabled ("off") for 2,000 ms after a line really ends, so the staff cannot start recording during the speaker's audio tail (C-3, C-4). The PM-77 rule for PTT_DOWN in the guard stays but is unreachable from the UI. Whether to shorten it is item 4 in 15.9.
- Headphones toggle: no code change. In push-to-talk mode it no longer opens the mic during speech (AC-26 is not reachable in the app); its only effect on S6 is that there is no 2 s guard after a line. Its hint `briefing.headphonesHint` ("you can talk over the guest") is then not accurate (item 2 in 15.9).
- Silence nudge and 20 s rule (D-14, PM-77): unchanged. The counter runs in `listening` while not recording, guard excluded: the nudge comes 8,000 ms after the button becomes ready (10,000 ms after the line ends) if the staff does not click, and the call pauses after 20,000 ms counted. TAP_RESUME returns to `listening` with the mic closed.
- "Yeh nahi bola" (TAP_UNDO), TAP_RESUME and the cut: return to `listening` with the mic closed; the staff clicks to speak (D-16 "opens the mic" becomes "the button is ready").
- Hard interruption, the 4:00 limit, the end command and turn saving: unchanged. A recording in progress at 4:00 is dropped with the call (G5-Q7).
- Attempt field `pushToTalkUsed` is true for every new attempt (item 7 in 15.9).

### 15.4 Decisions: S5 briefing and S7 result (PM-84)

- After any app or coach line ends (briefing, coach feedback, every replay of PM-12), the screen goes to `idle` and the mic stays closed. Change in `useCommandVoice.say`: the `setTimeout(... listen(), MIC_GUARD_MS)` line becomes `setVs("idle")`. `MIC_GUARD_MS` in `src/app/practice/page.tsx` is then unused and its line is deleted (only so the build stays lint-clean).
- N3 and N4 retry on S5 (`retry`, `voice.listen()`) and on S7 (`retry`, `voice.listen()`) go to `idle` instead (`voice.setVs("idle")`).
- S5 uses the existing buttons: `BigButton` `briefing.start` (always shown) starts the call; status `briefing.micOff` ("Mic is off. Tap Start or turn the mic on.") is the existing idle text; the existing `common.micOn` button opens the mic for 30 s for "shuru karo", only on that tap.
- S7 uses the existing buttons `result.retry` ("Phir se"), `result.next` ("Agla"), `result.home` and the `common.micOn` button (30 s window for "phir se" or "agla", only on that tap). `result.voiceHint` ("Say 'Phir se'...") is shown only while the voice state is `listening` (one condition), because it is wrong while the mic is off.
- No keyboard shortcut is added on S5 or S7 (the buttons are focusable and Enter or Space already work on a focused button).

### 15.5 Decisions: Sarvam (PM-85, PM-86)

PM-85 Request flow and settings (no adapter logic change except logging):
- Audio: with `STT_PROVIDER=sarvam` and the key set, `features.premiumStt` is true and the TurnRecorder records only between the two clicks (pause on stop, resume not used from the UI), with `audioBitsPerSecond: 64000` (PM-83). At turn end of a clear turn, `requestReply` posts the webm or ogg blob and `lang` to POST /api/stt (existing); the route forwards to Sarvam with an 8,000 ms server timeout and the client aborts at 9,000 ms (existing). Live captions and the turn timing still come from the browser recogniser; the Sarvam text replaces the caption text for that turn.
- Language mapping (existing D-4, no change): UI language `hi` and `hinglish` send `hi-IN`; `en`, or an English-only persona, sends `en-IN`. The Sarvam STT field `language_code` and the TTS field `target_language_code` get that value. For `hi-IN` the TTS text is the line's Devanagari form when it has one, else the Roman text (existing `ttsRequestFor`).
- TTS voices (existing 2.8 default, PM-47): role `app` = `anushka`, `coach` = `vidya`, `guest_male` = `abhilash`, `guest_female` = `manisha`, `guest_en` = `arya`. A guest's role: English-only persona `guest_en`, else by gender (`ttsRoleFor`). `SARVAM_TTS_SPEAKERS` entries replace a role's default.
- Failure (existing, no change): /api/tts error, 409 or over 9 s: the same line in browser voice. /api/stt error or over 9 s: the browser transcript is kept. The call always continues (AC-45).
- Configurable in Vercel without code changes (existing variables): `STT_MODEL` (default `saarika:v2.5`), `TTS_MODEL` (default `bulbul:v2`), `SARVAM_TTS_SPEAKERS` (`role:speaker` list). Language codes (`hi-IN`, `en-IN`) are fixed in code; no existing variable covers them and no new one is added (item 9 in 15.9). After changing a variable in Vercel the project must be redeployed for it to apply.

UNVERIFIABLE here (Sarvam docs host blocked): the endpoints `https://api.sarvam.ai/speech-to-text` and `/text-to-speech`; the header `api-subscription-key`; the STT multipart fields `file`, `model`, `language_code` and response field `transcript`; whether Sarvam accepts webm or ogg Opus audio; any maximum audio length per request; whether `hi-IN` returns Devanagari or Roman text for Hinglish speech; the TTS JSON fields `text`, `target_language_code`, `speaker`, `model`, the response `audios[0]` (base64 WAV) and any text-length limit; whether `saarika:v2.5` and `bulbul:v2` are current; whether the five speaker names are valid for the chosen TTS model and in lower case; the shape of Sarvam's error body. A wrong model or speaker name can be fixed in Vercel. A wrong endpoint, header, field name, audio format or language code needs a code change.

PM-86 Diagnosable failures (amends 2.10 `provider_fallback`; kinds `stt` and `tts` only). Two fields are added: `httpStatus` (number, or `null` when no HTTP response arrived) and `errorType`, one of `http` (provider answered with a non-2xx status), `network` (fetch failed, no response), `timeout` (over 8,000 ms), `invalid_json` (2xx but not JSON, or the expected field missing), `guard`. Never logged: the provider's message or body text, the transcript, the line text, the audio. Change: `ProviderError` gets an optional third constructor argument `httpStatus?: number`; `readJson` in `stt/common.ts` and the `!res.ok` throw in `tts/sarvam.ts` pass `res.status`; `logProviderFallback` gets an optional fifth argument `err?: unknown` and, when given, adds the two fields (TimeoutError: `null`, `timeout`; ProviderError with `httpStatus`: that status, `http`; other ProviderError: `null`, its `reason`; any other error: `null`, `network`); the stt and tts routes pass `err`. Other callers are unchanged. Sarvam's own error code is not logged, because its field name cannot be checked (item 10 in 15.9).

How to read a rejected call (general HTTP meaning, not checked against Sarvam): `401` or `403`: key wrong, or not set for the deployed environment. `400` or `422`: a request value was rejected (model, speaker, language code, audio format or length, text length); try the `STT_MODEL`, `TTS_MODEL` or `SARVAM_TTS_SPEAKERS` values first. `429`: rate limit or credits. `5xx`: Sarvam side. `network`: no connection from Vercel. `timeout`: over 8 s.

### 15.6 Copy

- New key (unavoidable: the recording state needs a "click again to stop" label, and no existing key says this). FLAGGED for the user: `call.pttStop` | Hinglish `Rokne ke liye dabaiye` | Hindi `रोकने के लिए दबाइए` | English `Tap to stop`.
- Changed text of an existing key (the English text says "Hold", which is wrong for a toggle). FLAGGED: `call.pttButton` English `Hold to talk` becomes `Tap to talk`. Hinglish `Dabaa kar boliye` and Hindi `दबाकर बोलिए` ("press and speak") stay.
- Not shown any more: `call.pttNotice` (key kept). No other copy changes.

### 15.7 Spec text amended by this section

- D-15 last sentence: push-to-talk is on from the call start; 3 unclear turns in a row change nothing. D-16: "opens the mic" becomes "returns to listening; the mic opens on the next click". D-17: the recogniser runs on S6 only between the two clicks, on S5 and S7 only after a `common.micOn` tap; the headphones toggle only removes the S6 2 s guard. AC-26 is not reachable in the app.
- AC-28: the button is shown from the call start; after 3 unclear turns no `push_to_talk_on` is logged and no `call.pttNotice` is shown. PM-41 superseded. Spec 6 Noise row: "after 3 in a row, banner `call.pttNotice` and the push-to-talk button" is removed.
- 3.3 S5: after the briefing the state is `idle` (`briefing.micOff`); `listening` only after a `common.micOn` tap. 3.3 S6 push-to-talk line: shown for the whole call, click toggle, states as PM-81, Space as PM-82. 3.3 S7: after coach speech the state is `idle`; `result.voiceHint` only in `listening`. PM-12 step 4: when the replay ends the state is `idle` (no 30 s window).
- 4.3: PTT_DOWN and PTT_UP rows are the first and second click; new row "listening | PTT_LIMIT (90,000 ms after recording started) | pttHeld | listening | as PTT_UP"; TAP_GUEST_BUBBLE "start recogniser at once" does not apply in push-to-talk; the H-on STT_RESULT row is not reachable.
- 4.4: "Push-to-talk switch | 3 unclear turns in a row" becomes "Push-to-talk | on from the call start"; new row "Push-to-talk recording limit | 90,000 ms, then stop and send"; "Briefing and scorecard command listening | 30,000 ms" applies only after a `common.micOn` tap. 4.10: start, retry and next are heard only in that window.
- 4.15 (line "push-to-talk (pointer down and up)"): the sim clicks the push-to-talk button before and after every staff `say`. Section 14 AC-73: the upper bound of 3,000 ms is removed; AC-77 is superseded for the files listed in 15.8.
- 2.10 `provider_fallback` data: add `httpStatus`, `errorType` (kinds stt and tts).
- 3.5 copy: 15.6.

### 15.8 Acceptance criteria, tests and build list

Fake-clock machine tests, `tests/callMachine.test.ts`, new state built with `pushToTalk: true`, headphones off unless stated, S = time of SPEECH_DONE:
- AC-78 Mic never opens by itself: across the opening, two replies, a silence nudge, an unclear line, TAP_GUEST_BUBBLE in `speaking`, TAP_UNDO and TAP_RESUME, with no PTT_DOWN sent, no `startRecognizer` effect is emitted up to 60,000 ms. Same with headphones on (no `startRecognizer` during any `speaking`).
- AC-79 Toggle: PTT_DOWN at S + 2,000 gives `startRecognizer` at S + 2,000; STT_RESULT at S + 3,000; PTT_UP at S + 4,000 gives `stopRecognizer` at S + 4,000; `turn_end` at S + 4,200 and not at S + 4,199; then `requestReply`.
- AC-80 Empty recording: PTT_DOWN at S + 2,000, PTT_UP at S + 2,500 with no result: `unclear_turn` with rule `empty` at S + 2,500, no `requestReply`. Three such turns in a row: `pushToTalk` still true, no `push_to_talk_on` logged.
- AC-81 Limit: PTT_DOWN at T with results every 1,000 ms and no PTT_UP: `stopRecognizer` at T + 90,000 and not before; `turn_end` 1,200 ms after the last result. With no result at all: `unclear_turn` at T + 90,000. A Hard persona: `interrupted` turn at first result + 20,000 (unchanged) and no PTT_LIMIT effect after it.
- AC-82 Speaking: PTT_DOWN and PTT_UP in `speaking` change nothing (state `speaking`, no `cancelSpeech`, no `startRecognizer`, `pttHeld` false).

Provider log unit test, new file `tests/providerFallback.test.ts` (stubbed `fetch`, captured log lines):
- AC-86 Sarvam STT and TTS through the /api/stt and /api/tts route handlers: (a) Sarvam answers 401: one `provider_fallback` line with `kind`, `provider` "sarvam", `reason` "http_status", `httpStatus` 401, `errorType` "http"; route answers 502. (b) fetch rejects: `httpStatus` null, `errorType` "network". (c) no answer within 8,000 ms (fake timers): `timeout`, null, 504. (d) 200 with a non-JSON body: `invalid_json`, null. (e) In every case the line has no key other than `kind`, `provider`, `reason`, `ms`, `httpStatus`, `errorType` (plus the logger's own fields), and contains neither the stubbed error body text nor the request text. (f) STT form field `language_code` is `hi-IN` for `lang=hi-IN` and `en-IN` for `lang=en-IN`.

Sim tests, `sim/sim.spec.ts` (`npm run test:sim`, demo mode). Helper `staffSay(text)`: wait until `[data-testid="ptt"]` is enabled, click it, wait for `rec_start`, `say(text)`, click it again. All S6 staff turns in SIM-1 to SIM-6 use it. S5 is passed by a click on `briefing.start`; S7 by `result.retry` or `result.next`. SIM-1 keeps voice-command coverage with one `common.micOn` click and "shuru karo" on S5 and one `common.micOn` click and "agla" on S7.
- AC-83 (reproduction for rule 5): every `rec_start` on S5, S6 and S7 is within 500 ms after a test click on `ptt` or `common.micOn`, or a test Space press. Expected before the change: fails on the first `rec_start` after the briefing.
- AC-84 After the briefing ends and after the coach feedback ends, `data-voice-state` becomes `idle` within 500 ms and no `rec_start` follows for 5,000 ms; `result.voiceHint` text is not on the page while `idle`.
- AC-85 Button states: before the click `ptt` has `aria-pressed="false"` and the `call.pttButton` text; after it `aria-pressed="true"` and the `call.pttStop` text; after the second click it is disabled until the guest reply starts; it is disabled while `data-voice-state` is `speaking` and for at least 2,000 ms after the guest's last `utt_end` (headphones off).
- AC-87 Space: with focus on the `ptt` button, one Space press gives exactly one `rec_start`, a second Space press gives `rec_end`; with focus on the End button a Space press does not end the call; holding Space (auto-repeat) gives one toggle.
- AC-88 Call banners: after 3 empty turns in a row (three click pairs with no `say`), `call.pttNotice` text is not on the page and the call continues.
- AC-89 Diff check: `MediaRecorder` in `useCall.ts` is created with `audioBitsPerSecond: 64000`; `src/app/owner/new/page.tsx`, `src/lib/voice/recognizer.ts` and `src/lib/voice/synth.ts` are unchanged.

UNVERIFIABLE here: the echo fix on the user's laptop, the Sarvam request details (15.5), the real recorded file sizes. Item 1 in 15.9.

Build list (file by file, in order):
1. `sim/sim.spec.ts`: `staffSay` helper, the S5 and S7 clicks, AC-83 to AC-85, AC-87, AC-88; AC-73 upper bound removed.
2. `tests/callMachine.test.ts`: AC-78 to AC-82 (existing tests unchanged).
3. `tests/providerFallback.test.ts` (new): AC-86.
4. Run `npm test` and `npm run test:sim`; record the failures (rule 5). Expected: AC-78, AC-80 to AC-88 fail (AC-79 and AC-82 may already pass).
5. `src/lib/call/callMachine.ts`: `pushToTalk?` option; `pttMaxMs: 90000`; `PTT_LIMIT` timer (PM-83).
6. `src/lib/call/useCall.ts`: pass `pushToTalk: true`; `audioBitsPerSecond: 64000`.
7. `src/components/PushToTalkButton.tsx`: `onClick` toggle in place of pointer down and up; props `recording` and `onToggle`; `aria-pressed`; red recording style; Space listener (PM-82).
8. `src/lib/copy.ts`: `call.pttStop`; `call.pttButton` English text (15.6).
9. `src/app/practice/page.tsx`: S6 button props and disabled rule (PM-81), `call.pttNotice` banner line deleted; `useCommandVoice.say` to `idle`, `MIC_GUARD_MS` line deleted, both retries to `idle`, `result.voiceHint` only in `listening` (PM-84).
10. `src/lib/server/timeout.ts`, `src/lib/server/providers/stt/common.ts`, `src/lib/server/providers/tts/sarvam.ts`, `src/app/api/stt/route.ts`, `src/app/api/tts/route.ts`: PM-86.
11. Re-run `npm test`, `npm run test:sim`, `npm run build` (all pass). Commit locally (AS-C12).

Not changed: `src/app/owner/new/page.tsx`, `src/lib/voice/recognizer.ts`, `src/lib/voice/synth.ts`, `src/lib/voice/simFeed.ts`, `src/lib/server/providers/stt/sarvam.ts`, `src/lib/server/config.ts`, spec.md, README.md.

### 15.9 Items for the user

1. Real-device check: after the deploy, please make one call on the laptop with built-in speakers and confirm the app's speech is no longer picked up. Also confirm in /api/config (or the badge) that speech-to-text and text-to-speech show Sarvam as active; Vercel needs a redeploy after you add `STT_PROVIDER=sarvam`, `TTS_PROVIDER=sarvam` and `SARVAM_API_KEY`.
2. Headphones toggle: with push-to-talk it only removes the 2 s wait; its hint "When on, you can talk over the guest" is no longer true. Keep it as is, hide it, or make a click while the guest speaks cut the guest when it is on?
3. Cutting in: a click while the guest speaks is ignored; to cut in, tap the guest bubble, then click the button. Is that acceptable?
4. The 2 s wait (U-6) now only greys out the button for 2 s after the app speaks. Keep 2 s, or shorten it?
5. Please confirm the new copy `call.pttStop` ("Rokne ke liye dabaiye" / "रोकने के लिए दबाइए" / "Tap to stop") and the English change "Hold to talk" to "Tap to talk".
6. The owner flow (O2) still opens the mic by itself after each prompt. Should push-to-talk apply there too?
7. Every new attempt will record `pushToTalkUsed: true`. Is that acceptable for any report that uses it?
8. Speech the browser recogniser does not hear at all counts as an unclear (empty) turn and is not sent to Sarvam, even if Sarvam might have understood it. Sending such recordings anyway is a larger change. Is the current rule acceptable?
9. Recording limit 90 s (then stop and send): confirm. Sarvam may have a shorter per-request audio limit (not checkable here); if so, long turns fall back to the browser transcript and the log shows `httpStatus` 400 or similar.
10. If Sarvam rejects calls: the log line `provider_fallback` now shows `httpStatus` and `errorType`. Model names (`STT_MODEL`, `TTS_MODEL`) and speakers (`SARVAM_TTS_SPEAKERS`) can be changed in Vercel. Language codes (`hi-IN`, `en-IN`), the endpoint, field names and the audio format cannot; those need a code change.
11. Confirm or change PM-79 to PM-86.

---

## 16. Sarvam live findings (30 November 2026)

Found by calling the live deployment with the user's real Sarvam key (not a PM decision; recorded so the code and the spec agree).

- Text-to-speech: Sarvam rejected model `bulbul:v2` with HTTP 400 "Model 'bulbul:v2' has been deprecated. Please use 'bulbul:v3' instead." The default model is now `bulbul:v3` (amends spec 2.8 and PM-85).
- The `bulbul:v2` speaker names were not valid for `bulbul:v3`. Sarvam listed the valid ones: aditya, ritu, ashutosh, priya, neha, rahul, pooja, rohan, simran, kavya, amit, dev, ishita, shreya, ratan, varun, manan, sumit, roopa, kabir, aayan, shubh, advait, anand, tanya, tarun, sunny, mani, gokul, vijay, shruti, suhani. New defaults: app shubh, coach ritu, guest_male aditya, guest_female priya, guest_en tanya (amends PM-85). Verified live: all five roles return audio.
- Speech-to-text: `saarika:v2.5` works live. A Hindi sentence sent as webm audio came back correctly transcribed.
- The temporary logging of provider error messages (used to find the above) was removed again, so D-24 holds: only `httpStatus` and `errorType` are logged.
- Vercel settings used: STT_PROVIDER=sarvam, TTS_PROVIDER=sarvam, TTS_MODEL=bulbul:v3, SARVAM_TTS_SPEAKERS as above. The model and speaker names can still be changed there without code.

---

## 17. PM decision: persona subset and wide-screen layout

Source: the user tested the live app on 30 November 2026 and asked for two changes. A is a bug fix (the owner cannot keep two of the three guests). B is a layout change for wide screens. They touch different files, so two developers can build them in parallel (17.3).

### 17.1 Change A: keep any 1 to 3 guests (PM-87 to PM-90)

**Assumptions**
- A1. Today `OwnerPersonaPicker` (src/components/OwnerPersonaPicker.tsx) calls `onKeep([p])` from the per-card `owner.keepOne` button and `onKeep(personas)` from the `owner.keepAll` BigButton. `keep(kept)` in src/app/owner/new/page.tsx sends `PATCH /api/situations/:id` with `{ personas: kept }`.
- A2. AD-3 (architecture.md) already accepts 1 to 3 personas with at most one per difficulty, so neither the route nor its validation changes.
- A3. The `onKeep(kept: PersonaDraft[])` prop contract stays the same, so src/app/owner/new/page.tsx needs no change for A.
- A4. tests/copy.test.ts reads the copy table from spec.md (read-only) and adds amendments in code (as for `call.pttStop`, 15.6). A new key is added the same way.

**PM-87 Picker UI (amends spec line 944 "personas choose" and design O2).**
1. Each of the three cards gets one checkbox (a native `<input type="checkbox">` with at least a 48 px tap target), labelled by the card's existing name and difficulty text (no new copy). `data-testid="persona-keep-easy"`, `"persona-keep-medium"`, `"persona-keep-hard"` (by `p.difficulty`).
2. All three are checked when the picker first shows.
3. The per-card `owner.keepOne` buttons are removed. The key `owner.keepOne` stays in src/lib/copy.ts (no cleanup; copy.test still requires it).
4. There is one confirm BigButton below the cards, `data-testid="persona-keep-confirm"`. Its label is `owner.keepAll` when all three are checked, and the new key `owner.keepSelected` when one or two are checked.
5. If no card is checked, the confirm button is disabled. It is also disabled while `disabled` is true (as today).
6. Pressing confirm calls `onKeep(kept)`. `kept` is the checked personas in the order easy, medium, hard.
7. The subset mapping is a pure exported function `keptPersonas(personas: PersonaDraft[], checked: Set<"easy" | "medium" | "hard">): PersonaDraft[]` in a new file src/lib/personaSubset.ts. It returns the personas whose difficulty is in `checked`, in the order easy, medium, hard, with at most one per difficulty.

**PM-88 Voice (spec 4.10, 4.13): no change.** "Teeno rakho" (`keepAll`) still saves all three at once. `pickEasy`, `pickMedium`, `pickHard` and a spoken guest name still save only that one guest at once. Voice ignores the checkboxes. `owner.personasPrompt` is unchanged. Speaking a subset (for example "Easy aur Medium") is out of scope (see Items for the user).

**PM-89 New copy key (flagged; the user must approve the text).**

| Key | Hinglish | Hindi | English |
|---|---|---|---|
| owner.keepSelected | Chune hue rakho | चुने हुए रखो | Keep selected |

No `hinglishDeva` value (same as `owner.keepAll`). Add the key to src/lib/copy.ts and add it as an amendment in tests/copy.test.ts, next to `call.pttStop`.

**PM-90 API.** No change to `PATCH /api/situations/:id`. The body is still `{ personas: kept }` with 1 to 3 entries.

**Acceptance criteria (A)**
- AC-A1 When the picker shows, all three checkboxes are checked and the confirm button reads `owner.keepAll` in the selected language.
- AC-A2 When exactly one or two are checked, the confirm button reads `owner.keepSelected`. When none is checked, the confirm button is disabled and pressing it sends no PATCH.
- AC-A3 With Easy and Medium checked and Hard unchecked, pressing confirm sends one PATCH whose body `personas` has exactly two entries, difficulties `easy` and `medium`. The saved situation then has exactly those two personas, and the app shows `owner.saved`.
- AC-A4 The subsets {easy, hard} and {medium, hard} also save exactly those two guests (unit test).
- AC-A5 Saying "Teeno rakho" still saves all three. Saying a single-guest command still saves only that guest (existing tests in tests/commands.test.ts and the owner sim tests pass unchanged).
- AC-A6 Unit test tests/personaSubset.test.ts covers `keptPersonas` for all 7 non-empty subsets (each result has the right difficulties in order easy, medium, hard) and the empty set (returns []).
- AC-A7 New sim test in sim/sim.spec.ts: run the owner new-situation flow to the picker (route mocks as in the existing owner sim test, including `features.ownerFlow: true`). Uncheck `persona-keep-hard`, click `persona-keep-confirm`. Then check that the PATCH request body has exactly the easy and medium personas, the response is 200, and the saved situation in the store has exactly 2 personas (easy, medium).
- AC-A8 `npm test` and `npm run test:sim` pass, including tests/copy.test.ts with the new key.

### 17.2 Change B: wide-screen layout, CSS only (PM-91 to PM-94)

**Assumptions**
- B1. Every screen's outer container uses `mx-auto flex max-w-[480px] flex-col gap-4 p-4` (13 places, listed in 17.3 B). Each `<header>` is inside that container, so a wider container makes the header wider.
- B2. "Large screen" means Tailwind `lg` (min-width 1024 px). Only `lg:` classes are added, so every screen below 1024 px, including 390 px, stays the same.
- B3. No behaviour, copy key, `data-testid` or `data-voice-state` changes. No existing class is removed.

**PM-91 Widths.** From `lg`, list and table screens get `lg:max-w-[1120px] lg:p-8`: staff situation picker, owner home, dashboard, scorecard. Single-column screens get `lg:max-w-[720px] lg:p-8`: home, staff, staff language, owner new situation, briefing, the call screen, practice loading/error states, FullScreenNotice, PausedOverlay. The call screen's chat column is therefore 720 px wide and centred.

**PM-92 Background.** src/app/layout.tsx: `<body>` gets `lg:bg-slate-100`. From `lg`, each screen container except the call screen (which keeps `min-h-screen`) gets `lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm`, so the content sits on a white panel over a light grey page. The call screen container gets `lg:bg-white` only.

**PM-93 Two columns (lg only).** Classes go on existing elements where possible (for example `lg:grid lg:grid-cols-2 lg:gap-6` on the container, with `lg:col-span-2` on the header and any full-width child). A wrapper `<div>` that has only a `className` is allowed only where the two blocks are not siblings.
- src/app/staff/situations/page.tsx: situation list on the left, guest list on the right.
- src/app/owner/page.tsx: situation list on the left, actions on the right.
- src/app/owner/dashboard/page.tsx: one column; the table is full width of the 1120 px container (`lg:w-full` on the table, if it is not already).
- src/components/Scorecard.tsx: the container of the ScoreRow items gets `lg:grid lg:grid-cols-2 lg:gap-3`.

**PM-94 Header.** The header spans the full width of the widened container (via B1). It is not moved out of `<main>`.

**Acceptance criteria (B)**
- AC-B1 In each changed file, every added class has the `lg:` prefix and no existing class is removed or changed (checked with `git diff`).
- AC-B2 At 1280x800 and 390x844, `document.documentElement.scrollWidth <= window.innerWidth` on every screen in AC-B4.
- AC-B3 At 1280x800, the main container is 1120 px wide (list/table screens) or 720 px wide (single-column screens), and horizontally centred (left and right gaps differ by at most 1 px). At 390x844 the container's bounding box is the same as before the change.
- AC-B4 New file sim/layout.spec.ts saves a screenshot at 1280x800 and at 390x844 for: /, /staff, /staff/language, /staff/situations, /owner, /owner/dashboard, /owner/new, /practice (briefing). Owner routes use the same `features.ownerFlow: true` mock as the existing owner sim test. The call screen and scorecard are included if they can be reached with the existing sim steps; otherwise they are captured by hand and listed in the build report. Screenshots go to test-results/layout/ for the user to review.
- AC-B5 At 1280x800 the staff situation picker and owner home show two columns (the second block's left edge is to the right of the first block's right edge), and scorecard rows are in two columns.
- AC-B6 `npm test` and `npm run test:sim` pass with no change to sim/sim.spec.ts for B.

### 17.3 Build lists (parallel)

**Developer A (persona subset), in order:**
1. src/lib/personaSubset.ts (new): `keptPersonas` (PM-87.7).
2. tests/personaSubset.test.ts (new): AC-A6.
3. src/lib/copy.ts: add `owner.keepSelected` (PM-89).
4. tests/copy.test.ts: add the `owner.keepSelected` amendment next to `call.pttStop`.
5. src/components/OwnerPersonaPicker.tsx: checkboxes, default all checked, remove per-card keepOne buttons, one confirm button with dynamic label, uses `keptPersonas` (PM-87). Update its header comment only where it describes the buttons.
6. sim/sim.spec.ts: add the Easy plus Medium test (AC-A7).
Not touched: src/app/owner/new/page.tsx, src/app/api/situations/**, src/lib/detection/commands.ts.

**Developer B (wide-screen layout), in order:**
1. src/app/layout.tsx: `<body className="lg:bg-slate-100">`.
2. src/components/FullScreenNotice.tsx (line 30) and src/components/PausedOverlay.tsx (line 9): 720 px classes.
3. src/app/page.tsx (31), src/app/staff/page.tsx (32), src/app/staff/language/page.tsx (33): 720 px plus panel.
4. src/app/staff/situations/page.tsx (67): 1120 px, panel, two columns.
5. src/app/owner/page.tsx (55): 1120 px, panel, two columns.
6. src/app/owner/dashboard/page.tsx (32): 1120 px, panel, full-width table.
7. src/app/owner/new/page.tsx (426): 720 px plus panel (class change only on that line).
8. src/app/practice/page.tsx (210, 338, 476, 614): 720 px for 210, 338 and 476 (476 is the call screen: no panel or margin, `lg:bg-white` only); 1120 px plus panel for 614 if it is the scorecard screen, otherwise 720 px.
9. src/components/Scorecard.tsx: two-column rows.
10. sim/layout.spec.ts (new): AC-B2 to AC-B5.

### 17.4 Items for the user
1. Approve or change the text of the new key `owner.keepSelected`: "Chune hue rakho" / "चुने हुए रखो" / "Keep selected".
2. Voice keeps working as today: all three, or one guest. Do you also want to say a pair out loud (for example "Easy aur Medium rakho")? That would be a separate change to spec 4.10.
3. The per-card "Sirf yeh rakho" buttons are replaced by checkboxes. Confirm that this is acceptable.
4. Header: it spans the widened content panel, not the full browser width. Say if you want it edge to edge (that needs markup changes, not only CSS).
5. Widths chosen: 1120 px for list and table screens, 720 px for the others, from 1024 px screen width. Review the screenshots in test-results/layout/.
