# Design Document

## Overview

Graveyard Shift v3 is already implemented. This document is a map of that implementation against the requirements in `requirements.md`: for each piece of behaviour, which file and function carries it out, how the pieces fit together, and which existing test in `__tests__/properties.test.ts` verifies it. No new code is proposed. Where a requirement has no automated test today, this document says so explicitly and names the file to read instead.

The nine v3 feature areas, and where they live:

| Area | Core logic | UI |
|---|---|---|
| Risen graves | `lib/types.ts` (`risenGraveIds`, `canResurrect`, `buildResurrectedApplication`, `planProgress`) | `components/graveyard/Tombstone.tsx` (`OpenGrave`), `components/modals/AutopsyModal.tsx` (`ResurrectionPanel`, `PlanChecklist`) |
| Coroner's verdict | `lib/types.ts` (`buildVerdictCases`, `sanitiseVerdictCases`), `lib/autopsy.ts` (`validateVerdict`, `VERDICT_SCHEMA`) | `app/api/verdict/route.ts`, `components/dashboard/Dashboard.tsx` (`VerdictPanel`) |
| Shareable images | `lib/shareCard.ts` (`wrapText`, `tombstoneFileName`, `drawTombstoneCard`, `drawYearCard`) | `AutopsyModal.tsx`, `Dashboard.tsx` (`YearPanel`) |
| Walk through time | `lib/types.ts` (`addDays`, `daysBetween`, `endOfDay`, `graveyardAt`) | `components/graveyard/GraveyardScene.tsx` (`TimeWalk`), `components/graveyard/MoonAndSky.tsx` (sepia layer) |
| Graveyard Wrapped | `lib/types.ts` (`computeYearInTheGrave`) | `Dashboard.tsx` (`YearPanel`) |
| Coroner's voice | `lib/speech.ts` (`autopsyScript`, `verdictScript`, `pickCoronerVoice`, `canSpeak`, `speakLines`) | `AutopsyModal.tsx`, `Dashboard.tsx` (`VerdictPanel`) |
| Carved epitaphs | `components/ui/CarvedText.tsx`, `lib/useReducedMotion.ts`, `lib/sound.ts` (`playChisel`) | `Tombstone.tsx` |
| Dawn for an offer | `MoonAndSky.tsx` (`Dawn`), `lib/sound.ts` (`playDawn`) | `GraveyardScene.tsx` (dawn counter) |
| Resurrection reminders | `lib/calendar.ts` (`upcomingRisings`, `icsEscape`, `icsFold`, `icsTimestamp`, `buildResurrectionCalendar`, `reminderFileName`) | `Dashboard.tsx` (`RemindersPanel`), `AutopsyModal.tsx` (`ResurrectionPanel`'s "📅 Remind me") |

Plus two cross-cutting hardening areas: a per-address limit on the shared server AI key (`lib/rateLimit.ts`), and form/setting validation (`deathDateProblem`, `parseGhostThreshold` in `lib/types.ts`), and three small correctness fixes: late AI answers not reopening closed dialogs (`isAutopsyOf` in `app/page.tsx`), stripping a reasoning model's thinking before it reaches the user (`stripThinking`, `parseModelJson` in `lib/types.ts`), and sample data whose dates stay valid on every day a judge might open the demo (`lib/sampleData.ts`).

## Architecture

No new architectural layer is introduced. v3 slots into the existing structure described in `structure.md`:

- **Pure domain logic** (`lib/types.ts`) gained the risen-grave functions, the verdict-case builders, the calendar-walk functions and the year-in-review aggregator. All of it is synchronous and side-effect-free, operating on `Application[]` already loaded from Dexie by `useLiveQuery`.
- **New pure modules** were added for concerns that didn't fit `lib/types.ts`: `lib/shareCard.ts` (canvas drawing, but `wrapText` and the file-name helpers are pure), `lib/speech.ts` (script-building is pure; `speakLines` wraps the browser's `speechSynthesis`), `lib/calendar.ts` (iCalendar text generation, pure), `lib/rateLimit.ts` (an in-memory limiter, impure only in that it mutates a `Map` it owns).
- **One new route**, `app/api/verdict/route.ts`, follows the same shape as the other three routes: resolve the AI target, validate input, call `callAi`, validate the structured answer, return JSON — see `api-routes.md`.
- **State for v3 features lives in the same places** as everything else: `GraveyardScene` owns `pastDay` (the time walk) and the lightning/wail/dawn counters; `app/page.tsx` owns `handleResurrect`, `handleSavePlanChecklist` and `handleRequestVerdict`; `Dashboard.tsx` owns the verdict-ask and year-card UI state.

```mermaid
flowchart TD
    subgraph Pure logic (lib/types.ts)
        RG[risenGraveIds / canResurrect]
        BRA[buildResurrectedApplication]
        PP[planProgress]
        BVC[buildVerdictCases]
        SVC[sanitiseVerdictCases]
        GA[graveyardAt / addDays / daysBetween / endOfDay]
        CY[computeYearInTheGrave]
    end
    subgraph Pure modules
        SC[lib/shareCard.ts]
        SP[lib/speech.ts]
        CAL[lib/calendar.ts]
        RL[lib/rateLimit.ts]
    end
    DB[(Dexie: db.applications)] --> PageState[app/page.tsx state]
    PageState --> RG
    PageState --> BRA
    BRA --> DB
    PageState -->|POST /api/verdict| Route[app/api/verdict/route.ts]
    Route --> SVC
    Route --> AI[lib/aiProvider.ts callAi]
    Route --> Validate[lib/autopsy.ts validateVerdict]
    PageState --> BVC
    GraveyardScene --> GA
    GraveyardScene --> RG
    Dashboard --> CY
    Dashboard --> CAL
    Dashboard --> SP
    AutopsyModal --> SC
    AutopsyModal --> SP
    AutopsyModal --> CAL
    Route --> RL
```

## Components and Interfaces

### Risen graves (Requirements 1–3)

- `risenGraveIds(applications: Application[]): Set<number>` (`lib/types.ts:476`) collects every numeric `parentGraveId` present in the list.
- `canResurrect(grave: Application, risenIds: Set<number>): boolean` (`lib/types.ts:485`) is `isReadyToResurrect(grave) && !risenIds.has(grave.id)`.
- `computeDashboardStats` (`lib/types.ts:199`) derives `risen` and `readyToResurrect` dashboard counts from the same two primitives.
- `buildResurrectedApplication(grave, checklist)` (`lib/types.ts:452`) builds the new `Active`/`Applied` application: copies `company`, `role`, `cooldownMonths`; sets `dateApplied` to today, `parentGraveId` to the grave's id; copies `autopsy.preventionPlan` into a **new array** (`[...grave.autopsy.preventionPlan]`) so the plan survives the grave being deleted later.
- `planProgress(app): { done, total } | null` (`lib/types.ts:490`) reads `total` from `preventionPlan.length` (falling back to `preventionPlanChecklist.length` for older records), and `done` from ticked entries within that range.
- `app/page.tsx`'s `handleResurrect(grave, checklist)` (around line 303) re-checks `parentGraveId === grave.id` against the live Dexie table before adding, so a double-click or a second tab can't create two children; it calls `playResurrection()` only when it actually inserts.
- `handleSavePlanChecklist(app, checklist)` (`app/page.tsx:316`) persists the checklist via `db.applications.update`.
- UI: `AutopsyModal.tsx`'s `ResurrectionPanel` (line 533) renders either the "✦ Resurrect" affordance or, when `risenAs` is passed, "☽ Risen — the grave stands empty" plus a "Visit the living →" button wired through `onOpenApplication`. `PlanChecklist` (`AutopsyModal.tsx:628`) renders the ticked steps and a "Visit the old grave" link when the parent still exists.
- `Tombstone.tsx`'s `OpenGrave()` (line 215) is the SVG drawn in place of the grave plot when `risen` is true; `tombstoneAriaLabel` (line 17) appends ", risen again as a new application" for that case.

### The verdict request and panel (Requirements 4–5)

- `buildVerdictCases(applications)` (`lib/types.ts:728`) filters to Graves with an `autopsy`, sorts by `dateOfDeath` descending, caps at `MAX_VERDICT_CASES = 20`, and maps each to a `VerdictCase` whose `stage` is `stageOfDeath ?? stage`.
- `sanitiseVerdictCases(raw)` (`lib/types.ts:747`) is the server's independent re-validation of whatever the client posted: caps the array length, caps every text field (`capText` with `MAX_SHORT_TEXT`/`MAX_FINDING_TEXT = 500`), keeps at most 3 contributing factors, and drops any item with neither a cause nor a wound after capping. Never throws, for any input.
- `app/api/verdict/route.ts` follows `api-routes.md`: `resolveAiTarget` → `missingKeyResponse()` if null → `limitServerKey(...)` → `sanitiseVerdictCases(body.cases)` → a `MIN_VERDICT_CASES = 2` guard that throws a 400 `CoronerError` → `callAi(..., tool: "coroner_verdict")` with `VERDICT_SCHEMA` (`lib/autopsy.ts`) → read from `tool_result` or `parseModelJson(text)` → `validateVerdict` → `coronerErrorResponse(err, "Verdict")` on any failure.
- `validateVerdict(value)` (`lib/autopsy.ts:171`) is a type guard requiring a non-empty `pattern`, a non-empty `verdict`, and exactly 3 non-empty `advice` strings; never throws.
- `app/page.tsx`'s `handleRequestVerdict()` (line 324) posts `{ cases: buildVerdictCases(applications), ...aiCredentials() }`, validates the JSON answer client-side too, and on success calls `handleUpdateSettings({ verdict: { ...data, basedOn: cases.length, at: new Date().toISOString() } })`.
- `Dashboard.tsx`'s `VerdictPanel` (line 316) gates the "⚖ Ask for the verdict" button on `examined >= MIN_VERDICT_CASES`, shows `Flatline` while the request is in flight, and relabels to "⚖ Reconsider the verdict" when `verdict.basedOn !== examined` (the `stale` flag, line 343). It offers "🗣 Hear the verdict" through `canSpeak()`/`speakLines(verdictScript(...))` when speech is available, and stops reading on unmount via `useEffect(() => () => stopReading.current?.(), [])` (line 332).

### Shareable images (Requirement 6)

- `wrapText(text, maxWidth, measure, maxLines?)` (`lib/shareCard.ts:15`) greedily packs words into lines no wider than `maxWidth` per the injected `measure` function, gives an over-wide single word its own line, and when the wrapped result would need more than `maxLines`, truncates to exactly `maxLines` lines with the last one trimmed and suffixed with "…"; `maxLines < 1` returns `[]`.
- `tombstoneFileName(company)` (`lib/shareCard.ts:47`) lower-cases, collapses non `[a-z0-9]` runs to a single `-`, trims edge dashes, caps at 40 characters, and falls back to `"grave"`.
- `drawTombstoneCard(app)` (`lib/shareCard.ts:69`) draws a 1200×630 canvas (`W`/`H` constants) via `drawNight` plus the application's fields; it writes "Awaiting the coroner's examination" when there's no epitaph, and throws if `canvas.getContext("2d")` returns null.
- `drawYearCard(year, verdictPattern?)` (`lib/shareCard.ts:292`) draws a 1080×1350 canvas (`CARD_W`/`CARD_H`), colouring the moon blood-red when `year.deaths >= 3` (reusing `drawNight`'s `blood` flag), and adds the deadliest stage / longest silence / verdict pattern / top wound sections in order as vertical space (`bottom - y`) allows.
- UI: `AutopsyModal.tsx`'s "🖼 Save as image" button calls `drawTombstoneCard` then `saveFile(png, tombstoneFileName(application.company))` (`lib/backup.ts`). `Dashboard.tsx`'s `YearPanel` (line 226) calls `drawYearCard`, shows the result, offers "🖼 Save image" as `graveyard-shift-{year}.png`, reports draw failures in a `role="alert"` element, and revokes the previous object URL in a cleanup effect (line 235) whenever `card` changes or the panel unmounts.
- Everything in `lib/shareCard.ts` draws only to an in-memory `<canvas>`; there is no `fetch`/`XMLHttpRequest` call anywhere in the module.

### Walk through time (Requirement 7)

- `addDays`, `daysBetween`, `endOfDay` (`lib/types.ts:776-791`) are the local-calendar arithmetic primitives, built on `parseLocalDate`/`getLocalDateString` per the project's date-handling rule.
- `graveyardAt(applications, date)` (`lib/types.ts:815`) is the core time-travel transform: applications applied for after `date` are omitted; a Grave that died after `date` (or never) is returned "alive" via the private `aliveOn` helper, which sets `status: "Active"`, `lastUpdated` back to the moment it was applied, and strips `dateOfDeath`/`stageOfDeath`/`resurrectionDate`; a still-open application whose `lastUpdated` is after `endOfDay(date)` is likewise shown silent since it was sent; autopsies are never touched.
- `GraveyardScene.tsx` computes `shown = pastDay ? graveyardAt(applications, pastDay) : applications`, and judges ghosts with `viewNow = pastDay ? endOfDay(pastDay) : now`. Its `current(app)` helper (line ~74) looks the application back up by id in the live `applications` array, so clicking something in the past always opens the real record.
- `TimeWalk` (`GraveyardScene.tsx:270`) renders the "⏳ Walk through time" button only when `daysBetween(first, today) >= 1`; starting it sets `pastDay` to the oldest `dateApplied` and `playing` to true; a `setInterval` (110 ms) advances `pastDay` by `max(1, ceil(span / 90))` days per tick, clamped to `today`, stopping `playing` on arrival; the range input's `aria-valuetext` is `formatLocalDate(pastDay)`.
- `MoonAndSky.tsx` renders a sepia overlay whose `opacity` is `past ? 1 : 0` (line ~133), transitioning over 700 ms.
- `GraveyardScene.tsx`'s lightning/wail/dawn counters (`strike`, `wail`, `dawn`, around line 82) are derived from `liveGraves`/`liveGhosts`/`liveOffers` — counts over the real `applications`, never over `shown` — compared against a `seen` snapshot kept in state, so replaying history triggers no sound or flash.

### Graveyard Wrapped (Requirement 8)

- `computeYearInTheGrave(applications, year, now?)` (`lib/types.ts:861`) computes, from the Graves whose `dateOfDeath` falls in `year`: `deaths`/`rejected`/`ghosted`/`examined`, `deadliestStage` (by `stageOfDeath ?? stage`, null when no deaths), `topWound` (most common `autopsy.fatalWound`, ties favouring the most recent death because the death list is already sorted newest-first), `longestSilence` (the `Active` application with the largest `daysSince(lastUpdated, now)` that is at least 1), and `epitaph` (the most recent death's epitaph, or null). `applied` counts by `dateApplied` in `year`; `risen` counts applications with a `parentGraveId` applied for in `year`; `offers` counts `Offer` applications whose `lastUpdated`, read as a local date, falls in `year`.
- `Dashboard.tsx`'s `YearPanel` renders nothing while both `applied` and `deaths` are 0, otherwise shows the counts and `STAGE_PHRASE[deadliestStage.stage]` (`lib/shareCard.ts:277`), and on request draws and offers the year card as described above.

### The coroner's voice (Requirement 9)

- `autopsyScript(subject, report)` (`lib/speech.ts:18`) returns one line for the introduction, `"Missing, presumed dead."` or `"Deceased."` by status, the cause, the wound, optional contributing-factors/lessons lines, each prevention-plan step numbered via the `ORDINAL` table, and a final epitaph line when non-blank. The private `sentence()` helper appends a full stop unless the text already ends in sentence punctuation.
- `verdictScript(verdict, cases)` (`lib/speech.ts:41`) returns the fixed sequence: case-count line, pattern, verdict, `"To break the pattern."`, then the three advice steps.
- `pickCoronerVoice(voices)` (`lib/speech.ts:59`) filters to English voices, then British English voices, and within each list prefers a name matching the `GRAVE_VOICES` regex table (George, Daniel, Arthur, Ryan, Thomas, Guy, David, James, or literally "male" — carefully excluding "female" via a word boundary), falling through British → English → `null`.
- `canSpeak()` (`lib/speech.ts:73`) checks for `window.speechSynthesis` and `SpeechSynthesisUtterance`. `speakLines(lines, onEnd)` (`lib/speech.ts:82`) calls `onEnd()` immediately and speaks nothing when `!canSpeak() || lines.length === 0`; otherwise it cancels any speech in progress, picks a voice, sets `rate = 0.86`, `pitch = 0.55` on each utterance, wires `onend`/`onerror` on the last utterance to a once-only `finish()`, and returns a stop function that cancels and also calls `finish()`.
- `AutopsyModal.tsx` and `Dashboard.tsx`'s `VerdictPanel` both gate their "🗣 Hear…" button on `canSpeak()` captured once via `useState(canSpeak)`, and both call `stopReading.current?.()` in an unmount effect.
- Nothing in `lib/speech.ts` makes a network call; it only touches `window.speechSynthesis`.

### Carved epitaphs (Requirement 10)

- `Tombstone.tsx` captures `epitaphAtFirst` via `useState(application.autopsy?.epitaph)` on mount; `carveEpitaph` is true only when the current epitaph exists and differs from that captured value, so a stone that *arrives already bearing* an epitaph shows it uncarved, while one that gains or changes it while standing gets `CarvedText` keyed on the new epitaph text.
- `CarvedText({ text, paused })` (`components/ui/CarvedText.tsx`) advances `carved` one character per 70 ms via `setTimeout`, calling `playChisel()` (`lib/sound.ts`) whenever the newly revealed index is a multiple of 3 and not a space; it renders a `sr-only` span with the full text plus an `aria-hidden` span showing the carved prefix (with the just-revealed letter wrapped in `text-grave-gold` with a glow), the chisel letter, and an `invisible` suffix so the element's width never changes; it does nothing further while `paused` or while `reducedMotion` (`lib/useReducedMotion.ts`) is true, in which case `done` is already true and the whole text renders at once.
- `useReducedMotion()` (`lib/useReducedMotion.ts`) wraps `useSyncExternalStore` over the `(prefers-reduced-motion: reduce)` media query, returning `true` for the server snapshot.

### Dawn for an offer (Requirement 11)

- `GraveyardScene.tsx` keeps `seen: { graves, ghosts, offers } | null` in state, computed from the **real** `applications` (not `shown`). On every render where the live counts differ from `seen`, it increments `dawn` only when `liveOffers > seen.offers && liveGraves === seen.graves` — an offer rising without a grave rising in the same update — and always updates `seen` afterward. The very first load (`seen === null`) just records the counts. A `useEffect` keyed on `dawn` calls `playDawn()` whenever it becomes greater than zero.
- `MoonAndSky.tsx` renders `{dawn > 0 && !reducedMotion && <Dawn key={dawn} />}` (line 106), so each increment replays the animation once; the whole `MoonAndSky` root is `aria-hidden="true"`. `Dawn()` (`MoonAndSky.tsx:214`) renders a warm gradient and rising sun through the `animate-dawn`/`animate-sunrise` CSS animations (`tailwind.config.ts`).

### Resurrection reminders (Requirement 12)

- `upcomingRisings(applications, today)` (`lib/calendar.ts:12`) filters Graves with a `resurrectionDate >= today` that are not in `risenGraveIds(applications)`, sorted by `resurrectionDate` ascending.
- `icsEscape(text)` (`lib/calendar.ts:26`) escapes `\`, `;`, `,`, and newlines per RFC 5545. `icsFold(line)` (`lib/calendar.ts:38`) walks the string character by character, tracking UTF-8 byte length, and starts a new `\r\n `-prefixed continuation before any character would push a line past 75 (74 after the leading space) bytes — never splitting a multi-byte character. `icsTimestamp(iso)` (`lib/calendar.ts:71`) strips `-`, `:` and fractional seconds to produce the compact UTC form.
- `buildResurrectionCalendar(graves, stamp)` (`lib/calendar.ts:76`) emits one `VEVENT` per grave: an all-day `DTSTART`/`DTEND` pair (`DTEND` is `addDays(resurrectionDate, 1)`), a UID of `grave-{id}-{YYYYMMDD}@graveyard-shift`, a `VALARM` with `TRIGGER:PT9H`, and — where the grave has a prevention plan — a numbered list of its steps in the description. Every line is passed through `icsFold`, and lines are joined with `\r\n`.
- `reminderFileName(company)` (`lib/calendar.ts:61`) reuses the same slugging rule as `tombstoneFileName`, prefixed `rise-again-` and suffixed `.ics`.
- `Dashboard.tsx`'s `RemindersPanel` (line 191) renders nothing when `upcomingRisings` is empty, otherwise offers a button saving all of them as `graveyard-shift-resurrections.ics`. `AutopsyModal.tsx`'s `ResurrectionPanel` offers a one-grave "📅 Remind me" button saving as `reminderFileName(company)` while the grave is not yet ready to resurrect.

### Rate limiting the shared server key (Requirement 13)

- `createRateLimiter({ limit, windowMs, maxKeys })` (`lib/rateLimit.ts:13`) returns an `allow(key, now?)` closure over a `Map<string, number[]>`; each call filters that key's timestamps to the current window, refuses (without recording) once there are already `limit` entries, otherwise records the call and evicts the least-recently-touched key once the map exceeds `maxKeys` (re-inserting on every call keeps a touched key at the end of Map iteration order, which is insertion order).
- `serverKeyLimiter` is `createRateLimiter({ limit: SERVER_KEY_LIMIT = 40, windowMs: 1 hour })`.
- `clientAddress(headers)` (`lib/rateLimit.ts:52`) reads the first hop of `x-forwarded-for`, else `x-real-ip`, else `"unknown"`.
- `limitServerKey(headers, body)` (`lib/apiHelpers.ts:60`) returns immediately when `userKeyFrom(body)` is non-empty, otherwise throws a 429 `CoronerError` when `serverKeyLimiter(clientAddress(headers))` refuses. All four AI routes (autopsy, follow-up, parse-rejection, verdict) call it immediately after `resolveAiTarget` succeeds (`api-routes.md`).

### Form and setting checks (Requirement 14)

- `deathDateProblem(dateApplied, dateOfDeath, today)` (`lib/types.ts:503`) returns a message when the death postdates `today`, a different message when it predates a non-empty `dateApplied`, and `null` when it falls in between (string comparison is valid because all three are `YYYY-MM-DD`).
- `parseGhostThreshold(text)` (`lib/types.ts:516`) accepts only 1–3 trimmed digits whose numeric value is 1–365.
- `ApplicationForm.tsx` calls `deathDateProblem` for both the rejection-date and death-date fields and shows the result as that field's error; `AutopsyModal.tsx` does the same for its reject-date picker.
- `Toolbar.tsx`'s ghost-threshold box keeps a local `draft` string, calls `onChange(next)` only when `parseGhostThreshold(draft)` is non-null and differs from the saved value, sets `aria-invalid={!valid}`, and resets `draft` to the saved value `onBlur`.

### Late AI answers and model thinking (Requirements 15–16)

- `isAutopsyOf(state, id)` (`app/page.tsx:61`) is a small guard — true only when `id != null` and `state` is an autopsy dialog for that same id — used by the autopsy fetch handler to decide whether to patch the open dialog's error or application in place; the application record itself is always saved to Dexie regardless of which dialog is open. The ghost/follow-up handler applies the analogous check inline (`prev.type === "ghost" && prev.app.id === app.id`) rather than through a named helper.
- `stripThinking(text)` (`lib/types.ts:573`) removes every `<think>…</think>` block (case-insensitive, across lines) and trims the result.
- `parseModelJson(text)` (`lib/types.ts:582`) strips thinking, then tries a ```` ```json ```` fence, then falls back to the outermost `{…}` substring; returns `null` if nothing parses.
- `app/api/follow-up/route.ts` applies `stripThinking` to a text answer before returning it, and throws a `CoronerError` if the result is empty.

### Sample data (Requirement 17)

- `lib/sampleData.ts` computes `daysAgo`/`monthsAgo` from `new Date()` at module load. "Spectre Systems" dies `daysAgo(190)` — deliberately not `monthsAgo(6)`, because six months is at most 184 days and could land a day short of the cooldown around certain month lengths (see the inline comment at `sampleData.ts:~160`). "Cryptex Ventures" dies `monthsAgo(8)`. Both have `cooldownMonths: 6`, making them ready to resurrect for the whole of December and January regardless of which day within that window `now` falls on.
- "Banshee Digital" is built with a `dateOfDeath` and no `autopsy` key, by inspection of its object literal (`sampleData.ts`, the "Ghosted (Active, old)" entry) — intentionally, so the unexamined-grave omen has something to point at in the demo.

## Data Models

v3 adds no new persisted shape to `lib/db.ts`; it reuses `Application` fields already present in `lib/types.ts` (`parentGraveId`, `preventionPlan`, `preventionPlanChecklist`) and `AppSettings.verdict: SavedVerdict`. Two value types are introduced purely for the verdict request/response, neither persisted beyond `settings.verdict`:

```ts
// lib/types.ts
export interface VerdictCase {
  company: string;
  role: string;
  stage: string;
  causeOfDeath: string;
  fatalWound: string;
  contributingFactors: string[];
}

export interface CoronerVerdict {
  pattern: string;
  verdict: string;
  advice: [string, string, string]; // enforced by validateVerdict's length check, not the type
}

export interface SavedVerdict extends CoronerVerdict {
  basedOn: number;
  at: string; // ISO datetime
}
```

`YearInTheGrave` (`lib/types.ts:834`) is a pure computed view, never stored. The iCalendar text produced by `buildResurrectionCalendar` and the PNG `Blob`s from `drawTombstoneCard`/`drawYearCard` are transient, generated on demand and handed straight to `saveFile`/an object URL.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Every property below documents behaviour that is **already covered** by a test in `__tests__/properties.test.ts`. The test name given is the exact `describe`/`it` under which it runs.

### Property 1: A grave can resurrect iff it is ready and unrisen

For any set of graves, each with an independent "ready" and "already risen" status, `canResurrect(grave, risenGraveIds(applications))` is true exactly for the graves that are both ready and not yet risen, and `computeDashboardStats` reports `readyToResurrect` and `risen` counts that agree with that same partition.

**Validates: Requirements 1.1, 1.2, 1.3**

Tested by: `describe("risen graves") > it("a grave can resurrect iff it is ready and no application has risen from it")`

### Property 2: Resurrection copies the plan and can happen only once

For any rejected or ghosted grave with an autopsy and any boolean checklist, `buildResurrectedApplication` carries the grave's `preventionPlan` into a new array (not the same reference as the autopsy's), and once that child application exists, `canResurrect` for the same grave becomes false.

**Validates: Requirements 3.1, 3.2, 3.3, 1.2**

Tested by: `describe("risen graves") > it("resurrecting carries the prevention plan, and the grave can't rise twice")`

### Property 3: A resurrected application always restarts at Applied

For any grave and any stage it died at, the application `buildResurrectedApplication` returns has `stage === "Applied"`.

**Validates: Requirements 3.1**

Tested by: `describe("risen graves") > it("a resurrected application starts again from Applied, wherever its grave died")`

### Property 4: Plan progress never exceeds the plan's own length

For any optional prevention plan and any boolean checklist, `planProgress` returns `null` when the plan and checklist are both absent or empty, and otherwise returns a `total` equal to the plan's length (falling back to the checklist's length) and a `done` count that only looks at ticks within the first `total` entries.

**Validates: Requirements 3.4, 3.5**

Tested by: `describe("risen graves") > it("plan progress counts ticks, never more than the plan has steps")`

### Property 5: Importing keeps a valid plan and drops a malformed one

For a risen application with a well-formed `preventionPlan` of strings, `importData` keeps it intact; for one whose `preventionPlan` entries are not strings, `importData` keeps the record but omits `preventionPlan`.

**Validates: Requirements 3.11**

Tested by: `describe("risen graves") > it("imports keep a risen application's plan")`

### Property 6: The verdict request sends only examined graves, newest first, capped

For any mix of statuses, examined/unexamined graves and death dates, `buildVerdictCases` includes exactly the Graves that have an `autopsy`, orders them by `dateOfDeath` descending, and never returns more than `MAX_VERDICT_CASES`.

**Validates: Requirements 4.1, 4.2**

Tested by: `describe("verdict cases") > it("sends only examined graves, newest death first, at most MAX_VERDICT_CASES")`

### Property 7: The server's sanitiser never throws and always caps

For any input at all, `sanitiseVerdictCases` returns an array no longer than `MAX_VERDICT_CASES` without throwing; for a structured array of oversized fields, every returned case has `company`/`role` capped at `MAX_SHORT_TEXT`, `causeOfDeath`/`fatalWound`/each contributing factor capped at `MAX_FINDING_TEXT`, at most 3 contributing factors, and at least one non-empty finding.

**Validates: Requirements 4.3, 4.4, 4.5, 4.6**

Tested by: `describe("verdict cases") > it("the server's copy is capped and never throws, whatever is sent")`

### Property 8: validateVerdict accepts exactly the required shape

`validateVerdict` accepts an object with a non-empty `pattern`, a non-empty `verdict` string, and exactly 3 non-empty `advice` strings, rejects any object missing or malforming one of those, and never throws for any input.

**Validates: Requirements 4.15**

Tested by: `describe("verdict cases") > it("validateVerdict accepts exactly a pattern, a verdict and three steps of advice")`

### Property 9: wrapText preserves words and respects maxLines

For any list of words and any wrap width, `wrapText` reassembles to the original word sequence when lines are rejoined, and every line fits the width unless it is a single word too wide to split. For any `maxLines`, the result has at most that many lines, and when the unwrapped text needed more, the last line ends in "…".

**Validates: Requirements 6.1, 6.2**

Tested by: `describe("wrapText") > it("keeps every word in order, and each line fits unless it is one long word")`, `it("stops at maxLines and marks the cut with an ellipsis")`

### Property 10: tombstoneFileName is always a safe PNG name

For any company string, `tombstoneFileName` returns a string matching `tombstone-[a-z0-9-]{1,40}.png`.

**Validates: Requirements 6.4**

Tested by: `describe("tombstoneFileName") > it("is always a safe PNG file name")`

### Property 11: Calendar arithmetic round-trips across daylight saving

For any `YYYY-MM-DD` date and any (possibly negative) day offset, `daysBetween(date, addDays(date, n)) === n`, and `addDays(addDays(date, n), -n) === date`, independent of daylight-saving transitions in between. `endOfDay(date)` is the last millisecond that still reads back as `date`, and one millisecond later reads back as the next day.

**Validates: Requirements 7.1, 7.2, 7.3**

Tested by: `describe("calendar arithmetic") > it("addDays and daysBetween undo each other, across daylight saving")`, `it("endOfDay is the last millisecond of that local day")`

### Property 12: graveyardAt shows only what existed by that day

For any set of application "lives" (applied date, last-updated offset, optional death offset, status, stage) and any day, `graveyardAt` returns exactly the applications applied for on or before that day; every Grave it returns has a `dateOfDeath` on or before that day; every non-Grave it returns carries no `dateOfDeath`/`resurrectionDate` and a `lastUpdated` no later than the end of that day. A grave that in fact died after the chosen day is shown alive on that day; `graveyardAt` applied to the most recent relevant date reproduces the live data exactly; and the omens computed from any past day are internally consistent (`waiting + ghosts` equals the Active count shown that day).

**Validates: Requirements 7.4, 7.5, 7.6, 7.7**

Tested by: `describe("graveyardAt") > it("shows only what existed that day, and nothing from its future")`, `it("a grave that died later was alive then, and dies on its own date")`, `it("tonight's graveyard is the graveyard itself")`, `it("the omens can be read for any day of the walk")`

### Property 13: The year in review agrees with its own inputs

For any set of applications and any year, `computeYearInTheGrave`'s `deaths` equals `rejected + ghosted`; `examined` never exceeds `deaths`; `risen` never exceeds `applied`; `deadliestStage` is null iff `deaths` is 0, and otherwise no single stage's death count exceeds it; `topWound` is null iff `examined` is 0, and otherwise its count is the true maximum; `longestSilence.days` is the true maximum of `daysSince(lastUpdated)` among Active applications (at least 1), or absent when none qualify. An empty application list yields an all-zero, all-null summary for any year.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.9**

Tested by: `describe("computeYearInTheGrave") > it("its numbers agree with each other and with the applications")`, `it("an empty year is all zeros, with nothing to boast of")`, `it("the demo's longest silence is the red-eyed ghost")`

### Property 14: The coroner reads every finding as a finished sentence

For any autopsy report and either terminal status, `autopsyScript`'s first line names the role and company, its second line is the status-appropriate phrase, every subsequent line ends in sentence punctuation, the cause and wound appear in the script, each prevention-plan step appears prefixed by its ordinal, and the epitaph (when present) is the last line.

**Validates: Requirements 9.1, 9.2, 9.3, 9.5**

Tested by: `describe("what the coroner reads aloud") > it("reads every finding in order, each as a finished sentence")`

### Property 15: pickCoronerVoice always finds an English voice when one exists

For any list of voices with varying languages, `pickCoronerVoice` returns `null` only when none of them is an English-language voice, and otherwise returns one of the English-language voices.

**Validates: Requirements 9.6**

Tested by: `describe("pickCoronerVoice") > it("always picks an English voice when there is one")`

### Property 16: speakLines never throws and is silent with nothing to say

Calling `speakLines` where the browser cannot speak, or with an empty line list, calls `onEnd` immediately and speaks nothing.

**Validates: Requirements 9.8**

Tested by: `describe("pickCoronerVoice") > it("is silent, without throwing, where the browser can't speak")`

### Property 17: upcomingRisings lists only unrisen, not-yet-passed graves, soonest first

For any mix of statuses, resurrection dates and risen/unrisen graves, `upcomingRisings` returns exactly the Graves whose `resurrectionDate` is on or after `today` and that have not risen, ordered by `resurrectionDate` ascending.

**Validates: Requirements 12.1**

Tested by: `describe("resurrection reminders") > it("lists every grave still to rise from today on, soonest first, and no others")`

### Property 18: The resurrection calendar is well-formed iCalendar

For any set of upcoming graves, `buildResurrectionCalendar`'s output begins with `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n`, ends with `END:VCALENDAR\r\n`, contains no bare line feed, has every physical line at most 75 UTF-8 bytes, contains exactly one `VEVENT` per grave with a unique `UID`, and each event's `DTSTART` matches that grave's `resurrectionDate`.

**Validates: Requirements 12.5, 12.6, 12.8**

Tested by: `describe("resurrection reminders") > it("is a well-formed calendar: CRLF lines of at most 75 bytes, one dated event per grave")`

### Property 19: ICS folding preserves every character and unfolds losslessly

For any text (including multi-byte characters), folding `icsEscape`'d text with `icsFold` never splits a character across a continuation, never exceeds 75 UTF-8 bytes per physical line, and unfolding plus unescaping it recovers the original text.

**Validates: Requirements 12.2, 12.3**

Tested by: `describe("resurrection reminders") > it("folding keeps every character whole and unfolds to the original")`

### Property 20: reminderFileName is always a safe ICS name

For any company string, `reminderFileName` returns a string matching `rise-again-[a-z0-9-]{1,40}.ics`.

**Validates: Requirements 12.9**

Tested by: `describe("resurrection reminders") > it("names a grave's reminder file safely")`

### Property 21: The rate limiter never exceeds its limit per window, and recovers

For any limit and any sequence of call times within a window, the number of calls the limiter allows for one key never exceeds that limit; once the window has fully elapsed, the key is allowed again.

**Validates: Requirements 13.1, 13.2**

Tested by: `describe("createRateLimiter") > it("never allows more than the limit within one window, then allows again")`

### Property 22: A death date is accepted iff it falls between application and today

For any three `YYYY-MM-DD` dates, `deathDateProblem(applied, died, today)` is `null` exactly when `died` is on or after `applied` and on or before `today`.

**Validates: Requirements 14.1, 14.2, 14.3**

Tested by: `describe("deathDateProblem") > it("accepts a death iff it falls between the application and today")`

### Property 23: parseGhostThreshold accepts exactly 1 to 365

For any integer from 1 to 365, `parseGhostThreshold(String(n)) === n`.

**Validates: Requirements 14.6**

Tested by: `describe("parseGhostThreshold") > it("accepts every whole number of days from 1 to 365")`

### Property 24: stripThinking removes every thinking block regardless of surrounding text

For any sequence of `<think>...</think>` blocks (any case) followed by a reply containing no angle brackets, `stripThinking` returns the trimmed reply alone.

**Validates: Requirements 16.1**

Tested by: `describe("stripThinking") > it("removes every thinking block and keeps the reply")`

### Property 25: parseModelJson recovers the JSON object regardless of thinking or wrapping

For any JSON-serialisable value embedded between a `<think>` block and arbitrary bracket-free surrounding words, `parseModelJson` recovers exactly that value.

**Validates: Requirements 16.2, 16.3**

Tested by: `describe("parseModelJson — replies from reasoning models") > it("ignores <think> blocks and words around the JSON object")`

### Property 26: The demo graves stay ready to resurrect across the judging window

For every day from 1 December 2026 to 31 January 2027, both "Cryptex Ventures" and "Spectre Systems" in `SAMPLE_APPLICATIONS` satisfy `isReadyToResurrect`.

**Validates: Requirements 17.2**

Tested by: `describe("the demo graves on every day of judging") > it("Cryptex and Spectre are ready to rise from 1 December to 31 January")`

### Requirements with no existing automated test

The acceptance criteria below describe real, inspectable behaviour but are not exercised by any test in `__tests__/properties.test.ts` today. Each is verified by reading the named code instead of by a test run.

| Requirement | What to verify by reading | Where |
|---|---|---|
| 1.4–1.7 | `handleResurrect` re-checks the live `parentGraveId` count before inserting and plays the sound only then; `ResurrectionPanel` renders the risen branch's copy and "Visit the living →" | `app/page.tsx` (`handleResurrect`), `components/modals/AutopsyModal.tsx` (`ResurrectionPanel`) |
| 2.1–2.3, 2.5 | `GraveyardScene` passes `risen={risen.has(app.id)}` to each `Tombstone`; `Tombstone` swaps in `OpenGrave()` and omits `RisingMist`/`RisingHand`/the "✦ Rise ✦" label/glow when `risen` | `components/graveyard/GraveyardScene.tsx`, `components/graveyard/Tombstone.tsx` |
| 2.4 | `tombstoneAriaLabel`'s `risen` branch appends the exact phrase | `components/graveyard/Tombstone.tsx:17` |
| 3.6–3.10 | `PlanChecklist`'s rendering of steps, the "{done} of {total} done" text, the `onSavePlanChecklist` wiring, the parent-grave fallback and "Visit the old grave" link; `GraveyardScene`'s "☽ Risen · done/total" row text | `components/modals/AutopsyModal.tsx` (`PlanChecklist`), `components/graveyard/GraveyardScene.tsx` |
| 4.7–4.14, 4.16 | The route's exact call order (`resolveAiTarget` → `limitServerKey` → cases → `callAi` → `validateVerdict` → `coronerErrorResponse`), the 400 minimum-cases message, the response shape, and the static `VERDICT_SCHEMA` object | `app/api/verdict/route.ts`, `lib/autopsy.ts` |
| 5.1–5.9 | `VerdictPanel`'s gating, loading state, display of a `SavedVerdict`, staleness relabelling, and speech button wiring; `handleRequestVerdict`'s save/throw behaviour | `components/dashboard/Dashboard.tsx` (`VerdictPanel`), `app/page.tsx` (`handleRequestVerdict`) |
| 6.5–6.12 | `drawTombstoneCard`/`drawYearCard`'s canvas output (no 2D-context-capable test harness exercises these), the "Save as image" wiring, and the absence of any `fetch`/upload call in the module | `lib/shareCard.ts` |
| 7.8–7.15 | `GraveyardScene`'s `current()` re-lookup on click; `TimeWalk`'s button visibility/controls; the sepia-opacity binding; the `seen`-vs-`live` counters that keep the walk silent | `components/graveyard/GraveyardScene.tsx`, `components/graveyard/MoonAndSky.tsx` |
| 8.10–8.14 | `YearPanel`'s empty-state suppression, card generation/button text, `role="alert"` error display, and object-URL revocation effect | `components/dashboard/Dashboard.tsx` (`YearPanel`) |
| 9.4, 9.7, 9.9–9.11 | `verdictScript`'s exact fixed lines (covered by one concrete example in the test file, but not as a randomized property); `speakLines`'s cancel/speak/once-only `onEnd` behaviour under a real `speechSynthesis`; the `canSpeak`-gated buttons; the stop-on-unmount effects; the absence of any network call in `lib/speech.ts` | `lib/speech.ts`, `components/modals/AutopsyModal.tsx`, `components/dashboard/Dashboard.tsx` |
| 10.1–10.9 | `Tombstone`'s `epitaphAtFirst` diffing; `CarvedText`'s 70 ms reveal timer, every-third-letter chisel sound, `paused`/reduced-motion short-circuits, and the `sr-only`/`invisible` layout; `useReducedMotion`'s media-query subscription and server snapshot | `components/graveyard/Tombstone.tsx`, `components/ui/CarvedText.tsx`, `lib/useReducedMotion.ts` |
| 11.1–11.8 | `GraveyardScene`'s dawn-counter increment rule (offer risen, graves unchanged) and first-load suppression; `playDawn`'s trigger; `MoonAndSky`'s keyed `Dawn` render and reduced-motion gate; the root `aria-hidden` | `components/graveyard/GraveyardScene.tsx`, `components/graveyard/MoonAndSky.tsx` |
| 12.10–12.12 | `RemindersPanel`'s empty-state suppression and save button; `ResurrectionPanel`'s "📅 Remind me" button and its `reminderFileName` use | `components/dashboard/Dashboard.tsx` (`RemindersPanel`), `components/modals/AutopsyModal.tsx` (`ResurrectionPanel`) |
| 13.3–13.8 | The LRU eviction path in `createRateLimiter` (covered by one concrete example, not a randomized property); the fixed `SERVER_KEY_LIMIT = 40`; `limitServerKey`'s skip-with-user-key and 429-throw branches; the route calling it after target resolution | `lib/rateLimit.ts`, `lib/apiHelpers.ts`, `app/api/verdict/route.ts` |
| 14.4–14.5, 14.7–14.8 | `ApplicationForm`'s and `AutopsyModal`'s display of `deathDateProblem`'s result as a field error; `Toolbar`'s draft/`aria-invalid`/reset-on-blur handling around `parseGhostThreshold` | `components/forms/ApplicationForm.tsx`, `components/modals/AutopsyModal.tsx`, `components/ui/Toolbar.tsx` |
| 15.1–15.4 | `isAutopsyOf`'s guard logic and its use (and the ghost dialog's inline equivalent) in reconciling a late AI answer with whichever dialog is open now, while always saving the record to Dexie | `app/page.tsx` |
| 16.4–16.5 | `/api/follow-up`'s application of `stripThinking` to a text answer and its throw when the stripped draft is empty | `app/api/follow-up/route.ts` |
| 17.1, 17.3–17.5 | The `daysAgo`/`monthsAgo`-based construction of each sample grave's dates (and the `daysAgo(190)` vs `monthsAgo(6)` reasoning in the inline comment); that every company name is fictional; that no sample application's `dateOfDeath` precedes its `dateApplied`; that "Banshee Digital" has no `autopsy` key | `lib/sampleData.ts` |
| 18.1–18.9 | That the Test_Suite in fact contains the groups/tests this document cites for each of Requirements 1–17 | `__tests__/properties.test.ts` (cross-checked against this document's "Tested by" lines) |
| 18.10 | That `npm run test` passes when invoked with `TZ=America/New_York` set, as well as the developer's own zone | Run verification, not a static read |

## Error Handling

v3 follows the conventions already established for the rest of the app, with no new error-handling pattern introduced:

- **`app/api/verdict/route.ts`** follows `api-routes.md` exactly: a missing AI target short-circuits to `missingKeyResponse()`; `limitServerKey` throws a 429 `CoronerError` in the coroner's voice; too few cases throws a 400 `CoronerError` naming how many are needed; a `validateVerdict` failure throws a plain `CoronerError` (default 500); every path funnels through `coronerErrorResponse(err, "Verdict")`, which logs only the error's name/status, never the request body or a key.
- **`sanitiseVerdictCases`, `validateVerdict`, `parseModelJson`, `stripThinking`** are all designed to never throw regardless of input shape — each is exercised with `fc.anything()` in the test suite specifically to confirm this. This lets the route treat "malformed input" as "produces an empty/false/null result" rather than as an exception to catch.
- **`drawTombstoneCard`/`drawYearCard`** throw a plain `Error` when `canvas.getContext("2d")` is unavailable; `AutopsyModal` and `YearPanel` both catch that in a local `try`/`catch` and display the message in a `role="alert"` element rather than letting it propagate.
- **`speakLines`** has no failure mode that surfaces to the user: an utterance's `onerror` routes to the same once-only `finish()` as a normal `onend`, so a speech failure simply ends the "reading" state rather than showing an error.
- **Late AI answers** (`isAutopsyOf`, the ghost-dialog equivalent) are not errors but a race-avoidance pattern: the fetch handlers in `app/page.tsx` always persist the result to Dexie, and separately — guarded by an identity check against whatever dialog is open *now* — decide whether to also patch the currently-open dialog's local state.
- **Resurrection** (`handleResurrect`) treats "already risen" not as an error but as a silent no-op: the re-check against the live table means a duplicate click simply closes the modal without a second insert or a second sound.

## Testing Strategy

**This is existing, already-passing test code.** The strategy below describes what `__tests__/properties.test.ts` already does for v3, not new work.

- **Property-based tests** (fast-check, minimum effectively randomized per `fc.assert`) cover every pure function with a meaningful "for all inputs" statement: the risen-grave primitives, the verdict-case builder and sanitiser, `wrapText`, the calendar-walk functions, `computeYearInTheGrave`, the speech scripts and voice picker, the resurrection-calendar builder and its ICS primitives, the rate limiter, and the form-validation helpers (`deathDateProblem`, `parseGhostThreshold`). Several (`sanitiseVerdictCases`, `validateVerdict`, `parseModelJson`, `stripThinking`) are additionally tested with `fc.anything()` specifically to confirm they never throw on arbitrary input.
- **Example-based unit tests** cover fixed scenarios that don't vary meaningfully with randomized input: the exact `verdictScript` line sequence, `pickCoronerVoice`'s concrete preference-order cases, the rate limiter's LRU-eviction example, `clientAddress`'s header-parsing cases, and the "no automated speech API" no-op path for `speakLines`.
- **A time-travelling integration-style test** (`vi.useFakeTimers`) walks 62 simulated days (1 December 2026 through 31 January 2027) and re-imports `lib/sampleData.ts` fresh each day to confirm the demo graves stay ready to resurrect throughout the judging window — this is the test that must pass under both the developer's time zone and `TZ=America/New_York`, per `tech.md`.
- **What is deliberately not property-tested**: canvas drawing (`lib/shareCard.ts`'s `drawTombstoneCard`/`drawYearCard`), component rendering and timers (`CarvedText`, `TimeWalk`, `Dawn`, the various panels), and page-level async orchestration (`handleResurrect`, `handleRequestVerdict`, the late-answer reconciliation in `app/page.tsx`). These are UI/integration concerns better suited to component or end-to-end tests, which this test file does not attempt; the "Requirements with no existing automated test" table above is the explicit record of that gap, with a named file to read in place of a test to run.
- Running the full suite: `npm run test` (or `npm run test:watch`); to check the timezone-sensitive date code, additionally run with `TZ=America/New_York npm run test` per `tech.md`.
