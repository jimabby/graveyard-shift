# Design: Rejection Email Intake

## Overview

This feature adds a fast path for the most common case: a rejection email arrives, the user pastes it in, Claude extracts company, role, stage, and date, and the user confirms a pre-filled form. The existing manual form is untouched.

## Data flow

```
User clicks "✉ Paste Rejection Email"
  → app/page.tsx opens modal: { type: "intake" }
  → RejectionIntakeModal renders textarea

User pastes email, clicks "🔬 Examine"
  → POST /api/parse-rejection  { email }
  ← { company, role, stageReached, rejectionDate, confidence }

page.tsx calls findMatchingActiveApplication(company, applications)
  → match found?
      YES → show duplicate panel in modal
              "🪦 Mark this one as Rejected"
                → handleMarkRejected(matchedApp, date, pastedEmail)  → DB
              "✦ Create new grave anyway"
                → open ApplicationForm pre-filled
      NO  → open ApplicationForm pre-filled

User edits / confirms form → handleSaveApplication → DB
```

## New files

| Path | Purpose |
|---|---|
| `app/api/parse-rejection/route.ts` | POST route: caps email, calls Claude, validates, returns `ParsedRejection` |
| `components/modals/RejectionIntakeModal.tsx` | Modal: textarea → parse → duplicate check → hand off to form |

## Changed files

| Path | Change |
|---|---|
| `lib/types.ts` | Add `ParsedRejection` interface; export `findMatchingActiveApplication` |
| `lib/autopsy.ts` | Export `validateParsedRejection` |
| `app/page.tsx` | Add `"intake"` to `ModalState`; add `handlePasteEmail`; update `handleMarkRejected` to accept optional `rejectionEmail`; pass `onPasteEmail` to `Toolbar` and `GraveyardScene` |
| `components/ui/Toolbar.tsx` | Add "✉ Paste Rejection Email" `ToolbarButton`; accept `onPasteEmail` prop |
| `components/graveyard/GraveyardScene.tsx` | Accept `onPasteEmail` prop; pass it to `EmptyGraveyard` |
| `components/forms/ApplicationForm.tsx` | Add `initialValues?: Partial<NewApplicationFields>` prop; add date-of-death picker for edits of a Rejected or Ghosted application |
| `components/modals/AutopsyModal.tsx` | Add optional rejection email textarea to the "Mark as Rejected" picker; update `onMarkRejected` signature to include optional third arg |
| `__tests__/properties.test.ts` | Add property tests for `validateParsedRejection` and `findMatchingActiveApplication` |

## ModalState additions

```ts
// New variant in the discriminated union in app/page.tsx:
| { type: "intake" }
```

The `"new"` variant gains an optional `initialValues` field:

```ts
| { type: "new"; initialValues?: Partial<NewApplicationFields> }
```

The existing `ApplicationForm` modal render site passes `initialValues` from the modal state when present.

## API route design

`POST /api/parse-rejection`

Request body: `{ email: string }`

Tool schema (`parse_rejection`):
```json
{
  "type": "object",
  "properties": {
    "company":       { "type": "string", "description": "Company name, exactly as stated. Empty string if not found." },
    "role":          { "type": "string", "description": "Job title, exactly as stated. Empty string if not found." },
    "stageReached":  { "type": "string", "description": "One of: Applied, Recruiter screen, Technical interview, Final round. Empty string if not determinable." },
    "rejectionDate": { "type": "string", "description": "ISO date YYYY-MM-DD of the rejection. Empty string if not found." },
    "confidence":    { "type": "string", "enum": ["high", "medium", "low"], "description": "Overall confidence in the extraction." }
  },
  "required": ["company", "role", "stageReached", "rejectionDate", "confidence"]
}
```

Response (HTTP 200): the validated `ParsedRejection` object.
Response (HTTP 400): `coronerErrorResponse` when email is empty after capping.
Response (HTTP 500): `coronerErrorResponse` on Claude error or validation failure.

The route uses `max_tokens: 1024` — this is a short structured extraction, not an extended analysis.

## validateParsedRejection

Lives in `lib/autopsy.ts`. Pure type guard. Passes when:
- value is a non-null object
- all five fields (`company`, `role`, `stageReached`, `rejectionDate`, `confidence`) are present as strings
- `confidence` is `"high"`, `"medium"`, or `"low"`
- other string fields may be empty

## findMatchingActiveApplication

Lives in `lib/types.ts`. Signature:

```ts
export function findMatchingActiveApplication(
  company: string,
  applications: Application[]
): Application | undefined
```

Normalises both sides with `.trim().toLowerCase()` before comparing. Returns the first match or `undefined`. Ignores non-Active applications.

## ApplicationForm changes

Two independent changes, both confined to the form component:

**1. `initialValues` prop (new-application path only)**

`ApplicationForm` already takes `initial?: Application` for edits. Add a second optional prop:

```ts
initialValues?: Partial<NewApplicationFields>
```

When present, `useState` initialisers prefer `initialValues.*` over the blank defaults. `initial` (edit path) takes precedence over `initialValues` when both are provided, so there is no conflict.

**2. Date-of-death picker in edit path**

The edit path used to write `getLocalDateString()` silently as `dateOfDeath` when the status changed to `Rejected` or `Ghosted`. It now has an explicit date input. The input starts from `initial?.dateOfDeath ?? getLocalDateString()`, so an edit keeps the recorded date unless the user corrects it. The input is checked with `deathDateProblem`.

Condition for showing the input: `isEdit && (status === "Rejected" || status === "Ghosted")` (`isGraveEdit` in the form). On save the patch sets `dateOfDeath` to the input, `stageOfDeath` to the selected stage (so a corrected stage reshapes the tombstone) and `resurrectionDate` to `computeResurrectionDate(dateOfDeath, cooldownMonths)`.

## AutopsyModal change

The "Mark as Rejected" inline picker already has a date input and a Confirm button. Add a `<textarea>` between them:

```
[ date input ]
[ rejection email textarea (optional) ]
[ Confirm ]  [ Cancel ]
```

The textarea state lives inside the component (`rejectionEmailDraft`). On Confirm, it is passed to `onMarkRejected(application, rejectDate, rejectionEmailDraft)`.

The `onMarkRejected` signature becomes:
```ts
onMarkRejected?: (app: Application, date: string, rejectionEmail?: string) => void
```

`handleMarkRejected` in `page.tsx` merges `{ rejectionEmail }` into the DB patch when the string is non-empty. `buildMarkRejectedPatch` is not changed.

## Confidence display

`ParsedRejection.confidence` is surfaced in `RejectionIntakeModal` after a successful parse so the user knows how much to trust the prefill:

- `"high"` → small green note: "✦ The coroner is confident in this reading."
- `"medium"` → amber note: "⚠ Verify the details — some evidence was unclear."
- `"low"` → red note: "✗ The email was ambiguous. Please fill in the fields yourself."

The confidence note is informational only; it does not block the form or the duplicate check.

## Coroner voice

Error messages follow the existing pattern from `coroner-voice.md`:

| Situation | Message |
|---|---|
| Empty textarea on submit | "The coroner requires a specimen. Paste the rejection email first." |
| Parse API error (network / 500) | Surfaced as-is from `coronerErrorResponse` on the route |
| Validation failure | "The examination was inconclusive — the email did not yield a readable report. Try again or fill in the fields manually." |

The duplicate-match panel copy: "A ghost already walks these grounds — {role} at {company} is still marked Active. Shall we lay it to rest, or open a new grave?"

## Accessibility

- `RejectionIntakeModal` wraps in the existing `Modal` component, which manages focus trap and `aria-modal`.
- The confidence note uses `role="status"` so screen readers announce it without interrupting.
- The duplicate-match panel buttons are labelled with the specific application name (not just "Yes / No").
- All new buttons follow the existing `focus-visible:ring-2 focus-visible:ring-grave-glow` pattern.
- The new textarea uses `aria-required="false"` explicitly in the AutopsyModal picker, `aria-required="true"` in RejectionIntakeModal (the email is required there).

## What is not changing

- The manual "New Application" flow is untouched.
- `buildMarkRejectedPatch`, `buildNewApplication`, and all other Status-Action functions are unchanged.
- No new Tailwind colours or animations are added.
- No server-side persistence.
- The autopsy route is unchanged.
