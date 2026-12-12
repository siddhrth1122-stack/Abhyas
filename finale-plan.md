# Abhyaas: finale day plan (13 December 2026)

Rounds start about 17:00 IST. Code starts only after the other session has pushed.

## Judging (from PITCH.md)

- **Mentor round:** build depth 50%, live reliability 20%, voice-first flow 15%, user fit for voice 15%.
- **Jury round:** 25% each: problem and market, competitive edge and adoption, technical depth, risks.

## Parallel plan

| Time (IST) | Me (session A) | Other session (B) |
|---|---|---|
| Now | Spec entry OQ-58, shared components, APK folder and signing key | Finish current work and push |
| Right after B's push | Home, demo list, staff, situation screens | Owner, login, sign-up, consent, progress, certificate screens |
| Alongside | Briefing, call, scorecard | PITCH.md, README |
| **Sync 1, 09:00** | Merge A to main, then B rebases and merges. Deploy. | |
| 09:00 to 13:00 | `assetlinks.json`, APK, install link | Test owner and account screens, fix |
| **Sync 2, 13:00** | Both merged. You test on your phone by speaking. | |
| 13:00 to 15:00 | Fix call and demo screens | Fix owner and account screens |
| **Sync 3, 15:00** | Code freeze, backup run, restore check, then rehearsal | |

Only these three syncs need both sessions to stop. Nothing else waits, because component props stay the same and the style rules below are fixed now.

## Style rules (both sessions)

- Primary colour `teal-700` (hover `teal-800`), text `slate-900`, secondary text `slate-600`, page background `slate-50`.
- Card: `rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`.
- Screen title `text-2xl font-bold`, section title `text-lg font-semibold`, `gap-4` between blocks.
- Buttons only through `BigButton` (props unchanged), frame only through `PageShell`.

## File ownership

| A | B |
|---|---|
| `src/components/*`, `globals.css` | `src/app/owner/*` |
| `src/app/page.tsx`, `layout.tsx` | `src/app/login`, `signup`, `consent` |
| `src/app/demo`, `staff`, `staff-mode`, `practice` | `src/app/progress`, `certificate` |
| `spec.md`, `design.md`, `public/`, APK files | `PITCH.md`, `README.md` |

`src/lib/copy.ts` is shared: each adds keys only in its own marked block at the end.

## Brief for session B (paste now)

```
Abhyaas redesign, two sessions in parallel. Deadline 5 PM IST, 13 December 2026.
First: finish your current work, push it, and tell the user what you changed.
Then start at once on your files; do not wait for the other session.

Your files: src/app/owner/*, src/app/login, signup, consent, progress, certificate,
PITCH.md, README.md.
Do not edit: src/components/*, globals.css, src/app/page.tsx, layout.tsx,
src/app/demo, staff, staff-mode, practice, spec.md, design.md, public/.

Style: primary teal-700 (hover teal-800), text slate-900, secondary text slate-600,
page background slate-50. Card: rounded-2xl border border-slate-200 bg-white p-4
shadow-sm. Title text-2xl font-bold, section text-lg font-semibold, gap-4.
Use BigButton and PageShell with their current props; they are being restyled for you.

Keep routes, copy keys, behaviour, 48 px tap targets and data-voice-state values.
New copy goes in your own marked block at the end of src/lib/copy.ts.
PITCH.md fixes: Android app not built yet, demo pool 1,500 minutes, OTP limit
60 an hour, re-run tests before quoting a count.

Work on branch redesign-owner. Run npm test and npm run build. Do not merge to main
until the user says so (main deploys live); the other session merges first.
Assumptions first. If anything is unclear, stop and ask.
```

## Home page (my proposal)

1. One line saying what the app does, and the language switch.
2. **Try a demo**: the large main button. The next screen has the business list, and "Open your own trial account" below it.
3. **Log in** and **Sign up**: two smaller buttons.
4. **Install Android app** link, once the APK is built.

No business list and no trial button on the home page. This changes OQ-57, so it goes into OQ-58.

## Notes

- Rollback target if a deploy breaks the site: `dpl_5Le67JPWrjw7JFzcVAr9zX9kaRzq`.
- Keyed calls and email login can only be checked on Production, which shares its database with previews.
- Demo calls are capped at 30 minutes a day per network. Trial accounts avoid this.
- Already on this Mac: Java 17, Android SDK (build tools, platform tools). Still needed: Bubblewrap 1.28.1 from npm.
