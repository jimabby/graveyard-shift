# Implementation Plan: Graveyard Shift v2

## Overview

Incremental improvements layered onto the working v1. Tasks are ordered so that pure `lib/` functions land first (they are shared dependencies), followed by API route changes, UI changes, test upgrades, and finally polish items (README, `.gitignore`, ESLint). No existing database schema, component hierarchy, or visual style changes.

## Tasks

- [x] 1. Add `getLocalDateString` and update date helpers in `lib/types.ts`
  - Export `getLocalDateString(date?: Date): string` using `toLocaleDateString('en-CA')`.
  - Update `computeResurrectionDate` to parse the `YYYY-MM-DD` input as a local date via year/month/day components (not `new Date(string)` which parses as UTC midnight).
  - Update `isReadyToResurrect` to compare `app.resurrectionDate <= getLocalDateString()` using string comparison instead of constructing `Date` objects with midnight offsets.
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 2. Add Status-Action pure functions to `lib/types.ts`
  - Add `NewApplicationFields` interface to `lib/types.ts`.
  - Export `buildNewApplication(fields, settings)` → `Omit<Application, 'id'>`. When `fields.status === 'Rejected'` and `fields.rejectionDate` is set, populate `dateOfDeath`, `stageOfDeath`, and `resurrectionDate`; when `status === 'Active'`, leave those fields undefined.
  - Export `buildMarkRejectedPatch(app, rejectionDate)` → `Partial<Application>` with `status`, `dateOfDeath`, `stageOfDeath`, and `resurrectionDate`.
  - Export `buildBuryGhostPatch(app)` → `Partial<Application>` using `getLocalDateString()` for `dateOfDeath`.
  - Export `buildMarkAlivePatch(app)` → `Partial<Application>` with `status = 'Active'` and refreshed `lastUpdated`.
  - Export `buildResurrectedApplication(grave, checklist)` → `Omit<Application, 'id'>` with `stage` `'Applied'`, `dateApplied` today, `parentGraveId`, `preventionPlanChecklist` and, when the grave has an autopsy, a copy of its `preventionPlan`.
  - Every function that sets `status` must only do so for transitions that pass `isValidTransition(currentStatus, newStatus)`.
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 3. Add `computeDashboardStats`, `exportData`, and `importData` to `lib/types.ts`
  - Add `DashboardStats` and `ExportPayload` interfaces.
  - Export `computeDashboardStats(applications: Application[]): DashboardStats`. It aggregates `totalGraves`, `rejected`, `ghosted`, `readyToResurrect`, `byStage`, `topFatalWounds`, and `upcomingResurrections`.
  - Export `exportData(applications: Application[]): ExportPayload` and `importData(payload: unknown): Application[]` (throws unless the payload is `{ applications: [...] }`, strips ids, skips invalid records, keeps a valid `preventionPlan`).
  - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 4. Create `lib/autopsy.ts` with schema and validator
  - Move `AUTOPSY_SCHEMA` constant from `app/api/autopsy/route.ts` into `lib/autopsy.ts`.
  - Export `validateAutopsyReport(value: unknown): value is AutopsyReport`. Pure type checks (no thrown exceptions): `causeOfDeath` and `fatalWound` are non-empty strings; `contributingFactors` and `lessons` are arrays of 1–3 non-empty strings; `preventionPlan` is an array of exactly 3 non-empty strings; `epitaph` is a string.
  - Re-export `AutopsyReport` from `./types` for convenience.
  - _Requirements: 5.1, 5.2, 5.3_

- [x] 5. Update `app/api/autopsy/route.ts`
  - Import `validateAutopsyReport` and `AUTOPSY_SCHEMA` from `lib/autopsy.ts`; remove the inlined schema constant.
  - Truncate `notes` and `rejectionEmail` to at most 5,000 characters each before building the prompt.
  - Call the model with `maxTokens: 16000` (now through `callAi`; the model comes from the resolved target, `claude-sonnet-5-5` for the server's Anthropic key).
  - Remove any `temperature`, `top_p`, `budget_tokens`, or assistant-prefill parameters.
  - After extracting the tool-use result, call `validateAutopsyReport`; return HTTP 500 with `{ error: "The coroner's report failed validation — the examination was inconclusive." }` if invalid, and do not persist.
  - _Requirements: 5.4, 5.5, 6.1, 6.2, 9.2, 9.4_

- [x] 6. Update `app/api/follow-up/route.ts`
  - Call the model with `maxTokens: 16000` (through `callAi`, with the resolved target's model).
  - Remove any `temperature`, `top_p`, `budget_tokens`, or assistant-prefill parameters.
  - _Requirements: 9.3, 9.5_

- [x] 7. Update `components/forms/ApplicationForm.tsx` for direct rejection logging
  - For new applications (`!initial?.id`), add `"Rejected"` to the status selector options.
  - When status is `"Rejected"`, render a "Date Rejected" `<input type="date">` defaulting to `getLocalDateString()`.
  - On submit, build the application object via `buildNewApplication(fields, { defaultCooldownMonths })` instead of constructing the patch inline.
  - Validate that `rejectionDate` is non-empty when `status === "Rejected"`; display an inline error below the field if missing.
  - Editing existing applications is unchanged.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 8. Add "Mark as Rejected" action to `AutopsyModal` and wire handler in `app/page.tsx`
  - In `AutopsyModal`, when `application.status === "Active"`, show a "Mark as Rejected" button in the footer.
  - Clicking the button reveals an inline date picker defaulting to `getLocalDateString()` and a confirm button.
  - Add `handleMarkRejected(app: Application, date: string)` to `app/page.tsx`; it calls `buildMarkRejectedPatch(app, date)` and persists via `db.applications.update`, then closes the modal.
  - Pass the handler as an `onMarkRejected` prop through `AutopsyModal`.
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 9. Update `app/page.tsx` event handlers to use Status-Action functions
  - Replace the inline new-record construction in `handleSaveApplication` with `buildNewApplication`.
  - Replace the inline patch in `handleBuryGhost` with `buildBuryGhostPatch`.
  - Replace the inline patch in `handleMarkAlive` with `buildMarkAlivePatch`.
  - Replace the inline object construction in `handleResurrect` with `buildResurrectedApplication`.
  - Recalculate `resurrectionDate` for an edited Grave via `computeResurrectionDate(dateOfDeath, cooldownMonths)`. This now happens in `ApplicationForm`, which builds the edit patch (see Implementation notes); `handleSaveApplication` writes the patch unchanged.
  - Replace all remaining `new Date().toISOString().split('T')[0]` calls with `getLocalDateString()`.
  - _Requirements: 3.1, 3.2, 4.1–4.5, 7.1, 7.4_

- [x] 10. Update `components/dashboard/Dashboard.tsx` to use `computeDashboardStats`
  - Import and call `computeDashboardStats(applications)` instead of computing aggregations inline.
  - Render the returned `DashboardStats` fields as before — no visual changes.
  - _Requirements: 8.1, 8.2_

- [x] 11. Checkpoint — ensure all tests pass
  - Run `npm run test` and verify zero failures before proceeding to test upgrades.
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Upgrade property-based tests in `__tests__/properties.test.ts`
  - Remove the inline `isValidAutopsyReport` reimplementation; import and use the real `validateAutopsyReport` from `lib/autopsy.ts`.
  - Remove the inline JSON round-trip test; import and use the real `exportData` and `importData`.
  - Import `computeDashboardStats`, `getLocalDateString`, `isReadyToResurrect`, the five Status_Action functions, and `computeResurrectionDate`.
  - [x] 12.1 Write property test for Property 1 — `buildNewApplication` with `status=Rejected` sets death fields
    - **Property 1: buildNewApplication Rejected sets death fields**
    - **Validates: Requirements 1.3, 4.1**
  - [x] 12.2 Write property test for Property 2 — `buildNewApplication` with `status=Active` omits death fields
    - **Property 2: buildNewApplication Active omits death fields**
    - **Validates: Requirements 1.4, 4.1**
  - [x] 12.3 Write property test for Property 3 — `buildMarkRejectedPatch` produces valid transition and correct fields
    - **Property 3: buildMarkRejectedPatch valid transition**
    - **Validates: Requirements 2.3, 4.2, 4.6**
  - [x] 12.4 Write property test for Property 4 — `buildBuryGhostPatch` produces valid Ghosted transition
    - **Property 4: buildBuryGhostPatch Ghosted transition**
    - **Validates: Requirements 4.3, 4.6, 7.4**
  - [x] 12.5 Write property test for Property 5 — `buildMarkAlivePatch` sets status Active and updates timestamp
    - **Property 5: buildMarkAlivePatch status and timestamp**
    - **Validates: Requirements 4.4, 4.6**
  - [x] 12.6 Write property test for Property 6 — `buildResurrectedApplication` fields
    - **Property 6: buildResurrectedApplication fields**
    - **Validates: Requirements 4.5**
  - [x] 12.7 Write property test for Property 7 — no `resurrectionDate` without `dateOfDeath`
    - **Property 7: No resurrectionDate without dateOfDeath**
    - **Validates: Requirements 3.2**
  - [x] 12.8 Write property test for Property 8 — `validateAutopsyReport` accepts all valid reports
    - **Property 8: validateAutopsyReport accepts valid reports**
    - **Validates: Requirements 5.1, 5.2, 8.5, 8.6**
  - [x] 12.9 Write property test for Property 9 — `validateAutopsyReport` rejects all incomplete objects
    - **Property 9: validateAutopsyReport rejects incomplete objects**
    - **Validates: Requirements 5.3, 8.5, 8.7**
  - [x] 12.10 Write property test for Property 10 — input truncation never exceeds 5,000 characters
    - **Property 10: Input truncation never exceeds 5000 chars**
    - **Validates: Requirements 6.1, 6.2**
  - [x] 12.11 Write property test for Property 11 — `getLocalDateString` returns `YYYY-MM-DD`
    - **Property 11: getLocalDateString returns YYYY-MM-DD**
    - **Validates: Requirements 7.1, 7.4**
  - [x] 12.12 Write property test for Property 12 — `isReadyToResurrect` iff `resurrectionDate ≤ today`
    - **Property 12: isReadyToResurrect iff resurrectionDate ≤ today**
    - **Validates: Requirements 7.2**
  - [x] 12.13 Write property test for Property 13 — `computeResurrectionDate` returns correct calendar month
    - **Property 13: computeResurrectionDate correct calendar month**
    - **Validates: Requirements 7.3, 8.8**
  - [x] 12.14 Write property test for Property 14 — `computeDashboardStats` by-stage counts sum to total graves
    - **Property 14: computeDashboardStats byStage sums to totalGraves**
    - **Validates: Requirements 8.1, 8.2**
  - [x] 12.15 Write property test for Property 15 — `exportData` / `importData` round-trip
    - **Property 15: exportData / importData round-trip**
    - **Validates: Requirements 8.3, 8.4**
  - _Requirements: 8.1–8.9_

- [x] 13. Polish: README, `.gitignore`, and ESLint
  - Rewrite `README.md` to describe the application, include a screenshot placeholder, and provide step-by-step local setup (`npm install`, copy `.env.local.example` to `.env.local`, add `ANTHROPIC_API_KEY`, `npm run dev`), the test command (`npm run test`), and Vercel deploy instructions.
  - Add `!.env.local.example` to `.gitignore` so the example file is tracked despite any `*.local` rule.
  - Update `package.json`: change the `lint` script to `eslint .` and update `eslint-config-next` to a version compatible with the installed Next.js major version.
  - _Requirements: 10.1–10.5, 11.1, 12.1, 12.2_

- [x] 14. Final checkpoint — ensure all tests pass
  - Run `npm run test` and verify zero failures.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Task 1 (timezone helpers) must land before Tasks 2–3 because the Status_Action functions call `getLocalDateString`.
- Task 4 (`lib/autopsy.ts`) must land before Task 5 (API route) because the route imports from it.
- Tasks 7–10 (UI) depend on Tasks 1–4 (lib) being complete.
- Task 12 (tests) depends on Tasks 1–4 (all new lib exports) being complete.
- Property tests validate universal correctness properties; unit tests validate specific examples and edge cases.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3", "4"] },
    { "id": 2, "tasks": ["5", "6", "7", "8", "9", "10"] },
    { "id": 3, "tasks": ["11"] },
    { "id": 4, "tasks": ["12.1", "12.2", "12.3", "12.4", "12.5", "12.6", "12.7", "12.8", "12.9", "12.10", "12.11", "12.12", "12.13", "12.14", "12.15", "13"] },
    { "id": 5, "tasks": ["14"] }
  ]
}
```

## Implementation notes

Reviewed against the code on 2026-12-02. Where the code has moved on since the tasks were done, the requirements, design and tasks above now describe the code. What changed:

- **Model (Requirement 9.2, 9.3):** the routes no longer name a model. They call `resolveAiTarget`, and `callAi` gets `target.model`. For the server's Anthropic key that is `DEFAULT_MODEL.anthropic`, now `claude-sonnet-5-5` (was `claude-opus-4-5`). `maxTokens` stays 16000 for autopsy and follow-up. See bring-your-own-key for the other providers.
- **Editing a grave (Requirement 3):** the edit form shows a "Date of Death" input for any `Rejected` or `Ghosted` application, starting from the recorded date, so an edit can correct it. `ApplicationForm` sets `dateOfDeath`, `stageOfDeath` (the edited stage, so the tombstone style follows it) and `resurrectionDate` in the patch. The recalculation is no longer in `handleSaveApplication`, and it runs on every grave edit, not only when `cooldownMonths` changed. An application that had a date of death and is saved as `Active` has all three death fields cleared.
- **`buildResurrectedApplication` (Requirement 4.5):** starts the new application at stage `Applied` (it used to keep the grave's stage), with `dateApplied` today. It copies `autopsy.preventionPlan` into a new `preventionPlan` array, so the plan survives deleting the grave.
- **`importData` (Requirement 8.3, 8.4):** takes `unknown` and validates each record instead of returning the array as is. It throws for anything that is not `{ applications: [...] }`, removes `id`, skips invalid records, drops malformed optional fields, and keeps a valid `preventionPlan` and `preventionPlanChecklist`. The round-trip property (Property 15) holds for valid records without an `id`.
- **Not rewritten:** the other v2 requirements match the code. The `@anthropic-ai/sdk` version (`^1.15.0`) is unchanged.