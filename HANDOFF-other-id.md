# Handoff B: work that needs no logins (other account)

Repo: `siddhrth1122-stack/Abhyas`. Deadline: everything deployed by 5 PM IST on 13 Dec 2026.

## First step

Add the repo to your session with push access (`add_repo`, owner `siddhrth1122-stack`, repo `Abhyas`, access `push`) and clone it. If access is refused, tell the user the exact reason and stop.

## Branches

- Start from `main` (commit `464eda4`; same as `ready-for-live`). Round 2 is built, QA passed, code review approved.
- Create `ready-for-live-2` from it. Push ONLY there. Never push to `main`, `ready-for-live` or `claude/inspiring-pascal-9q38l0`. No pull requests.
- Another session (Handoff A, `HANDOFF-this-id.md`) does the live setup with the user (Vercel, Neon, Brevo, keys) and will merge your branch into `main` after checking it. Do not touch Vercel, Neon, Brevo, keys, the README live sections or the Android APK.

## Rules (CLAUDE.md, follow exactly)

1. Assumptions first. 2. Stop and ask the user if unclear; never guess. 3. Do the minimum. 4. Touch only the lines needed. 5. Reproduce before fixing: write a failing test first, run it, then fix, then re-run the same test.
Never put a secret in chat or the repo. Keep answers short: usage limits matter. Do not read whole docs; use `grep -n` and `sed -n`. Docs: `spec.md` (OQ-1 to OQ-51), `architecture.md` Part R2, `assumptions.md`, `qa-report.md`, `review.md`.
Setup: `PATH=/opt/node24/bin:$PATH`, `npm ci`. Tests: `npx vitest run` (783 expected), `npx tsc --noEmit` then `git checkout -- tsconfig.tsbuildinfo`, `npx next build`. Every API route must be registered in `tests/helpers/routes/<name>.ts`. No em-dash or emoji in `src/` or README.md.

## Tasks, in order. Commit and push to `ready-for-live-2` after each.

1. **Lock-order fix (small, reviewer note R2-N1 in `review.md`).** `deleteBusiness` in `src/lib/server/db/businesses.ts` (around lines 124-125) takes the `otp_challenges` and `otp_phone_state` locks in the opposite order to OTP verify (`src/lib/server/auth/otp.ts` around lines 178-179). Delete `otp_phone_state` before `otp_challenges` in `deleteBusiness`. Reproduce first if you can (a test that interleaves a business delete with a verify on PGlite may not show a deadlock; if you cannot reproduce it, say so, make the one-line reorder anyway only if the user agrees).
2. **Per-device demo minutes limit. Ask the user first**; they have not yet confirmed it (recommended option A). Problem: even with the 300 s per-call cap (OQ-48), about 60 anonymous POSTs to `/api/attempts?biz=<demo>` can use up the shared 300 demo minutes and block every demo business until next month. Option A: a per-device or per-IP cap on demo minutes (for example 30 a day) using the existing `rate_limit_hits` table and the existing rate-limit helpers; return the existing 409 `minutes_used_up` or a 429 per the API contract, and show the existing message. Write the rule as a new spec section-9 entry (OQ-52, "PM decision, not user-confirmed") first with the exact numbers, then tests, then code.
3. **Jury pitch material** (docs only, no code), as `PITCH.md` in the repo root. The jury criteria (round 2, 25% each): problem and market opportunity; competitive edge and adoption potential (why voice wins, the moat); technical depth and relevance; risks and challenges (what could go wrong, how we handle it). Rules: every market figure must come from a source you actually fetched, with the URL and date, and no invented numbers; if you cannot find one, say so. Cover: who the users are (front-line staff at Indian small businesses: hotels, restaurants, shops, salons, clinics, gyms), the pain point today, how training is done today and its cost, competitors (generic AI role-play and training tools, classroom or video training) and our edge (Hindi/Hinglish and Tamil, Telugu, Marathi, Bengali customers by voice, voice-first, owner creates situations by voice, runs on a cheap phone, small-business pricing in `spec.md` section 5.5), a short architecture summary from `architecture.md`, and a risks table drawn from what is actually built (provider cost and metering, outages and fallbacks, privacy and consent, abuse and rate limits, AI scoring errors and keyword fallback, backups). Mentor criteria (round 1: build depth 50%, live reliability 20%, voice-first flow 15%, user fit for voice 15%) get a short "what to show" list too.
4. **Review pack for the new business-type situations** (docs only): `PACKS_REVIEW.md` listing, per type (restaurant, retail, salon, clinic, gym, custom), each situation title, the persona names and any prices, times, policies or medical wording in the pack content (`src/lib/seed/packs/*.ts`) in a table the user can read and correct quickly. Do not change the packs; just list.

## When done

Report: each commit hash, test count, files changed, assumptions, open questions, anything blocked. Handoff A will merge it.
