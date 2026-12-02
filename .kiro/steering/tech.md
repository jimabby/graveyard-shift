# Tech Stack

## Core

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 with a custom `grave.*` color palette and spooky font families |
| Local DB | Dexie 4 (IndexedDB wrapper) + `dexie-react-hooks` for live queries |
| AI | `@anthropic-ai/sdk` (Claude, `claude-sonnet-5-5`) and `openai` (OpenAI-compatible calls: ChatGPT, Gemini and DeepSeek user keys, and the server's optional custom service), both used only in `lib/aiProvider.ts` |
| Testing | Vitest + jsdom + fast-check (property-based) |

## AI API routes

- `POST /api/autopsy` — generates an `AutopsyReport` using tool use with a JSON schema
- `POST /api/follow-up` — drafts a ghost follow-up email
- `POST /api/parse-rejection` — extracts company, role, stage and date from a pasted rejection email
- `POST /api/verdict` — names the pattern across several autopsies (the dashboard's "Coroner's Verdict")
- Server key (see `.env.local.example`): `ANTHROPIC_API_KEY`, or an OpenAI-compatible service set by `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` (used when all three are set). A key the user saves under ⚙ Settings takes precedence over both.

## Gmail

- "📬 Check Gmail" uses Google Identity Services in the browser with the read-only `gmail.readonly` scope; Gmail is called straight from the browser and the access token is never sent to the server or saved.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (a public Web client ID) turns the button on; without it the button is hidden.
- The Google project stays in Testing mode (test users only). `gmail.readonly` is a restricted scope: public launch needs Google's verification.

## Tailwind theme

Custom colors live under the `grave` namespace: `grave-bg`, `grave-dark`, `grave-mid`, `grave-stone`, `grave-fog`, `grave-moon`, `grave-accent`, `grave-ghost`, `grave-blood`, `grave-moss`, `grave-gold`, `grave-glow`, plus the text tokens `grave-muted`, `grave-dim`, `grave-subtle`, `grave-label`, `grave-lift`, `grave-rise`, `grave-reject`, `grave-alive`, `grave-green` (see `spooky-ui.md`).

Custom font families: `font-spooky` (IM Fell English SC), `font-body` (IM Fell English), `font-mono` (Courier Prime).

Custom animations (all stop under `prefers-reduced-motion`, see `globals.css`):
- Scene: `fog-drift`, `fog-drift-2`, `ghost-float`, `grave-glow`, `moon-pulse`, `flicker`.
- Omens: `claw`, `lightning`, `ecg`, `drip`, `drop`, `blink`, `flap`, `fly`, `wisp`, `phase`, `dawn`, `sunrise`.
- Interface feedback: `tremble`, `rise`, `fade-in`.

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
