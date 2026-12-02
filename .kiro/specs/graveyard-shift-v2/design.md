# Design Document

## Overview

Graveyard Shift v2 is a set of targeted, incremental improvements layered onto a fully working v1. No existing database schema, component hierarchy, or visual style changes. The changes fall into six categories:

1. **Direct rejection logging** — users can mark an application as Rejected at creation time or in one step from an active tombstone/modal, skipping the edit form.
2. **Pure status-action functions** — all status mutation logic moves from `app/page.tsx` into testable pure functions in `lib/types.ts` (and `lib/autopsy.ts` for validation).
3. **Autopsy output validation** — `lib/autopsy.ts` exports `validateAutopsyReport`; the API route uses it before persisting.
4. **Input capping** — the autopsy route truncates `notes` and `rejectionEmail` to 5,000 characters each.
5. **Timezone-safe dates** — every code path that derives "today" or a date of death uses `toLocaleDateString('en-CA')` rather than `toISOString().split('T')[0]`.
6. **Test suite upgrade** — the existing property tests are refactored to call the real exported functions and cover the new pure functions; a `computeDashboardStats` pure function is extracted and tested.

Supporting items — SDK upgrade to `max_tokens: 16000`, README, `.gitignore` fix, ESLint 9 — are configuration changes with no architectural impact.

---

## Architecture

The app's layered architecture is unchanged.

```
┌──────────────────────────────────────────────────────────────┐
│  Next.js App Router                                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  app/page.tsx  — state hub, event wiring             │   │
│  │  (calls Status_Action functions; never writes logic) │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐   │
│  │  components/   │  │  lib/types.ts  │  │  lib/db.ts   │   │
│  │  (presentational)│  │ pure functions │  │  Dexie CRUD  │   │
│  └────────────────┘  └────────────────┘  └──────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  lib/autopsy.ts  — validator + schema constants      │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  app/api/autopsy/route.ts   (uses validateAutopsy)   │   │
│  │  app/api/follow-up/route.ts                          │   │
│  └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

**Key invariants that do not change:**

- All state lives in `app/page.tsx`.
- Components never import Dexie directly.
- API routes are thin: prompt, call Claude, validate, return JSON.
- Domain logic lives in `lib/`.

---

## Components and Interfaces

### New / modified exports in `lib/types.ts`

#### `getLocalDateString(date?: Date): string`

Returns the user's local calendar date as a `YYYY-MM-DD` string using `toLocaleDateString('en-CA')`. Accepts an optional `Date` for testability; defaults to `new Date()`.

```ts
export function getLocalDateString(date?: Date): string {
  return (date ?? new Date()).toLocaleDateString('en-CA');
}
```

All existing call sites that used `new Date().toISOString().split('T')[0]` for a "today" or "date of death" value are replaced with `getLocalDateString()`.

#### `isReadyToResurrect` (updated)

The updated implementation compares string values directly (both are `YYYY-MM-DD`) using `getLocalDateString()` instead of constructing `Date` objects with midnight offsets:

```ts
export function isReadyToResurrect(app: Application): boolean {
  if (!app.resurrectionDate) return false;
  return app.resurrectionDate <= getLocalDateString();
}
```

#### `computeResurrectionDate` (updated)

Parses the `YYYY-MM-DD` input as a local date using year/month/day components (not `new Date(string)` which parses as UTC midnight):

```ts
export function computeResurrectionDate(dateOfDeath: string, cooldownMonths: number): string {
  const [y, m, d] = dateOfDeath.split('-').map(Number);
  const date = new Date(y, m - 1, d); // local date, no UTC shift
  date.setMonth(date.getMonth() + cooldownMonths);
  return getLocalDateString(date);
}
```

#### Status-action functions (new)

Five pure functions replace the inline mutation logic scattered across `page.tsx` event handlers. Each accepts an `Application` (and optional extra parameters) and returns a plain object ready for `db.applications.add` or `db.applications.update`.

```ts
// Requirement 4.1
export function buildNewApplication(
  fields: NewApplicationFields,
  settings: Pick<AppSettings, 'defaultCooldownMonths'>
): Omit<Application, 'id'>

// Requirement 4.2
export function buildMarkRejectedPatch(
  app: Application,
  rejectionDate: string
): Partial<Application>

// Requirement 4.3
export function buildBuryGhostPatch(app: Application): Partial<Application>

// Requirement 4.4
export function buildMarkAlivePatch(app: Application): Partial<Application>

// Requirement 4.5
export function buildResurrectedApplication(
  grave: Application,
  checklist: boolean[]
): Omit<Application, 'id'>
```
`buildResurrectedApplication` copies `company`, `role` and `cooldownMonths` from the grave, sets `dateApplied` to today, `stage` to `"Applied"` (not the stage the grave died at), `status` to `"Active"`, `parentGraveId` to the grave's id and `preventionPlanChecklist` to the checklist, and leaves `notes` and `rejectionEmail` empty. When the grave has an autopsy it also sets `preventionPlan` to a new array copied from `autopsy.preventionPlan`, so the plan survives the grave being deleted.

`NewApplicationFields` is a plain interface covering form state: `company`, `role`, `dateApplied`, `stage`, `status`, `notes`, `rejectionEmail`, `cooldownMonths`, and an optional `rejectionDate` (used when status is `"Rejected"`).

**Transition validation:** Every function that sets a new `status` must only do so for transitions that pass `isValidTransition(currentStatus, newStatus)`. This is enforced at runtime and tested as a property.

#### `computeDashboardStats` (new, Requirement 8.1–8.2)

Extracted from the inline aggregation inside `Dashboard.tsx` so it can be unit/property tested:

```ts
export interface DashboardStats {
  totalGraves: number;
  rejected: number;
  ghosted: number;
  readyToResurrect: number;
  byStage: Record<ApplicationStage | 'Unknown', number>;
  topFatalWounds: Array<{ wound: string; count: number }>;
  upcomingResurrections: Application[];
}

export function computeDashboardStats(applications: Application[]): DashboardStats
```

`Dashboard.tsx` is updated to call `computeDashboardStats` and render its result.

#### `exportData` and `importData` (new, Requirement 8.3–8.4)

```ts
export interface ExportPayload {
  applications: Application[];
}

export function exportData(applications: Application[]): ExportPayload
export function importData(payload: unknown): Application[]
```

These are pure, synchronous serialization helpers. `exportData` wraps the array in an `ExportPayload` object. `importData` reads a parsed export file: it throws unless the payload is `{ applications: [...] }`, then checks every record. A record's `id` is removed (Dexie assigns new ones). A record with a missing or malformed required field (`company`, `role`, `dateApplied`, `stage`, `status`, `lastUpdated`) is skipped. Malformed optional fields are dropped without failing the record; valid ones are kept, including `dateOfDeath`, `stageOfDeath`, `resurrectionDate`, `autopsy`, `parentGraveId`, `preventionPlan` (an array of strings), `preventionPlanChecklist` and `ghostFollowUpDraft`. IndexedDB I/O is handled separately by callers. Both live in `lib/types.ts` (or a new `lib/export.ts` — see Data Models section for the rationale).

---

### New / modified exports in `lib/autopsy.ts` (Requirement 5)

This new module owns the `AutopsyReport` schema definition and the validator. The `AUTOPSY_SCHEMA` constant currently inlined in `app/api/autopsy/route.ts` moves here.

```ts
// lib/autopsy.ts

export { AutopsyReport } from './types'; // re-export for convenience

export const AUTOPSY_SCHEMA: { ... } = { ... }; // JSON schema used for Claude tool use

export function validateAutopsyReport(value: unknown): value is AutopsyReport
```

`validateAutopsyReport` runs pure type checks (no thrown exceptions) covering:
- `causeOfDeath` and `fatalWound`: non-empty strings
- `contributingFactors` and `lessons`: arrays of 1–3 non-empty strings
- `preventionPlan`: array of exactly 3 non-empty strings
- `epitaph`: string (may be empty; length checked separately by `clampEpitaph`)

The API route imports `validateAutopsyReport` and `AUTOPSY_SCHEMA` from `lib/autopsy.ts`.

---

### Modified: `app/api/autopsy/route.ts` (Requirements 5.4, 5.5, 6.1, 6.2, 9.2, 9.4)

Changes:
1. Import `validateAutopsyReport` and `AUTOPSY_SCHEMA` from `lib/autopsy.ts`.
2. Truncate `notes` and `rejectionEmail` to 5,000 characters before building the prompt.
3. After extracting the tool-use result, call `validateAutopsyReport`; return 500 if invalid.
4. Set `max_tokens: 16000`.
5. Remove any `temperature`, `top_p`, `budget_tokens`, or assistant-prefill parameters.

---

### Modified: `app/api/follow-up/route.ts` (Requirement 9.3, 9.5)

Changes:
1. Set `max_tokens: 16000`.
2. Remove any `temperature`, `top_p`, `budget_tokens`, or assistant-prefill parameters.

---

### Modified: `components/forms/ApplicationForm.tsx` (Requirements 1.1–1.4)

For **new** applications (`!initial?.id`):
- The status selector includes `"Rejected"` alongside `"Active"` as valid initial statuses.
- When status is `"Rejected"`, a "Date Rejected" `<input type="date">` appears, defaulting to `getLocalDateString()`.
- On submit, the form calls `buildNewApplication(fields, settings)` rather than constructing the patch inline.

For **edit** applications, behavior is unchanged.

---

### New: "Mark as Rejected" action (Requirement 2)

A `MarkRejectedPrompt` component (or inline UI state in `AutopsyModal`) shows a date picker defaulting to `getLocalDateString()`. Triggered from:
- The `AutopsyModal` footer when `application.status === "Active"`.

`app/page.tsx` gains a `handleMarkRejected(app, date)` handler that calls `buildMarkRejectedPatch` and persists via `db.applications.update`.

---

### Modified: `app/page.tsx`

All five event handlers that mutate status are refactored to use the new Status_Action functions:

| Old handler | Now calls |
|---|---|
| `handleSaveApplication` (new record) | `buildNewApplication` |
| (new) `handleMarkRejected` | `buildMarkRejectedPatch` |
| `handleBuryGhost` | `buildBuryGhostPatch` |
| `handleMarkAlive` | `buildMarkAlivePatch` |
| `handleResurrect` | `buildResurrectedApplication` |

Cooldown recalculation (Requirement 3): `ApplicationForm` builds the edit patch, so the recalculation happens there, not in `handleSaveApplication`, which writes the patch unchanged. For a Grave (status `Rejected` or `Ghosted`) the form shows a "Date of Death" input starting from the recorded date and validated by `deathDateProblem`. The patch sets `dateOfDeath` to that value, `stageOfDeath` to the selected stage and `resurrectionDate` to `computeResurrectionDate(dateOfDeath, cooldownMonths)`. When an application that had a `dateOfDeath` is saved as something other than a Grave, the patch clears all three death fields.

---

## Data Models

No schema changes to IndexedDB. The existing `Application` interface and Dexie store definition remain unchanged.

### `NewApplicationFields` (new interface in `lib/types.ts`)

```ts
export interface NewApplicationFields {
  company: string;
  role: string;
  dateApplied: string;        // YYYY-MM-DD
  stage: ApplicationStage;
  status: 'Active' | 'Rejected'; // only these two are valid at creation
  notes: string;
  rejectionEmail: string;
  cooldownMonths: number;
  rejectionDate?: string;     // YYYY-MM-DD, required when status === 'Rejected'
}
```

### `ExportPayload` (new interface in `lib/types.ts`)

```ts
export interface ExportPayload {
  applications: Application[];
}
```

### `DashboardStats` (new interface in `lib/types.ts`)

```ts
export interface DashboardStats {
  totalGraves: number;
  rejected: number;
  ghosted: number;
  readyToResurrect: number;
  byStage: Record<string, number>;
  topFatalWounds: Array<{ wound: string; count: number }>;
  upcomingResurrections: Application[];
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: buildNewApplication with status=Rejected sets death fields

*For any* valid `NewApplicationFields` with `status = "Rejected"` and a `rejectionDate`, `buildNewApplication` returns an `Omit<Application, "id">` where `status === "Rejected"`, `dateOfDeath === rejectionDate`, `stageOfDeath === fields.stage`, and `resurrectionDate === computeResurrectionDate(rejectionDate, fields.cooldownMonths)`.

**Validates: Requirements 1.3, 4.1**

---

### Property 2: buildNewApplication with status=Active omits death fields

*For any* valid `NewApplicationFields` with `status = "Active"`, `buildNewApplication` returns an object where `dateOfDeath`, `stageOfDeath`, and `resurrectionDate` are all `undefined`.

**Validates: Requirements 1.4, 4.1**

---

### Property 3: buildMarkRejectedPatch produces valid transition

*For any* `Application` where `isValidTransition(app.status, "Rejected")` is true, and any `YYYY-MM-DD` date string `d`, `buildMarkRejectedPatch(app, d)` returns a patch with `status === "Rejected"`, `dateOfDeath === d`, `stageOfDeath === app.stage`, and `resurrectionDate` not before `d`.

**Validates: Requirements 2.3, 4.2, 4.6**

---

### Property 4: buildBuryGhostPatch produces valid Ghosted transition

*For any* Application in `status = "Active"` or `status = "Ghosted"`, `buildBuryGhostPatch(app)` returns a patch where `status === "Ghosted"`, `dateOfDeath` equals the Local_Calendar_Date, and `resurrectionDate` equals `computeResurrectionDate(dateOfDeath, app.cooldownMonths)`.

**Validates: Requirements 4.3, 4.6, 7.4**

---

### Property 5: buildMarkAlivePatch status and timestamp

*For any* Application, `buildMarkAlivePatch(app)` returns a patch where `status === "Active"` and `lastUpdated` is a valid ISO datetime string that is not earlier than the time `buildMarkAlivePatch` was called.

**Validates: Requirements 4.4, 4.6**

---

### Property 6: buildResurrectedApplication fields

*For any* Grave Application with a non-undefined `id` and any `boolean[]` checklist, `buildResurrectedApplication(grave, checklist)` returns a new object with `status === "Active"`, `stage === "Applied"`, `parentGraveId === grave.id`, `preventionPlanChecklist` deeply equal to `checklist`, and all required `Application` fields present. When the grave has an autopsy, `preventionPlan` equals `grave.autopsy.preventionPlan` as a new array.

**Validates: Requirements 4.5**

---

### Property 7: No resurrectionDate without dateOfDeath

*For any* Application where `dateOfDeath` is absent, neither `buildNewApplication` (Active path) nor any patch from the Status_Action functions will include a `resurrectionDate` field.

**Validates: Requirements 3.2**

---

### Property 8: validateAutopsyReport accepts all valid reports

*For any* object with all required `AutopsyReport` fields correctly typed and within constraints (`contributingFactors` 1–3 items, `lessons` 1–3 items, `preventionPlan` exactly 3 items, `epitaph` a string), `validateAutopsyReport` returns `true`.

**Validates: Requirements 5.1, 5.2, 8.5, 8.6**

---

### Property 9: validateAutopsyReport rejects all incomplete objects

*For any* object missing at least one required `AutopsyReport` field or containing a field of the wrong type, `validateAutopsyReport` returns `false` without throwing.

**Validates: Requirements 5.3, 8.5, 8.7**

---

### Property 10: Input truncation never exceeds 5,000 characters

*For any* string `s`, the truncation helper used by the autopsy route produces a string of length at most 5,000 characters. If `s` is already within the limit, the output equals `s`.

**Validates: Requirements 6.1, 6.2**

---

### Property 11: getLocalDateString returns YYYY-MM-DD

*For any* `Date` object, `getLocalDateString(date)` returns a string matching the pattern `/^\d{4}-\d{2}-\d{2}$/` and equals `date.toLocaleDateString('en-CA')`.

**Validates: Requirements 7.1, 7.4**

---

### Property 12: isReadyToResurrect is true iff resurrectionDate ≤ today

*For any* Application where `resurrectionDate` is a valid `YYYY-MM-DD` string, `isReadyToResurrect(app)` returns `true` if and only if `resurrectionDate <= getLocalDateString()`.

**Validates: Requirements 7.2**

---

### Property 13: computeResurrectionDate returns date in correct calendar month

*For any* `YYYY-MM-DD` date string and cooldown in `[0, 24]`, `computeResurrectionDate(date, months)` returns a `YYYY-MM-DD` string that is not before `date` and whose calendar month-year is exactly `months` months after the input month-year (accounting for month-end clamping).

**Validates: Requirements 7.3, 8.8**

---

### Property 14: computeDashboardStats by-stage counts sum to total graves

*For any* array of `Application` objects, the sum of all values in `computeDashboardStats(apps).byStage` equals `computeDashboardStats(apps).totalGraves`.

**Validates: Requirements 8.1, 8.2**

---

### Property 15: exportData / importData round-trip

*For any* array of valid `Application` objects `apps` without an `id`, `importData(exportData(apps))` returns an array deeply equal to `apps`, including `preventionPlan` and `preventionPlanChecklist` where present.

**Validates: Requirements 8.3, 8.4**

---

## Error Handling

### API route errors

| Scenario | Response |
|---|---|
| `validateAutopsyReport` returns false on Claude output | HTTP 500, `{ error: "The coroner's report failed validation — the examination was inconclusive." }` |
| Required fields (`role`, `stage`) missing from request body | HTTP 400 |
| Claude API throws | HTTP 500 with `err.message` |

No invalid `AutopsyReport` is persisted to IndexedDB (Requirement 5.5).

### Status-action function errors

The pure functions do not throw; they rely on callers to only invoke them in valid states. `page.tsx` guards each call with the appropriate `isValidTransition` check before dispatching to the DB.

### Form validation errors

`ApplicationForm` validates:
- `company` and `role`: non-empty after trim
- `dateApplied`: non-empty
- `rejectionDate` (new): non-empty when `status === "Rejected"`, must be a valid date not in the future (soft warning, not hard block)
- `cooldownMonths`: integer in `[0, 24]`

Errors render inline below each field via the existing `Field` component.

---

## Testing Strategy

### Unit tests (example-based)

Located in `__tests__/properties.test.ts` (existing file, extended):

- `ApplicationForm` renders "Rejected" option for new applications (Requirement 1.1)
- Selecting Rejected reveals the date input (Requirement 1.2)
- `computeResurrectionDate` handles DST-boundary dates correctly (Requirement 7.3)
- `getLocalDateString` matches `toLocaleDateString('en-CA')` for a fixed date (Requirement 7.1)
- `.gitignore` contains `!.env.local.example` (Requirement 11.1)

### Property tests (fast-check)

The existing test file is updated to:
1. Import and test real exported functions — `computeDashboardStats`, `exportData`, `importData`, `validateAutopsyReport`, the five Status_Action functions, `getLocalDateString`, `isReadyToResurrect`, `computeResurrectionDate`.
2. Remove any reimplemented logic (the inline `isValidAutopsyReport` and inline `JSON.stringify` round-trip).
3. Add tests for Properties 1–15 above.

Each property test runs with fast-check's default runner (100+ iterations). Tests are tagged:

```
// Feature: graveyard-shift-v2, Property 1: buildNewApplication Rejected sets death fields
```

**Property-based testing is appropriate here** because all fifteen properties exercise pure, deterministic functions in `lib/types.ts` and `lib/autopsy.ts` with wide input spaces (arbitrary strings, dates, arrays, enum combinations). No I/O, no React rendering, no Dexie calls appear in these tests.

### Integration tests (manual / not automated in this sprint)

- API route with real `ANTHROPIC_API_KEY`: verify 200 and stored report (covered by manual smoke test).
- API route with mocked invalid Claude response: verify 500 and no DB write (Requirement 5.5) — a single Vitest test using `vi.mock`.
