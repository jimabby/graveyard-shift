# Requirements Document

## Introduction

Graveyard Shift v2 is a set of targeted improvements to the existing local-first job-application tracker. The app already turns rejections into tombstones with AI-generated autopsy reports; v2 adds direct rejection logging, a timezone-safe date layer, a validated AI output pipeline, a richer property-based test suite, an upgraded Anthropic SDK, and submission polish (README, .gitignore fix, ESLint update). The existing visual style, database schema, and component architecture are preserved throughout.

## Glossary

- **Application**: A record in IndexedDB representing one job application, typed as `Application` in `lib/types.ts`.
- **Grave**: An Application whose `status` is `Rejected` or `Ghosted`; displayed as a tombstone in the graveyard scene.
- **Active Application**: An Application with `status === "Active"`.
- **Ghost**: An Active Application whose `lastUpdated` timestamp is older than the configured ghost-threshold (default 30 days).
- **Autopsy Report**: The structured JSON object (`AutopsyReport`) returned by `/api/autopsy` and stored in `Application.autopsy`.
- **Autopsy_Validator**: The pure function (or module) that checks whether an unknown value conforms to the `AutopsyReport` schema.
- **Date_Of_Death**: The ISO `YYYY-MM-DD` string stored in `Application.dateOfDeath`, representing the calendar day the application died.
- **Resurrection_Date**: The ISO `YYYY-MM-DD` string stored in `Application.resurrectionDate`, calculated as Date_Of_Death plus `cooldownMonths` calendar months.
- **Local_Calendar_Date**: The user's wall-clock calendar date, derived using the browser's local timezone rather than UTC.
- **Status_Action**: A pure function in `lib/` that produces the patch object needed for a specific status transition (add, mark-rejected, bury-ghost, mark-alive, resurrect).
- **Dashboard_Stats**: The plain object returned by a pure function that aggregates grave counts by stage and by status.
- **Export_Payload**: A JSON-serialisable object `{ applications: Application[] }` produced by `exportData`.
- **SDK**: The `@anthropic-ai/sdk` npm package used by the Next.js API routes to call Claude.

---

## Requirements

### Requirement 1: Log a Rejection Directly on New Entry

**User Story:** As a job seeker, I want to log a rejection immediately when I add an application, so that I do not have to add it as Active and then change its status.

#### Acceptance Criteria

1. WHEN the ApplicationForm renders for a new application, THE ApplicationForm SHALL include a "Rejected" option alongside "Active" in the status selector.
2. WHEN a user selects "Rejected" in the new-application form, THE ApplicationForm SHALL reveal a "Date Rejected" date input defaulting to the Local_Calendar_Date.
3. WHEN a user submits the new-application form with status "Rejected", THE Application SHALL be created with `status = "Rejected"`, `dateOfDeath` equal to the entered Date Rejected value, `stageOfDeath` equal to the selected stage, and `resurrectionDate` computed from `dateOfDeath` and `cooldownMonths`.
4. WHEN a new application is submitted with status "Active", THE Application SHALL be created without `dateOfDeath`, `stageOfDeath`, or `resurrectionDate` fields set.

---

### Requirement 2: Mark an Active Application as Rejected in One Step

**User Story:** As a job seeker, I want a single "Mark as Rejected" action on any Active application so that I can convert it to a grave without opening the edit form.

#### Acceptance Criteria

1. WHEN an Active Application is displayed (tombstone, modal, or list row), THE UI SHALL present a "Mark as Rejected" action.
2. WHEN the user triggers "Mark as Rejected", THE UI SHALL prompt for a Date Rejected value defaulting to the Local_Calendar_Date.
3. WHEN the user confirms "Mark as Rejected" with a date, THE Application SHALL be updated to `status = "Rejected"`, `dateOfDeath` equal to the confirmed date, `stageOfDeath` equal to the application's current `stage`, and `resurrectionDate` computed from `dateOfDeath` and `cooldownMonths`.
4. WHEN "Mark as Rejected" is confirmed, THE UI SHALL close the prompt and reflect the grave state immediately.

---

### Requirement 3: Recalculate Resurrection Date When Cooldown Changes

**User Story:** As a job seeker, I want changing the cooldown on an existing grave to update the resurrection date, so that the displayed date is always consistent with my current setting.

#### Acceptance Criteria

1. WHEN a user edits a Grave and saves, THE Application SHALL have its `resurrectionDate` recalculated as `computeResurrectionDate(dateOfDeath, cooldownMonths)` from the saved date of death and the saved cooldown.
2. WHEN `dateOfDeath` is absent on an application being saved, THE Application SHALL NOT have `resurrectionDate` set or overwritten by the cooldown change.
3. THE edit form for a Grave SHALL let the user correct the `dateOfDeath`. WHEN the user saves, THE Application SHALL keep the `dateOfDeath` shown in the form (the recorded date unless corrected).
4. WHEN a user edits a Grave and saves, THE Application SHALL have `stageOfDeath` equal to the stage chosen in the form, so the tombstone style follows the edited stage.
5. WHEN a user edits a Grave and saves it back to a status that is not a Grave, THE Application SHALL have `dateOfDeath`, `stageOfDeath` and `resurrectionDate` cleared.

---

### Requirement 4: Pure Status-Action Functions in lib/

**User Story:** As a developer, I want all status-changing logic in pure functions so that the functions are independently testable without touching IndexedDB.

#### Acceptance Criteria

1. THE `lib/` module SHALL export a `buildNewApplication` function that accepts form fields and settings and returns a complete `Omit<Application, "id">` object ready to pass to `db.applications.add`.
2. THE `lib/` module SHALL export a `buildMarkRejectedPatch` function that accepts an Application and a rejection date string and returns a `Partial<Application>` patch with `status`, `dateOfDeath`, `stageOfDeath`, and `resurrectionDate` populated.
3. THE `lib/` module SHALL export a `buildBuryGhostPatch` function that accepts an Application and returns a `Partial<Application>` patch transitioning it to Ghosted status.
4. THE `lib/` module SHALL export a `buildMarkAlivePatch` function that accepts an Application and returns a `Partial<Application>` patch setting `status = "Active"` and refreshing `lastUpdated`.
5. THE `lib/` module SHALL export a `buildResurrectedApplication` function that accepts a Grave and a checklist array and returns a new `Omit<Application, "id">` object with `status = "Active"`, `stage = "Applied"` (a new application starts from the beginning, wherever the old one died), `dateApplied` equal to the Local_Calendar_Date, `parentGraveId`, and `preventionPlanChecklist` set. WHERE the Grave has an autopsy, the object SHALL also carry `preventionPlan`, a new array copied from `autopsy.preventionPlan`.
6. WHEN any Status_Action function receives an Application and produces a status value, THE produced `status` SHALL satisfy `isValidTransition(application.status, produced.status)`.

---

### Requirement 5: Autopsy Validator in lib/autopsy.ts

**User Story:** As a developer, I want the autopsy schema validation extracted into `lib/autopsy.ts` so that the API route and the test suite share the same validator.

#### Acceptance Criteria

1. THE `lib/autopsy.ts` module SHALL export a `validateAutopsyReport` function that accepts `unknown` and returns `true` when the value conforms to `AutopsyReport` and `false` otherwise, without throwing.
2. WHEN `validateAutopsyReport` receives a value with all required fields correctly typed, THE function SHALL return `true`.
3. WHEN `validateAutopsyReport` receives a value with any required field missing or of the wrong type, THE function SHALL return `false`.
4. THE `/api/autopsy` route SHALL import and call `validateAutopsyReport` on Claude's parsed output before saving or returning the report.
5. WHEN Claude's output fails `validateAutopsyReport`, THE `/api/autopsy` route SHALL return HTTP 500 with a descriptive error message and SHALL NOT persist the invalid data to IndexedDB.

---

### Requirement 6: Cap AI Input Lengths

**User Story:** As a developer, I want notes and rejection email capped before they reach the API so that requests stay within token limits and do not expose unbounded user text.

#### Acceptance Criteria

1. WHEN the `/api/autopsy` route constructs the prompt, THE route SHALL truncate `notes` to at most 5,000 characters.
2. WHEN the `/api/autopsy` route constructs the prompt, THE route SHALL truncate `rejectionEmail` to at most 5,000 characters.

---

### Requirement 7: Timezone-Safe Local Calendar Dates

**User Story:** As a job seeker in any timezone, I want dates of death and resurrection to match my local calendar day, so that an application submitted at 11 PM does not show yesterday's date.

#### Acceptance Criteria

1. WHEN the application records a Date_Of_Death, THE System SHALL derive the date from the user's Local_Calendar_Date using `new Date().toLocaleDateString('en-CA')` or an equivalent that returns `YYYY-MM-DD` without UTC conversion.
2. WHEN `isReadyToResurrect` compares a Resurrection_Date against today, THE function SHALL compare the Resurrection_Date string against the user's Local_Calendar_Date string rather than a UTC-derived date.
3. WHEN `computeResurrectionDate` receives a `YYYY-MM-DD` string and a cooldown in months, THE function SHALL treat the input as a local date (not UTC) and return a `YYYY-MM-DD` string in the same local-date convention.
4. WHEN any Status_Action function records a Date_Of_Death, THE function SHALL use the Local_Calendar_Date for the default value.

---

### Requirement 8: Real Property-Based Tests Covering App Functions

**User Story:** As a developer, I want property-based tests that exercise real exported functions so that the tests would catch regressions in production logic.

#### Acceptance Criteria

1. THE `__tests__/properties.test.ts` file SHALL import and test `computeDashboardStats` (or the equivalent exported function) rather than reimplementing the aggregation inside the test.
2. WHEN `computeDashboardStats` is called with any array of Applications, THE stage-counts in the returned stats object SHALL sum to the total number of Graves in the input.
3. THE test suite SHALL import and test the real `exportData` and `importData` functions from `lib/`.
4. FOR ALL arrays of valid Applications without an `id`, serialising with `exportData` and then deserialising with `importData` SHALL return an array of objects equal to the originals (round-trip property). This includes the optional `preventionPlan` and `preventionPlanChecklist` of a risen application.
5. THE `importData` function SHALL accept any parsed JSON, throw an error that names `applications` unless it is `{ applications: [...] }`, remove each record's `id`, skip records whose required fields are missing or malformed, and drop malformed optional fields (including a `preventionPlan` that is not an array of strings) without failing the record.
5. THE test suite SHALL import and test the real `validateAutopsyReport` function from `lib/autopsy.ts`.
6. WHEN `validateAutopsyReport` is called with any schema-valid AutopsyReport object generated by fast-check, THE function SHALL return `true`.
7. WHEN `validateAutopsyReport` is called with any object missing at least one required field, THE function SHALL return `false` without throwing.
8. FOR ALL ISO date strings and cooldown values in [0, 24], `computeResurrectionDate` SHALL return a date that is not before the input date and falls in the calendar month exactly `cooldown` months after the input month.
9. WHEN any sequence of randomly chosen status transitions is applied to an Application starting at `Active`, using only transitions that `isValidTransition` approves, THE resulting status SHALL always be one of the four valid `ApplicationStatus` values.

---

### Requirement 9: Upgrade Anthropic SDK and Model Configuration

**User Story:** As a developer, I want both API routes to use the latest SDK, the correct model, and the correct token budget so that Claude has sufficient capacity for extended thinking.

#### Acceptance Criteria

1. THE `package.json` SHALL list `@anthropic-ai/sdk` at `^1.15.0` (the latest available version as of the last upgrade; update when a newer version is verified compatible).
2. THE `/api/autopsy` route SHALL call `callAi` with the model of the resolved target and `maxTokens: 16000`. WHEN the server's Anthropic key answers, that model is `DEFAULT_MODEL.anthropic`, which is `"claude-sonnet-5-5"`.
3. THE `/api/follow-up` route SHALL call `callAi` with the model of the resolved target and `maxTokens: 16000`. WHEN the server's Anthropic key answers, that model is `"claude-sonnet-5-5"`.
4. THE `/api/autopsy` route SHALL NOT include `temperature`, `top_p`, `budget_tokens`, or an assistant-prefill in its API call.
5. THE `/api/follow-up` route SHALL NOT include `temperature`, `top_p`, `budget_tokens`, or an assistant-prefill in its API call.

---

### Requirement 10: README and Project Documentation

**User Story:** As a reviewer or new contributor, I want an informative README so that I can understand the project and run it locally without prior context.

#### Acceptance Criteria

1. THE `README.md` SHALL describe what the application does in at least one paragraph.
2. THE `README.md` SHALL include a screenshot placeholder (a Markdown image reference or a labelled section noting where a screenshot should appear).
3. THE `README.md` SHALL provide step-by-step instructions for running locally: `npm install`, copying `.env.local.example` to `.env.local`, adding `ANTHROPIC_API_KEY`, and running `npm run dev`.
4. THE `README.md` SHALL include the command to run tests (`npm run test`).
5. THE `README.md` SHALL include instructions for deploying to Vercel.

---

### Requirement 11: Commit .env.local.example

**User Story:** As a developer cloning the repo, I want `.env.local.example` tracked by git so that I know which environment variables are required.

#### Acceptance Criteria

1. THE `.gitignore` file SHALL contain the line `!.env.local.example` so that git tracks `.env.local.example` despite any `*.local` rule.

---

### Requirement 12: ESLint 9 Compatible Lint Script

**User Story:** As a developer, I want the lint script to work with Next.js 16 so that `npm run lint` does not fail with a missing command.

#### Acceptance Criteria

1. THE `package.json` `lint` script SHALL invoke ESLint 9 directly (e.g. `eslint .`) rather than `next lint`.
2. THE `package.json` SHALL list `eslint-config-next` at a version compatible with the installed Next.js major version.
