# Design: Bring Your Own Key

## Overview

A single adapter interface (`lib/aiProvider.ts`) sits between the three API routes and the two SDKs. All three routes stop instantiating clients directly; they call `callAi(provider, key, request)` instead. The user's chosen provider and key travel from the browser to the route in the POST body — the server never stores them and never logs them. The server key remains the fallback for the demo.

---

## Data flow

```
Browser (AppSettings from Dexie)
  ├─ aiProvider: "openai"
  └─ userApiKey: "sk-…"
         │
         ▼
fetch POST /api/autopsy
  body: { …fields…, provider: "openai", userApiKey: "sk-…" }
         │
         ▼
route handler
  resolveApiKey(body.userApiKey, process.env.ANTHROPIC_API_KEY)
    → "sk-…"   (user key wins)
  selectProvider(body.provider, hasUserKey=true)
    → "openai"
         │
         ▼
callAi("openai", "sk-…", { model: "gpt-5", … })
  → OpenAI-compatible adapter
  → openai package, baseURL = https://api.openai.com/v1
  → returns { type: "tool_result", result: { … } }
         │
         ▼
validateAutopsyReport(result)   → true
         │
         ▼
NextResponse.json(result)
```

---

## New files

| Path | Purpose |
|---|---|
| `lib/aiProvider.ts` | `AiProvider`, `AiAdapterRequest`, `AiAdapterResponse`, `DEFAULT_MODEL`, `resolveApiKey`, `selectProvider`, `callAi` |

## Changed files

| Path | Change |
|---|---|
| `lib/types.ts` | Add `AiProvider` union type; add `aiProvider?` and `userApiKey?` to `AppSettings` |
| `lib/db.ts` | Bump to version 2 (no new indexes, upgrade is a no-op for existing rows) |
| `lib/apiHelpers.ts` | Update `coronerErrorResponse` to handle plain `Error` in addition to Anthropic SDK errors |
| `app/api/autopsy/route.ts` | Replace direct Anthropic client with `callAi`; add `resolveApiKey` / `selectProvider` |
| `app/api/follow-up/route.ts` | Same substitution |
| `app/api/parse-rejection/route.ts` | Written with `callAi` from the start (not yet implemented; this spec defines its interface contract) |
| `app/page.tsx` | Forward `settings.aiProvider` and `settings.userApiKey` in every AI fetch body |
| `components/ui/Toolbar.tsx` | Add "⚙ Settings" toggle and inline settings panel |
| `__tests__/properties.test.ts` | Add property tests for `resolveApiKey` and `selectProvider` |
| `package.json` | Add `openai` as a production dependency |

---

## lib/aiProvider.ts — full contract

### Types

```ts
export type AiProvider = "anthropic" | "openai" | "gemini" | "deepseek";

export interface AiAdapterRequest {
  model: string;
  system: string;
  userMessage: string;
  maxTokens: number;
  tool?: {
    name: string;
    description: string;
    schema: Record<string, unknown>;  // JSON Schema object
  };
}

export type AiAdapterResponse =
  | { type: "tool_result"; result: unknown }
  | { type: "text"; text: string };
```

### DEFAULT_MODEL

```ts
export const DEFAULT_MODEL: Record<AiProvider, string> = {
  anthropic: "claude-sonnet-5-5",
  openai:    "gpt-5",
  gemini:    "gemini-2.5-flash",   // fallback; the newest stable Flash model is looked up per call
  deepseek:  "deepseek-flash",
};
```

### resolveApiKey

```ts
export function resolveApiKey(
  userKey: string | undefined,
  serverKey: string | undefined
): string | null {
  if (userKey && userKey.length > 0) return userKey;
  if (serverKey && serverKey.length > 0) return serverKey;
  return null;
}
```

Pure function. No I/O. Tested by property tests.

### selectProvider

```ts
const PROVIDERS: AiProvider[] = ["anthropic", "openai", "gemini", "deepseek"];

export function selectProvider(
  bodyProvider: string | undefined,
  hasUserKey: boolean
): AiProvider {
  if (hasUserKey && bodyProvider && PROVIDERS.includes(bodyProvider as AiProvider)) {
    return bodyProvider as AiProvider;
  }
  return "anthropic";
}
```

Pure function. No I/O. Falls back to `"anthropic"` whenever `hasUserKey` is false or `bodyProvider` is not recognised.

### callAi

```ts
export async function callAi(
  provider: AiProvider,
  apiKey: string,
  request: AiAdapterRequest
): Promise<AiAdapterResponse>
```

Internally branches on `provider`:
- `"anthropic"` → Anthropic adapter (see below)
- `"openai"` | `"gemini"` | `"deepseek"` → OpenAI-compatible adapter

Errors thrown by `callAi` are plain `Error` instances with coroner-voice messages (see Requirement 8). They are caught by each route's existing try/catch and routed through `coronerErrorResponse`.

---

## Anthropic adapter (inside callAi)

Uses `@anthropic-ai/sdk`. Constructs `client.messages.create` with the same parameters as the existing routes, but the client is instantiated inside `callAi` using the passed `apiKey` rather than `process.env.ANTHROPIC_API_KEY`.

Tool use:
- When `request.tool` is present: adds a `tools` array and `tool_choice: { type: "auto" }`. Finds the first `tool_use` block in the response and returns `{ type: "tool_result", result: block.input }`.
- When `request.tool` is absent: finds the first `text` block and returns `{ type: "text", text: block.text }`.

Error mapping (before rethrowing as plain `Error`):
```
Anthropic.AuthenticationError → "The coroner's credentials were refused. Check that your API key is correct, then try again."
Anthropic.RateLimitError      → "The coroner is overwhelmed with bodies. Wait a minute and try again."
Anthropic.APIError (status ≥ 500) → "The morgue is closed for repairs. Try again in a few minutes."
```

---

## OpenAI-compatible adapter (inside callAi)

Uses the `openai` package. The `baseURL` per provider:

| Provider | baseURL |
|---|---|
| `"openai"` | (default, omit `baseURL`) |
| `"gemini"` | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| `"deepseek"` | `https://api.deepseek.com` |

Tool use translation:

Anthropic schema (`AiAdapterRequest.tool.schema`) is a plain JSON Schema object. For the OpenAI API this maps to:

```ts
tools: [{
  type: "function",
  function: {
    name: request.tool.name,
    description: request.tool.description,
    parameters: request.tool.schema,   // JSON Schema, same shape
  }
}],
tool_choice: {
  type: "function",
  function: { name: request.tool.name }
}
```

Extracting the result: `response.choices[0].message.tool_calls[0].function.arguments` is a JSON string; parse it and return `{ type: "tool_result", result: parsed }`.

Text-only response: `response.choices[0].message.content` is a string; return `{ type: "text", text: content }`.

Error mapping (from `openai` package errors):
```
status 401 (AuthenticationError) → "The coroner's credentials were refused…"
status 429 (RateLimitError)      → "The coroner is overwhelmed with bodies…"
status ≥ 500                     → "The morgue is closed for repairs…"
```

The `openai` package throws instances of `OpenAI.AuthenticationError`, `OpenAI.RateLimitError`, and `OpenAI.APIError`; map these analogously to the Anthropic case.

---

## Route changes

Each route's handler body changes in three places:

**Before:**
```ts
const noKey = missingKeyResponse();
if (noKey) return noKey;
// …
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const response = await client.messages.create({ model: "claude-sonnet-5-5", … });
```

**After:**
```ts
// resolveAiTarget uses resolveApiKey and selectProvider inside (see "Added after the spec")
const target = resolveAiTarget(userKeyFrom(body), providerFrom(body), process.env);
if (!target) return missingKeyResponse();
// …
const response = await callAi(target.provider, target.apiKey, {
  model: target.model,
  baseURL: target.baseURL,
  system: "…",
  userMessage: "…",
  maxTokens: 16000,
  tool: { name: "…", description: "…", schema: SCHEMA },
});
if (response.type !== "tool_result") { /* handle unexpected text response */ }
const result = response.result;
```

The autopsy route additionally calls `validateAutopsyReport` and clamps the epitaph, unchanged.

---

## AppSettings schema migration

```ts
// lib/types.ts — new fields (both optional so DEFAULT_SETTINGS doesn't change)
export type AiProvider = "anthropic" | "openai" | "gemini" | "deepseek";

export interface AppSettings {
  id?: number;
  ghostThresholdDays: number;
  defaultCooldownMonths: number;
  soundEnabled: boolean;
  aiProvider?: AiProvider;      // new
  userApiKey?: string;          // new — stored in IndexedDB, never logged
}
```

```ts
// lib/db.ts — version bump
this.version(1).stores({
  applications: "++id, company, role, status, dateApplied, lastUpdated",
  settings: "++id",
});
this.version(2).stores({
  applications: "++id, company, role, status, dateApplied, lastUpdated",
  settings: "++id",
});
// No upgrade() callback needed — the new fields are optional and
// Dexie adds them on first write.
```

---

## Settings panel UI

The panel is an inline section that appears below the toolbar row when "⚙ Settings" is active. It is not a modal; it uses the same `position: fixed` stacking as the toolbar, expanding the toolbar's height.

Layout sketch:

```
[ ⚙ Settings (active) ]    ← toggle button in toolbar row

─────────────────────────────────────────────
  AI Provider
  [ Anthropic ] [ ChatGPT ] [ Gemini ] [ DeepSeek ]

  API key  [••••••••••••••  ] [Show]
            (or hint: "sk-ant-abc1…")

  [ Save key ]   [ Forget key ]   ← Forget key only when key stored

  When using the server key: "Using shared server key (Anthropic)."
─────────────────────────────────────────────
```

**Provider button labels and key format hints:**

| Provider | Button label | Key placeholder |
|---|---|---|
| `"anthropic"` | Anthropic | `sk-ant-… (Anthropic)` |
| `"openai"` | ChatGPT | `sk-… (OpenAI)` |
| `"gemini"` | Gemini | `AIza… (Google AI Studio)` |
| `"deepseek"` | DeepSeek | `sk-… (DeepSeek)` |

**State lives entirely in `Toolbar.tsx`** (panel open/closed, draft key, draft provider). Saving calls `onUpdateSettings` with both `aiProvider` and `userApiKey`, which persists to Dexie via the existing `updateSettings` helper.

**"Forget key"** calls `onUpdateSettings({ userApiKey: undefined })` and clears the draft input.

**Stored key hint**: when `settings.userApiKey` is set and the user has not started typing, show `${settings.userApiKey.slice(0, 6)}…` as the input placeholder (not value, so it cannot be accidentally submitted as the key). Once the user types, the placeholder disappears and the real input value is used.

**Provider change clears key input**: if the user switches the provider selector while a draft key is in the input, clear the input (the old key is probably wrong for the new provider). This does NOT clear the already-saved `userApiKey` in settings — only the draft state.

---

## coronerErrorResponse update

The existing `coronerErrorResponse` in `lib/apiHelpers.ts` already handles Anthropic SDK error subclasses. After this feature, `callAi` throws plain `Error` instances with coroner-voice messages. `coronerErrorResponse` needs to handle the case where `err` is a plain `Error`:

```ts
export function coronerErrorResponse(err: unknown, route: string): NextResponse {
  console.error(`${route} API error:`, err);   // key is NOT logged (not in err)

  // Existing Anthropic SDK checks first (kept for any remaining direct SDK paths)
  if (err instanceof Anthropic.AuthenticationError) { … }
  if (err instanceof Anthropic.RateLimitError) { … }
  if (err instanceof Anthropic.APIError && (err.status ?? 0) >= 500) { … }

  // Plain Error from callAi — message is already coroner-voice
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }

  // Fallback
  return NextResponse.json(
    { error: "The coroner's quill ran dry. Check your connection and try again." },
    { status: 500 }
  );
}
```

---

## Security notes

- `userApiKey` is in the POST body of the fetch call. Next.js API routes run server-side. The key therefore leaves the browser and reaches the Next.js server in the request body. It is then passed to the provider SDK. It is never written to a log, a database, or a response.
- The key is stored in IndexedDB (Dexie) on the user's device. It is not in `localStorage` and not in a cookie. It is not sent on page load; it only travels when the user triggers an AI action.
- The server `ANTHROPIC_API_KEY` is only used when no user key is present. If a user key is present, the server key is ignored even if it is set.
- Requirement 1.5 explicitly prohibits logging.

---

## What is not changing

- The `AutopsyReport` and `ParsedRejection` schemas and validators are unchanged.
- `buildNewApplication`, `buildMarkRejectedPatch`, and all other Status-Action functions are unchanged.
- The Dexie `applications` table schema is unchanged.
- `missingKeyResponse` is kept for paths that don't use `resolveApiKey` yet; it is not removed.
- No new Tailwind colours or animations.
