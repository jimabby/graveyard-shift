# Graveyard Shift

A local-first job-hunt tracker that turns every rejection into a tombstone. Each dead application gets an AI-generated autopsy report from Victorian coroner Dr. Cornelius Grimsby, a resurrection countdown, and a spooky graveyard scene to haunt you into applying again.

**[Live demo →](https://graveyard-shift-psi.vercel.app)** | **[Video walkthrough →](https://www.youtube.com/watch?v=IfpvdbqobmA)**

---

![The graveyard with demo data under a blood moon (three deaths in the last 30 days), the title bleeding and a pair of eyes watching from the dark for the one grave not yet examined: a red-eyed ghost silent for 63 days, tombstones shaped by the stage each application died at, fresh earth on the newest graves, cracks and moss on the oldest, and skeletal hands clawing out beside the two graves that are ready to resurrect](docs/screenshot.png)

![An autopsy report from Dr. Cornelius Grimsby: cause of death, fatal wound, lessons and a three-step prevention plan](docs/autopsy.png)

---

## Try it without an account

- [Make a job hunt recap](https://graveyard-shift-psi.vercel.app/wrapped). Enter four totals for applications sent in one year. The card is drawn in the browser. Copying the tool link never includes your counts. The dashboard uses the dates of each event instead, so an offer this year can come from last year's application.
- [Practise a 60-second interview answer](https://graveyard-shift-psi.vercel.app/practice). Choose four general questions or ten data engineering questions. Reveal English examples, follow-ups and optional Chinese notes, or download a CSV for Hiro. The timer does not record audio.
- Tombstone and dashboard previews hide personal details by default. The detailed download is opt-in. Demo-only cards are marked as samples and mixed reports exclude demo data. Check what is visible before sharing. The two new pages need no AI key.

## What it does

- **A graveyard of rejections.** Every rejected or ghosted application becomes a tombstone. Its shape shows how far you got: a simple stone for Applied, a cross for the recruiter screen, an obelisk for the technical interview, an ornate monument for the final round.
- **A demo graveyard.** An empty graveyard offers "🌱 Wander a demo graveyard", which loads fictional applications, including one grave that has already risen. While demo records exist, a banner says so. "🌱 Load Demo" resets the demo to how it started, and "Clear the demo" removes only the demo records. Your own applications are never touched.
- **The coroner's tour.** Dr. Grimsby walks you through eight places in the app: the title, the tombstones, an unexamined grave, a grave ready to rise, the ghosts, the crystal ball, the walk through time and the dashboard. It starts after the demo loads (the first time), and you can start it again from the demo banner or beside "Reading the omens". Escape ends it.
- **Autopsy reports.** Dr. Grimsby, a kind but darkly funny coroner, writes the cause of death, the fatal wound, and exactly three concrete steps to avoid the same fate. He only uses the facts you give him.
- **Paste a rejection email.** Paste the email and the coroner reads the company, role, stage and date into the form for you to check. If you already have that application open, it offers to mark it as rejected instead of making a duplicate.
- **Check Gmail.** Sign in with Google (read-only) and the coroner lists rejection emails from your last 90 days; examine one and it goes through the same flow as a pasted email. The Google access stays in your browser and nothing is saved. While the Google project is in testing mode, only accounts added as test users can connect (see below).
- **One-click progress.** On a living application, "➜ Moved on to {next stage}" advances it one stage, and "🌅 An offer!" records an offer and lets dawn break over the graveyard.
- **The premonition.** When a living application reaches a stage where earlier applications died, a 🔮 appears beside it. Opening it shows how many times you have died at that stage and the prevention steps from those autopsies. It is worked out from your saved autopsies and makes no AI call.
- **Ghosts.** Applications with no news for 30 days (you choose) become ghosts. One click drafts a polite, plain follow-up email for the recruiter.
- **Resurrection.** When the cooldown ends, the grave glows and a skeletal hand claws out of it. Resurrecting it starts a new application that carries the coroner's prevention plan as a checklist to tick off ("☽ Risen · 1/3" among the living), and the old grave stands open and empty. Each grave rises once.
- **Dawn for an offer.** When an application becomes an offer, dawn breaks over the graveyard: warm light floods the sky and a sun rises behind the graves, with a chord if sound is on. Then night returns.
- **Resurrection reminders.** Add every resurrection date to your calendar in one file (.ics), with a reminder at 9 in the morning on each day, or use "📅 Remind me" on a single grave.
- **Coroner's dashboard.** Where your applications die most, the most common fatal wounds, upcoming resurrections, and **the coroner's verdict**: he reads every autopsy together and names the pattern that keeps killing your applications, with three steps to break it.
- **Walk through time.** Press ⏳ and the graveyard replays your job hunt from the first application to tonight: graves appear on the days they died, ghosts gather and fade, the moon turns red in the bad months and pales again. Drag the slider to stop on any day. It's silent, and clicking anything opens today's record.
- **Graveyard Wrapped.** The dashboard sums up your year in the grave: applications sent, laid to rest, risen and offers won, the deadliest stage, the longest silence, the commonest fatal wound, the coroner's verdict and an epitaph. One click draws it as a 1080 × 1350 card to post. In January it starts on the year that just ended, and a year box switches between the years in which you have applications.
- **Link previews.** Sharing the site's link shows a moonlit 1200 × 630 card with three tombstones and the title, generated by the app itself.
- **Share a tombstone.** Save any grave as an image (1200 × 630, the size social sites preview), with its epitaph carved in. It is drawn in your browser; nothing is uploaded.
- **Omens.** The night itself reads your data. After three deaths in a month the moon turns blood red and the title bleeds; eyes watch from the dark for every grave the coroner hasn't examined, and close once it has; ravens circle while applications wait for news; fog thickens with every ghost; the edges darken as more applications die; graves age from fresh, misting earth to cracked, mossy, leaning stones; skeletal hands claw out of graves that are ready to resurrect, and a grave that has risen stands open and empty; long-silent ghosts fade, their eyes burn red and they glitch in and out; and lightning strikes when an application dies, while dawn breaks when one becomes an offer. "Reading the omens" explains each one in the app, and every animation stops for people who ask their system for reduced motion.
- **Sound (off until you press 🔊).** An original, slightly out-of-tune music-box waltz over night wind, plus sounds that mean something: thunder and a tolling bell for a death, a wail for a new ghost, a heartbeat for "Still Alive", a rising chime for a resurrection. Everything is synthesised in the browser; there are no audio files.
- **The coroner speaks.** "🗣 Hear the coroner" has Dr. Grimsby read an autopsy aloud, slow and low, and "🗣 Hear the verdict" does the same on the dashboard. It uses your browser's own voices, so nothing is sent anywhere. When a new autopsy arrives, its epitaph is carved into the stone letter by letter, with a chisel's tap if sound is on.
- **Bring your own AI key.** Use the shared server key, or enter your own key for Claude, ChatGPT, Gemini or DeepSeek under ⚙ Settings. It is stored only in your browser.
- **Your data stays yours.** Everything is stored in your browser (IndexedDB), with no server database and no accounts. It survives closing the browser; the app asks the browser to keep it even when the disk runs low, and once three or more applications aren't in a backup it suggests ⬇ Export (demo data excepted). Export and import it as JSON, or delete any record. Clearing the browser's site data, or using a private window, removes it.
- **Accessible.** Every element works by keyboard, tombstones and ghosts have descriptive screen-reader labels, text meets WCAG AA contrast, animations (and the lightning) switch off under reduced motion, and no omen relies on colour alone: the stats bar states the numbers.

---

## Prerequisites

- **Node.js** 20.9 or later (required by Next.js 16)
- A key for the shared server AI: either an **Anthropic API key** (get one at [console.anthropic.com](https://console.anthropic.com)) or a key for any **OpenAI-compatible service**, such as a DeepSeek model on an inference cloud. Users can also enter their own key in the app.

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
# Open .env.local and set ANTHROPIC_API_KEY,
# or AI_BASE_URL + AI_MODEL + AI_API_KEY for an OpenAI-compatible service (see the file)

# 4. Start the dev server
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) and click **🌱 Load Demo** to see a populated graveyard.

---

### Check Gmail (optional)

The "📬 Check Gmail" button appears only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set. To set it up:

1. In the [Google Cloud Console](https://console.cloud.google.com), create a project and enable the **Gmail API**.
2. Under **Google Auth Platform** (the OAuth consent screen), set the audience to **External** and leave it in **Testing**. Add your own Google account under **Test users**, and add the scope `https://www.googleapis.com/auth/gmail.readonly`.
3. Create an OAuth client of type **Web application**. Under **Authorized JavaScript origins**, add your site (for example `https://graveyard-shift-psi.vercel.app`) and `http://localhost:3000`. No redirect URI or client secret is needed.
4. Put the client ID in `.env.local` (and in Vercel's environment variables) as `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, then restart or redeploy.

In Testing mode, only the test users you list can sign in, Google shows them a testing notice, and the sign-in lasts an hour. Opening it to everyone requires Google's verification, because reading Gmail is a restricted scope.

---

## Running Tests

```bash
npm run test
```

Tests use [Vitest](https://vitest.dev/) with [fast-check](https://fast-check.io/) for property-based coverage of the pure functions in `lib/`. They pass in any timezone; date code is also checked with `TZ=America/New_York`.

---

## Deploy to Vercel

1. Push your repo to GitHub (or GitLab / Bitbucket).
2. Import the project at [vercel.com/new](https://vercel.com/new).
3. Add the server key as environment variables in the Vercel project settings: either `ANTHROPIC_API_KEY`, or `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` for an OpenAI-compatible service (these win when all three are set).
4. Click **Deploy**. Vercel auto-detects Next.js and uses the config in `vercel.json`.
5. Set a monthly spend limit with your AI provider: a public demo URL lets anyone use the server key. The app also limits each address to 40 AI requests an hour on the server key (requests with the user's own key are not limited).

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
| AI | Server default: Anthropic Claude (`claude-sonnet-5-5`) or any OpenAI-compatible service (e.g. DeepSeek V4.1 Flash on an inference cloud). Users' own keys: Claude, ChatGPT (`gpt-5`), Gemini (newest Flash) or DeepSeek (`deepseek-flash`) |
| Testing | Vitest + fast-check |

---

## How I Built This with Kiro

The first two versions were built in [Kiro](https://kiro.dev), Amazon's agentic IDE: v1 by vibe coding, v2 from a Kiro spec. The `.kiro/` folder holds every spec, steering file and hook. Two later rounds of work were done with another AI coding tool, Claude Code: one round of bug fixes, and then the three newest specs, after the Kiro credits ran out. This section says which is which.

### The build in commits

```
3ad050c  Initial commit                      (empty repo)
569b919  feat: initial v1                    (12,687 lines, 29 files — one Kiro vibe-coding session)
546ed09  feat: graveyard-shift v2            (Kiro, spec-driven; 1,548 lines changed across 17 files)
2dbe892  chore: add .kiro workspace          (the v2 spec and five steering files)
c6ae77c  fix: bugs found after v2            (Claude Code — see below)
e5b3bf9  chore: update .kiro and README      (three new specs, two new steering files, two hooks, SDK upgrade)
latest   feat: build the three new specs     (Claude Code, following the Kiro specs — see below)
```

### Session 1 — vibe-coding the full v1

Commit `569b919` added 29 files and 12,687 lines in a single Kiro chat session, starting from an empty repo. The session covered:

- Full graveyard UI: animated fog layers, stars, moon, four tombstone shapes keyed to stage of death (`simple` / `cross` / `obelisk` / `ornate`), wandering ghost SVGs
- Two Claude API routes: `/api/autopsy` (tool use with a JSON schema) and `/api/follow-up` (plain text)
- IndexedDB persistence via Dexie, with no server-side state
- Resurrection system with cooldown months and a prevention plan checklist
- Coroner's Dashboard aggregating deaths by stage, fatal wounds, and upcoming resurrections
- Export / import of the full dataset as JSON
- 11 property-based tests covering status transitions, `isGrave`, `computeResurrectionDate`, `clampEpitaph`, and `isGhost`
- Keyboard navigation, focus traps in modals, and `prefers-reduced-motion`. (Contrast was not yet right: v1 had 19 invalid colour values and several greys below 4.5:1, fixed later.)

This was genuine vibe-coding — no prior spec, just describing the concept and iterating. The agent generated the entire component tree, the Tailwind theme (`grave-bg`, `grave-fog`, `grave-glow`, etc.), the coroner persona prompt, and the Dexie schema in one pass.

### Session 2 — spec-driven v2

Commit `546ed09` implemented the `graveyard-shift-v2` spec, and `2dbe892` committed the `.kiro/` workspace a minute later: the spec plus five steering files (`product`, `structure`, `tech`, `coroner-voice`, `spooky-ui`). The spec drove everything; Kiro read the tasks document and executed them wave by wave.

**The spec structure:**

`requirements.md` defined 12 requirements in user-story + acceptance-criteria format. Example:

> **Requirement 4: Pure Status-Action Functions in lib/**
> THE `lib/` module SHALL export a `buildMarkRejectedPatch` function that accepts an Application and a rejection date string and returns a `Partial<Application>` patch with `status`, `dateOfDeath`, `stageOfDeath`, and `resurrectionDate` populated.

`design.md` translated requirements into concrete architecture decisions — which file each change landed in, what function signatures looked like, and why. For the date-safety work it specified that:

> every code path that derives "today" or a date of death uses `toLocaleDateString('en-CA')` rather than `toISOString().split('T')[0]`.

That fixed how dates were *created*. It did not cover how stored dates were *displayed*, which still showed a day early in the Americas until the bug-fix round below.

`tasks.md` broke the work into 14 sequenced tasks (and 15 sub-tasks) with a dependency graph. Each task listed the requirements it satisfied:

```
- [x] 1. Add getLocalDateString and update date helpers in lib/types.ts
  _Requirements: 7.1, 7.2, 7.3_
- [x] 4. Create lib/autopsy.ts with schema and validator
  _Requirements: 5.1, 5.2, 5.3_
```

**What Kiro implemented in v2:**

- `getLocalDateString()`, and local-date versions of `computeResurrectionDate` and `isReadyToResurrect`
- Five Status-Action pure functions (`buildNewApplication`, `buildMarkRejectedPatch`, `buildBuryGhostPatch`, `buildMarkAlivePatch`, `buildResurrectedApplication`) — each guarded by `isValidTransition`
- `lib/autopsy.ts` — extracted `AUTOPSY_SCHEMA` and added `validateAutopsyReport`, a pure type guard that returns false (never throws) on any malformed Claude output
- `computeDashboardStats`, `exportData`, `importData` — extracted from inline component logic into tested pure functions
- `ApplicationForm` gained a "Rejected" status option with a date picker that only appears when needed
- `AutopsyModal` gained a one-step "Mark as Rejected" inline picker for Active applications

**15 property-based tests, each tied to a correctness property:**

The spec defined Properties 1–15 explicitly, each with a named invariant and requirement IDs. For example:

- **Property 7** (*No resurrectionDate without dateOfDeath*): asserts `buildNewApplication` with `status=Active` never produces a `resurrectionDate`, and `buildMarkAlivePatch` never includes a `resurrectionDate` key.
- **Property 12** (*isReadyToResurrect iff resurrectionDate ≤ today*): uses `isoDateArb` to generate arbitrary YYYY-MM-DD strings and checks the string comparison against `getLocalDateString()`.
- **Property 15** (*exportData / importData round-trip*): `importData(exportData(apps))` deeply equals `apps` for any array of applications.

The tests live in `__tests__/properties.test.ts`. With the later additions there are 126, and all pass.

### Steering files — what each one controls

Kiro reads steering files automatically on every task. Each file is scoped:

| File | Scope | What it enforces |
|---|---|---|
| `steering/product.md` | Always injected | Core concepts: status flow, autopsy, ghost threshold, resurrection, tombstone styles. Prevents the agent from inventing new features or changing the data model. |
| `steering/structure.md` | Always injected | File layout and conventions: state lives in `page.tsx`, domain logic in `lib/types.ts`, DB access through `lib/db.ts`, AI calls through `callAi`. Lists every file in the project. |
| `steering/tech.md` | Always injected | Stack choices, Tailwind token names, common commands, Node 20.9+ requirement. |
| `steering/coroner-voice.md` | Auto-injected on AI routes and UI copy | Dr. Cornelius Grimsby's rules: kind first, funny second; never invent facts; epitaphs ≤ 60 chars; every error message says what went wrong and what to do next. |
| `steering/spooky-ui.md` | File-matched to `components/**/*.tsx` and `app/**/*.tsx` | Only `grave-*` colours and `font-spooky` / `font-body` / `font-mono`; the contrast of every text token; every tombstone and ghost must have a keyboard-accessible aria-label; animations off under `prefers-reduced-motion`. |
| `steering/dates.md` | Always injected | Store calendar days as `YYYY-MM-DD`; display with `formatLocalDate`; parse with `parseLocalDate`; never `new Date("YYYY-MM-DD")` (UTC midnight, day-early bug); never `toISOString()` for a calendar day. |
| `steering/api-routes.md` | Always injected | Resolve the user's or server's key with `resolveApiKey`; cap every user field with `capText`; call models only through `callAi`; return errors through `coronerErrorResponse`. |

`dates.md` and `api-routes.md` were added in `e5b3bf9`, after the bug-fix round, to write its lessons back into Kiro so future sessions follow the same rules.

### Hooks — automated checks on save

Five hooks are defined in `.kiro/hooks/`. The file-save hooks run when Kiro's agent saves or edits a file, not when you save by hand in the editor.

**`spooky-ui-lint.json`** fires an agent whenever the agent saves a `.tsx` file in `components/` or `app/`. The agent reads the saved file against `spooky-ui.md` and reports violations in four categories: inline hex colours, text below minimum size, missing aria-labels on tombstones and ghosts, and animations not guarded by `prefers-reduced-motion`. It lists problems without touching files.

**`test-on-save.json`** runs `npm run test` whenever the agent saves a file in `lib/` or `__tests__/`, so a failing property and its fast-check counterexample show up straight away.

**`test-after-task.json`** runs `npm run test` after every spec task finishes (the `PostTaskExec` trigger). Until v4 the file spelled the trigger `PostTaskExecution`, which Kiro does not recognise, so the hook never ran; Kiro's log warned about it, and the name was corrected after v4.

**`api-route-check.json`** fires an agent when the agent saves an `app/api/**/route.ts` file. The agent checks the route against `api-routes.md`: it resolves the key with `resolveAiTarget`, calls `limitServerKey`, caps input with `capText` or a sanitiser, calls the model only through `callAi`, validates the answer, and returns errors through `coronerErrorResponse`. It lists the problems and does not edit the file.

**`omens-key-check.json`** fires an agent when the agent saves a `.tsx` file in `components/graveyard/`. The agent compares the "Reading the omens" list in `GraveyardScene.tsx` with the omens in `spooky-ui.md` and lists any mismatch without editing.

The first two hooks were added late (`e5b3bf9`), after most of the code existed. The v4 build is the first with a record of them running (see "v4" below). The problems the UI hook looks for (invalid colours, 9px text, unlabelled tombstones) are exactly what the `costume-polish` spec then fixed.

### Another AI assistant, part 1: a round of bug fixes

Commit `c6ae77c` was made with **Claude Code** (Claude Opus 5.5), not Kiro, after a review of v2:

- **Timezone display bug** — stored dates showed one day early in the Americas. Root cause: `new Date("2026-11-03")` parses as UTC midnight. Fixed by adding `parseLocalDate` and `formatLocalDate`, and replacing the remaining `toISOString().split('T')[0]` calls with `getLocalDateString()`.
- **Invalid colours** — 19 colour values had seven hex digits (e.g. `#6868888`), which browsers ignore, so that text took whatever colour surrounded it. Replaced with existing colours that reach 4.5:1 contrast.
- **No way to delete** — added `DeleteButton.tsx`, a two-step confirmation, to the autopsy and ghost dialogs.
- **Unchecked imports** — `importData` now checks every record field by field and skips damaged ones, with a count in the confirmation dialog.
- **API errors** — added `lib/apiHelpers.ts`: every input is capped, and missing keys, wrong keys, rate limits and outages get in-character messages instead of raw API text.
- **Tests** — removed three tests that had copied production logic instead of calling it, pointed the input-cap property at the real function, and added date, import and `daysSince` properties. All 37 tests at that point passed in Sydney, New York, Los Angeles and UTC.

### Another AI assistant, part 2: building the three new specs

Three specs were written in Kiro: `rejection-email-intake`, `bring-your-own-key` and `costume-polish`, each with requirements, design and tasks. When the Kiro credits ran out before they were built, **Claude Code** implemented them by following the specs task by task. Every task in their `tasks.md` is ticked, and each file ends with **Implementation notes** listing where the build differs from the spec and why. For example, the spec's `deepseek-chat` and `gpt-4o` were replaced because DeepSeek has switched `deepseek-chat` off and OpenAI switches `gpt-4o` off during judging.

- **`rejection-email-intake`** — paste a rejection email; the coroner extracts company, role, stage and date; the form is prefilled for you to check; a matching Active application is offered a one-step mark-as-rejected.
- **`bring-your-own-key`** — choose Anthropic, ChatGPT, Gemini or DeepSeek and store your own key in IndexedDB; one adapter, `callAi` in `lib/aiProvider.ts`, serves all three routes.
- **`costume-polish`** — inline hex colours replaced with `grave-*` tokens (nine new text tokens with their contrast documented), tombstone text raised from 9–10px to 12px, screen-reader labels in the steering format, nested landmarks removed, and dialog focus fixed.

Three additions outside the specs, also made with Claude Code. "Check Gmail" (`lib/gmail.ts`, `components/modals/GmailModal.tsx`) builds on the rejection-email-intake flow: Google sign-in and Gmail calls happen in the browser, and only an email the user chooses reaches `/api/parse-rejection`. Next, the atmosphere: the omens and sound described above, following the existing `spooky-ui.md` rule that every spooky element must tell the user something about their data. The rules behind the omens are pure functions in `lib/types.ts` with property-based tests, and `spooky-ui.md` now lists what each one means. Last, the server's shared key can be any OpenAI-compatible service instead of Anthropic (`AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`), so the demo can run on a DeepSeek model hosted by an inference cloud. If that host rejects tool calls, the app asks once more for plain JSON. It is noted at the end of the `bring-your-own-key` tasks.

### v4: a review, then a spec built in Kiro

The `graveyard-shift-v4` spec was drafted with Claude Code from a review of the whole project, then implemented in Kiro task by task. The review found four defects: importing a backup broke the link between a risen application and its grave, the demo could be loaded twice but never removed, Graveyard Wrapped showed an almost empty year all through January, and three comments named an unrelated project. The spec fixes those, improves the first impression (a demo entry point, the coroner's tour, link previews), and adds the one-click stage and offer actions and the premonition.

Kiro ran the spec with "Run all tasks", which hands each task to a `spec-task-execution` sub-agent. The hooks fired on that sub-agent's saves, and Kiro's session history records 142 hook runs during the build:

- **`spooky-ui-lint`** ran 85 times, on `.tsx` saves in `components/` and `app/`.
- **`omens-key-check`** ran 35 times, on saves in `components/graveyard/`. The crystal ball went into the in-app omens list and into `spooky-ui.md` in the same task, so the two lists matched by the end of that task.
- **`test-on-save`** ran 22 times, on saves in `lib/` and `__tests__/`.
- **`api-route-check`** did not fire, because v4 changed no API route.
- **`test-after-task`** did not run: its trigger was misspelled (see above), and Kiro's log warned about it. The two checkpoint tasks (6 and 13) ran the tests, lint and build as commands instead.

The suite grew from 112 to 126 tests, with one property for each new rule, and passes in the local time zone and with `TZ=America/New_York`.

---

## License

MIT
