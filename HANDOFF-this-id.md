# Handoff A: live setup and release (this account, with the user)

Repo: `siddhrth1122-stack/Abhyas`. Deadline: everything deployed by 5 PM IST on 13 Dec 2026.

## State (12 Dec 2026)

- Round 2 build is complete, QA passed (round 3) and code review approved (round 2). Reports: `qa-report.md`, `review.md`.
- `main` = `ready-for-live` = `claude/inspiring-pascal-9q38l0` at commit `464eda4`. 783 unit tests and 30 browser runs (`npm run test:sim`) pass, plus `npm run test:standalone`.
- `main` was pushed with NO database connected, so the live link `https://abhyaas-sidprak.vercel.app` is probably broken until the steps below are done.
- Another session (Handoff B, `HANDOFF-other-id.md`) works on branch `ready-for-live-2`. Do not edit the same files. When it reports, check its work, run the tests, then merge into `main`.

## Rules (CLAUDE.md, follow exactly)

1. Assumptions first. 2. Stop and ask if unclear. 3. Do the minimum. 4. Touch only the lines needed. 5. Reproduce before fixing (failing test first).
Never put a secret in chat or the repo: ask for keys with the `request_credential` tool (secure form). Keep answers short: usage limits matter. Do not read whole docs; use `grep -n` and `sed -n`.
Setup: `PATH=/opt/node24/bin:$PATH`, `npm ci`; tests `npx vitest run`; `tsc --noEmit` then `git checkout -- tsconfig.tsbuildinfo`.

## Your tasks, in order (they need the user)

1. **Neon database** via the Vercel integration (use the Vercel MCP tools; `mcp__Vercel__*`). Region Mumbai if the free tier allows, else Singapore; set the function region to bom1 or sin1 to match. Confirm the project has `DATABASE_URL` set.
2. **Brevo** for login codes: ask the user for the API key through `request_credential` (host `api.brevo.com`); sender is the user's Gmail (`OTP_EMAIL_FROM`). Set `OTP_MODE=email`.
3. **Generate keys** and have the user approve them: VAPID key pair (push reminders), `BACKUP_ENCRYPTION_KEY` (32 bytes base64; tell the user to keep a copy, losing it makes backups unreadable), `CRON_SECRET`. Store in Vercel env vars only.
4. **Vercel**: Blob store (backups, `BLOB_READ_WRITE_TOKEN`), Web Analytics on (page views only), optional `SENTRY_DSN`. Do not touch the existing Blob files `abhyaas/db.json` and `abhyaas/db-final.json` (AC-59). Check `vercel.json` has the 3 crons.
5. **Redeploy and run live checks** (spec ACs marked deferred in `qa-report.md`: AC-7, 18, 44, 45, 51, 52, 53, 54, 59, 60, 65):
   - Jury path per business type: open its demo business, one keyed call on the scripted situation and one other (AC-60).
   - Sarvam language checks exactly as written in spec OQ-45, OQ-46, OQ-47 (Tamil, Telugu, Marathi, Bengali, plus hi-IN and en-IN). If the live check fails, follow what those entries say.
   - Email login with a real code; demo OTP must be refused on Vercel.
   - One backup run and restore check (`README.md` section "Backups and restore"); one push reminder; a server test error reaching Sentry if a DSN is set.
6. **Merge Handoff B's branch** (`ready-for-live-2`) after checking it, then push to `main` and `ready-for-live`.
7. **Android APK (WP-Q)**, only after the live site serves `/.well-known/assetlinks.json`: Bubblewrap TWA, package id `in.abhyaas.app`, URL `https://abhyaas-sidprak.vercel.app`; see architecture.md line 904 and spec OQ-28, AC-39, AC-40. The keystore goes to the user, never the repo. If it cannot be built, mark it BLOCKED and leave the Install link hidden.
8. Update the README live-link and Android sections that say "to be completed at live setup".

## Known notes

- Pack content (prices, times, rules) for new business types was written by agents; the user may want to review it.
- Before real paying customers (not needed for 13 Dec): a paid Vercel plan and a legal check under India's data protection law.
- Sentry v11 uses `dataCollection` (assumptions D-11).
