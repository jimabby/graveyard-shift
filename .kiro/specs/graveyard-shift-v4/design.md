# Design Document: Graveyard Shift v4

## Overview

v4 fixes four defects found in a review, makes the live demo explain itself, and adds two features that put the coroner's past advice to work for living applications. The architecture is unchanged:

- Pure rules go in `lib/types.ts` (or a small pure module such as `lib/tour.ts`) and get property-based tests.
- Database access goes through helpers in `lib/db.ts`.
- State and handlers live in `app/page.tsx` and are passed down as props.
- No new API route and no new AI call. The premonition reuses autopsies already stored.

### Why these changes (review findings)

| Finding | Where | Effect today | Fix |
|---|---|---|---|
| Import strips ids but keeps `parentGraveId` | `sanitiseImportedApplication`, `Toolbar.importData` | After a restore, a risen application points at whatever record now holds its old id: an unrelated grave shows an open pit, and the real grave can rise a second time | Requirement 1 |
| Demo has no marker | `Toolbar.loadSampleData` | Loading twice duplicates 8 records; removing them means deleting each by hand; the backup nudge relies on a `lastBackupMaxId` workaround | Requirement 2 |
| Wrapped uses the calendar year | `YearPanel` | All through January (inside judging) the card summarises a near-empty new year | Requirement 3 |
| Offer and stage changes only via ✏ Edit | `AutopsyModal` | The dawn, a showcase effect, is hard to trigger; stages go stale | Requirement 4 |
| Empty state has no demo button | `EmptyGraveyard` | A judge's first screen is empty; the demo is a small toolbar icon (icon-only below 1280 px) | Requirement 6 |
| No Open Graph / Twitter metadata | `app/layout.tsx` | Shared links (Devpost, social posts) show no preview | Requirement 7 |
| Features are hard to discover | — | Omens, resurrection, verdict and time walk are found only by exploring | Requirement 8 |
| Comments mention "Hiro" | `lib/aiProvider.ts` | Judges reading the code meet an unexplained name | Requirement 9 |

---

## Data Model

```ts
// lib/types.ts
export interface Application {
  // ...existing fields...
  demo?: boolean; // part of the demo graveyard: replaced by a new demo, removed by "Clear the demo", never counted for backups
}

export interface AppSettings {
  // ...existing fields...
  tourSeen?: boolean; // the coroner's tour has been shown (or ended) once
}
```

No Dexie index is needed (`demo` is filtered in memory, like `parentGraveId`), so **the Dexie schema version does not change**.

---

## lib/types.ts

### Import with links (Requirement 1)

```ts
export interface ImportWithLinks {
  applications: Application[];          // exactly what importData returns
  sourceIds: (number | undefined)[];    // sourceIds[i] = id of applications[i] in the file
}

export function importDataWithLinks(payload: unknown): ImportWithLinks {
  // same payload check and same error message as importData today
  // for each raw record: const app = sanitiseImportedApplication(raw);
  //   if (app) { applications.push(app); sourceIds.push(typeof raw.id === "number" ? raw.id : undefined); }
}

export function importData(payload: unknown): Application[] {
  return importDataWithLinks(payload).applications;
}

/**
 * New parentGraveId for each imported application that had one. Links to a
 * record in the same file follow it to its new id; links to anything else are
 * dropped (the application keeps its copied preventionPlan).
 */
export function relinkParents(
  applications: Application[],
  sourceIds: (number | undefined)[],
  newIds: number[]
): { id: number; parentGraveId: number | undefined }[] {
  const newIdOf = new Map<number, number>();
  sourceIds.forEach((s, i) => { if (s !== undefined && !newIdOf.has(s)) newIdOf.set(s, newIds[i]); });
  return applications.flatMap((a, i) =>
    a.parentGraveId === undefined ? [] : [{ id: newIds[i], parentGraveId: newIdOf.get(a.parentGraveId) }]
  );
}
```

If a file holds duplicate source ids (a hand-edited file), the first record with that id wins. That makes the result deterministic.

`sanitiseImportedApplication` gains one line: `if (r.demo === true) app.demo = true;`

### Demo and backups (Requirement 2)

```ts
export function unbackedCount(applications: Application[], lastBackupMaxId: number | undefined): number {
  const covered = lastBackupMaxId ?? 0;
  return applications.filter((a) => !a.demo && (a.id ?? 0) > covered).length;
}
```

In `buildResurrectedApplication`, after the plan copy: `if (grave.demo) risen.demo = true;`

### Wrapped year (Requirement 3)

```ts
/** Years with something to wrap, newest first: an application sent, a death, or an offer */
export function wrappedYears(applications: Application[]): number[] {
  const years = new Set<number>();
  for (const a of applications) {
    years.add(Number(a.dateApplied.slice(0, 4)));
    if (isGrave(a.status) && a.dateOfDeath) years.add(Number(a.dateOfDeath.slice(0, 4)));
    if (a.status === "Offer") years.add(new Date(a.lastUpdated).getFullYear());
  }
  return [...years].filter((y) => Number.isInteger(y)).sort((a, b) => b - a);
}

export function defaultWrappedYear(applications: Application[], today: string): number {
  const current = Number(today.slice(0, 4));
  const january = today.slice(5, 7) === "01";
  const years = wrappedYears(applications);
  if (january && years.includes(current - 1)) return current - 1;
  if (years.includes(current)) return current;
  return years[0] ?? current;
}
```

These are the same three dates `computeYearInTheGrave` counts (`applied`, `deaths`, `offers`, where offers use the local year of `lastUpdated`). So every year in `wrappedYears` has `applied + deaths + offers > 0`.

### One-click progress (Requirement 4)

```ts
export const STAGE_ORDER: ApplicationStage[] = ["Applied", "Recruiter screen", "Technical interview", "Final round"];

export function nextStage(stage: ApplicationStage): ApplicationStage | null {
  const i = STAGE_ORDER.indexOf(stage);
  return i >= 0 && i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null;
}

export function buildAdvanceStagePatch(app: Application): Partial<Application> {
  const next = nextStage(app.stage);
  if (app.status !== "Active" || next === null) return {};
  return { stage: next, lastUpdated: new Date().toISOString() };
}

export function buildOfferPatch(app: Application): Partial<Application> {
  if (app.status !== "Active" || !isValidTransition(app.status, "Offer")) return {};
  return { status: "Offer", lastUpdated: new Date().toISOString() };
}
```

Resetting `lastUpdated` on a stage change is deliberate: news from the company means the application is no longer silent, so it cannot be a ghost.

### Premonition (Requirement 5)

```ts
export interface Premonition {
  stage: ApplicationStage;
  deaths: number;     // graves that died at this stage
  examined: number;   // of those, how many have an autopsy
  warnings: string[]; // up to `max` prevention steps from those autopsies
}

export function premonitionFor(app: Application, applications: Application[], max = 3): Premonition | null {
  if (app.status !== "Active") return null;
  const fallen = applications
    .filter((g) => isGrave(g.status) && (g.stageOfDeath ?? g.stage) === app.stage)
    .sort((a, b) => (b.dateOfDeath ?? "").localeCompare(a.dateOfDeath ?? ""));
  if (fallen.length === 0) return null;

  const norm = (s: string) => s.trim().toLowerCase();
  const seen = new Set((app.preventionPlan ?? []).map(norm));
  const warnings: string[] = [];
  for (const g of fallen) {
    for (const step of g.autopsy?.preventionPlan ?? []) {
      if (warnings.length >= max) break;
      const key = norm(step);
      if (key && !seen.has(key)) { seen.add(key); warnings.push(step.trim()); }
    }
  }
  return { stage: app.stage, deaths: fallen.length, examined: fallen.filter((g) => g.autopsy).length, warnings };
}
```

---

## lib/sampleData.ts (Requirement 2.5, 2.6)

`SAMPLE_APPLICATIONS` stays exactly as it is, because two existing tests read it. Add:

```ts
export const SAMPLE_RISEN_GRAVE: Omit<Application, "id"> = {
  company: "Catacomb Cloudworks",
  role: "Site Reliability Engineer",
  dateApplied: daysAgo(280),
  stage: "Technical interview",
  status: "Rejected",
  notes: "Live debugging round on a broken service. Found the bug, ran out of time explaining the fix.",
  rejectionEmail: "",
  dateOfDeath: daysAgo(250),
  stageOfDeath: "Technical interview",
  autopsy: sampleAutopsy(/* cause, wound, factors, lessons, three concrete steps, an epitaph ≤ 60 chars */),
  cooldownMonths: 6,
  resurrectionDate: computeResurrectionDate(daysAgo(250), 6),
  lastUpdated: daysAgo(250),
};

export function sampleRisenChild(graveId: number): Omit<Application, "id"> {
  const plan = [...SAMPLE_RISEN_GRAVE.autopsy!.preventionPlan];
  return {
    company: SAMPLE_RISEN_GRAVE.company,
    role: SAMPLE_RISEN_GRAVE.role,
    dateApplied: daysAgo(20),
    stage: "Recruiter screen",
    status: "Active",
    notes: "Reapplied after working through the coroner's plan.",
    rejectionEmail: "",
    cooldownMonths: 6,
    lastUpdated: daysAgo(6),
    parentGraveId: graveId,
    preventionPlan: plan,
    preventionPlanChecklist: plan.map((_, i) => i < 2),
  };
}
```

Write the autopsy in the coroner's voice (`coroner-voice.md`): kind first, no real company names, three concrete steps. The company name must stay fictional.

Notes for the demo as a whole:
- The risen child is at "Recruiter screen", where Phantom Analytics (examined) and Banshee Digital (not examined) died, so it shows a Crystal_Ball. Nightshade Labs ("Applied", where Cryptex died) shows one too. The tour's `premonition` step therefore always has an anchor in the demo.
- `lastUpdated` uses `YYYY-MM-DD` like the other sample records; that is accepted by `daysSince`.

## lib/db.ts (Requirement 2)

```ts
/** Replaces the demo graveyard with a fresh one; the user's own records are untouched. Returns how many demo records were added. */
export async function loadDemoGraveyard(): Promise<number> {
  return db.transaction("rw", db.applications, async () => {
    const oldDemo = await db.applications.filter((a) => a.demo === true).primaryKeys();
    await db.applications.bulkDelete(oldDemo);
    const records = [...SAMPLE_APPLICATIONS, SAMPLE_RISEN_GRAVE].map((a) => ({ ...a, demo: true }));
    const ids = await db.applications.bulkAdd(records as Application[], { allKeys: true });
    const graveId = ids[ids.length - 1] as number;
    await db.applications.add({ ...sampleRisenChild(graveId), demo: true } as Application);
    return records.length + 1;
  });
}

/** Removes every demo record; returns how many */
export async function clearDemoGraveyard(): Promise<number> {
  const keys = await db.applications.filter((a) => a.demo === true).primaryKeys();
  await db.applications.bulkDelete(keys);
  return keys.length;
}

/** How many demo records the next load will add (for the confirmation text) */
export const DEMO_SIZE = SAMPLE_APPLICATIONS.length + 2;
```

Import `SAMPLE_APPLICATIONS`, `SAMPLE_RISEN_GRAVE` and `sampleRisenChild` from `./sampleData`. Put the new imports at the top of the file with the existing ones.

## lib/tour.ts (Requirement 8)

```ts
export interface TourStep { anchor: string; title: string; text: string }

export const TOUR_STEPS: TourStep[] = [
  { anchor: "title", title: "Good evening", text: "I am Dr. Cornelius Grimsby, coroner of this graveyard. Every rejected application is buried here, and every one has something to teach. Allow me to show you around." },
  { anchor: "departed", title: "The departed", text: "Each stone marks a dead application. Its shape tells how far it got: a plain stone for Applied, a cross for the recruiter screen, an obelisk for the technical interview, a monument for the final round." },
  { anchor: "unexamined", title: "Awaiting examination", text: "Eyes watch from the dark while a grave waits for me. Open it and request an autopsy: I name the cause of death, and three concrete steps to avoid it next time." },
  { anchor: "ready", title: "A hand from the earth", text: "When the cooldown ends, a hand claws out of the grave. Resurrect it to apply again, carrying my prevention plan as a checklist." },
  { anchor: "ghosts", title: "The wandering", text: "Applications silent too long wander as ghosts. I can draft a polite follow-up for the recruiter, with nothing spooky in it." },
  { anchor: "premonition", title: "A premonition", text: "A crystal ball means you have died at this stage before. Open it, and I will remind you what the autopsies of those who fell there taught us." },
  { anchor: "timewalk", title: "Walk through time", text: "Press this to watch your whole job hunt replay, night by night: graves appear, ghosts gather, the moon reddens in the bad months." },
  { anchor: "dashboard", title: "My ledger", text: "In my dashboard I read every autopsy together and name the pattern that keeps killing your applications. Your year in the grave becomes a card to share. Good hunting." },
];

export function nextAvailableStep(
  steps: TourStep[],
  from: number,
  direction: 1 | -1,
  isPresent: (anchor: string) => boolean
): number | null {
  for (let i = from + direction; i >= 0 && i < steps.length; i += direction) {
    if (isPresent(steps[i].anchor)) return i;
  }
  return null;
}
```

The tour starts with `nextAvailableStep(TOUR_STEPS, -1, 1, isPresent)`.

---

## Components

### app/page.tsx

- New state: `const [tourOpen, setTourOpen] = useState(false);` plus a `tourOpenerRef` (same pattern as `lastFocusRef`).
- `handleLoadDemo()`: counts demo and non-demo records, asks the right confirmation (Requirement 2.11, 2.12; no question when the database is empty), calls `loadDemoGraveyard()`, then if `!settings.tourSeen` closes the dashboard and calls `startTour()`.
- `handleClearDemo()`: `await clearDemoGraveyard()`.
- `startTour()`: records `document.activeElement` as the opener, `setDashboardOpen(false)`, `setTourOpen(true)`.
- `endTour()`: `setTourOpen(false)`, `handleUpdateSettings({ tourSeen: true })`, then focus the opener on the next animation frame if `isConnected`.
- `handleAdvanceStage(app)`: applies `buildAdvanceStagePatch`; returns at once on `{}`; `playHeartbeat()`; re-reads the record and replaces the dialog's app only if `isAutopsyOf(prev, app.id)`.
- `handleMarkOffer(app)`: applies `buildOfferPatch`; returns at once on `{}`; `closeModal()`.
- Import: the "⬆ Import" logic stays in Toolbar but uses `importDataWithLinks`, `bulkAdd(..., { allKeys: true })` and `relinkParents` inside `db.transaction("rw", db.applications, ...)`. `lastId` for backup bookkeeping becomes `Math.max(...newIds)`.
- Passes `onLoadDemo`, `onClearDemo`, `onStartTour` to `GraveyardScene`, and `onLoadDemo` to `Toolbar` (which loses its own `loadSampleData` and `SAMPLE_APPLICATIONS` import).
- Passes `premonition={premonitionFor(modal.app, applications ?? [])}`, `onAdvanceStage` and `onMarkOffer` to `AutopsyModal`.
- Renders `{tourOpen && <CoronerTour steps={TOUR_STEPS} onEnd={endTour} />}` after the dialogs. It never opens while a dialog is open: `startTour` is a no-op unless `modal.type === "none"`.

### components/graveyard/GraveyardScene.tsx

- New props: `onLoadDemo`, `onClearDemo`, `onStartTour`.
- `data-tour="title"` on the `<h1>`; `data-tour="departed"` on the Tombstones `<section>`; `data-tour="ghosts"` on the ghosts `<section>`.
- Passes `tourAnchor="unexamined"` to the first grave with no autopsy, and `tourAnchor="ready"` to the first grave where `canResurrect(app, risen)` holds on `viewToday`. If one grave qualifies for both, it takes `ready`, and `unexamined` goes to the next grave without an autopsy, if any.
- `TimeWalk`'s start button gets `data-tour="timewalk"`.
- `ActiveRow` gets `premonition?: Premonition | null` and `tourAnchor?: string`. It shows `<span aria-hidden="true" className="text-grave-ghost">🔮</span>` before the stage pill, and appends the Requirement 5.6 text to its `aria-label`. The first row with a premonition gets `tourAnchor="premonition"`.
- `DemoBanner` (new local component): shown when `applications?.some((a) => a.demo) && !pastDay`. Its style matches `BackupReminder`, with `role="status"`, `text-grave-gold` and bordered buttons with `focus-visible:ring-2 focus-visible:ring-grave-glow`.
- `EmptyGraveyard` gets `onLoadDemo`; its new first button uses the existing primary style (purple fill), and "+ Add First Application" takes the secondary style.
- `OmensKey` gains the crystal-ball row. A "☽ Take the coroner's tour" button goes just above the `<details>` element, outside it.

### components/graveyard/Tombstone.tsx

- New optional prop `tourAnchor?: string`, rendered as `data-tour={tourAnchor}` on the button.

### components/ui/Toolbar.tsx

- `onLoadDemo` prop replaces `loadSampleData`. The Dashboard `ToolbarButton` gets `data-tour="dashboard"`: add a `tourAnchor?: string` prop to `ToolbarButton`.
- `importData` uses the linked import (above).

### components/modals/AutopsyModal.tsx

New optional props: `premonition?: Premonition | null`, `onAdvanceStage?: () => void`, `onMarkOffer?: () => void`.

- For `application.status === "Active"`: a `PremonitionPanel` under the header (above `PlanChecklist`). It is a `<section aria-label="A premonition">` styled like `PlanChecklist` but with the ghost-blue border `rgba(160,180,255,0.3)`. Heading in `font-spooky text-grave-ghost`. Body text uses `text-grave-fog` and `text-grave-muted`.
- Footer, for Active only and before "🪦 Mark as Rejected": "➜ Moved on to {next}" (text `text-grave-alive`, hidden at Final round) and "🌅 An offer!" (text `text-grave-gold`).

### components/ui/CoronerTour.tsx (new)

```tsx
export function CoronerTour({ steps, onEnd }: { steps: TourStep[]; onEnd: () => void })
```

- State: `index` (number or null while resolving), `rect` (DOMRect of the anchor).
- Resolving a step: `document.querySelector(`[data-tour="${anchor}"]`)`. If it is missing, retry each `requestAnimationFrame` for up to 1500 ms. Then call `nextAvailableStep` with `isPresent = (a) => !!document.querySelector(`[data-tour="${a}"]`)`. A `null` result calls `onEnd`.
- On each resolved step: `el.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" })`. Measure `getBoundingClientRect()` after the scroll and on `resize` / `scroll` (passive listeners, removed on unmount).
- Layers, all `fixed`: a full-screen click-absorbing layer (`z-40`, transparent); the spotlight `div` at `rect` padded by 8 px, `rounded-lg`, `box-shadow: 0 0 0 9999px rgba(5,5,10,0.72), 0 0 24px rgba(200,168,75,0.35)`, `pointer-events-none`, with a `transition-all duration-300` class unless reduced motion; and the card (`z-40`, `max-w-sm`, `bg-grave-bg`, gold border `rgba(200,168,75,0.5)`).
- Card placement: below the spotlight when there is room (`rect.bottom + 16 + cardHeight < innerHeight`), otherwise above. On screens narrower than 640 px it is docked to the bottom (`inset-x-3 bottom-3`).
- Card content: `<h2 id>` in `font-spooky text-grave-gold`, text in `font-body text-grave-fog` at 16 px or more, "Step i of n" in `text-grave-muted`, then the buttons "Back" (disabled on the first available step), "Next" / "Finish" and "End the tour".
- Keyboard: focus "Next" on each step; Tab and Shift+Tab cycle inside the card; Escape calls `onEnd`.
- `useReducedMotion()` from `lib/useReducedMotion.ts`.

### components/dashboard/Dashboard.tsx — YearPanel

- `const [year, setYear] = useState(() => defaultWrappedYear(applications, getLocalDateString()));`
- `const years = wrappedYears(applications);` When `years.length > 1`, render `<label className="text-xs text-grave-label">Year <select …>` with the same dark input styling as the toolbar's ghost-threshold box.
- On change: `setYear(Number(value)); setCard(null);` The existing effect already revokes the old URL when `card` changes.

### app/layout.tsx, app/opengraph-image.tsx, app/twitter-image.tsx

- `layout.tsx` metadata per Requirement 7.3, plus `export const viewport: Viewport = { themeColor: "#0a0a0f", colorScheme: "dark" }`.
- `opengraph-image.tsx`: `export const alt = "Graveyard Shift: a moonlit graveyard of rejected job applications"; export const size = { width: 1200, height: 630 }; export const contentType = "image/png";` and a default export that returns `new ImageResponse(<div …/>, size)`. Build it from flexbox `div`s only, because Satori does not support CSS grid. The tombstones are three `div`s with `borderRadius` tops (rounded stone, a cross from two bars, a tall obelisk). Use the hex values of the `grave-*` tokens: Satori cannot read Tailwind.
- `twitter-image.tsx`: `export { default, alt, size, contentType } from "./opengraph-image";`

### next.config.ts

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];
const nextConfig: NextConfig = {
  async headers() { return [{ source: "/(.*)", headers: securityHeaders }]; },
};
```

---

## Correctness Properties

Each property becomes one `it(...)` block (or a short `describe`) in `__tests__/properties.test.ts`, using fast-check with at least 100 runs.

**Property 1: relinkParents follows links inside the file and drops the rest.** For any list of applications with distinct source ids, some of whose `parentGraveId` values point at a source id in the list and some outside it, and any list of distinct new ids of the same length: every entry's `parentGraveId` is `undefined` or one of the new ids. An entry whose parent was in the file points at that parent's new id. An entry whose parent was not in the file gets `undefined`. There is exactly one entry for each application that had a `parentGraveId`. _Validates: Requirements 1.3, 1.4, 1.5_

**Property 2: importDataWithLinks agrees with importData.** For any payload, `importDataWithLinks(p).applications` deeply equals `importData(p)`, `sourceIds` has the same length, and `sourceIds[i]` is the numeric `id` of the raw record that produced `applications[i]` (test with a mix of valid and broken records, with and without ids). _Validates: Requirements 1.1, 1.2_

**Property 3: the demo flag survives a round trip and nothing else becomes demo.** For any application, `importData(exportData([{ ...app, demo: true }]))[0].demo === true`. For any `demo` value that is not `true` (false, strings, numbers, missing), the imported record has no `demo` field. _Validates: Requirement 2.8_

**Property 4: demo records are never waiting for a backup.** For any applications (with ids) and any `lastBackupMaxId`, `unbackedCount` equals the number of applications with `!demo` and `id > (lastBackupMaxId ?? 0)`. _Validates: Requirement 2.9_

**Property 5: a demo grave rises as demo; a real one does not.** For any grave and checklist, `buildResurrectedApplication({ ...grave, demo: true }, c).demo === true`, and `"demo" in buildResurrectedApplication({ ...grave, demo: undefined }, c)` is false. _Validates: Requirement 2.7_

**Property 6: the demo's risen pair is consistent on every day of judging.** For every date from 1 December to 31 January (fake the clock the way the existing "demo graves on every day of judging" test does, and import the module freshly), and for any grave id: the child is Active and not a ghost at 30 days; `parentGraveId` equals the id; its plan deeply equals the grave's autopsy plan; its checklist has the plan's length with exactly two ticks; the grave died at least 200 days before that date; and `canResurrect(grave, risenGraveIds([grave, child]))` is false. _Validates: Requirements 2.5, 2.6_

**Property 7: Wrapped picks a year worth wrapping.** For any applications and any `today`: `wrappedYears` is strictly decreasing; every year in it has `applied + deaths + offers > 0` in `computeYearInTheGrave`; and `defaultWrappedYear` returns a year in `wrappedYears` whenever that list is non-empty. When `today` is in January and the previous year is in the list, it returns the previous year. With no applications it returns the current year. _Validates: Requirements 3.1, 3.2_

**Property 8: advancing a stage moves exactly one step forward.** For any stage, `nextStage` returns the next element of `STAGE_ORDER`, or `null` for "Final round". For any application, `buildAdvanceStagePatch` is `{}` unless the application is Active and not at "Final round". Otherwise its keys are exactly `stage` and `lastUpdated`, its stage is `nextStage(app.stage)`, and the patched application is not a ghost at any threshold of 1 day or more. _Validates: Requirements 4.1, 4.2_

**Property 9: only the living can receive an offer.** For any application, `buildOfferPatch` is `{}` unless `status === "Active"`. Otherwise its keys are exactly `status` and `lastUpdated`, with `status === "Offer"`, and `isValidTransition(app.status, "Offer")` holds. _Validates: Requirement 4.3_

**Property 10: a premonition only repeats what the dead have taught.** For any application and any list of applications:
- the result is `null` exactly when the application is not Active or no grave died at its stage;
- otherwise `deaths` and `examined` match the counts in Requirement 5.2;
- `warnings.length <= max`;
- the warnings are unique after trimming and lower-casing, and none is in the application's own `preventionPlan`;
- every warning is a (trimmed) step from the autopsy of a grave that died at that stage;
- the first warning, if any, comes from the most recently dead examined grave that still has an unused step.

_Validates: Requirements 5.1, 5.2, 5.3_

**Property 11: the tour never lands on a missing anchor.** For any presence pattern over `TOUR_STEPS`, any `from` in `-1..steps.length` and either direction: `nextAvailableStep` returns `null` or an index strictly after (or before) `from` whose anchor is present. No present step lies between `from` and the result. It returns `null` only when no step in that direction is present. Also, as an example test: every `TOUR_STEPS` text has at most 45 words, and the anchors are exactly the eight in Requirement 8.2, in order. _Validates: Requirements 8.1, 8.2, 8.3_

---

## Error Handling

- **Import**: any Dexie error inside the transaction rolls back the whole import. The existing `catch` shows the existing "The records crumbled to dust: …" alert.
- **Demo load or clear**: on failure, `alert("The gravedigger dropped his spade. Try loading the demo again.")`, in the coroner's voice with a next step.
- **Year card**: unchanged.
- **Tour**: a missing anchor is skipped and never throws; with no anchors at all the tour ends at once and still sets `tourSeen`.
- **OG image**: static, with no runtime inputs.

## Accessibility

- Every new button is a `<button>` with visible text, `focus-visible:ring-2 focus-visible:ring-grave-glow`, and text tokens from `spooky-ui.md` that meet 4.5:1.
- The Crystal_Ball is `aria-hidden`; its meaning is in the row's `aria-label` (Requirement 5.6), so it does not rely on an icon alone.
- The tour is a labelled modal dialog with focus kept inside it, Escape to leave, and focus returned to its opener. Under reduced motion it neither scrolls smoothly nor animates the spotlight.
- The year `<select>` has a visible label.

## Testing Strategy

- Pure functions (`importDataWithLinks`, `relinkParents`, `unbackedCount`, `buildResurrectedApplication`, `wrappedYears`, `defaultWrappedYear`, `nextStage`, `buildAdvanceStagePatch`, `buildOfferPatch`, `premonitionFor`, `nextAvailableStep`, `sampleRisenChild`) get Properties 1–11.
- The Dexie helpers (`loadDemoGraveyard`, `clearDemoGraveyard`) and the components have no automated tests, as in v3. Check them with the manual list at the end of `tasks.md`.
- Run `npx vitest run`, then the same with `TZ=America/New_York` (PowerShell: `$env:TZ="America/New_York"; npx vitest run`), then `npm run lint` and `npm run build`.

## What Is Not Changing

- The four AI routes, `callAi`, rate limiting and every prompt.
- The Dexie schema version.
- `SAMPLE_APPLICATIONS` (only new exports are added beside it).
- The omens' existing thresholds and the sound design.
