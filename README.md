# Graveyard Shift

A local-first job-hunt tracker that turns every rejection into a tombstone. Each dead application gets an AI-generated autopsy report from Victorian coroner Dr. Cornelius Grimsby, a resurrection countdown, and a spooky graveyard scene to haunt you into applying again.

---

## Screenshot

<!-- Add a screenshot here: ![Graveyard Scene](docs/screenshot.png) -->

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

## v2 Features

- **Direct rejection logging** — mark an application as Rejected right on the add form; no extra step required.
- **"Mark as Rejected" shortcut** — convert any Active application to a grave in one click from the autopsy modal.
- **Timezone-safe dates** — dates of death and resurrection use your local calendar day, never UTC midnight.

---

## Running Tests

```bash
npm run test
```

Tests use [Vitest](https://vitest.dev/) with [fast-check](https://fast-check.io/) for property-based coverage of all pure functions in `lib/`.

---

## Deploy to Vercel

The easiest deployment path is [Vercel](https://vercel.com):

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

## License

MIT
