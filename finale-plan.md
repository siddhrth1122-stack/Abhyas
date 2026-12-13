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

## Style rules (design spec of 13 December 2026, replaces the card style)

The earlier rules (teal-700, slate text, `rounded-2xl` cards with `shadow-sm`) are retired. The tokens are in `src/app/globals.css`.

- **Fonts:** Newsreader for titles, scores and the coach line (`serif` class); Hind for everything else, including Devanagari. Both come from the `@fontsource` npm packages, so no CSP change.
- **Type sizes:** `text-score` 104, `text-display` 36/40, `text-title` 28/34, `text-heading` 20/26, `text-body` 17/25, `text-small` 15/21, `text-caption` 13/18. A screen title is `serif text-title`, a section title is `serif text-heading font-semibold`.
- **Colours (Tailwind tokens):** page `bg-paper` (#F4F5F2), fields and sheets `bg-surface`, text `text-ink` / `text-ink-2` / `text-ink-3`, primary `bg-primary` / `text-primary` (#0B5563, hover `bg-primary-dark`), selection tint `bg-primary-tint`, success `text-ok`, warning `text-warn` on `bg-warn-bg`, error `text-danger`, rules `border-rule` and `border-rule-dark`.
- **Voice marigold** (`bg-voice`, #F2A31B) is only for the talk button and the waveform. The call screen is dark: wrap it in `call-surface`.
- **No cards, no shadows.** A list is a `rule-list` (a dark 2 px rule opens it) with light `border-b border-rule` rows. Shadows only on bottom sheets.
- **Radius:** 6 px for fields (`rounded-md`), 12 px for notes (`rounded-xl`), 20 px for sheets, full for buttons (12 px on iOS).
- **Spacing:** 4, 8, 12, 16, 20, 24, 32, 48, 64. Targets 48 px (44 px on iOS). Motion 150, 240, 400 ms; the waveform loops at 900 ms and stops for reduced motion.
- **Components:** buttons only through `BigButton` (`row` for list rows with a chevron, `secondary` for outlined, `large` for the main action), frame through `PageShell` (`ownerNav` adds the owner tab bar), back links through `NavLink back`. Owner navigation is `OwnerNav` (tab bar on phones, sidebar from 1280 px, hidden in the demo business).
- **Platforms:** `PlatformMark` sets `html[data-platform="ios"]` on iPhone and iPad. Use the `android-only` and `ios-only` classes for platform differences; the rest is in `globals.css`.
- **Not built:** six-slot code entry, photos, score above the coach tip on the scorecard, TalkBack and VoiceOver testing.

## File ownership

| A | B |
|---|---|
| `src/components/*`, `globals.css` | `src/app/owner/*` |
| `src/app/page.tsx`, `layout.tsx` | `src/app/login`, `signup`, `consent` |
| `src/app/demo`, `staff`, `staff-mode`, `practice` | `src/app/progress`, `certificate` |
| `spec.md`, `design.md`, `public/`, APK files | `PITCH.md`, `README.md` |

`src/lib/copy.ts` is shared: each adds keys only in its own marked block at the end.

## Brief for session B (paste now)

Historical: this brief used the retired card style. The current style rules are above.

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
