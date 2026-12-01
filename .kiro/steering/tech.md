# Tech Stack

## Core

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 with a custom `grave.*` color palette and spooky font families |
| Local DB | Dexie 4 (IndexedDB wrapper) + `dexie-react-hooks` for live queries |
| AI | Anthropic SDK (`@anthropic-ai/sdk`) — `claude-opus-4-5` via Next.js API routes |
| Testing | Vitest + jsdom + fast-check (property-based) |

## AI API routes

- `POST /api/autopsy` — generates an `AutopsyReport` using Claude tool use with a strict JSON schema
- `POST /api/follow-up` — drafts a ghost follow-up email
- Requires `ANTHROPIC_API_KEY` in environment (see `.env.local.example`)

## Tailwind theme

Custom colors live under the `grave` namespace: `grave-bg`, `grave-dark`, `grave-mid`, `grave-stone`, `grave-fog`, `grave-moon`, `grave-accent`, `grave-ghost`, `grave-blood`, `grave-moss`, `grave-gold`, `grave-glow`.

Custom font families: `font-spooky` (IM Fell English SC), `font-body` (IM Fell English), `font-mono` (Courier Prime).

Custom animations: `fog-drift`, `fog-drift-2`, `ghost-float`, `grave-glow`, `moon-pulse`, `flicker`.

## Common commands

```bash
npm run dev        # start Next.js dev server
npm run build      # production build
npm run start      # serve production build
npm run lint       # ESLint via eslint .
npm run test       # run Vitest once
npm run test:watch # Vitest in watch mode
```

## Path alias

`@` resolves to the workspace root (configured in both `tsconfig.json` and `vitest.config.ts`).

## Runtime requirement

Node.js 20.9 or later.
