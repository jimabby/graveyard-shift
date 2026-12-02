# Requirements: Bring Your Own Key

## Introduction

Graveyard Shift ships with a server-side `ANTHROPIC_API_KEY` so the demo works without any setup. Some users want to use a different AI provider, or avoid having their requests routed through a shared server key. This feature lets them enter their own key for one of four providers (Claude, ChatGPT, Gemini, DeepSeek), stored entirely on their own device, and used instead of the server key for all AI calls. The server key remains available as a fallback when no user key is configured, keeping the demo working.

## Glossary

- **Provider** — one of `"anthropic"`, `"openai"`, `"gemini"`, `"deepseek"`. Stored in `AppSettings.aiProvider`.
- **User Key** — the user-entered API key stored in `AppSettings.userApiKey` in the Dexie settings table. Never sent to any server other than the chosen provider's own API.
- **Server Key** — the `ANTHROPIC_API_KEY` environment variable on the Next.js server. Used only when no User Key is configured; always Anthropic.
- **Active Key** — the key actually used for a request: the User Key if present, otherwise the Server Key.
- **AI Adapter** — a provider-agnostic async function interface in `lib/aiProvider.ts` that all three API routes call. Each provider has one implementation.
- **OpenAI-compatible adapter** — a single adapter implementation that handles ChatGPT (api.openai.com), Gemini (`generativelanguage.googleapis.com/v1beta/openai`), and DeepSeek (`api.deepseek.com`) using the `openai` npm package's configurable `baseURL`.
- **Anthropic adapter** — the existing `@anthropic-ai/sdk`-based implementation, now wrapped behind the same interface.
- **Settings Panel** — the expanded settings section in the existing `Toolbar`, where the user enters and forgets their key.

---

## Requirements

### Requirement 1: Provider and key stored in Dexie settings

**User Story:** As a job seeker, I want my AI provider choice and key stored on my own device, so they never leave my browser except to call the AI provider I chose.

#### Acceptance Criteria

1. `AppSettings` in `lib/types.ts` SHALL gain two new optional fields: `aiProvider?: AiProvider` and `userApiKey?: string`.
2. `AiProvider` SHALL be a string union type exported from `lib/types.ts`: `"anthropic" | "openai" | "gemini" | "deepseek"`.
3. `DEFAULT_SETTINGS` SHALL leave `aiProvider` and `userApiKey` undefined (the absent-key fallback path applies when they are not set).
4. The Dexie database in `lib/db.ts` SHALL be incremented to version 2 with an upgrade path that leaves existing records unchanged (no new indexes are needed; the new fields are optional on the existing `settings` store).
5. `userApiKey` SHALL never appear in any server log, server-side console statement, or HTTP response body. The routes receive it in the request body and pass it directly to the provider SDK; they do not log it.

---

### Requirement 2: Settings panel in the Toolbar

**User Story:** As a job seeker, I want a settings panel in the toolbar where I can choose my AI provider and paste my key, so I can switch without restarting the app.

#### Acceptance Criteria

1. The toolbar SHALL include a "⚙ Settings" toggle button that expands an inline settings panel below the toolbar row (not a modal).
2. The settings panel SHALL contain a provider selector: a row of four labelled buttons for Anthropic, ChatGPT, Gemini, and DeepSeek. The active provider SHALL be visually distinguished (same pattern as the status selector in `ApplicationForm`).
3. The settings panel SHALL contain an `<input type="password">` for the API key, labelled "API key", with placeholder text that names the provider's key format (e.g. "sk-ant-… for Anthropic"). The value SHALL be masked by default; a "Show / Hide" toggle SHALL reveal the plain text without changing the stored value.
4. The settings panel SHALL contain a "Save key" button that calls `handleUpdateSettings({ aiProvider, userApiKey })`. It SHALL be disabled when the key input is empty.
5. The settings panel SHALL contain a "Forget key" button that calls `handleUpdateSettings({ userApiKey: undefined })` and clears the input. It SHALL be visible only when a key is currently stored.
6. WHEN a key is stored, THE settings panel SHALL show a masked hint of the stored key (first 6 chars + "…") instead of a blank input, to confirm the key is saved without revealing it.
7. WHEN the provider selector changes, THE key input SHALL be cleared (the old key may not be valid for the new provider).
8. The settings panel SHALL use only `grave-*` colours and `font-spooky` / `font-body`. No inline hex values.
9. All inputs and buttons in the settings panel SHALL be keyboard-accessible with `focus-visible:ring-2 focus-visible:ring-grave-glow`.

---

### Requirement 3: AI adapter interface in lib/aiProvider.ts

**User Story:** As a developer, I want all provider-specific code behind one interface so that adding a fifth provider requires no changes to the route files.

#### Acceptance Criteria

1. `lib/aiProvider.ts` SHALL export an `AiAdapterRequest` interface and an `AiAdapterResponse` interface that are provider-agnostic.
2. `AiAdapterRequest` SHALL include: `model: string`, `system: string`, `userMessage: string`, `maxTokens: number`, and `tool?: { name: string; description: string; schema: Record<string, unknown> }`. When `tool` is present, the adapter calls Claude / the provider with tool use and returns the tool-use result object in the response. When `tool` is absent, the adapter calls without tools and returns the text content.
3. `AiAdapterResponse` SHALL be a discriminated union: `{ type: "tool_result"; result: unknown } | { type: "text"; text: string }`.
4. `lib/aiProvider.ts` SHALL export `callAi(provider: AiProvider, apiKey: string, request: AiAdapterRequest): Promise<AiAdapterResponse>`.
5. The Anthropic adapter inside `callAi` SHALL use `@anthropic-ai/sdk` with `tool_choice: { type: "auto" }`. It SHALL map `Anthropic.AuthenticationError`, `Anthropic.RateLimitError`, and other `Anthropic.APIError` subclasses to thrown errors with messages matching the existing `coronerErrorResponse` patterns in `lib/apiHelpers.ts`.
6. The OpenAI-compatible adapter inside `callAi` SHALL use the `openai` npm package (new dependency) with the appropriate `baseURL` per provider:
   - `"openai"`: default base URL (`https://api.openai.com/v1`)
   - `"gemini"`: `https://generativelanguage.googleapis.com/v1beta/openai/`
   - `"deepseek"`: `https://api.deepseek.com`
7. THE OpenAI-compatible adapter SHALL map HTTP 401 to an authentication error message, HTTP 429 to a rate-limit message, and other HTTP 4xx/5xx to a generic server error message, all matching the coroner voice from `coroner-voice.md`.
8. THE model name passed to the adapter SHALL be the caller's responsibility (the route files specify the model); the adapter does not hard-code model names.
9. For tool use on the OpenAI-compatible adapter, the adapter SHALL translate the `tool` field into an OpenAI `tools` array and set `tool_choice: { type: "function", function: { name: tool.name } }`. It SHALL extract the `function.arguments` JSON string from the first tool call, parse it, and return `{ type: "tool_result", result: parsedArgs }`.
10. `callAi` SHALL be the only place in the codebase that imports `openai` or `@anthropic-ai/sdk` for making AI calls.

---

### Requirement 4: Provider and key forwarded from client to routes

**User Story:** As a developer, I want the client to send the chosen provider and key with every AI request so the route can use the right SDK without touching server-side state.

#### Acceptance Criteria

1. Each of the three AI request handlers in `app/page.tsx` (`handleRequestAutopsy`, `handleDraftFollowUp`, and the equivalent for parse-rejection once that spec is implemented) SHALL read `settings.aiProvider` and `settings.userApiKey` and include them in the `fetch` body as `provider` and `userApiKey`.
2. THE client SHALL send `userApiKey` only when it is non-empty; an absent or empty value SHALL NOT be sent.
3. Each API route SHALL read `body.provider` and `body.userApiKey` from the parsed request body.
4. THE routes SHALL NOT validate or inspect the value of `userApiKey` beyond confirming it is a non-empty string when present. No logging.

---

### Requirement 5: Key resolution — user key takes precedence, server key is fallback

**User Story:** As a developer, I want a single pure function that decides which key to use, so the precedence rule is tested and not duplicated across three routes.

#### Acceptance Criteria

1. `lib/aiProvider.ts` SHALL export `resolveApiKey(userKey: string | undefined, serverKey: string | undefined): string | null`. It returns the user key when non-empty, the server key when non-empty, or `null` when both are absent or empty.
2. Each route SHALL call `resolveApiKey(body.userApiKey, process.env.ANTHROPIC_API_KEY)` to obtain the active key. If `resolveApiKey` returns `null`, the route SHALL return `missingKeyResponse()` (HTTP 500) immediately.
3. `resolveApiKey` SHALL be a pure function (no side effects, no I/O, no environment access).
4. WHEN a user key is present, THE route SHALL use the provider from `body.provider` (falling back to `"anthropic"` if absent or unrecognised). WHEN only the server key is present, THE route SHALL always use `"anthropic"` regardless of `body.provider`.
5. `lib/aiProvider.ts` SHALL export `selectProvider(bodyProvider: string | undefined, hasUserKey: boolean): AiProvider`. It returns `bodyProvider` cast to `AiProvider` when it is a recognised value and `hasUserKey` is true; otherwise returns `"anthropic"`.

---

### Requirement 6: Route changes — replace direct SDK calls with callAi

**User Story:** As a developer, I want all three routes to call `callAi` instead of constructing SDK clients directly, so provider switching works without duplicating logic.

#### Acceptance Criteria

1. `app/api/autopsy/route.ts` SHALL import `callAi`, `resolveApiKey`, and `selectProvider` from `lib/aiProvider.ts`. It SHALL remove its direct `Anthropic` client instantiation and replace the `client.messages.create(…)` call with `callAi(provider, key, request)`.
2. `app/api/follow-up/route.ts` SHALL apply the same substitution as requirement 6.1.
3. `app/api/parse-rejection/route.ts` (from the rejection-email-intake spec) SHALL be written using `callAi` from the start; it SHALL NOT instantiate an SDK client directly.
4. The model names passed to `callAi` SHALL be the per-provider defaults defined in `lib/aiProvider.ts` and exported as `DEFAULT_MODEL: Record<AiProvider, string>`:
   - `anthropic`: `"claude-sonnet-5-5"`
   - `openai`: `"gpt-5"`
   - `gemini`: `"gemini-2.5-flash"` (a fallback: the newest stable Flash model the key can use is looked up on each call)
   - `deepseek`: `"deepseek-flash"`
5. Routes SHALL pass the `model` of the target returned by `resolveAiTarget` as the `model` field in `AiAdapterRequest`. For a user key that is `DEFAULT_MODEL[provider]`; for the server's Anthropic key it is `DEFAULT_MODEL.anthropic`; for the server's custom service it is `AI_MODEL`.
6. `missingKeyResponse` in `lib/apiHelpers.ts` SHALL continue to exist but its check for `process.env.ANTHROPIC_API_KEY` SHALL be superseded in routes that use `resolveApiKey`; `missingKeyResponse` SHALL remain for any path that has not yet been migrated.

---

### Requirement 7: Validators pass for all providers

**User Story:** As a job seeker, I want the same structured autopsy and rejection-parsing output regardless of which AI provider I use, so the app behaves consistently.

#### Acceptance Criteria

1. The `/api/autopsy` route SHALL call `validateAutopsyReport` on the tool-use result regardless of which provider produced it. If validation fails, it SHALL return the existing `coronerErrorResponse` message ("The coroner's report failed validation — the examination was inconclusive.").
2. The `/api/parse-rejection` route SHALL call `validateParsedRejection` on the tool-use result regardless of provider. If validation fails, it SHALL return the existing `coronerErrorResponse`.
3. The `/api/follow-up` route does not use a validator (it returns free-form text), so no change is needed for validation.
4. The tool/function schemas passed to `callAi` SHALL be the same objects already defined in `lib/autopsy.ts` (`AUTOPSY_SCHEMA`) and the parse-rejection schema; the adapter is responsible for translating them into the provider's native format.

---

### Requirement 8: Error mapping per provider

**User Story:** As a job seeker, I want clear, in-character error messages when my key is wrong or rate-limited, regardless of which provider I'm using.

#### Acceptance Criteria

1. WHEN any provider returns an authentication error (HTTP 401 or SDK `AuthenticationError`), `callAi` SHALL throw an error whose message reads: "The coroner's credentials were refused. Check that your API key is correct, then try again."
2. WHEN any provider returns a rate-limit error (HTTP 429 or SDK `RateLimitError`), `callAi` SHALL throw an error whose message reads: "The coroner is overwhelmed with bodies. Wait a minute and try again."
3. WHEN any provider returns a server error (HTTP 5xx), `callAi` SHALL throw an error whose message reads: "The morgue is closed for repairs. Try again in a few minutes."
4. All thrown errors from `callAi` SHALL be caught by the existing try/catch in each route and returned through `coronerErrorResponse`, preserving the existing error-surfacing chain. `callAi` itself does NOT call `coronerErrorResponse`; it throws plain `Error` instances.
5. `coronerErrorResponse` in `lib/apiHelpers.ts` SHALL be updated to also catch plain `Error` instances (in addition to Anthropic SDK errors) and return them with status 500 when the message is a known coroner-voice string, or with a generic fallback message otherwise.

---

### Requirement 9: openai package added as a dependency

**User Story:** As a developer, I want the OpenAI-compatible adapter to use the official `openai` npm package so that authentication, retries, and type safety are handled consistently.

#### Acceptance Criteria

1. `package.json` SHALL list `openai` as a production dependency at `^4.x` (the latest 4.x release at the time of implementation).
2. The `openai` package SHALL be imported only in `lib/aiProvider.ts`. No other file SHALL import from `openai` directly.
3. `@anthropic-ai/sdk` SHALL continue to be imported only in `lib/aiProvider.ts` (moved from `lib/apiHelpers.ts` and the route files).

---

### Requirement 10: Property-based tests

**User Story:** As a developer, I want property-based tests for `resolveApiKey` and `selectProvider` so that the precedence and selection rules are verified against all possible inputs.

#### Acceptance Criteria

1. `__tests__/properties.test.ts` SHALL import `resolveApiKey` and `selectProvider` from `lib/aiProvider.ts`.
2. A property test SHALL assert that `resolveApiKey` returns the user key whenever it is a non-empty string, regardless of the server key value.
3. A property test SHALL assert that `resolveApiKey` returns the server key whenever the user key is absent or empty and the server key is non-empty.
4. A property test SHALL assert that `resolveApiKey` returns `null` when both the user key and the server key are absent or empty.
5. A property test SHALL assert that `selectProvider` returns `"anthropic"` whenever `hasUserKey` is `false`, regardless of `bodyProvider`.
6. A property test SHALL assert that `selectProvider` returns `"anthropic"` for any `bodyProvider` value that is not a member of the `AiProvider` union, even when `hasUserKey` is `true`.
7. A property test SHALL assert that `selectProvider` returns the recognised `bodyProvider` value when `hasUserKey` is `true` and `bodyProvider` is a valid `AiProvider`.
