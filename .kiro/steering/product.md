# Product: Graveyard Shift

A local-first web app that turns rejected job applications into tombstones. Each rejection gets a tombstone (styled by the stage of death), an AI-generated autopsy report from a darkly humorous Victorian coroner persona ("Dr. Cornelius Grimsby"), and a resurrection date after a configurable cooldown period.

## Core concepts

- **Applications** move through statuses: `Active → Rejected | Ghosted | Offer`. Terminal statuses (`Rejected`, `Ghosted`) become graves in the graveyard scene.
- **Autopsy** — Claude performs a structured post-mortem analysis (cause of death, fatal wound, contributing factors, lessons, prevention plan, epitaph ≤ 60 chars).
- **Ghost** — an Active application that hasn't been updated for N days (default 30). The user can draft an AI follow-up email, mark it alive, or bury it.
- **Resurrection** — after the cooldown expires, a grave can spawn a new Active application linked to the original via `parentGraveId`. Each grave rises once (`canResurrect`); the new application carries a copy of the coroner's `preventionPlan`, ticked off in `preventionPlanChecklist`.
- **Verdict** — on the dashboard, the coroner reads every autopsy together (`POST /api/verdict`, at least two) and names the pattern that keeps killing applications. Saved in settings with the number of autopsies it read.
- **Walk through time** — a slider replays the job hunt from the first application to tonight; the scene shows the graveyard as it stood on each day (`graveyardAt` in `lib/types.ts`).
- **Graveyard Wrapped** — the dashboard's year in review (`computeYearInTheGrave`), drawn on request as a 1080 × 1350 card (`drawYearCard`).
- **Reminders** — every resurrection date still to come, as an .ics calendar file with a 9 a.m. alarm (`lib/calendar.ts`); from the dashboard, or one grave at a time.
- **Share** — any grave can be saved as a 1200 × 630 PNG tombstone, drawn on a canvas in the browser (`lib/shareCard.ts`).
- **Demo graveyard** — records flagged `demo: true`. "🌱 Load Demo" (`loadDemoGraveyard`) replaces any earlier demo records with fresh ones, including one risen grave and its living child; "Clear the demo" (`clearDemoGraveyard`) removes only demo records, with no confirmation. A grave raised from a demo grave is also demo. Demo records never count towards the backup reminder, and the user's own records are never touched. The empty graveyard offers "🌱 Wander a demo graveyard" first.
- **Premonition** — a living application at a stage where earlier applications died shows a 🔮. `premonitionFor` counts those deaths and collects up to three prevention steps from their autopsies, most recent first, without duplicates. No AI call.
- **Coroner's tour** — eight steps (`TOUR_STEPS` in `lib/tour.ts`) that spotlight parts of the app, started after the demo loads (when `tourSeen` is not true), from the demo banner, or beside "Reading the omens". Ending it saves `tourSeen: true`.
- **One-click actions** — on a living application, "➜ Moved on to {next stage}" (`buildAdvanceStagePatch`) and "🌅 An offer!" (`buildOfferPatch`). An offer closes the dialog so the dawn shows.
- **Tombstone style** maps to `ApplicationStage` at death: `Applied → simple`, `Recruiter screen → cross`, `Technical interview → obelisk`, `Final round → ornate`.
- All data is stored client-side in IndexedDB via Dexie. No backend persistence.
