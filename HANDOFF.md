# Handoff brief: Abhyaas Round 2, remaining build

You are continuing an in-progress build in the GitHub repo `siddhrth1122-stack/Abhyas`. Another Claude session built everything up to this point and will later check your work and merge it into `main`.

## Branches (read carefully)

- Start from the latest `ready-for-live` (commit `46be9de`, which adds this brief). It has every package merged so far; 754 tests pass and `tsc` is clean.
- Create the branch `ready-for-live-2` from it, and push all your work there only.
- Never push to `main`, `ready-for-live` or `claude/inspiring-pascal-9q38l0`.
- Do not open a pull request.

## Project rules (from CLAUDE.md, follow exactly)

1. Assumptions first: list them before any work, and do not act on one that spec.md or this brief does not back.
2. Stop and ask: if anything is unclear or contradictory, stop and ask the user. Never guess.
3. Do the minimum: no extra features, refactors, renames or cleanup.
4. Touch only the lines needed; report unrelated problems instead of fixing them.
5. Reproduce before fixing: write a failing test first, then fix, then re-run the same test.

The approved docs are `spec.md` (AC-1 to AC-66, OQ-1 to OQ-47), `design.md`, `architecture.md` (Part R2) and `assumptions.md` (section 4 lists which files each package owns). To keep token use low, read only the sections named below with `grep -n` and `sed -n`, never whole files. These docs are large.

## Setup

- Node 24, then run `npm ci`.
- Tests: `npx vitest run`. Type check: `npx tsc --noEmit`. Build: `npx next build`.
- `tsconfig.tsbuildinfo` is tracked and changes on every tsc run. Revert it with `git checkout -- tsconfig.tsbuildinfo` and never commit it.
- Every API route file must be registered in `tests/helpers/routes/<wp>.ts`. The meta-test `tests/routeMatrix.test.ts` enforces this.
- New UI copy goes in `src/lib/copy.ts` inside a `// WP-x` block.

## Remaining packages, in this order (one at a time)

After each package, run all tests, tsc and the build. Commit with the message `WP-x: ...`, then push to `ready-for-live-2`.

### 1. WP-W Business wording

- Docs to read:
  - spec 5.1, OQ-37, OQ-44 and AC-63
  - architecture `## R2-23`, plus lines 905, 913 and 931-932
  - design `## R2-2. Step 2` (the customer-wording key table, including `app.tagline`), plus lines 603-614 and 757
  - assumptions line 136 and D-10
- Build exactly R2-23:
  - a `customerCopy` map in a `// WP-W` block (never edit round-1 entries) and a wording-aware lookup next to `t()`
  - the `src/lib/client/business.ts` hook
  - customer variants of both feedback templates
  - type/wording plumbing through `feedback/build.ts`, `llmScoring.ts` and the `wording` argument in `api/attempts/route.ts`
  - the page call sites
  - one wording line in the scoring prompt
  - `tests/wording.test.ts` (AC-63)
- Also do these four items:
  1. On S2, each staff button shows the staff member's role label as its subtitle (design line 757). If this already exists, report it and skip.
  2. Use the customer variant of `app.tagline` where a business is in context. A1 keeps the round-1 text.
  3. Set the `src/app/layout.tsx` metadata description to exactly "Voice practice for customer-facing staff of small businesses." (OQ-44).
  4. **Bug:** `src/lib/server/prompts/guest.ts` (around lines 73 and 116) produces "at Name, , India" when the city is empty.
     - First write a failing test with an empty city and run it.
     - Then fix it minimally, by leaving out the city part when it is empty.
     - Re-run the same test and report both runs.

### 2. WP-T Sim tests

- Docs to read:
  - assumptions line 137 and Q-9
  - architecture line 908
  - spec AC-26, AC-61 and AC-62
- Add `@electric-sql/pglite-socket`, a `test:sim` script, `playwright.config.ts` changes, `sim/sim.spec.ts` (round-1 SIM-1 to SIM-5 through the Hotel demo business, `biz=hotel-kesar`) and one run per persona of every other shipped type's scripted situation.
- Chromium and Playwright may be preinstalled. Do not reinstall Playwright if it is already present.

### 3. WP-S README

- Docs to read: assumptions lines 29 and 138, and architecture line 907.
- `README.md` covers:
  - the two-container quick start
  - demo-mode sign-up
  - iPhone Add to Home Screen steps
  - the env table
  - backup restore (`npx tsx scripts/restore-backup.ts <file>`, see `src/lib/server/backup/restore.ts`)
  - Neon restore (AC-54)
- Mark the live-link and Android-app parts "to be completed at live setup".
- Leave out em-dashes and emoji (AC-56). `.env.example` must list every variable with an empty value (AC-58).

### 4. WP-Q Android APK (optional, last)

- Docs to read: architecture line 904, spec OQ-28 and AC-39/AC-40, and assumptions line 147.
- Bubblewrap TWA, package id `in.abhyaas.app`, URL `https://abhyaas-sidprak.vercel.app`.
- It needs an Android toolchain, and the live site must serve `assetlinks.json`, which is not live yet.
- If it cannot be fully built, mark it BLOCKED, leave the Install link hidden and change nothing.
- Never commit a keystore or any key. A keystore goes to the user, not into the repo.

## Do not do

- Live setup: Vercel, Neon, Brevo, VAPID keys, Sentry, Blob. The user does that later with the other session.
- QA or code review. The other session does them after merging.
- Never put any real key or secret in chat or in the repo.

## Known notes (do not fix; for awareness)

- Sarvam live checks are recorded in spec OQ-45 to OQ-47.
- Sentry v11 uses `dataCollection` instead of `sendDefaultPii` (assumptions D-11).
- Pack content (prices, times, rules) for the new business types was written by the agents and still needs a human review.

## When done

Report back to the user:
- each package's commit hash
- the final test count
- files changed
- assumptions made
- open questions
- anything BLOCKED
