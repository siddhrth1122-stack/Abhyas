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
