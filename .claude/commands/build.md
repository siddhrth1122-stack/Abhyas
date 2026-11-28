---
description: Build the approved spec.md through design, architecture, development, QA and review
---

You are the main session. Require an approved `spec.md` and stop if it is missing. Then run this pipeline:

1. Read `spec.md` and decide which design agents are needed. Designer: needed if the spec includes any user-facing screen or flow. Architect: needed if the spec involves a new project, stored data, schema changes, a new API, authentication, an external service or a hosting target. Tell the user in one line which will run and why. If neither is needed, go to step 5.
2. If needed, run the `designer` subagent to write `design.md`.
3. If needed, run the `architect` subagent to write `architecture.md`. It runs after the designer so it can read `design.md`.
4. Show the user `design.md` and `architecture.md` together, with every IRREVERSIBLE decision and every question listed first, and wait for approval or corrections. This is one pause, not two.
5. Run the `developer` subagent in PLAN mode to write `assumptions.md`. Show it to the user and wait for approval or corrections.
6. Run the `developer` subagent in BUILD mode to implement `spec.md`.
7. Run the `qa-tester` subagent to write `qa-report.md`. If any criterion is FAIL, send it back to the developer (BUILD mode, fix only what qa-report.md lists) and re-run QA. Maximum 3 rounds.
8. Only when QA fully passes, run the `code-reviewer` subagent. If the verdict is CHANGES REQUIRED, send `review.md` to the developer, then re-run QA and the review. Maximum 2 rounds.
9. If any subagent stops with a question, pause and ask the user that question, then resume with the answer. Never answer on the user's behalf.
10. If a round limit is reached, stop and tell the user exactly what is still failing instead of continuing.
11. Finish with a short summary: what was built, QA result per criterion, review verdict, any NON-BLOCKING issues, UNVERIFIABLE criteria and unrelated problems the agents noticed for the user to check.

Pass each subagent only the file paths it needs, never the developer's reasoning.

Model note: the architect is configured to run on Opus 5.5 with high effort. Fable is not used, so there is no model fallback to perform. If an architect call fails for any reason, report the error to the user and do not switch models.
