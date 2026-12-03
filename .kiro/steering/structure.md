# Project Structure

```
graveyard-shift/
├── app/                        # Next.js App Router
│   ├── layout.tsx              # Root layout (metadata, body classes)
│   ├── page.tsx                # Single-page app shell — all state lives here
│   ├── opengraph-image.tsx     # Link-preview card (1200 × 630, next/og, no network)
│   ├── twitter-image.tsx       # The same card for Twitter/X
│   ├── globals.css             # Global styles / Tailwind base
│   └── api/
│       ├── autopsy/route.ts         # POST /api/autopsy — autopsy report
│       ├── follow-up/route.ts       # POST /api/follow-up — ghost follow-up draft
│       ├── parse-rejection/route.ts # POST /api/parse-rejection — facts from a pasted rejection email
│       └── verdict/route.ts         # POST /api/verdict — the pattern across several autopsies
│
├── components/
│   ├── graveyard/
│   │   ├── GraveyardScene.tsx  # Main canvas: moon, fog, tombstones, ghosts
│   │   ├── MoonAndSky.tsx      # Decorative sky, moon, stars and fog
│   │   └── Tombstone.tsx       # Individual tombstone + GhostFigure for stale applications
│   ├── dashboard/
│   │   └── Dashboard.tsx       # Stats view (grave counts, by-stage breakdown), the coroner's verdict, the year card
│   ├── forms/
│   │   └── ApplicationForm.tsx # Add / edit application form (accepts prefilled initialValues)
│   ├── modals/
│   │   ├── Modal.tsx                # Generic modal wrapper (focus trap, initialFocusSelector)
│   │   ├── AutopsyModal.tsx         # Autopsy report, Mark as Rejected, delete, save as image, risen plan checklist
│   │   ├── GhostModal.tsx           # Ghost actions (follow-up, mark alive, bury)
│   │   ├── RejectionIntakeModal.tsx # Paste a rejection email → match or prefilled form
│   │   ├── GmailModal.tsx           # Check Gmail: Google sign-in, list rejection emails, hand one to intake
│   │   └── ResurrectionModal.tsx    # Confirm resurrection + checklist
│   └── ui/
│       ├── Toolbar.tsx         # Top bar: actions, sound toggle, ghost threshold, ⚙ AI settings panel
│       ├── DeleteButton.tsx    # Two-step delete confirmation button
│       ├── CoronerTour.tsx     # The guided tour: spotlight, card, focus trap (steps come from lib/tour.ts)
│       ├── Flatline.tsx        # ECG trace shown while the coroner examines
│       └── CarvedText.tsx      # A new epitaph carved letter by letter (instant under reduced motion)
│
├── lib/
│   ├── types.ts                # All domain types, constants, and pure helpers
│   ├── db.ts                   # Dexie DB definition (version 2), settings helpers, and the demo helpers loadDemoGraveyard, clearDemoGraveyard and DEMO_SIZE
│   ├── tour.ts                 # TOUR_STEPS (anchor, title, text) and nextAvailableStep (pure)
│   ├── autopsy.ts              # Tool schemas and validators: autopsy report, parsed rejection, verdict
│   ├── aiProvider.ts           # callAi: the only code that talks to Anthropic / OpenAI / Gemini / DeepSeek
│   ├── apiHelpers.ts           # missingKeyResponse, coronerErrorResponse, userKeyFrom, providerFrom, limitServerKey
│   ├── rateLimit.ts            # Per-address limit on the shared server key
│   ├── shareCard.ts            # Draws shareable PNGs: a grave's tombstone, and the year card (browser only; wrapText is pure)
│   ├── sound.ts                # Synthesised music and event sounds (Web Audio, off by default)
│   ├── calendar.ts             # Resurrection reminders as an .ics file (pure; folded and escaped per RFC 5545)
│   ├── speech.ts               # The coroner reads aloud (browser speech synthesis); scripts and voice choice are pure
│   ├── useReducedMotion.ts     # Hook: whether the system asks for reduced motion
│   ├── gmail.ts                # Gmail search and reading (browser only; token never leaves it)
│   ├── backup.ts               # Ask the browser to keep the data; download a JSON backup; saveFile
│   └── sampleData.ts           # Demo data (fictional companies only)
│
├── __tests__/
│   └── properties.test.ts      # Property-based tests (fast-check) for lib/
│
├── .env.local.example          # Server AI key: ANTHROPIC_API_KEY, or AI_BASE_URL + AI_MODEL + AI_API_KEY; optional NEXT_PUBLIC_GOOGLE_CLIENT_ID
├── next.config.ts
├── tailwind.config.ts
├── vitest.config.ts
└── tsconfig.json
```

## Key conventions

- **State lives in `app/page.tsx`**. All modal state, settings, AI fetches and event handlers are colocated there and passed down as props. Components are mostly presentational.
- **Domain logic in `lib/types.ts`**. Pure functions (`isGhost`, `isValidTransition`, `computeResurrectionDate`, `findMatchingActiveApplication`, etc.) belong here and are covered by property-based tests.
- **Database access in `lib/db.ts`**. Components never import Dexie directly — they go through `db` and the helper functions exported from `lib/db.ts`.
- **AI calls go through `callAi`** in `lib/aiProvider.ts`. Routes never import an SDK. See `api-routes.md`.
- **Every AI fetch in `page.tsx` spreads `aiCredentials()`** into its body, so the user's own provider and key are used when saved.
- **Modal routing** uses a discriminated union `ModalState` type in `page.tsx`. Add new modal variants there. Open dialogs with `openModal` and close them with `closeModal`, so focus returns to the button that opened them.
