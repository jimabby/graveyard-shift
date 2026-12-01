# API Route Conventions

All API routes (`app/api/**/route.ts`) must follow these patterns. The helpers live in `lib/apiHelpers.ts`.

## Input validation

- Check for a missing or invalid `ANTHROPIC_API_KEY` with `missingKeyResponse()`. Call it before doing any other work so the route fails fast with a consistent error shape.
- Cap every user-supplied text field with `capText(value, maxLength)` before passing it to Claude. This prevents oversized prompts and enforces a known upper bound on token usage.

## Error responses

- Return all error responses through `coronerErrorResponse(message, status?)`. This keeps error shape consistent across routes and maintains the coroner voice for any client-side display.
- Do not construct `NextResponse.json({ error: ... })` by hand in a route handler; use `coronerErrorResponse` instead.

## What routes should not do

- Routes are thin: build a prompt, call Claude, extract the tool-use result, clamp the epitaph if present, and return JSON. Keep business logic in `lib/autopsy.ts` or `lib/types.ts`.
- No persistence. Routes never read from or write to IndexedDB or any other store.
