# API Route Conventions

All API routes (`app/api/**/route.ts`) must follow these patterns. The helpers live in `lib/apiHelpers.ts` and `lib/aiProvider.ts`.

## Which key and provider

- Call `resolveAiTarget(userKeyFrom(body), providerFrom(body), process.env)`. It returns who answers: the user's own key and chosen provider first; then the server's OpenAI-compatible service when `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` are all set; then `ANTHROPIC_API_KEY`. If it returns `null`, return `missingKeyResponse()` straight away.
- `resolveApiKey` and `selectProvider` are the tested building blocks inside it; don't repeat their logic in a route.
- Never log the request body or the key. Some providers echo part of a rejected key in their error message, so `callAi` logs only error names and statuses.
- Right after resolving the target, call `limitServerKey(request.headers, body)`. It throws a 429 CoronerError once an address has used the shared server key 40 times in an hour (`lib/rateLimit.ts`); requests with the user's own key are never limited.

## Input validation

- Cap every user-supplied text field with `capText(value, maxLength)` (`MAX_SHORT_TEXT` for names, `MAX_LONG_TEXT` for notes and emails) before it reaches a model.
- A list from the client goes through a tested sanitiser that caps its length and every field, such as `sanitiseVerdictCases` (at most `MAX_VERDICT_CASES`, findings capped at `MAX_FINDING_TEXT`).

## Calling a model

- Call `callAi(target.provider, target.apiKey, { model: target.model, baseURL: target.baseURL, system, userMessage, maxTokens, tool? })`. Never import `@anthropic-ai/sdk` or `openai` in a route.
- A host that rejects tool calls is retried once with the schema in the system prompt (`jsonInsteadOfTool`), so always accept a `text` response too.
- A `tool_result` response is the structured answer; for a `text` response, try `parseModelJson(text)`.
- Validate every structured answer with its validator (`validateAutopsyReport`, `validateParsedRejection`, `validateVerdict`) whichever provider wrote it.

## Error responses

- For a user-facing failure, `throw new CoronerError(message, status)` with a message in the coroner voice that says what to do next. `callAi` already throws CoronerErrors for wrong keys (401), rate limits (429) and provider outages (503).
- Every route's `catch` returns `coronerErrorResponse(err, "<Route name>")`. Do not construct `NextResponse.json({ error: ... })` by hand in a route handler.

## What routes should not do

- Routes are thin: resolve the key, cap the inputs, call `callAi`, validate, and return JSON. Keep business logic in `lib/autopsy.ts` or `lib/types.ts`.
- No persistence. Routes never read from or write to IndexedDB or any other store.
