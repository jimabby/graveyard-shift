# Implementation Plan: Graveyard Shift v4

## Overview

Fixes first, then the first impression, then the two new features, then documentation. Pure `lib/` work and its property tests come before the components that use them, so the `test-on-save` and `test-after-task` hooks catch a broken rule straight away. Every UI task touches `.tsx` files, so the `spooky-ui-lint` hook (and for `components/graveyard/`, `omens-key-check`) will report against `spooky-ui.md`: fix what it reports before ticking the task.

**If the submission deadline is close:** do tasks 1–6, 9 and 10 first. They fix the defects and the first impression and add no new feature. Tasks 7, 8 and 11 add features and can follow.

Conventions to keep (`structure.md`, `dates.md`, `spooky-ui.md`):
- State lives in `app/page.tsx`. Components never import Dexie: they use `db` and the helpers in `lib/db.ts`.
- Dates are `YYYY-MM-DD` strings. Never `new Date("YYYY-MM-DD")`; never `toISOString()` for a calendar day.
- Only `grave-*` colour tokens for text, and `font-spooky` / `font-body` / `font-mono`.

## Tasks

- [x] 1. Demo flag, linked import and backup rules in `lib/types.ts`
  - [x] 1.1 Add the new fields and update the existing helpers
    - Add `demo?: boolean` to `Application` and `tourSeen?: boolean` to `AppSettings`, with one-line comments as in `design.md`
    - In `sanitiseImportedApplication`, keep `demo` only when `r.demo === true`
    - In `unbackedCount`, skip records whose `demo` is true
    - In `buildResurrectedApplication`, set `risen.demo = true` only when `grave.demo` is true (never write `demo: false` or `demo: undefined`)
    - _Requirements: 2.1, 2.7, 2.8, 2.9_
  - [x] 1.2 Add `importDataWithLinks` and `relinkParents`
    - Move the body of `importData` into `importDataWithLinks`, collecting `sourceIds` alongside; `importData` becomes `importDataWithLinks(payload).applications`
    - Keep the thrown message `"expected a Graveyard Shift export: { applications: [...] }"` unchanged
    - Add `relinkParents` exactly as in `design.md` (first record wins on a duplicate source id)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 1.3 Write property tests for Properties 1–5
    - In `__tests__/properties.test.ts`, add `describe("linked import")` for Properties 1 and 2 and `describe("the demo flag")` for Properties 3, 4 and 5
    - Reuse `baseAppArb`; give generated records distinct ids with `fc.uniqueArray`
    - Confirm the existing round-trip, `unbackedCount` and risen-graves tests still pass unchanged
    - _Requirements: 11.1, 11.2, 11.3_

- [x] 2. Use the linked import in the toolbar
  - In `Toolbar.tsx` `importData`: call `importDataWithLinks`; inside `db.transaction("rw", db.applications, async () => { ... })` run `bulkAdd(applications, { allKeys: true })`, then `db.applications.update(id, { parentGraveId })` for each entry of `relinkParents` (Dexie removes the key when the value is `undefined`)
  - `skipped` stays `data.applications.length - applications.length`. Backup bookkeeping uses `Math.max(...newIds)` in place of `lastId`
  - Keep every existing message and confirmation
  - _Requirements: 1.6, 1.7_

- [x] 3. The demo graveyard: data and database helpers
  - [x] 3.1 Add `SAMPLE_RISEN_GRAVE` and `sampleRisenChild` to `lib/sampleData.ts`
    - Follow `design.md`. Write the Catacomb Cloudworks autopsy in the coroner's voice (`coroner-voice.md`): one-sentence cause, a fatal wound, 1–3 factors and lessons, exactly three concrete prevention steps, an epitaph of at most 60 characters
    - Do not change `SAMPLE_APPLICATIONS`
    - _Requirements: 2.5, 2.6_
  - [x] 3.2 Add `loadDemoGraveyard`, `clearDemoGraveyard` and `DEMO_SIZE` to `lib/db.ts`
    - One read-write transaction for the load, as in `design.md`; non-demo records are never touched
    - _Requirements: 2.2, 2.3, 2.4_
  - [x] 3.3 Write the property test for Property 6
    - Model it on `describe("the demo graves on every day of judging")`: fake `Date`, loop 1 December 2026 to 31 January 2027, `vi.resetModules()`, and import `@/lib/sampleData` and `@/lib/types` fresh on each day
    - Use `fc.integer({ min: 1, max: 10_000 })` for the grave id
    - _Requirements: 11.1_

- [x] 4. Graveyard Wrapped looks back at the right year
  - [x] 4.1 Add `wrappedYears` and `defaultWrappedYear` to `lib/types.ts` (as in `design.md`)
    - _Requirements: 3.1, 3.2_
  - [x] 4.2 Write the property test for Property 7
    - Generate `today` with `isoDateArb`, and also force January dates with `fc.integer({ min: 1, max: 31 })`
    - _Requirements: 11.1_
  - [x] 4.3 Add the year choice to `YearPanel` in `Dashboard.tsx`
    - Start from `defaultWrappedYear(applications, getLocalDateString())`; show a labelled `<select>` when there is more than one year; on change, set the year and `setCard(null)`
    - Heading, card, alt text and file name follow the chosen year
    - _Requirements: 3.3, 3.4, 3.5, 3.6_

- [x] 5. Hygiene
  - Reword the three comments in `lib/aiProvider.ts` that mention "Hiro" (near `DEFAULT_MODEL`, `buildOpenAiCompatibleParams` and `pickGeminiModel`) so they state the same facts without the name
  - Add the four security headers to `next.config.ts` (`design.md`); do not add `Cross-Origin-Opener-Policy`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 6. Checkpoint: the fixes
  - Run `npm run test`, then `$env:TZ="America/New_York"; npx vitest run`, then `npm run lint` and `npm run build`. All must pass before continuing
  - _Requirements: 11.3, 11.4_

- [x] 7. One-click progress for the living
  - [x] 7.1 Add `STAGE_ORDER`, `nextStage`, `buildAdvanceStagePatch` and `buildOfferPatch` to `lib/types.ts`
    - _Requirements: 4.1, 4.2, 4.3_
  - [x] 7.2 Write property tests for Properties 8 and 9
    - _Requirements: 11.1_
  - [x] 7.3 Wire the buttons
    - `AutopsyModal`: optional `onAdvanceStage` and `onMarkOffer` props; for Active applications show "➜ Moved on to {next}" (hidden at Final round) and "🌅 An offer!" before "🪦 Mark as Rejected"
    - `page.tsx`: `handleAdvanceStage` (save, `playHeartbeat()`, refresh the dialog only if `isAutopsyOf`) and `handleMarkOffer` (save, `closeModal()`)
    - _Requirements: 4.4, 4.5, 4.6, 4.7_

- [x] 8. The premonition
  - [x] 8.1 Add `Premonition` and `premonitionFor` to `lib/types.ts` (as in `design.md`)
    - _Requirements: 5.1, 5.2, 5.3, 5.9_
  - [x] 8.2 Write the property test for Property 10
    - Build graves with `validAutopsyArb` (and without an autopsy); include duplicate steps that differ only in case and spacing, and an application whose own `preventionPlan` repeats some of them
    - _Requirements: 11.1_
  - [x] 8.3 Show it in the dialog
    - `AutopsyModal`: optional `premonition` prop and a `PremonitionPanel` for Active applications, with the copy in Requirements 5.4 and 5.5 and `STAGE_PHRASE` from `lib/shareCard.ts`
    - `page.tsx`: pass `premonitionFor(modal.app, applications ?? [])`
    - _Requirements: 5.4, 5.5_
  - [x] 8.4 Show the crystal ball in the scene and explain it
    - `GraveyardScene.tsx`: compute `premonitionFor(app, shown)` for each living row; `ActiveRow` shows the `aria-hidden` 🔮 and appends the Requirement 5.6 text to its `aria-label`
    - Add the crystal-ball row to `OmensKey` and to the Omens list in `.kiro/steering/spooky-ui.md`, in the same task, so `omens-key-check` reports a match
    - _Requirements: 5.6, 5.7, 5.8_

- [x] 9. An empty graveyard that invites you in
  - [x] 9.1 Move the demo handlers to the page
    - `page.tsx`: `handleLoadDemo` (confirmations from Requirements 2.11 and 2.12 using `DEMO_SIZE`; no question on an empty database; failure alert from `design.md`) and `handleClearDemo`
    - `Toolbar.tsx`: replace `loadSampleData` with an `onLoadDemo` prop; remove its `SAMPLE_APPLICATIONS` import and its `lastBackupMaxId` update
    - _Requirements: 2.10, 2.11, 2.12, 2.13_
  - [x] 9.2 The empty state and the demo banner
    - `EmptyGraveyard`: "🌱 Wander a demo graveyard" first, in the primary style
    - `DemoBanner` in `GraveyardScene.tsx`: shown while demo records exist and no past day is shown; "Clear the demo" calls `onClearDemo` with no confirmation. Leave room for the tour button added in task 11
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 10. Link previews
  - Add `app/opengraph-image.tsx` and `app/twitter-image.tsx` (`ImageResponse`, flexbox only, default font, no network)
  - In `app/layout.tsx`, add `metadataBase`, `openGraph`, `twitter` and `export const viewport`
  - Check that `npm run build` lists `/opengraph-image` and `/twitter-image`
  - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 11. The coroner's tour
  - [x] 11.1 Create `lib/tour.ts` with `TourStep`, `TOUR_STEPS` and `nextAvailableStep` (as in `design.md`)
    - _Requirements: 8.1, 8.2, 8.3_
  - [x] 11.2 Write the property test for Property 11, plus the word-count and anchor-order example
    - _Requirements: 11.1_
  - [x] 11.3 Put the tour anchors in place
    - `data-tour` on the `<h1>`, the Tombstones and ghosts sections, the time-walk start button, the first living row with a premonition, and the Dashboard toolbar button (via a `tourAnchor` prop on `ToolbarButton`)
    - A `tourAnchor` prop on `Tombstone` for `unexamined` and `ready`, chosen as described in `design.md`
    - _Requirements: 8.4_
  - [x] 11.4 Build `components/ui/CoronerTour.tsx`
    - Anchor resolution with the 1500 ms wait, spotlight, card placement, the narrow-screen dock, the focus trap, Escape, and the reduced-motion behaviour, all as in `design.md`
    - `z-40`: above the sticky toolbar (`z-30`), below dialogs (`z-50`)
    - _Requirements: 8.5, 8.6, 8.7, 8.11, 8.12_
  - [x] 11.5 Wire the tour into the page
    - `page.tsx`: `tourOpen` state, `startTour` (only with no dialog open; closes the dashboard; remembers the opener), `endTour` (saves `tourSeen: true`, returns focus), and the auto-start after `handleLoadDemo` when `tourSeen` is not true
    - Add "☽ Take the coroner's tour" to `DemoBanner` and beside "Reading the omens"
    - _Requirements: 8.8, 8.9, 8.10_

- [x] 12. Documentation and steering
  - README: the new features in "What it does"; a v4 entry in "How I Built This with Kiro" (drafted with Claude Code from a review, implemented in Kiro task by task; name the hooks that ran); the new test count. Leave the video link line as it is
  - `product.md`, `structure.md` and `spooky-ui.md` as in Requirement 10
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 13. Final checkpoint
  - `npm run test` in the local time zone and with `TZ=America/New_York`; `npm run lint`; `npm run build`
  - Report the test count, and every place the build differs from this spec, as **Implementation notes** at the end of this file (as the earlier specs do)
  - _Requirements: 11.1, 11.2, 11.3, 11.4_

## Manual checks (for the author, in a browser)

The suite does not cover components, canvas or Dexie, so check these by hand with `npm run dev`:

1. Fresh browser profile: the empty graveyard offers "🌱 Wander a demo graveyard". Pressing it loads the demo and starts the tour, which visits eight places. Starting it again from the banner and pressing Escape returns focus to the banner's button.
2. The demo shows an open, empty grave (Catacomb Cloudworks) and its living row "☽ Risen · 2/3" with a 🔮.
3. "Load Demo" again resets the demo instead of doubling it. "Clear the demo" removes only demo records.
4. Resurrect a demo grave, then clear the demo: the risen application goes too.
5. Export, clear everything (DevTools → Application → IndexedDB → delete `GraveyardShift`), import: the open grave and "Visit the old grave" link still point at the right records.
6. On an Active application: "➜ Moved on" advances the stage. "🌅 An offer!" closes the dialog and the dawn breaks.
7. Dashboard → Graveyard Wrapped: with the system clock in January, it starts on the previous year, and the year box switches years.
8. Paste the deployed URL into a link-preview checker (or a Slack/Discord message): the moonlit card appears.
9. With "Reduce motion" on in the OS: the tour jumps without animation, and no omen animates.
10. Tab through the tour with the keyboard only; Escape ends it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "3.1", "4.1", "5", "7.1", "8.1", "10", "11.1"] },
    { "id": 1, "tasks": ["1.3", "2", "3.2", "3.3", "4.2", "4.3", "7.2", "8.2", "11.2"] },
    { "id": 2, "tasks": ["6", "7.3", "8.3", "8.4", "9.1"] },
    { "id": 3, "tasks": ["9.2", "11.3"] },
    { "id": 4, "tasks": ["11.4"] },
    { "id": 5, "tasks": ["11.5"] },
    { "id": 6, "tasks": ["12"] },
    { "id": 7, "tasks": ["13"] }
  ]
}
```

## Implementation notes

Task 13 results: `npm run test` passed with 126 tests in 1 file, both in the local time zone and with `TZ=America/New_York`. `npm run lint` passed with no output. `npm run build` passed and lists `/opengraph-image` and `/twitter-image`. No v4 failures needed fixing. The README says 126, which matches.

Places where the build differs from this spec:

- **11.4, Next and Back skip without waiting.** Requirement 8.5 says a missing anchor is waited for up to 1500 ms before the tour skips to the next step. `CoronerTour.tsx` does that only when a step is the target of a wait, such as the first step or a step whose anchor vanishes while it is resolved. `go()` calls `nextAvailableStep(steps, index, direction, isPresent)` with an immediate DOM check. Next and Back therefore jump over a step whose anchor is not in the page at that moment, with no wait. An anchor that is still rendering (for example, after the dashboard closes) can be skipped.
- **11.3, `ready` anchor uses `isReadyToResurrect`.** Requirement 8.4 says "the first tombstone that can resurrect". `GraveyardScene.tsx` computes `readyId` as `isReadyToResurrect(g, viewToday) && !risen`, not `canResurrect(g, risen)`. `canResurrect` always judges against the real today. The scene version judges against the day shown, so the anchor follows the walk through time. In the present day the two agree. `unexaminedId` also skips the `ready` grave, so the two anchors never share a stone.
- **"Step i of n" counts skipped steps.** The card shows `Step {index + 1} of {steps.length}`, which uses the position in `TOUR_STEPS`. When anchors are missing and steps are skipped, the numbers jump (for example "Step 4 of 8" straight after "Step 2 of 8"). Requirement 8.6 does not say which numbering to use.
- **Omens key wording.** The crystal-ball row in `OmensKey` (`GraveyardScene.tsx`, near line 603) and the line in `.kiro/steering/spooky-ui.md` say the same thing in different words. The steering line adds "Computed from stored autopsies by `premonitionFor`; no AI call." The in-app row does not. I compared them by reading. No hook ran in this session.
- **README claims that hooks ran.** The README says four hooks "ran during the build" (`test-on-save`, `test-after-task`, `spooky-ui-lint`, `omens-key-check`) and that `omens-key-check` is why the crystal ball was added to both lists in the same task. Nothing in the repository records hook runs, so I could not verify either claim. Task 13 was executed by running the commands by hand. `.kiro/hooks/` has five files; `api-route-check` is not in the README's list of four. Reword the README to say what the hooks were set up to do, or keep the claim only if the author remembers them firing.
  - *Resolved after v4:* the hooks did run, inside the `spec-task-execution` sub-agents, where this orchestrating session could not see them. The session history (`~/.kiro/sessions/…/sess_f042efff-…/sub-executions/`) records 142 `ContextualHookInvoked` events, all `completed`: `spooky-ui-lint` 85, `omens-key-check` 35, `test-on-save` 22. Two hooks did not run. `api-route-check` had nothing to check, because no route changed. `test-after-task` was ignored: Kiro's log warned four times that its trigger `PostTaskExecution` "is not a recognized name". The trigger is now `PostTaskExec`, the name Kiro accepts. The README now gives these counts. The count of 112 before v4 was checked separately, so "grew from 112 to 126" is confirmed.
- **Not verified:** the README's "grew from 112 to 126" (only the final count of 126 was checked). The manual browser checks in this file were not run.
