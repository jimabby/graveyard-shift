# Product: Graveyard Shift

A local-first web app that turns rejected job applications into tombstones. Each rejection gets a tombstone (styled by the stage of death), an AI-generated autopsy report from a darkly humorous Victorian coroner persona ("Dr. Cornelius Grimsby"), and a resurrection date after a configurable cooldown period.

## Core concepts

- **Applications** move through statuses: `Active → Rejected | Ghosted | Offer`. Terminal statuses (`Rejected`, `Ghosted`) become graves in the graveyard scene.
- **Autopsy** — Claude performs a structured post-mortem analysis (cause of death, fatal wound, contributing factors, lessons, prevention plan, epitaph ≤ 60 chars).
- **Ghost** — an Active application that hasn't been updated for N days (default 30). The user can draft an AI follow-up email, mark it alive, or bury it.
- **Resurrection** — after the cooldown expires, a grave can spawn a new Active application linked to the original via `parentGraveId`.
- **Tombstone style** maps to `ApplicationStage` at death: `Applied → simple`, `Recruiter screen → cross`, `Technical interview → obelisk`, `Final round → ornate`.
- All data is stored client-side in IndexedDB via Dexie. No backend persistence.
