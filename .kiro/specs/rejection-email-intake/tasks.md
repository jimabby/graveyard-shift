# Implementation Plan: Rejection Email Intake

## Overview

Add a fast-path for pasting a rejection email: Claude extracts the key facts, the app detects duplicate Active applications, and the user confirms a pre-filled form. All changes are additive — the existing manual flow is untouched.

Tasks are ordered so that pure `lib/` changes land first (shared by route, UI, and tests), then the new API route, then UI changes, and finally the new tests.

---

## Tasks

- [x] 1. Add `ParsedRejection` and `findMatchingActiveApplication` to `lib/types.ts`
  - Add `ParsedRejection` interface: `{ company: string; role: string; stageReached: string; rejectionDate: string; confidence: "high" | "medium" | "low" }`.
  - Export `findMatchingActiveApplication(company: string, applications: Application[]): Application | undefined`. Normalise both sides with `.trim().toLowerCase()`; return the first Active application whose company matches, or `undefined`.
  - _Requirements: 4.1, 5.1, 5.2, 5.3_

- [x] 2. Add `validateParsedRejection` to `lib/autopsy.ts`
  - Export `validateParsedRejection(value: unknown): value is ParsedRejection`.
  - Return `true` when: value is a non-null object; all five fields (`company`, `role`, `stageReached`, `rejectionDate`, `confidence`) are present as strings; `confidence` is exactly `"high"`, `"medium"`, or `"low"`. Empty strings are allowed for the other four fields.
  - Return `false` — without throwing — for any other input.
  - Import `ParsedRejection` from `./types`.
  - _Requirements: 4.2, 4.3, 4.4, 4.5_

- [x] 3. Create `app/api/parse-rejection/route.ts`
  - Call `missingKeyResponse()` first; return if non-null.
  - Read `body.email`; cap with `capText(body.email, MAX_LONG_TEXT)`. Return `coronerErrorResponse` (HTTP 400) if the result is empty.
  - Call `callAi` with `target.model` (`claude-sonnet-5-5` for the server's Anthropic key), `maxTokens: 1024` and the `parse_rejection` tool schema (all fields required strings, `confidence` enum). The Anthropic adapter sends `tool_choice: { type: "auto" }`.
  - System prompt: extract only facts stated in the email; use empty string for any field not found; never invent names or dates.
  - Extract the tool-use block; call `validateParsedRejection`. Return `coronerErrorResponse` (HTTP 500) on missing block or validation failure.
  - Return the validated `ParsedRejection` as JSON (HTTP 200).
  - Wrap the entire handler body in try/catch; route all caught exceptions through `coronerErrorResponse`.
  - _Requirements: 3.1–3.11_

- [x] 4. Add `initialValues` prop and edit-path date-of-death picker to `ApplicationForm`
  - Add `initialValues?: Partial<NewApplicationFields>` to `ApplicationFormProps`.
  - Seed each `useState` from `initialValues.*` when `initial` (the edit Application) is absent and `initialValues` is present. `initial` takes precedence.
  - In the edit path (`isEdit === true`): when `status === "Rejected"` or `status === "Ghosted"`, render a required "Date of Death" `<input type="date">` that starts from `initial?.dateOfDeath`, or `getLocalDateString()` when there is none. Check it with `deathDateProblem`.
  - Include `dateOfDeath` in the edit patch for such a status: set to the input value, `stageOfDeath` to the selected stage, `resurrectionDate` to `computeResurrectionDate(dateOfDeath, cooldownMonths)`.
  - Replace the existing silent `getLocalDateString()` write in the edit path with this explicit picker.
  - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 9.1, 9.2, 9.3, 9.4, 9.5_

- [x] 5. Add rejection email textarea to the "Mark as Rejected" picker in `AutopsyModal`
  - Add local state `rejectionEmailDraft` (string, default `""`).
  - Render an optional `<textarea>` labelled "Rejection email (optional)" with placeholder text in the coroner voice, between the date input and the Confirm button.
  - Change the `onMarkRejected` prop type to `(app: Application, date: string, rejectionEmail?: string) => void`.
  - Pass `rejectionEmailDraft` as the third argument on Confirm (pass `undefined` when empty, so callers can check truthiness).
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 6. Update `handleMarkRejected` in `app/page.tsx`
  - Change signature to `handleMarkRejected(app: Application, date: string, rejectionEmail?: string)`.
  - After computing `patch` via `buildMarkRejectedPatch`, merge `{ rejectionEmail }` into the patch only when `rejectionEmail` is non-empty.
  - `buildMarkRejectedPatch` is not modified.
  - _Requirements: 8.4, 8.5_

- [x] 7. Create `components/modals/RejectionIntakeModal.tsx`
  - Props: `onClose`, `applications: Application[]`, `onMarkRejected: (app, date, email?) => void`, `onCreateNew: (initialValues: Partial<NewApplicationFields>, pastedEmail: string) => void`.
  - **Step 1 — textarea**: render the email textarea with `autoFocus`, coroner-voice placeholder, and the "🔬 Examine" / "⏳ The coroner examines…" button. Validate non-empty on submit.
  - **Step 2 — after parse**: call `POST /api/parse-rejection`, handle errors with an inline alert. On success, call `findMatchingActiveApplication` with the returned `company` and `applications`.
  - **Duplicate branch**: render the duplicate panel with the matched app's name, the confidence note, and two buttons ("🪦 Mark this one as Rejected" / "✦ Create a new grave anyway"). "Mark this one as Rejected" calls `onMarkRejected` with the matched app, `parsedRejection.rejectionDate || getLocalDateString()`, and the pasted email, then calls `onClose`. "Create a new grave anyway" calls `onCreateNew`.
  - **No-match branch**: call `onCreateNew(initialValues, pastedEmail)` immediately after the parse returns.
  - Confidence display: show a `role="status"` note coloured green / amber / blood-red for high / medium / low.
  - Use `grave-*` colours and `font-spooky` / `font-body` / `font-mono` only. No new hex values.
  - All interactive elements are keyboard-accessible with `focus-visible:ring-2 focus-visible:ring-grave-glow`.
  - _Requirements: 2.1–2.7, 5.4–5.7, 6.1, 6.7, 7.1, 7.2_

- [x] 8. Wire `RejectionIntakeModal` into `app/page.tsx`
  - Add `{ type: "intake" }` to the `ModalState` discriminated union.
  - Add `initialValues?: Partial<NewApplicationFields>` to the `{ type: "new" }` variant.
  - Add `handlePasteEmail()` that sets `modal` to `{ type: "intake" }`.
  - In `handleSaveApplication`, when `modal.type === "new"` and `modal.initialValues` is present, pass its fields through to `buildNewApplication` (they will already arrive pre-filled from the form, so no extra logic is needed beyond passing the prop).
  - Render `<RejectionIntakeModal>` when `modal.type === "intake"`, passing `applications ?? []`, `handleMarkRejected`, and an `onCreateNew` callback that sets `modal` to `{ type: "new", initialValues }`.
  - Pass `onPasteEmail={handlePasteEmail}` to `<Toolbar>` and `<GraveyardScene>`.
  - _Requirements: 1.3, 1.4_

- [x] 9. Update `Toolbar` to include "✉ Paste Rejection Email"
  - Add `onPasteEmail: () => void` to `ToolbarProps`.
  - Add a `<ToolbarButton onClick={onPasteEmail} label="✉ Paste Rejection" />` (secondary style) immediately after the existing "+ New Application" button.
  - _Requirements: 1.1, 1.4_

- [x] 10. Update `GraveyardScene` and `EmptyGraveyard` to include the paste entry point
  - Add `onPasteEmail: () => void` to `GraveyardSceneProps`.
  - Pass `onPasteEmail` down to `EmptyGraveyard`.
  - In `EmptyGraveyard`, add a "✉ Paste Rejection Email" button alongside the existing "Add First Application" button, using the same secondary button style.
  - _Requirements: 1.2, 1.4_

- [x] 11. Add property-based tests to `__tests__/properties.test.ts`
  - Import `validateParsedRejection` from `@/lib/autopsy` and `findMatchingActiveApplication` from `@/lib/types`.
  - **Property A — validateParsedRejection accepts valid objects**: `fc.record` with all five fields present (strings for the first four, `fc.constantFrom("high","medium","low")` for `confidence`). Assert `validateParsedRejection` returns `true`.
  - **Property B — validateParsedRejection rejects objects missing any field**: use `fc.option` to make each field optionally `undefined`; filter to keep only cases with at least one absent field or a `confidence` not in the valid set. Assert returns `false` without throwing.
  - **Property C — findMatchingActiveApplication finds case/whitespace variants**: generate an Active app and an arbitrary casing / surrounding-whitespace variant of its company name; assert the function returns that app.
  - **Property D — findMatchingActiveApplication returns undefined when no Active match exists**: generate a list of non-Active apps (or Active apps with different companies); assert the function returns `undefined`.
  - _Requirements: 10.1–10.5_

---

## Notes

- Task 1 (`ParsedRejection` + `findMatchingActiveApplication`) must land before Task 2 (validator) and Task 7 (modal), because both import from `lib/types.ts`.
- Task 2 (`validateParsedRejection`) must land before Task 3 (API route), which imports it.
- Tasks 3–6 are independent of each other and can proceed in parallel.
- Task 7 (`RejectionIntakeModal`) depends on Tasks 1, 2, 4, and 5 (all changed lib and form contracts must be in place).
- Task 8 (`page.tsx` wiring) depends on Tasks 6, 7, 9, and 10.
- Task 11 (tests) depends on Tasks 1 and 2.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3", "4", "5", "6"] },
    { "id": 2, "tasks": ["7", "9", "10"] },
    { "id": 3, "tasks": ["8", "11"] }
  ]
}
```

---

## Implementation notes

All tasks were implemented on 2026-12-01 with Claude Code (Claude Opus 5.5), not Kiro, because the Kiro credits had run out. This spec, written earlier, was followed as written except where noted.

Where the build differs from the spec, and why:

- **Errors (3.4, 3.8, 3.9):** the route throws `CoronerError(message, status)` and returns it through `coronerErrorResponse`, which takes its status from the error. That gives the 400 for an empty email and the 500 for an unreadable answer through the one helper.
- **Key check order (3.2):** the route resolves the key with `resolveApiKey` / `missingKeyResponse` from the bring-your-own-key spec (its Requirement 6.3), which needs the request body first.
- **Who calls the API (task 7):** `RejectionIntakeModal` takes an `onParse` prop instead of calling `fetch` itself, so `page.tsx` adds the user's own AI key to this request like every other AI request (bring-your-own-key Requirement 4.1).
- **Confidence note (design, "Confidence display"):** when no Active application matches, the intake modal closes at once, so the note would never be seen there. `onCreateNew` passes the confidence on as a third argument and the note is shown above the prefilled form.
- **Toolbar label:** "✉ Paste Rejection Email", as in Requirement 1.1 (task 9 had the shorter "✉ Paste Rejection").
- **Added:** `buildIntakeInitialValues` (turns a parsed email into form values; uses today for a missing or invalid date and only known stages) and `parseModelJson` (reads JSON a model wrote as text), both pure and tested, in `lib/types.ts`.
- **Tests:** Properties A–D, plus properties for `buildIntakeInitialValues` and `parseModelJson`.
- **Not verified with a real key:** no API key was available. With no key the routes return the in-character "no licence" message, and an empty email returns the 400 message; both were checked against the production build.

### Updated after the build (2026-12-02)
Reviewed against the code. The requirements, design and tasks above now describe the code. What changed:
- **Model (Requirement 3.5):** the route calls `callAi` with `target.model`. For the server's Anthropic key that is `DEFAULT_MODEL.anthropic`, now `claude-sonnet-5-5` (was `claude-opus-4-5`). The route no longer sets `tool_choice` itself; the Anthropic adapter in `callAi` does.
- **Date of death on edit (Requirement 9):** the picker is no longer limited to applications without a `dateOfDeath`. Any edit of a `Rejected` or `Ghosted` application shows it, starting from the recorded date, so a wrong date of death can be corrected. `stageOfDeath` follows the edited stage, and the date is checked with `deathDateProblem`. Requirement 9.4 ("no picker when a date exists") no longer holds and was replaced.
