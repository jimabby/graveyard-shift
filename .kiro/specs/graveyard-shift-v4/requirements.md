# Requirements Document

## Introduction

Graveyard Shift v4 comes out of a review of the whole project after v3. It does three things:

1. **Fixes four real defects.** Importing a backup breaks the link between a risen application and its grave. The demo can be loaded twice but never removed. Graveyard Wrapped shows an almost empty year all through January, which falls inside judging. Two stray comments name an unrelated project.
2. **Fixes the first impression.** A judge who opens the live demo sees an empty graveyard, and the only way to the demo is a small icon in the toolbar. Shared links show no preview image. Nothing points a newcomer at the features.
3. **Adds two features that close the loop between the dead and the living.** One-click "moved on a stage" and "an offer!" actions for living applications, and a *premonition*: when a living application reaches a stage where earlier ones died, the coroner warns it with the prevention plans from those autopsies.

Every new spooky element still tells the user something about their data (`spooky-ui.md`). Every new rule lives in a pure, property-tested function in `lib/`.

## Glossary

- **Application**, **Grave**, **Risen_Application**, **Prevention_Plan**, **Today**: as in the graveyard-shift-v3 requirements.
- **Demo_Record**: an Application whose `demo` field is `true`. Only the demo loader creates one, and a Risen_Application inherits the flag from its grave.
- **Demo_Graveyard**: every Demo_Record in the database.
- **Demo_Loader**: `loadDemoGraveyard` in `lib/db.ts`.
- **Risen_Pair**: the demo grave `SAMPLE_RISEN_GRAVE` and the Risen_Application built from it by `sampleRisenChild` (both in `lib/sampleData.ts`).
- **Source_Id**: the `id` a record had in the exported file, before Dexie assigns it a new one on import.
- **Import_Flow**: the `importData` function in `components/ui/Toolbar.tsx` (the "⬆ Import" button).
- **Wrapped_Year**: the year the Year_Panel (Graveyard Wrapped) summarises.
- **Active_Year**: a year in which at least one application was sent, died or became an offer, as `computeYearInTheGrave` counts them.
- **Stage_Order**: `Applied → Recruiter screen → Technical interview → Final round`.
- **Premonition**: the object `premonitionFor` returns for an Active Application whose current stage has killed earlier applications.
- **Crystal_Ball**: the 🔮 marker on a living application's row that shows it has a Premonition.
- **Coroner_Tour**: the guided tour in `components/ui/CoronerTour.tsx`, with steps from `TOUR_STEPS` in `lib/tour.ts`.
- **Tour_Anchor**: an element carrying a `data-tour` attribute that a tour step points at.
- **Home_Page**: `app/page.tsx`. **Graveyard_Scene**: `components/graveyard/GraveyardScene.tsx`. **Autopsy_Modal**: `components/modals/AutopsyModal.tsx`. **Year_Panel**: `YearPanel` in `components/dashboard/Dashboard.tsx`.
- **Test_Suite**: `__tests__/properties.test.ts`.

---

## Requirements

### Requirement 1: Importing a Backup Keeps Risen Links

**User Story:** As a job seeker restoring a backup, I want each risen application to stay linked to its own grave, so that the wrong grave never shows as risen and no grave can rise twice.

#### Acceptance Criteria

1. THE `importDataWithLinks` function SHALL return `{ applications, sourceIds }`. `applications` SHALL equal what `importData` returns for the same payload, and `sourceIds[i]` SHALL be the numeric `id` that `applications[i]` had in the file, or `undefined` when it had none.
2. THE `importData` function SHALL keep its current behaviour and signature, so the existing round-trip property still holds.
3. THE `relinkParents(applications, sourceIds, newIds)` function SHALL return one `{ id, parentGraveId }` entry for each imported application that has a `parentGraveId`, where `id` is that application's new id.
4. WHEN an imported application's `parentGraveId` equals the Source_Id of another record in the same file, THE `relinkParents` function SHALL set `parentGraveId` to that record's new id.
5. WHEN an imported application's `parentGraveId` matches no Source_Id in the file, THE `relinkParents` function SHALL set `parentGraveId` to `undefined`. The application keeps its copied Prevention_Plan.
6. WHEN the user confirms an import, THE Import_Flow SHALL add the records and apply the `relinkParents` updates in one Dexie read-write transaction, so a failure leaves no half-linked records.
7. THE Import_Flow SHALL keep its existing confirmation text, skipped-record count and backup bookkeeping.

### Requirement 2: A Demo Graveyard That Can Be Reset and Cleared

**User Story:** As a judge or a first-time visitor, I want to load the demo, reset it, and remove it in one click, so that I can explore freely without polluting my own data.

#### Acceptance Criteria

1. THE `Application` type SHALL gain an optional `demo?: boolean` field.
2. WHEN the Demo_Loader runs, THE Demo_Loader SHALL, in one read-write transaction, delete every existing Demo_Record, add every record of `SAMPLE_APPLICATIONS` and `SAMPLE_RISEN_GRAVE` with `demo: true`, then add `sampleRisenChild(<the new id of SAMPLE_RISEN_GRAVE>)` with `demo: true`.
3. THE Demo_Loader SHALL leave every non-demo Application unchanged.
4. THE `clearDemoGraveyard` function in `lib/db.ts` SHALL delete every Demo_Record and return how many it deleted.
5. THE `SAMPLE_RISEN_GRAVE` SHALL be a Rejected grave of a fictional company, with an autopsy, that died at least 200 days before Today.
6. THE `sampleRisenChild(graveId)` function SHALL return an Active application with `parentGraveId: graveId`, a copy of `SAMPLE_RISEN_GRAVE`'s Prevention_Plan, a `preventionPlanChecklist` with exactly two of its three steps ticked, `stage: "Recruiter screen"`, and a `lastUpdated` 6 days before Today, so it is not a ghost at the default threshold.
7. WHEN `buildResurrectedApplication` raises a grave whose `demo` is `true`, THE new application SHALL also have `demo: true`. Otherwise THE new application SHALL have no `demo` field.
8. WHEN an import record has `demo === true`, THE import sanitiser SHALL keep `demo: true`. Any other value SHALL be dropped.
9. THE `unbackedCount` function SHALL NOT count Demo_Records.
10. THE Home_Page SHALL hold the demo handlers (`handleLoadDemo`, `handleClearDemo`) and pass them to the Toolbar and the Graveyard_Scene.
11. WHEN "🌱 Load Demo" is pressed and Demo_Records exist, THE Home_Page SHALL ask "Reset the demo graveyard? Its fictional records go back to how they started. Your own applications are untouched." before loading.
12. WHEN "🌱 Load Demo" is pressed, no Demo_Record exists and the user has applications of their own, THE Home_Page SHALL ask "Add the demo graveyard (N fictional applications) beside your own? You can clear it later with one click.", where N is the number of records the Demo_Loader adds.
13. THE Toolbar SHALL no longer set `lastBackupMaxId` when it loads the demo; Requirement 2.9 replaces that.

### Requirement 3: Graveyard Wrapped Looks Back at the Right Year

**User Story:** As a job seeker in January, I want Graveyard Wrapped to show the year that just ended, so that my year card is worth sharing.

#### Acceptance Criteria

1. THE `wrappedYears(applications)` function SHALL return every Active_Year, newest first, without duplicates.
2. THE `defaultWrappedYear(applications, today)` function SHALL return, in order of preference: the previous year, when Today is in January and the previous year is an Active_Year; otherwise the current year, when it is an Active_Year; otherwise the newest Active_Year; otherwise the current year.
3. THE Year_Panel SHALL start on `defaultWrappedYear(applications, Today)`.
4. WHERE `wrappedYears` returns more than one year, THE Year_Panel SHALL show a labelled `<select>` ("Year") listing them, and SHALL summarise the chosen year.
5. WHEN the chosen year changes, THE Year_Panel SHALL discard any card drawn for the previous year and revoke its object URL.
6. THE Year_Panel heading, card, image alt text and file name SHALL use the chosen year.

### Requirement 4: One-Click Progress for the Living

**User Story:** As a job seeker, I want to record that an application moved on a stage, or became an offer, in one click, so that the tracker stays current and the dawn breaks when it should.

#### Acceptance Criteria

1. THE `nextStage(stage)` function SHALL return the stage after `stage` in Stage_Order, or `null` for `Final round`.
2. THE `buildAdvanceStagePatch(app)` function SHALL return `{ stage: nextStage(app.stage), lastUpdated: <now as ISO> }` when `app.status` is `Active` and `nextStage(app.stage)` is not null, and `{}` otherwise. It SHALL NOT include `status` or any death field.
3. THE `buildOfferPatch(app)` function SHALL return `{ status: "Offer", lastUpdated: <now as ISO> }` when `app.status` is `Active`, and `{}` otherwise.
4. WHEN the Autopsy_Modal shows an Active application whose stage is not `Final round`, THE Autopsy_Modal SHALL show a "➜ Moved on to {next stage}" button.
5. WHEN the Autopsy_Modal shows an Active application, THE Autopsy_Modal SHALL show a "🌅 An offer!" button.
6. WHEN "Moved on" is pressed, THE Home_Page SHALL save the patch, play the heartbeat sound, and show the updated application in the same dialog, but only if that dialog is still open.
7. WHEN "An offer!" is pressed, THE Home_Page SHALL save the patch and close the dialog, so the dawn in the Graveyard_Scene is visible.

### Requirement 5: A Premonition for the Living

**User Story:** As a job seeker heading into a stage where I have failed before, I want the coroner's earlier advice in front of me, so that the dead protect the living.

#### Acceptance Criteria

1. THE `premonitionFor(app, applications, max = 3)` function SHALL return `null` when `app.status` is not `Active`, or when no Grave in `applications` died at `app.stage` (its `stageOfDeath`, or its `stage` when that is missing).
2. OTHERWISE THE `premonitionFor` function SHALL return `{ stage, deaths, examined, warnings }`. `deaths` is the number of Graves that died at `app.stage`. `examined` is how many of them have an autopsy. `warnings` is at most `max` Prevention_Plan steps taken from those autopsies.
3. THE `warnings` SHALL be taken from the most recent death first (by `dateOfDeath`), in plan order within each autopsy. They SHALL contain no two steps that are equal after trimming and lower-casing, and no step already in `app.preventionPlan`.
4. WHEN the Autopsy_Modal shows an Active application with a Premonition, THE Autopsy_Modal SHALL show a "🔮 A premonition" panel stating how many times the user has died at that stage (using `STAGE_PHRASE`), followed by the warnings as a list.
5. WHEN a Premonition has `examined` equal to 0, THE panel SHALL say "None of those graves has been examined yet. Request their autopsies and the coroner will have advice for this one." in place of the list.
6. WHEN a living row in the Graveyard_Scene belongs to an application with a Premonition, THE row SHALL show a Crystal_Ball, and its `aria-label` SHALL end with "; a premonition: you have died at this stage N time(s) before".
7. THE Graveyard_Scene SHALL compute Premonitions from the applications it shows, so walking through time shows the premonitions of the day shown.
8. THE "Reading the omens" list in `GraveyardScene.tsx` and the Omens section of `.kiro/steering/spooky-ui.md` SHALL both gain: "A crystal ball beside a living application = it has reached a stage where earlier applications died; open it for the coroner's warnings."
9. THE Premonition SHALL NOT call any AI service.

### Requirement 6: An Empty Graveyard That Invites You In

**User Story:** As a judge opening the live demo, I want to reach a populated graveyard in one obvious click, and to know that it is fictional.

#### Acceptance Criteria

1. THE `EmptyGraveyard` component SHALL show "🌱 Wander a demo graveyard" as its first and primary-styled button, followed by the existing "+ Add First Application" and "✉ Paste Rejection Email" buttons.
2. WHILE Demo_Records exist and no past day is shown, THE Graveyard_Scene SHALL show a banner (`role="status"`): "🌱 You are walking a demo graveyard. Every company here is fictional." with a "☽ Take the coroner's tour" button and a "Clear the demo" button.
3. WHEN "Clear the demo" is pressed, THE Home_Page SHALL call `clearDemoGraveyard` without a confirmation step, because the demo can be loaded again.
4. THE banner SHALL use only `grave-*` text tokens that meet 4.5:1 contrast, and its buttons SHALL show a visible focus ring.

### Requirement 7: Link Previews

**User Story:** As a job seeker sharing the app, or a judge pasting its link, I want a haunting preview card, so that the link looks as good as the app.

#### Acceptance Criteria

1. THE app SHALL provide `app/opengraph-image.tsx` and `app/twitter-image.tsx` that render a 1200 × 630 PNG with `ImageResponse` from `next/og`. The image SHALL show a night sky, a pale moon drawn as a circle, three tombstone silhouettes of different shapes, the title "Graveyard Shift" and the line "Every rejection gets an autopsy."
2. THE preview image SHALL fetch nothing over the network at build or request time, and SHALL use the default font.
3. THE root layout's metadata SHALL set `metadataBase` (from `NEXT_PUBLIC_SITE_URL`, else `https://` + `VERCEL_PROJECT_PRODUCTION_URL`, else `http://localhost:3000`), `openGraph` (title, description, type `website`, siteName) and `twitter` (`card: "summary_large_image"`).
4. THE root layout SHALL export `viewport` with `themeColor: "#0a0a0f"` and `colorScheme: "dark"`.

### Requirement 8: The Coroner's Tour

**User Story:** As a judge with a few minutes, I want Dr. Grimsby to show me around, so that I see every feature without hunting for it.

#### Acceptance Criteria

1. THE `lib/tour.ts` module SHALL export `TOUR_STEPS`, an array of `{ anchor, title, text }`, where `anchor` is a `data-tour` value and `text` is at most 45 words in the coroner's voice (`coroner-voice.md`).
2. THE `TOUR_STEPS` SHALL cover, in this order: `title` (welcome), `departed` (tombstone shapes), `unexamined` (eyes and autopsies), `ready` (the clawing hand and resurrection), `ghosts` (follow-up drafts), `premonition` (the crystal ball), `timewalk` (walk through time), `dashboard` (verdict and Wrapped).
3. THE `nextAvailableStep(steps, from, direction, isPresent)` function SHALL return the nearest step index after `from` (direction `1`) or before it (direction `-1`) whose anchor `isPresent` reports, or `null` when there is none.
4. THE Graveyard_Scene and Toolbar SHALL put Tour_Anchors on: the `<h1>` (`title`); the Tombstones section (`departed`); the first tombstone without an autopsy (`unexamined`); the first tombstone that can resurrect (`ready`); the ghosts section (`ghosts`); the first living row with a Crystal_Ball (`premonition`); the "⏳ Walk through time" button (`timewalk`); the Dashboard toolbar button (`dashboard`).
5. WHEN a step's anchor is missing, THE Coroner_Tour SHALL wait up to 1500 ms for it (checking each animation frame), then skip to the next available step. WHEN no step is available, THE Coroner_Tour SHALL end.
6. WHILE the Coroner_Tour is open, THE Coroner_Tour SHALL dim the page except a spotlight around the current anchor, scroll the anchor into view, and show a card with the step's title and text, "Step i of n", and "Back", "Next" (or "Finish" on the last step) and "End the tour" buttons.
7. THE tour card SHALL be a `role="dialog"` with `aria-modal="true"` and `aria-labelledby` its title. Focus SHALL move to "Next" on every step and stay inside the card; Escape SHALL end the tour; clicks outside the card SHALL do nothing.
8. WHEN the tour ends by any route, THE Home_Page SHALL save `tourSeen: true` in settings and return focus to the element that started it, if that element is still in the page.
9. WHEN the Demo_Loader finishes and `settings.tourSeen` is not `true`, THE Home_Page SHALL close the dashboard and start the Coroner_Tour.
10. THE tour SHALL also start from the banner's "☽ Take the coroner's tour" button (Requirement 6.2) and from a "☽ Take the coroner's tour" button beside "Reading the omens".
11. WHERE Reduced_Motion is true, THE Coroner_Tour SHALL scroll without smooth behaviour and move the spotlight without transition.
12. THE tour overlay SHALL sit above the toolbar (`z-40`) and below dialogs (`z-50`).

### Requirement 9: Hygiene

**User Story:** As a maintainer, I want the code to say only what is true, and the site to send basic security headers.

#### Acceptance Criteria

1. THE comments in `lib/aiProvider.ts` SHALL no longer mention "Hiro". They SHALL describe the same facts in neutral words (current models, each provider's quirks, the Gemini model picker).
2. THE `next.config.ts` SHALL send, on every path: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
3. THE headers SHALL NOT include `Cross-Origin-Opener-Policy`, because the Google sign-in popup for "Check Gmail" needs `window.opener`.

### Requirement 10: Documentation and Steering Stay in Step

**User Story:** As a judge reading the repository, I want the README and steering files to describe the app as it is.

#### Acceptance Criteria

1. THE README "What it does" list SHALL describe the demo graveyard (reset and clear), the Coroner_Tour, the Premonition, the one-click stage and offer actions, the Wrapped year choice and link previews.
2. THE README "How I Built This with Kiro" section SHALL gain a v4 entry saying that the `graveyard-shift-v4` spec was drafted with Claude Code from a review of the project and implemented in Kiro task by task, and which hooks ran during it. It SHALL update the test count to the number the suite reports.
3. THE README SHALL keep the existing video link line unchanged; only the author can supply that link.
4. THE `product.md` steering file SHALL describe the Demo_Graveyard, the Premonition, the Coroner_Tour and the one-click actions.
5. THE `structure.md` steering file SHALL list `lib/tour.ts`, `components/ui/CoronerTour.tsx`, `app/opengraph-image.tsx`, `app/twitter-image.tsx` and the new `lib/db.ts` helpers.
6. THE `spooky-ui.md` steering file SHALL list the Crystal_Ball omen (Requirement 5.8), and SHALL list the tour's spotlight as interface feedback, not an omen.

### Requirement 11: Tests

**User Story:** As a maintainer, I want every new rule checked by a property-based test, in two time zones.

#### Acceptance Criteria

1. THE Test_Suite SHALL contain a property-based test for each correctness property in `design.md` (Properties 1–11).
2. THE Test_Suite SHALL reuse the existing arbitraries (`baseAppArb`, `stageArb`, `isoDateArb`, `validAutopsyArb`) where they fit.
3. THE existing tests SHALL still pass, including "importData(exportData(apps)) deeply equals apps", the `unbackedCount` tests and "the demo graves on every day of judging".
4. THE Test_Suite SHALL pass with the local time zone and with `TZ=America/New_York`; `npm run lint` and `npm run build` SHALL succeed.
