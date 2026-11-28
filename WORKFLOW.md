# Multi-agent development workflow

Feature work in this folder is done by six specialised subagents, driven by three slash commands. You stay in control: every pause below is a place where the workflow waits for you.

## The six agents

| Agent | Model | Job |
|---|---|---|
| product-manager | Opus 5.5, high effort | Checks for information gaps (CHECK mode), then writes `spec.md` (WRITE mode) |
| designer | Opus | Writes `design.md`: flows, screens, states. Only if the spec has something a user sees |
| architect | Opus 5.5, high effort | Writes `architecture.md`: stack, data model, APIs, auth, hosting. Only if the spec needs it |
| developer | Opus | PLAN mode writes `assumptions.md`; BUILD mode implements the spec |
| qa-tester | Sonnet | Checks every acceptance criterion and writes `qa-report.md` |
| code-reviewer | Opus | Independent review, writes `review.md` with a verdict |

Fable is deliberately not used. Wherever the original design called for Fable (product-manager and architect), these agents use Opus 5.5 with high effort. Because of that there is no Fable-to-Opus fallback to perform: if a product-manager or architect call fails, the main session reports the error and does not switch models.

## When the designer and architect run

- **Designer**: when the spec includes any user-facing screen or flow.
- **Architect**: when the spec involves a new project, stored data, schema changes, a new API, authentication, an external service or a hosting target. It runs after the designer so it can read `design.md`.
- If neither is needed, the build goes straight to the developer.

## The five shared rules

Every agent has these, word for word, and the main session follows them too:

1. Assumptions first. Before doing any work, list every assumption you are making. If an assumption is not backed by spec.md or the instructions you were given, do not proceed on it.
2. Stop and ask. If anything is unclear, ambiguous or contradictory, stop and return your question to the main session instead of guessing. Never fill a gap with a guess.
3. Do the minimum. Do exactly what was asked and nothing else. No extra features, no refactoring, no renaming, no cleanup, no "improvements" that were not requested.
4. Touch only the lines needed. Add, change or remove only the lines the task requires. Leave all other code, comments and formatting as they are. If you notice an unrelated problem, report it, do not fix it.
5. Reproduce before fixing. When you see a bug, do not fix it immediately. First reproduce it and record the exact steps or a failing test that shows it. Only then is it fixed, and the same reproduction is re-run to confirm the fix.

## The three commands

- `/spec <what you want>`: product-manager asks questions until there are no gaps, you answer, it writes `spec.md`, you approve. Nothing is built until you approve. "Not sure" or "you decide" answers go under "Open questions" in the spec instead of being decided silently.
- `/build`: needs an approved `spec.md`. Runs designer and architect if needed (one combined approval pause), then developer PLAN (you approve `assumptions.md`), developer BUILD, QA (max 3 fix rounds), then code review (max 2 fix rounds). Stops and tells you exactly what is failing if a limit is hit.
- `/deploy`: needs a fully PASSING `qa-report.md` and an APPROVED `review.md`. Deploys to preview/staging first. Never touches production, a production migration or an app store without your explicit confirmation for that specific action. Never prints or stores secret values.

## Handoff files (project root)

| File | Written by | Read by |
|---|---|---|
| `spec.md` | product-manager | everyone |
| `design.md` | designer | architect, developer, qa-tester, code-reviewer |
| `architecture.md` | architect | developer, qa-tester, code-reviewer, /deploy |
| `assumptions.md` | developer (PLAN) | you, developer (BUILD) |
| `qa-report.md` | qa-tester | developer, /deploy |
| `review.md` | code-reviewer | developer, /deploy |

## Usage

Type this first, to give the product manager its context:

```
/spec <describe the feature you want, who it is for, and why>
```

Then answer its numbered questions, approve `spec.md`, run `/build`, and finally `/deploy`.

## Worked example

1. You type: `/spec Add a password-reset flow to the login page`
2. The product manager asks, for example: "1. Should reset links expire, and after how long? 2. Which email service sends the message?" You answer 1 and say "you decide" to 2.
3. CHECK runs again, returns `NO GAPS`, and `spec.md` is written with AC-1...AC-n and "email service" under Open questions. You approve.
4. You type `/build`. The main session says: "Designer runs (new screens); architect runs (reset tokens are stored data, email service is external)."
5. `design.md` and `architecture.md` are shown together, IRREVERSIBLE decisions first. You approve.
6. Developer PLAN writes `assumptions.md`. You approve.
7. Developer BUILD implements it. QA fails AC-3; the developer reproduces, fixes, re-runs; QA passes.
8. The reviewer returns APPROVED. You get a summary including any NON-BLOCKING notes and UNVERIFIABLE criteria.
9. You type `/deploy`. It lists the env vars you must set, deploys to preview, gives you a link, and waits for your explicit OK before production.
