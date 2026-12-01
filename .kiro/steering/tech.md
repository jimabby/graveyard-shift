# Tech Stack

## Core

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 with a custom `grave.*` color palette and spooky font families |
| Local DB | Dexie 4 (IndexedDB wrapper) + `dexie-react-hooks` for live queries |
| AI | `@anthropic-ai/sdk` (server key, `claude-opus-4-5`) and `openai` (OpenAI-compatible calls for ChatGPT, Gemini and DeepSeek user keys), both used only in `lib/aiProvider.ts` |
| Testing | Vitest + jsdom + fast-check (property-based) |

## AI API routes

- `POST /api/autopsy` — generates an `AutopsyReport` using tool use with a JSON schema
- `POST /api/follow-up` — drafts a ghost follow-up email
- `POST /api/parse-rejection` — extracts company, role, stage and date from a pasted rejection email
- The server's `ANTHROPIC_API_KEY` (see `.env.local.example`) is the fallback; a key the user saves under ⚙ Settings takes precedence.

## Tailwind theme

Custom colors live under the `grave` namespace: `grave-bg`, `grave-dark`, `grave-mid`, `grave-stone`, `grave-fog`, `grave-moon`, `grave-accent`, `grave-ghost`, `grave-blood`, `grave-moss`, `grave-gold`, `grave-glow`, plus the text tokens `grave-muted`, `grave-dim`, `grave-subtle`, `grave-label`, `grave-lift`, `grave-rise`, `grave-reject`, `grave-alive`, `grave-green` (see `spooky-ui.md`).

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

Date code must pass in a timezone west of Greenwich too: run the tests with `TZ=America/New_York` as well as your own.

## Path alias

`@` resolves to the workspace root (configured in both `tsconfig.json` and `vitest.config.ts`).

## Runtime requirement

Node.js 20.9 or later.
