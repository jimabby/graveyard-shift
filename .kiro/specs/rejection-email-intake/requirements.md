# Requirements: Rejection Email Intake

## Introduction

Most job rejections arrive by email. Right now, logging one requires the user to open the form, type the company, role, and stage, pick a date, then paste the email into the rejection-email field separately. This feature lets the user paste the rejection email first and have Claude extract what it can, pre-filling the form so the user only corrects or confirms.

Manual entry is unchanged. This is an optional fast path, not a replacement.

## Glossary

- **Paste Flow** — the new path: user pastes an email, Claude parses it, the app opens a pre-filled form for confirmation.
- **ParsedRejection** — the structured object returned by `/api/parse-rejection` and validated by `validateParsedRejection` in `lib/`.
- **Duplicate Match** — an existing Active application whose `company` field matches the parsed company (case-insensitive and whitespace-normalised). Identified by `findMatchingActiveApplication` in `lib/types.ts`.
- **Intake Modal** — the new `RejectionIntakeModal` component that hosts the textarea, the parse-loading state, the duplicate-match branch, and the hand-off to `ApplicationForm`.

---

## Requirements

### Requirement 1: Entry points for the Paste Flow

**User Story:** As a job seeker, I want to start logging a rejection directly from a rejection email without navigating to a separate form, so I can record it in one action.

#### Acceptance Criteria

1. WHEN the toolbar renders, IT SHALL include a "✉ Paste Rejection Email" button alongside the existing "+ New Application" button, using the same secondary `ToolbarButton` style.
2. WHEN the graveyard is empty (no applications exist), THE `EmptyGraveyard` component SHALL include a "✉ Paste Rejection Email" button alongside the existing "Add First Application" button.
3. WHEN either button is clicked, THE app SHALL open the `RejectionIntakeModal`.
4. THE `onPasteEmail` handler SHALL be threaded from `app/page.tsx` down through `GraveyardScene` and `Toolbar` as a prop, following the existing prop-threading pattern.

---

### Requirement 2: RejectionIntakeModal — email input step

**User Story:** As a job seeker, I want to paste my rejection email into a text area and have the app read the key facts from it automatically.

#### Acceptance Criteria

1. `RejectionIntakeModal` SHALL be a new component at `components/modals/RejectionIntakeModal.tsx`.
2. The modal SHALL display a large `<textarea>` labelled "Paste rejection email" with placeholder text in the coroner voice (e.g. "Paste the death notice here — the coroner will extract the evidence.").
3. The textarea SHALL be focussed automatically when the modal opens (`autoFocus`).
4. A "🔬 Examine" button SHALL be enabled only when the textarea is non-empty.
5. WHEN the textarea is empty and the user submits, THE modal SHALL show an inline error: "The coroner requires a specimen. Paste the rejection email first."
6. The modal SHALL include a "Cancel" button that closes it without side effects.
7. WHEN parsing is in progress, THE "🔬 Examine" button SHALL be replaced by a disabled "⏳ The coroner examines…" button, and the textarea SHALL be read-only.

---

### Requirement 3: POST /api/parse-rejection

**User Story:** As a developer, I want a dedicated API route that extracts structured data from a rejection email using Claude, so the extraction logic lives server-side and is independently testable.

#### Acceptance Criteria

1. THE route SHALL live at `app/api/parse-rejection/route.ts` and handle `POST` requests.
2. THE route SHALL call `missingKeyResponse()` before any other work and return its result if non-null.
3. THE route SHALL read `body.email` and cap it with `capText(body.email, MAX_LONG_TEXT)` before using it.
4. WHEN `body.email` is empty after capping, THE route SHALL return HTTP 400 via `coronerErrorResponse`.
5. THE route SHALL call `callAi` with the model of the resolved target (`claude-sonnet-5-5` for the server's Anthropic key), `maxTokens: 1024`, and a single `parse_rejection` tool. The Anthropic adapter sends `tool_choice: { type: "auto" }`; a text answer is read with `parseModelJson`.
6. THE tool input schema SHALL define these fields, all optional strings: `company`, `role`, `stageReached` (one of the four `ApplicationStage` values or empty), `rejectionDate` (`YYYY-MM-DD` or empty), and `confidence` (`"high" | "medium" | "low"`).
7. THE system prompt SHALL instruct Claude to extract only facts stated in the email; leave a field empty string if the email does not state it; never invent company names, roles, or dates.
8. WHEN Claude returns a tool-use block, THE route SHALL call `validateParsedRejection` on the result. If validation fails, THE route SHALL return HTTP 500 via `coronerErrorResponse`.
9. WHEN Claude returns no tool-use block, THE route SHALL return HTTP 500 via `coronerErrorResponse`.
10. All caught exceptions SHALL be returned through `coronerErrorResponse`.
11. THE route SHALL NOT persist anything to IndexedDB.

---

### Requirement 4: ParsedRejection validator in lib/

**User Story:** As a developer, I want a pure validator for `ParsedRejection` so the API route and the test suite share the same contract.

#### Acceptance Criteria

1. THE `ParsedRejection` interface SHALL be defined in `lib/types.ts` with fields: `company: string`, `role: string`, `stageReached: string`, `rejectionDate: string`, `confidence: "high" | "medium" | "low"`.
2. `validateParsedRejection` SHALL be exported from `lib/autopsy.ts` (alongside `validateAutopsyReport`). It SHALL accept `unknown` and return `value is ParsedRejection`.
3. THE function SHALL return `true` when all five fields are present as strings and `confidence` is one of `"high"`, `"medium"`, or `"low"`.
4. THE function SHALL return `false` — without throwing — for any other value, including `null`, non-objects, and objects missing any field.
5. Fields other than `confidence` are allowed to be empty strings; `validateParsedRejection` does not enforce non-empty on them because the email may not contain that information.

---

### Requirement 5: Duplicate-match detection

**User Story:** As a job seeker, if I already have an Active application to the company in the parsed email, I want the app to offer to mark that existing one as rejected rather than creating a duplicate.

#### Acceptance Criteria

1. `findMatchingActiveApplication(company: string, applications: Application[]): Application | undefined` SHALL be exported from `lib/types.ts`.
2. THE function SHALL compare `company` (trimmed, lowercased) against each application's `company` (trimmed, lowercased) and return the first Active application that matches, or `undefined` if none matches.
3. THE function SHALL be pure (no side effects, no I/O).
4. WHEN `RejectionIntakeModal` receives a successful `ParsedRejection` with a non-empty `company`, AND an existing Active application matches, THE modal SHALL show a "duplicate match" panel instead of opening `ApplicationForm`.
5. THE duplicate-match panel SHALL name the matched application (company + role) and offer two buttons: "🪦 Mark this one as Rejected" and "✦ Create a new grave anyway".
6. WHEN "🪦 Mark this one as Rejected" is clicked, THE modal SHALL pass the matched application and the parsed `rejectionDate` (or today's date if empty) to the existing `handleMarkRejected` handler in `page.tsx`, then close.
7. WHEN "✦ Create a new grave anyway" is clicked, THE modal SHALL proceed to open `ApplicationForm` pre-filled as described in Requirement 6.

---

### Requirement 6: Pre-filled ApplicationForm

**User Story:** As a job seeker, I want the new-application form to be pre-filled with what Claude extracted, so I only need to verify and correct rather than type everything.

#### Acceptance Criteria

1. WHEN no duplicate match is found (or the user chose "Create a new grave anyway"), THE `RejectionIntakeModal` SHALL close and the app SHALL open `ApplicationForm` via the existing `modal: { type: "new" }` state, with an `initialValues` prop carrying the parsed fields.
2. `ApplicationForm` SHALL accept an optional `initialValues` prop of type `Partial<NewApplicationFields>` and use it to seed state instead of blank defaults, in addition to the existing `initial?: Application` prop for edits.
3. THE pre-filled form SHALL set `status` to `"Rejected"`, populate `company`, `role`, and `rejectionDate` from the `ParsedRejection` where non-empty, and set `stage` from `stageReached` when it matches a valid `ApplicationStage`.
4. THE pre-filled form SHALL populate the `rejectionEmail` textarea with the original pasted email text, so the autopsy has the full context.
5. THE pre-filled `rejectionDate` input SHALL default to `getLocalDateString()` when `ParsedRejection.rejectionDate` is empty.
6. THE user MUST be able to edit every pre-filled field before saving. No field is locked.
7. THE app SHALL NOT save any record until the user submits the form. Closing the form or clicking Cancel discards the parsed data.

---

### Requirement 7: Save pasted email as rejectionEmail

**User Story:** As a job seeker, I want the email I pasted to be stored against the application so the autopsy report can cite specific language from the rejection.

#### Acceptance Criteria

1. WHEN a grave is created through the Paste Flow, THE `Application.rejectionEmail` field SHALL contain the full (uncapped) original pasted text as entered by the user.
2. THE pasted text is passed through `ApplicationForm` via `initialValues.rejectionEmail`; the form already sends `rejectionEmail` to `onSave`, so no additional plumbing is required.

---

### Requirement 8: Rejection email box in AutopsyModal's "Mark as Rejected" picker

**User Story:** As a job seeker, when I mark an Active application as rejected directly from its autopsy modal, I want the option to paste the rejection email at the same time so the autopsy can use it.

#### Acceptance Criteria

1. WHEN the "Mark as Rejected" inline picker is visible in `AutopsyModal`, it SHALL include an optional `<textarea>` labelled "Rejection email (optional)" below the date picker, with placeholder text in the coroner voice.
2. THE textarea SHALL NOT be required; the user can confirm without pasting anything.
3. WHEN the user clicks "Confirm", THE `onMarkRejected` handler SHALL receive the pasted email text as a third argument: `onMarkRejected(app, date, rejectionEmail)`.
4. `handleMarkRejected` in `app/page.tsx` SHALL accept the third argument and merge `{ rejectionEmail }` into the patch before persisting, but only when the string is non-empty.
5. THE `buildMarkRejectedPatch` function in `lib/types.ts` SHALL NOT be changed; the merge happens at the call site in `handleMarkRejected`.

---

### Requirement 9: Date picker when editing status to Rejected or Ghosted

**User Story:** As a job seeker editing an existing application, I want to pick the actual date it was rejected or ghosted rather than always having today's date recorded silently.

#### Acceptance Criteria

1. WHEN the edit form (`ApplicationForm` with `initial` set) shows a status of `"Rejected"` or `"Ghosted"`, THE form SHALL render a required "Date of Death" date input, whether or not the application already has a `dateOfDeath`.
2. THE date input SHALL start from the application's recorded `dateOfDeath`, or from `getLocalDateString()` when it has none (an edit that kills an active application).
3. WHEN the user submits the edit form with a terminal status, THE patch SHALL include `dateOfDeath` equal to the value from that input, `stageOfDeath` equal to the selected stage, and `resurrectionDate` computed from `dateOfDeath` and `cooldownMonths`.
4. WHEN the user does not change the date, THE existing `dateOfDeath` SHALL be kept. WHEN the user corrects it, THE corrected date SHALL be saved. THE date SHALL pass `deathDateProblem` (not after today, not before `dateApplied`).
5. THE change is confined to the edit path (`isEdit === true`) in `ApplicationForm`. The new-application path already handles this via the `"Rejected"` status branch.

---

### Requirement 10: Property-based tests

**User Story:** As a developer, I want property-based tests for `validateParsedRejection` and `findMatchingActiveApplication` so that regressions in the new pure functions are caught automatically.

#### Acceptance Criteria

1. `__tests__/properties.test.ts` SHALL import `validateParsedRejection` from `lib/autopsy.ts` and `findMatchingActiveApplication` from `lib/types.ts`.
2. A property test SHALL assert that `validateParsedRejection` returns `true` for every object generated by a `validParsedRejectionArb` arbitrary (all five fields present, `confidence` ∈ `{"high","medium","low"}`, other fields are arbitrary strings).
3. A property test SHALL assert that `validateParsedRejection` returns `false` without throwing for any object missing at least one field, or where `confidence` is not one of the three valid values.
4. A property test SHALL assert that `findMatchingActiveApplication` returns the matched application when any capitalisation or surrounding whitespace variant of the matched company is used as the search term.
5. A property test SHALL assert that `findMatchingActiveApplication` returns `undefined` when no Active application exists with the given company name.
