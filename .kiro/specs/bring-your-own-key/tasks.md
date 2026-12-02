# Implementation Plan: Bring Your Own Key

## Overview

Add a provider-agnostic AI adapter in `lib/`, update `AppSettings` and the Dexie schema, wire provider + key through the three route handlers, and add a settings panel to the toolbar. All changes are additive except the route refactor; the existing Anthropic path continues to work unchanged as the fallback.

Tasks are ordered: pure lib functions first, then schema migration, then route changes, then UI, then tests.

---

## Tasks

- [x] 1. Add `AiProvider` and new fields to `AppSettings` in `lib/types.ts`
  - Export `AiProvider = "anthropic" | "openai" | "gemini" | "deepseek"` as a string union.
  - Add `aiProvider?: AiProvider` and `userApiKey?: string` to the `AppSettings` interface. Both are optional.
  - Leave `DEFAULT_SETTINGS` unchanged (the new fields remain `undefined` by default).
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Bump Dexie to version 2 in `lib/db.ts`
  - Add `.version(2).stores({ applications: "++id, company, role, status, dateApplied, lastUpdated", settings: "++id" })` after the existing version 1 declaration.
  - No `.upgrade()` callback is needed — the new `AppSettings` fields are optional and Dexie writes them on first use.
  - _Requirements: 1.4_

- [x] 3. Add `openai` to `package.json`
  - Run `npm install openai` to add it as a production dependency at the latest `^4.x` release.
  - Confirm it appears in `dependencies` in `package.json`.
  - _Requirements: 9.1_

- [x] 4. Create `lib/aiProvider.ts`
  - Export `AiAdapterRequest`, `AiAdapterResponse`, `AiProvider` (re-export from `./types`), `DEFAULT_MODEL`, `resolveApiKey`, `selectProvider`, and `callAi`.
  - **`resolveApiKey(userKey, serverKey)`**: return userKey if non-empty, serverKey if non-empty, else `null`. Pure, no I/O.
  - **`selectProvider(bodyProvider, hasUserKey)`**: return `bodyProvider` cast to `AiProvider` only when `hasUserKey` is true and `bodyProvider` is in `["anthropic","openai","gemini","deepseek"]`; otherwise return `"anthropic"`. Pure, no I/O.
  - **`DEFAULT_MODEL`**: `{ anthropic: "claude-sonnet-5-5", openai: "gpt-5", gemini: "gemini-2.5-flash", deepseek: "deepseek-flash" }`.
  - **Anthropic adapter** (branch inside `callAi`): instantiate `new Anthropic({ apiKey })`. When `request.tool` is present, use tool use with `tool_choice: { type: "auto" }` and return `{ type: "tool_result", result: toolUseBlock.input }`. When absent, return `{ type: "text", text: textBlock.text }`. Map `Anthropic.AuthenticationError`, `Anthropic.RateLimitError`, and `Anthropic.APIError` (status ≥ 500) to plain `Error` instances with the coroner-voice messages from Requirement 8.
  - **OpenAI-compatible adapter** (branch inside `callAi` for `"openai"`, `"gemini"`, `"deepseek"`): instantiate `new OpenAI({ apiKey, baseURL })` using the per-provider `baseURL`. Translate `request.tool` to an OpenAI `tools` array and `tool_choice: { type: "function", function: { name } }`. Extract `choices[0].message.tool_calls[0].function.arguments`, parse JSON, return `{ type: "tool_result", result: parsed }`. Map `OpenAI.AuthenticationError`, `OpenAI.RateLimitError`, and `OpenAI.APIError` (status ≥ 500) to the same coroner-voice plain `Error` messages.
  - Import `@anthropic-ai/sdk` and `openai` only in this file.
  - _Requirements: 3.1–3.10, 5.1–5.5, 8.1–8.4, 9.2, 9.3_

- [x] 5. Update `coronerErrorResponse` in `lib/apiHelpers.ts`
  - After the existing Anthropic SDK error checks, add a branch for plain `Error` instances: return `NextResponse.json({ error: err.message }, { status: 500 })`.
  - Keep the existing Anthropic SDK checks before the new branch (they guard any path that still uses the SDK directly, if any).
  - The fallback generic message remains for non-Error unknowns.
  - _Requirements: 8.4, 8.5_

- [x] 6. Refactor `app/api/autopsy/route.ts` to use `callAi`
  - Remove the top-level `const client = new Anthropic(…)`.
  - Remove the `import Anthropic from "@anthropic-ai/sdk"` import.
  - Import `callAi`, `resolveApiKey`, `selectProvider`, `DEFAULT_MODEL` from `@/lib/aiProvider`.
  - Replace `missingKeyResponse()` check with `resolveApiKey(body.userApiKey, process.env.ANTHROPIC_API_KEY)` → return `missingKeyResponse()` if `null`.
  - Derive `provider` via `selectProvider(body.provider, !!body.userApiKey)`.
  - Replace `client.messages.create(…)` with `await callAi(provider, key, { model: DEFAULT_MODEL[provider], system: …, userMessage: …, maxTokens: 16000, tool: { name: "autopsy_report", description: …, schema: AUTOPSY_SCHEMA } })`.
  - After `callAi` returns: check `response.type === "tool_result"` and use `response.result`; handle `response.type === "text"` as the existing fallback path (try JSON.parse). The epitaph clamp and `validateAutopsyReport` calls are unchanged.
  - Read `body.provider` and `body.userApiKey` from the parsed request body.
  - _Requirements: 4.3, 4.4, 6.1, 6.4, 6.5, 7.1_

- [x] 7. Refactor `app/api/follow-up/route.ts` to use `callAi`
  - Apply the same substitution as Task 6 but without tool use (`tool` field absent in `AiAdapterRequest`).
  - Use `response.type === "text"` and `response.text` to get the draft string.
  - Read `body.provider` and `body.userApiKey` from the parsed request body.
  - _Requirements: 4.3, 4.4, 6.2_

- [x] 8. Update the three AI fetch calls in `app/page.tsx`
  - In `handleRequestAutopsy`: add `provider: settings.aiProvider, userApiKey: settings.userApiKey` to the fetch body. Omit `userApiKey` when it is falsy.
  - In `handleDraftFollowUp`: same addition.
  - In the parse-rejection handler (once rejection-email-intake is implemented): same pattern. Add a note in the code that this handler must follow the same convention.
  - _Requirements: 4.1, 4.2_

- [x] 9. Add "⚙ Settings" panel to `components/ui/Toolbar.tsx`
  - Add local state: `settingsOpen` (boolean), `draftProvider` (mirrors `settings.aiProvider ?? "anthropic"`), `draftKey` (string, default `""`), `showKey` (boolean, default false).
  - Add `onUpdateSettings` to `ToolbarProps` (it already exists via the existing interface; verify it is present and typed as `(patch: Partial<AppSettings>) => void`).
  - Add "⚙ Settings" `ToolbarButton` that toggles `settingsOpen`.
  - WHEN `settingsOpen` is true, render the settings panel as a `<div>` immediately below the main toolbar row, within the same `position: fixed` container. Apply a top border in `grave-mid` / `rgba(255,255,255,0.05)`.
  - **Provider selector**: four buttons, one per `AiProvider`. Active provider uses the purple accent style (matching the status selector in `ApplicationForm`). Clicking a non-active provider sets `draftProvider` and clears `draftKey`.
  - **Key input**: `<input type={showKey ? "text" : "password"}>`. Placeholder shows the key format hint for `draftProvider` (see design.md table). When `settings.userApiKey` is set and `draftKey` is empty, show `${settings.userApiKey.slice(0, 6)}…` as the placeholder.
  - **Show/Hide toggle**: small button next to the input that flips `showKey`.
  - **Save key**: disabled when `draftKey` is empty. On click: `onUpdateSettings({ aiProvider: draftProvider, userApiKey: draftKey })`, then clear `draftKey`.
  - **Forget key**: visible only when `settings.userApiKey` is set. On click: `onUpdateSettings({ aiProvider: draftProvider, userApiKey: undefined })`, clear `draftKey`.
  - **Status note**: when `settings.userApiKey` is absent or empty, show "Using shared server key (Anthropic)." in a muted style.
  - Use only `grave-*` Tailwind classes and `font-spooky` / `font-body`. No inline hex values.
  - All inputs and buttons: `focus-visible:ring-2 focus-visible:ring-grave-glow`.
  - _Requirements: 2.1–2.9_

- [x] 10. Add property-based tests to `__tests__/properties.test.ts`
  - Import `resolveApiKey` and `selectProvider` from `@/lib/aiProvider`.
  - **Property — resolveApiKey returns user key when non-empty**: `fc.string({ minLength: 1 })` for user key, `fc.option(fc.string())` for server key. Assert returns the user key.
  - **Property — resolveApiKey returns server key when user key absent/empty**: user key is `undefined` or `""` (use `fc.constantFrom(undefined, "")`), server key is `fc.string({ minLength: 1 })`. Assert returns the server key.
  - **Property — resolveApiKey returns null when both absent/empty**: both user key and server key are `undefined` or `""`. Assert returns `null`.
  - **Property — selectProvider returns "anthropic" when hasUserKey is false**: `bodyProvider` is any string; `hasUserKey` is `false`. Assert returns `"anthropic"`.
  - **Property — selectProvider returns "anthropic" for unrecognised provider even with key**: generate strings not in `["anthropic","openai","gemini","deepseek"]`; `hasUserKey` is `true`. Assert returns `"anthropic"`.
  - **Property — selectProvider returns the recognised provider when hasUserKey is true**: `bodyProvider` is `fc.constantFrom("anthropic","openai","gemini","deepseek")`; `hasUserKey` is `true`. Assert returns that provider.
  - _Requirements: 10.1–10.7_

---

## Notes

- Task 1 (types) must land before Task 4 (`lib/aiProvider.ts` re-exports `AiProvider` from `./types`) and Task 9 (Toolbar uses `AppSettings`).
- Task 2 (Dexie version bump) must land before Task 9 (settings panel writes the new fields). It can proceed in parallel with Tasks 3–5.
- Task 3 (`npm install openai`) must land before Task 4 (the adapter imports from `openai`).
- Task 4 (`lib/aiProvider.ts`) must land before Tasks 6, 7, and 10.
- Task 5 (`coronerErrorResponse` update) can proceed independently after Task 4 is merged.
- Tasks 6 and 7 (route refactors) depend on Task 4 and can proceed in parallel.
- Task 8 (`page.tsx` fetch updates) can proceed in parallel with Tasks 6 and 7.
- Task 9 (toolbar settings panel) depends on Tasks 1 and 2 only.
- Task 10 (property tests) depends on Task 4.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "3"] },
    { "id": 1, "tasks": ["2", "4"] },
    { "id": 2, "tasks": ["5", "6", "7", "8", "9"] },
    { "id": 3, "tasks": ["10"] }
  ]
}
```

---

## Implementation notes

All tasks were implemented on 2026-12-01 with Claude Code (Claude Opus 5.5), not Kiro, because the Kiro credits had run out. This spec, written earlier, was followed as written except where noted.

Where the build differs from the spec, and why:

- **Models (6.4):** `DEFAULT_MODEL` uses `gpt-5`, `gemini-2.5-flash` and `deepseek-flash` instead of `gpt-4o`, `gemini-2.0-flash` and `deepseek-chat`. DeepSeek switched `deepseek-chat` off on 24 July 2026, and OpenAI switches `gpt-4o` off on 14 January 2027, during the judging period. For Gemini, the newest stable Flash model the key can use is looked up on each call (Google retires model names quickly); `gemini-2.5-flash` is the fallback.
- **Per-provider parameters:** `gpt-5` takes `max_completion_tokens` (not `max_tokens`) and `reasoning_effort: "low"`; DeepSeek gets `thinking: { type: "disabled" }` and at most 8,192 tokens; Gemini gets at least 8,192 tokens because it thinks before answering. These are in the pure, tested `buildOpenAiCompatibleParams`.
- **`openai` version (9.1):** `^7.66.0` instead of `^4.x`. It is the current release and the one the author's other app runs; the Chat Completions calls used here are the same.
- **Errors (8.1–8.5):** `callAi` throws `CoronerError`, an `Error` subclass that also carries the HTTP status: 401 for a refused key, 429 for a rate limit, 503 for a provider outage. The messages are exactly the ones in Requirement 8. Google answers a bad key with 400 "API key not valid", which is mapped to the key message too.
- **`coronerErrorResponse` (task 5):** it no longer checks Anthropic SDK error classes, because Requirement 9.3 allows the SDK only in `lib/aiProvider.ts` and `callAi` already converts every SDK error. It logs only the error name and message, never the request.
- **`missingKeyResponse` (6.6):** now always returns the response (routes call it only when `resolveApiKey` returns null), and its message also points to ⚙ Settings.
- **Settings panel:** the panel's draft state lives in a child component that mounts each time the panel opens, so it starts from the saved settings even though they load asynchronously.
- **Tests:** the six properties in Requirement 10, plus properties for `buildOpenAiCompatibleParams` and an example test for the Gemini model choice.
- **Not verified with real keys:** each provider was called through `/api/parse-rejection` with a fake key, and each returned the in-character "credentials were refused" message (HTTP 401). That confirms the endpoints, SDK wiring and error mapping for all four providers, but not the model names or tool settings, which providers check after the key. Run one real request per provider before relying on it.

### Updated after the build (2026-12-02)
Reviewed against the code. The requirements (6.4, 6.5), design (`DEFAULT_MODEL`, the example call and the route snippet) and task 4 now describe the code:
- **Anthropic model:** `DEFAULT_MODEL.anthropic` is `claude-sonnet-5-5` (the spec said `claude-opus-4-5`). The comment in `lib/aiProvider.ts` gives the reason: Sonnet is strong enough for an autopsy and costs a user paying with their own key less than Opus.
- **Other models:** the requirement, design and task text now list `gpt-5`, `gemini-2.5-flash` and `deepseek-flash`, as the first note above already said. Gemini's entry is a fallback.
- **Routes:** they pass `target.model` and `target.baseURL` from `resolveAiTarget` to `callAi`, not `DEFAULT_MODEL[provider]`, so the server's custom service uses `AI_MODEL`.

### Added after the spec (2026-12-02, Claude Code)

- **Server fallback can be any OpenAI-compatible service.** When `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` are all set, they are used instead of `ANTHROPIC_API_KEY`, so the demo can run on a DeepSeek model hosted by an inference cloud. A user's own key still wins. The choice is the pure, tested `resolveAiTarget`, which uses `resolveApiKey` and `selectProvider` inside; routes call it instead of those two directly.
- **The custom service gets 8,192 output tokens and no provider-specific fields**, since its quirks are unknown.
- **Tool-call fallback:** if an OpenAI-compatible host answers a tool request with HTTP 400, the call is retried once with the schema in the system prompt (`jsonInsteadOfTool`) and the reply is read as JSON. `parseModelJson` now also skips `<think>` blocks and words around the JSON object.
- **Checked:** with `AI_BASE_URL` set to Nebius Token Factory and a fake key, `/api/parse-rejection` returned the "credentials were refused" message, so the custom path reaches the host. Not checked with a real key.
