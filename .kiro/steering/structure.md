# Project Structure

```
graveyard-shift/
├── app/                        # Next.js App Router
│   ├── layout.tsx              # Root layout (metadata, body classes)
│   ├── page.tsx                # Single-page app shell — all state lives here
│   ├── globals.css             # Global styles / Tailwind base
│   └── api/
│       ├── autopsy/route.ts    # POST /api/autopsy — Claude autopsy generation
│       └── follow-up/route.ts  # POST /api/follow-up — ghost follow-up draft
│
├── components/
│   ├── graveyard/
│   │   ├── GraveyardScene.tsx  # Main canvas: moon, fog, tombstones, ghosts
│   │   └── Tombstone.tsx       # Individual tombstone + GhostFigure for stale applications
│   ├── dashboard/
│   │   └── Dashboard.tsx       # Stats view (grave counts, by-stage breakdown)
│   ├── forms/
│   │   └── ApplicationForm.tsx # Add / edit application form
│   ├── modals/
│   │   ├── Modal.tsx           # Generic modal wrapper
│   │   ├── AutopsyModal.tsx    # Shows autopsy report, triggers AI request
│   │   ├── GhostModal.tsx      # Ghost actions (follow-up, mark alive, bury)
│   │   └── ResurrectionModal.tsx # Confirm resurrection + checklist
│   └── ui/
│       ├── Toolbar.tsx         # Top bar: settings, add button, dashboard toggle
│       └── DeleteButton.tsx    # Reusable delete confirmation button
│
├── lib/
│   ├── types.ts                # All domain types, constants, and pure helpers
│   ├── db.ts                   # Dexie DB definition and settings helpers
│   ├── autopsy.ts              # Claude autopsy prompt builder and response parser
│   ├── sampleData.ts           # Seed data for first-run / demo mode
│   └── apiHelpers.ts           # capText, missingKeyResponse, coronerErrorResponse
│
├── __tests__/
│   └── properties.test.ts      # Property-based tests (fast-check) for lib/types
│
├── .env.local.example          # Required env vars (ANTHROPIC_API_KEY)
├── next.config.ts
├── tailwind.config.ts
├── vitest.config.ts
└── tsconfig.json
```

## Key conventions

- **State lives in `app/page.tsx`**. All modal state, settings, and event handlers are colocated there and passed down as props. Components are mostly presentational.
- **Domain logic in `lib/types.ts`**. Pure functions (`isGhost`, `isValidTransition`, `computeResurrectionDate`, etc.) belong here and are covered by property-based tests.
- **Database access in `lib/db.ts`**. Components never import Dexie directly — they go through `db` and the helper functions exported from `lib/db.ts`.
- **API routes are thin**. They build a prompt, call Claude, extract the tool-use result, clamp the epitaph, and return JSON. No persistence happens server-side.
- **Modal routing** uses a discriminated union `ModalState` type in `page.tsx`. Add new modal variants there.
