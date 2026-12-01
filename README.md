# Graveyard Shift

A local-first job-hunt tracker that turns every rejection into a tombstone. Each dead application gets an AI-generated autopsy report from Victorian coroner Dr. Cornelius Grimsby, a resurrection countdown, and a spooky graveyard scene to haunt you into applying again.

**[Live demo →](https://your-demo-url-here.vercel.app)** | **[Video walkthrough →](https://your-video-link-here)**

---

![Graveyard Scene](docs/screenshot.png)

---

## Prerequisites

- **Node.js** 20.9 or later (required by Next.js 16)
- An **Anthropic API key** — get one at [console.anthropic.com](https://console.anthropic.com)

---

## Local Setup

```bash
# 1. Clone the repo
git clone https://github.com/jimabby/graveyard-shift.git
cd graveyard-shift

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.local.example .env.local
# Open .env.local and set:  ANTHROPIC_API_KEY=your_key_here

# 4. Start the dev server
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

---

## Running Tests

```bash
npm run test
```

Tests use [Vitest](https://vitest.dev/) with [fast-check](https://fast-check.io/) for property-based coverage of all pure functions in `lib/`.

---

## Deploy to Vercel

1. Push your repo to GitHub (or GitLab / Bitbucket).
2. Import the project at [vercel.com/new](https://vercel.com/new).
3. Add `ANTHROPIC_API_KEY` as an environment variable in the Vercel project settings.
4. Click **Deploy**. Vercel auto-detects Next.js and uses the config in `vercel.json`.

Alternatively, use the Vercel CLI:

```bash
npm i -g vercel
vercel --prod
```

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 |
| Local DB | Dexie 4 (IndexedDB) |
| AI | Anthropic Claude (`claude-opus-4-5`) |
| Testing | Vitest + fast-check |

---

## How I Built This with Kiro

This project was built almost entirely using [Kiro](https://kiro.dev), Amazon's agentic IDE. Here is a precise account of how that worked, what Kiro contributed, and where another tool filled a gap.

### The build in five commits

```
3ad050c  Initial commit            (empty repo)
569b919  feat: initial v1          (12,687 lines, 29 files — one vibe-coding session)
2dbe892  chore: add .kiro workspace (specs + steering — 1,535 lines)
546ed09  feat: graveyard-shift v2  (spec-driven; 1,548 lines changed across 17 files)
c6ae77c  fix: bugs caught post-v2  (bug-fix with another AI assistant — see below)
```

### Session 1 — vibe-coding the full v1

Commit `569b919` added 29 files and 12,687 lines in a single Kiro chat session, starting from an empty repo. The session covered:

- Full graveyard UI: animated fog layers, stars, moon, four tombstone shapes keyed to stage of death (`simple` / `cross` / `obelisk` / `ornate`), wandering ghost SVGs
- Two Claude API routes (`/api/autopsy`, `/api/follow-up`) using tool use with a strict JSON schema
- IndexedDB persistence via Dexie, with no server-side state
- Resurrection system with cooldown months and a prevention plan checklist
- Coroner's Dashboard aggregating deaths by stage, fatal wounds, and upcoming resurrections
- Export / import of the full dataset as JSON
- 11 property-based tests covering status transitions, `isGrave`, `computeResurrectionDate`, `clampEpitaph`, and `isGhost`
- WCAG AA contrast, keyboard navigation, focus traps in modals, and `prefers-reduced-motion`

This was genuine vibe-coding — no prior spec, just describing the concept and iterating. The agent generated the entire component tree, the Tailwind theme (`grave-bg`, `grave-fog`, `grave-glow`, etc.), the coroner persona prompt, and the Dexie schema in one pass.

### Session 2 — adding the .kiro workspace

After v1 was working, the `.kiro/` directory was added in commit `2dbe892`. This introduced:

- Six steering files (described below)
- The `graveyard-shift-v2` spec with full requirements, design, and tasks documents

The steering files were written by hand and then kept up to date as Kiro made changes. Three more specs were written in later Kiro sessions but not yet implemented: `rejection-email-intake`, `bring-your-own-key`, and `costume-polish`.

### Session 3 — spec-driven v2

Commit `546ed09` implemented the `graveyard-shift-v2` spec. The spec drove everything; Kiro read the tasks document and executed them wave by wave.

**The spec structure:**

`requirements.md` defined 12 requirements in user-story + acceptance-criteria format. Example:

> **Requirement 4: Pure Status-Action Functions in lib/**
> THE `lib/` module SHALL export a `buildMarkRejectedPatch` function that accepts an Application and a rejection date string and returns a `Partial<Application>` patch with `status`, `dateOfDeath`, `stageOfDeath`, and `resurrectionDate` populated.

`design.md` translated requirements into concrete architecture decisions — which file each change landed in, what function signatures looked like, and why. For the date-safety work it specified:
> *Use `toLocaleDateString('en-CA')` rather than `toISOString().split('T')[0]`. The ISO form returns UTC midnight, which displays one day early for anyone west of Greenwich.*

`tasks.md` broke the work into 14 sequenced tasks (and 15 sub-tasks) with a dependency graph. Each task listed the requirements it satisfied:

```
- [x] 1. Add getLocalDateString and update date helpers in lib/types.ts
  _Requirements: 7.1, 7.2, 7.3_
- [x] 4. Create lib/autopsy.ts with schema and validator
  _Requirements: 5.1, 5.2, 5.3_
```

**What Kiro implemented in v2:**

- `getLocalDateString()`, `parseLocalDate()`, `formatLocalDate()` — timezone-safe date layer
- Five Status-Action pure functions (`buildNewApplication`, `buildMarkRejectedPatch`, `buildBuryGhostPatch`, `buildMarkAlivePatch`, `buildResurrectedApplication`) — each guarded by `isValidTransition`
- `lib/autopsy.ts` — extracted `AUTOPSY_SCHEMA` and added `validateAutopsyReport`, a pure type guard that returns false (never throws) on any malformed Claude output
- `computeDashboardStats`, `exportData`, `importData` — extracted from inline component logic into tested pure functions
- `ApplicationForm` gained a "Rejected" status option with a date picker that only appears when needed
- `AutopsyModal` gained a one-step "Mark as Rejected" inline picker for Active applications
- Upgraded `@anthropic-ai/sdk` from `0.37.0` to `1.15.0`

**15 property-based tests, each tied to a correctness property:**

The spec defined Properties 1–15 explicitly, each with a named invariant and requirement IDs. For example:

- **Property 7** (*No resurrectionDate without dateOfDeath*): asserts `buildNewApplication` with `status=Active` never produces a `resurrectionDate`, and `buildMarkAlivePatch` never includes a `resurrectionDate` key.
- **Property 12** (*isReadyToResurrect iff resurrectionDate ≤ today*): uses `isoDateArb` to generate arbitrary YYYY-MM-DD strings and checks the string comparison against `getLocalDateString()`.
- **Property 15** (*exportData / importData round-trip*): `importData(exportData(apps))` deeply equals `apps` for any array of applications.

The tests live in `__tests__/properties.test.ts` and all 37 pass.

### Steering files — what each one controls

Kiro reads steering files automatically on every task. Each file is scoped:

| File | Scope | What it enforces |
|---|---|---|
| `steering/product.md` | Always injected | Core concepts: status flow, autopsy, ghost threshold, resurrection, tombstone styles. Prevents the agent from inventing new features or changing the data model. |
| `steering/structure.md` | Always injected | File layout and conventions: state lives in `page.tsx`, domain logic in `lib/types.ts`, DB access through `lib/db.ts`, thin API routes. Lists every file in the project. |
| `steering/tech.md` | Always injected | Stack choices, Tailwind token names, common commands, Node 20.9+ requirement. |
| `steering/coroner-voice.md` | Auto-injected on AI routes and UI copy | Dr. Cornelius Grimsby's rules: kind first, funny second; never invent facts; epitaphs ≤ 60 chars; every error message says what went wrong and what to do next. |
| `steering/spooky-ui.md` | File-matched to `components/**/*.tsx` and `app/**/*.tsx` | Only `grave-*` colours and `font-spooky` / `font-body` / `font-mono`; lists which tokens fail WCAG AA as small text; every tombstone and ghost must have a keyboard-accessible aria-label; animations off under `prefers-reduced-motion`. |
| `steering/dates.md` | Always injected | Store calendar days as `YYYY-MM-DD`; display with `formatLocalDate`; parse with `parseLocalDate`; never `new Date("YYYY-MM-DD")` (UTC midnight, day-early bug); never `toISOString()` for a calendar day. |
| `steering/api-routes.md` | Always injected | Cap every user field with `capText`; check for a missing key with `missingKeyResponse`; return errors through `coronerErrorResponse`. All from `lib/apiHelpers.ts`. |

### Hooks — automated checks on save

Two hooks run in the background during development:

**`spooky-ui-lint.json`** fires an agent on every `.tsx` save in `components/` or `app/`. The agent reads the saved file against `spooky-ui.md` and reports violations in four categories: inline hex colours, text below minimum size, missing aria-labels on tombstones and ghosts, and animations not guarded by `prefers-reduced-motion`. It lists problems without touching files. During the costume-polish spec session this hook flagged a `fontSize: "9px"` override on the epitaph div that the hex-replacement pass had missed.

**`test-on-save.json`** runs `npm run test` whenever a file in `lib/` or `__tests__/` is saved. It surfaces the failing property name and fast-check counterexample directly in the chat. During the v2 session this caught a momentary regression in `buildBuryGhostPatch` — the patch had `status: "Active"` from a copy error — before the task was marked done.

### The other AI assistant: one round of bug fixes

Commit `c6ae77c` is co-authored by **Claude Opus 5.5** (not Kiro). After v2 was merged, a focused bug-fix session was done in a separate AI coding tool to address issues found during manual testing:

- **Timezone display bug** — stored dates showed one day early in UTC-negative timezones (Americas). Root cause: `new Date("2026-11-03")` parses as UTC midnight. Fixed by introducing `parseLocalDate` (splits the string into year/month/day and constructs a local `Date`) and `formatLocalDate` (uses the local components for display), and replacing the remaining `toISOString().split('T')[0]` calls with `getLocalDateString()`.
- **Invalid hex colours** — 19 hex literals had seven digits (e.g. `#9b6dff88` used directly as a CSS colour, which some browsers reject). Replaced with valid `rgba()` equivalents.
- **Delete action missing** — the autopsy and ghost modals had no way to permanently remove an application. Added `DeleteButton.tsx`, a two-step confirm component, wired through both modals and `page.tsx`.
- **Import record validation** — the JSON import skipped structural checks; a corrupted export could add malformed records. Rewrote `importData` to validate each record field by field (date format, enum membership, required strings) and skip damaged ones with a count in the confirmation dialog.
- **API error handling** — added `lib/apiHelpers.ts` with `coronerErrorResponse` (maps SDK error classes to in-character messages), `missingKeyResponse`, and `capText`; updated both routes to use them.
- **Test suite refresh** — removed two tests that had reimplemented production logic inline, replaced them with tests of the real `exportData`/`importData` functions; added `parseLocalDate`/`formatLocalDate` and `daysSince` properties. All 37 tests now pass in Sydney, New York, Los Angeles, and UTC.

The steering files and spec tasks written in Kiro directly informed what that session fixed: the `dates.md` rule about `new Date("YYYY-MM-DD")` already named the bug before it was found; the `api-routes.md` rule about `coronerErrorResponse` told the other tool exactly where the helper should live.

### Specs written but not yet implemented

Three specs were written in Kiro sessions during this hackathon period but are not yet built:

- **`rejection-email-intake`** — paste a rejection email; Claude extracts company, role, stage, and date; the form pre-fills; duplicate Active applications are detected and offered a one-step mark-as-rejected.
- **`bring-your-own-key`** — choose a provider (Anthropic, ChatGPT, Gemini, DeepSeek) and store your own API key in IndexedDB; a provider-agnostic `callAi` adapter in `lib/aiProvider.ts` routes all three routes through one interface.
- **`costume-polish`** — replace all remaining inline hex colours with `grave-*` Tailwind tokens; fix tombstone label sizes (currently 9–10 px); correct nested ARIA landmark roles; fix modal focus management.

Each spec follows the same requirements → design → tasks structure used for v2.

---

## License

MIT
