# Implementation Plan: Graveyard Shift v3

## Overview

Every v3 feature is already implemented and tested, so this plan is a verification checklist. No code changes are in scope. Each correctness property in `design.md` has its own task that names the existing test in `__tests__/properties.test.ts` checking it. A task is ticked only when I checked it against the code and the tests.

Evidence gathered: `npx vitest --run` passed (1 file, 112 tests) in the local time zone, and again with `$env:TZ="America/New_York"` (112 tests).

Property tasks are ticked because the named test exists in the file and passes in both time zones. Review tasks cover criteria that no test exercises (components, canvas drawing, timers, route wiring, page orchestration). Each review task is ticked because I read the named code and confirmed the criteria. Reading is the only way to check them, since the suite has no component or canvas tests.

## Tasks

- [x] 1. Verify risen graves (Requirements 1, 2, 3)
  - [x] 1.1 Verify Property 1: a grave can resurrect iff it is ready and unrisen
    - Test: `describe("risen graves")` > "a grave can resurrect iff it is ready and no application has risen from it"
    - Covers `risenGraveIds`, `canResurrect`, and the `risen` and `readyToResurrect` counts of `computeDashboardStats`
    - _Requirements: 1.1, 1.2, 1.3, 18.1_
  - [x] 1.2 Verify Property 2: resurrection copies the plan and can happen only once
    - Test: `describe("risen graves")` > "resurrecting carries the prevention plan, and the grave can't rise twice"
    - _Requirements: 1.2, 3.1, 3.2, 3.3, 18.1_
  - [x] 1.3 Verify Property 3: a resurrected application restarts at Applied
    - Test: `describe("risen graves")` > "a resurrected application starts again from Applied, wherever its grave died"
    - _Requirements: 3.1, 18.1_
  - [x] 1.4 Verify Property 4: plan progress never exceeds the plan's length
    - Test: `describe("risen graves")` > "plan progress counts ticks, never more than the plan has steps"
    - _Requirements: 3.4, 3.5, 18.1_
  - [x] 1.5 Verify Property 5: import keeps a valid plan and drops a malformed one
    - Test: `describe("risen graves")` > "imports keep a risen application's plan"
    - _Requirements: 3.11_
  - [x] 1.6 Review untested risen-grave UI and page code (code review, no test)
    - Read `handleResurrect` and `handleSavePlanChecklist` in `app/page.tsx` (live `parentGraveId` re-check, sound only on insert)
    - Read `ResurrectionPanel` and `PlanChecklist` in `components/modals/AutopsyModal.tsx`
    - Read `OpenGrave` and `tombstoneAriaLabel` in `components/graveyard/Tombstone.tsx`, and the risen row in `GraveyardScene.tsx`
    - _Requirements: 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5, 3.6, 3.7, 3.8, 3.9, 3.10_

- [x] 2. Verify the coroner's verdict (Requirements 4, 5)
  - [x] 2.1 Verify Property 6: the verdict request sends only examined graves, newest first, capped
    - Test: `describe("verdict cases")` > "sends only examined graves, newest death first, at most MAX_VERDICT_CASES"
    - _Requirements: 4.1, 4.2, 18.2_
  - [x] 2.2 Verify Property 7: the server's sanitiser never throws and always caps
    - Test: `describe("verdict cases")` > "the server's copy is capped and never throws, whatever is sent"
    - _Requirements: 4.3, 4.4, 4.5, 4.6, 18.2_
  - [x] 2.3 Verify Property 8: validateVerdict accepts exactly the required shape
    - Test: `describe("verdict cases")` > "validateVerdict accepts exactly a pattern, a verdict and three steps of advice"
    - _Requirements: 4.15, 18.2_
  - [x] 2.4 Review untested verdict route and panel (code review, no test)
    - Read `app/api/verdict/route.ts`: call order, 400 minimum-cases error, `maxTokens` 8000, 120-character pattern cut, `coronerErrorResponse(err, "Verdict")`
    - Read `VERDICT_SCHEMA` in `lib/autopsy.ts`
    - Read `handleRequestVerdict` in `app/page.tsx` and `VerdictPanel` in `components/dashboard/Dashboard.tsx`
    - _Requirements: 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14, 4.16, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_

- [x] 3. Verify shareable images (Requirement 6)
  - [x] 3.1 Verify Property 9: wrapText preserves words and respects maxLines
    - Tests: `describe("wrapText")` > "keeps every word in order, and each line fits unless it is one long word" and "stops at maxLines and marks the cut with an ellipsis"
    - _Requirements: 6.1, 6.2, 18.3_
  - [x] 3.2 Verify Property 10: tombstoneFileName is always a safe PNG name
    - Test: `describe("tombstoneFileName")` > "is always a safe PNG file name" (also asserts the "Phantom Analytics, Inc." example)
    - _Requirements: 6.4, 18.3_
  - [x] 3.3 Review untested canvas drawing and save wiring (code review, no test)
    - Read `drawTombstoneCard` and `drawYearCard` in `lib/shareCard.ts`: 1200 × 630 and 1080 × 1350 sizes, fallback epitaph text, no 2D context error, blood moon at 3 or more deaths, no network calls
    - Read the "Save as image" button in `AutopsyModal.tsx`
    - Note: `wrapText` with `maxLines` below 1 (Requirement 6.3) has no test either; check it in the same read
    - _Requirements: 6.3, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12_

- [x] 4. Verify walk through time (Requirement 7)
  - [x] 4.1 Verify Property 11: calendar arithmetic round-trips across daylight saving
    - Tests: `describe("calendar arithmetic")` > "addDays and daysBetween undo each other, across daylight saving" and "endOfDay is the last millisecond of that local day"
    - Also passes with `TZ=America/New_York`
    - _Requirements: 7.1, 7.2, 7.3, 18.4_
  - [x] 4.2 Verify Property 12: graveyardAt shows only what existed by that day
    - Tests: `describe("graveyardAt")` > "shows only what existed that day, and nothing from its future", "a grave that died later was alive then, and dies on its own date", "tonight's graveyard is the graveyard itself", "the omens can be read for any day of the walk"
    - _Requirements: 7.4, 7.5, 7.6, 7.7, 18.4_
  - [x] 4.3 Review untested time-walk UI (code review, no test)
    - Read `GraveyardScene.tsx`: `shown` and `viewNow`, `current(app)` re-lookup, `TimeWalk` button, 110 ms interval and step size, range input and `aria-valuetext`, counters based on live data
    - Read the sepia layer in `MoonAndSky.tsx`
    - _Requirements: 7.8, 7.9, 7.10, 7.11, 7.12, 7.13, 7.14, 7.15_

- [x] 5. Verify Graveyard Wrapped (Requirement 8)
  - [x] 5.1 Verify Property 13: the year in review agrees with its own inputs
    - Tests: `describe("computeYearInTheGrave")` > "its numbers agree with each other and with the applications", "an empty year is all zeros, with nothing to boast of", "the demo's longest silence is the red-eyed ghost"
    - The first test does not check `offers`, `risen` equality, or `epitaph` values (it only bounds `risen` by `applied`). Requirements 8.3, 8.4 and 8.8 are therefore only partly covered by the suite
    - _Requirements: 8.1, 8.2, 8.5, 8.6, 8.7, 8.9, 18.5_
  - [x] 5.2 Review untested year panel and the criteria the test only bounds (code review, no test)
    - Read `computeYearInTheGrave` for `risen`, `offers` and `epitaph` (Requirements 8.3, 8.4, 8.8)
    - Read `YearPanel` in `Dashboard.tsx`: empty-state suppression, `STAGE_PHRASE`, card button, `role="alert"` error, object-URL revocation
    - _Requirements: 8.3, 8.4, 8.8, 8.10, 8.11, 8.12, 8.13, 8.14_

- [x] 6. Verify the coroner's voice (Requirement 9)
  - [x] 6.1 Verify Property 14: the coroner reads every finding as a finished sentence
    - Test: `describe("what the coroner reads aloud")` > "reads every finding in order, each as a finished sentence"
    - The fixed `verdictScript` line sequence is covered by the example test "reads a verdict: the pattern, then three steps"
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 18.6_
  - [x] 6.2 Verify Property 15: pickCoronerVoice finds an English voice when one exists
    - Tests: `describe("pickCoronerVoice")` > "prefers a low-sounding British voice, and never mistakes Female for Male" and "always picks an English voice when there is one"
    - _Requirements: 9.6, 18.6_
  - [x] 6.3 Verify Property 16: speakLines is silent when the browser cannot speak
    - Test: `describe("pickCoronerVoice")` > "is silent, without throwing, where the browser can't speak"
    - _Requirements: 9.8_
  - [x] 6.4 Review untested speech playback and UI wiring (code review, no test)
    - Read `speakLines` in `lib/speech.ts`: cancel, rate 0.86, pitch 0.55, once-only `onEnd`, no network calls
    - Read the `canSpeak`-gated buttons and stop-on-unmount effects in `AutopsyModal.tsx` and `VerdictPanel`
    - _Requirements: 9.7, 9.9, 9.10, 9.11_

- [x] 7. Verify carved epitaphs (Requirement 10)
  - [x] 7.1 Review carved epitaph code (code review, no test; the suite has no property for it except the `playChisel` no-op inside the "sound" test)
    - Read `Tombstone.tsx` (`epitaphAtFirst` diffing), `components/ui/CarvedText.tsx` (70 ms timer, every third letter, `paused`, reduced motion, `sr-only` text), `lib/useReducedMotion.ts`, and `playChisel` in `lib/sound.ts`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_

- [x] 8. Verify dawn for an offer (Requirement 11)
  - [x] 8.1 Review dawn code (code review, no test)
    - Read the dawn counter and `seen` snapshot in `GraveyardScene.tsx`, `playDawn` in `lib/sound.ts`, and `Dawn` and its reduced-motion gate in `MoonAndSky.tsx`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8_

- [x] 9. Verify resurrection reminders (Requirement 12)
  - [x] 9.1 Verify Property 17: upcomingRisings lists only unrisen, not-yet-passed graves, soonest first
    - Test: `describe("resurrection reminders")` > "lists every grave still to rise from today on, soonest first, and no others"
    - _Requirements: 12.1, 18.7_
  - [x] 9.2 Verify Property 18: the resurrection calendar is well-formed iCalendar
    - Test: `describe("resurrection reminders")` > "is a well-formed calendar: CRLF lines of at most 75 bytes, one dated event per grave"
    - A second test, "carries the prevention plan, escaped and intact", checks `DTEND`, `TRIGGER:PT9H`, `DTSTAMP` and the plan in the description
    - _Requirements: 12.4, 12.5, 12.6, 12.7, 12.8, 18.7_
  - [x] 9.3 Verify Property 19: ICS folding preserves every character and unfolds losslessly
    - Test: `describe("resurrection reminders")` > "folding keeps every character whole and unfolds to the original"
    - _Requirements: 12.2, 12.3, 18.7_
  - [x] 9.4 Verify Property 20: reminderFileName is always a safe ICS name
    - Test: `describe("resurrection reminders")` > "names a grave's reminder file safely"
    - _Requirements: 12.9_
  - [x] 9.5 Review untested reminder UI (code review, no test)
    - Read `RemindersPanel` in `Dashboard.tsx` and the "📅 Remind me" button in `ResurrectionPanel`
    - _Requirements: 12.10, 12.11, 12.12_

- [x] 10. Verify the limit on the shared server key (Requirement 13)
  - [x] 10.1 Verify Property 21: the rate limiter never exceeds its limit per window, and recovers
    - Tests: `describe("createRateLimiter")` > "never allows more than the limit within one window, then allows again", "counts each address on its own and forgets the stalest past maxKeys", "reads the caller's address from the first forwarded hop"
    - _Requirements: 13.1, 13.2, 13.3, 13.5, 18.8_
  - [x] 10.2 Review untested server-key wiring (code review, no test)
    - Read `serverKeyLimiter` (40 per hour) in `lib/rateLimit.ts`, `limitServerKey` in `lib/apiHelpers.ts` (user key skips the limiter, 429 `CoronerError`), and its call right after `resolveAiTarget` in each of the four AI routes: `app/api/autopsy/route.ts`, `app/api/follow-up/route.ts`, `app/api/parse-rejection/route.ts` and `app/api/verdict/route.ts`
    - _Requirements: 13.4, 13.6, 13.7, 13.8_

- [x] 11. Verify form and setting checks (Requirement 14)
  - [x] 11.1 Verify Property 22: a death date is accepted iff it falls between application and today
    - Test: `describe("deathDateProblem")` > "accepts a death iff it falls between the application and today"
    - The exact message texts (Requirements 14.1, 14.2) are not asserted by any test
    - _Requirements: 14.3, 18.8_
  - [x] 11.2 Verify Property 23: parseGhostThreshold accepts exactly 1 to 365
    - Tests: `describe("parseGhostThreshold")` > "accepts every whole number of days from 1 to 365" and "rejects an empty box, zero, too many days, signs, decimals and words"
    - _Requirements: 14.6, 18.8_
  - [x] 11.3 Review untested form and toolbar behaviour (code review, no test)
    - Read the `deathDateProblem` messages in `lib/types.ts`
    - Read `ApplicationForm.tsx`, the reject-date field in `AutopsyModal.tsx`, and the threshold draft, `aria-invalid` and blur reset in `Toolbar.tsx`
    - _Requirements: 14.1, 14.2, 14.4, 14.5, 14.7, 14.8_

- [x] 12. Verify late AI answers and model thinking (Requirements 15, 16)
  - [x] 12.1 Verify Property 24: stripThinking removes every thinking block
    - Test: `describe("stripThinking")` > "removes every thinking block and keeps the reply" (includes the `<THINK>` upper-case example)
    - _Requirements: 16.1, 18.8_
  - [x] 12.2 Verify Property 25: parseModelJson recovers the JSON despite thinking or wrapping
    - Tests: `describe("parseModelJson")` > "reads JSON with or without a json code fence, and returns null for non-JSON"; `describe("parseModelJson — replies from reasoning models")` > "ignores <think> blocks and words around the JSON object"
    - _Requirements: 16.2, 16.3_
  - [x] 12.3 Review untested late-answer handling and follow-up route (code review, no test)
    - Read `isAutopsyOf` and the autopsy and follow-up fetch handlers in `app/page.tsx`
    - Read the `stripThinking` use and the empty-draft `CoronerError` in `app/api/follow-up/route.ts`
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 16.4, 16.5_

- [x] 13. Verify sample data (Requirement 17)
  - [x] 13.1 Verify Property 26: the demo graves stay ready to resurrect from 1 December to 31 January
    - Test: `describe("the demo graves on every day of judging")` > "Cryptex and Spectre are ready to rise from 1 December to 31 January"
    - _Requirements: 17.2, 18.9_
  - [x] 13.2 Review sample data construction (code review, no test)
    - Read `lib/sampleData.ts`: `daysAgo(190)` for Spectre, `monthsAgo(8)` for Cryptex, fictional companies only, no death before application, Banshee Digital without an autopsy
    - _Requirements: 17.1, 17.3, 17.4, 17.5_

- [x] 14. Checkpoint: test suite coverage and time zones
  - [x] 14.1 Confirm the suite contains the groups Requirement 18 lists
    - Read `__tests__/properties.test.ts`: it has "risen graves", "verdict cases", `wrapText`, `tombstoneFileName`, "calendar arithmetic", `graveyardAt`, `computeYearInTheGrave`, the speech tests, "resurrection reminders", `createRateLimiter`, `deathDateProblem`, `parseGhostThreshold`, `stripThinking` and the demo-days test
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9_
  - [x] 14.2 Confirm the suite passes in both time zones
    - `npx vitest --run`: 112 passed. With `$env:TZ="America/New_York"`: 112 passed
    - _Requirements: 18.10_

## Notes

- Nothing in this plan changes code. Ticked tasks mean the named test exists and passes; they do not mean every sentence of the property text is asserted (see the notes under 5.1 and 11.1).
- Ticked review tasks were checked by reading the named code. No automated check covers them, so a later change to that code is not caught by the suite.
- The test-mapping tasks are not marked optional with `*`, because each is itself a verification step rather than new test code.
- Do not run `npm run dev` for this spec; none of the tasks need it.

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": ["1.6", "2.4", "3.3", "4.3", "5.2", "6.4", "7.1", "8.1", "9.5", "10.2", "11.3", "12.3", "13.2"]
    }
  ]
}
```
