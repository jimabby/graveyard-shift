// ─── Helpers shared by the AI API routes ──────────────────────────────────────

import { NextResponse } from "next/server";
import { CORONER_MESSAGES, CoronerError } from "./aiProvider";
import { clientAddress, serverKeyLimiter } from "./rateLimit";

// The caps are pure, so they live (and are tested) in lib/types.ts
export { capText, MAX_LONG_TEXT, MAX_SHORT_TEXT } from "./types";

const KNOWN_MESSAGES = new Set<string>(Object.values(CORONER_MESSAGES));

/** 500 response used when there is neither a user key nor a server key */
export function missingKeyResponse(): NextResponse {
  return NextResponse.json(
    {
      error:
        "The coroner has no licence to practise. Enter your own API key under ⚙ Settings, or set a server key (ANTHROPIC_API_KEY, or AI_BASE_URL, AI_MODEL and AI_API_KEY) in .env.local or your Vercel project settings, then restart the server.",
    },
    { status: 500 }
  );
}

/**
 * Turns any error into an in-character JSON response. CoronerErrors carry a
 * user-safe message and status; other Errors pass through only if their message
 * is a known coroner message; anything else gets the generic message.
 * Logs only the error name and message, never the request body (it may hold a key).
 */
export function coronerErrorResponse(err: unknown, route: string): NextResponse {
  console.error(
    `${route} API error:`,
    err instanceof Error ? `${err.name}: ${err.message}` : "unknown error"
  );

  if (err instanceof CoronerError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof Error && KNOWN_MESSAGES.has(err.message)) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
  return NextResponse.json({ error: CORONER_MESSAGES.generic }, { status: 500 });
}

/** The request's own API key, when it sent a non-empty string. Never log it. */
export function userKeyFrom(body: Record<string, unknown>): string | undefined {
  return typeof body.userApiKey === "string" && body.userApiKey.length > 0
    ? body.userApiKey
    : undefined;
}

/** The provider the request asked for, when it sent a string */
export function providerFrom(body: Record<string, unknown>): string | undefined {
  return typeof body.provider === "string" ? body.provider : undefined;
}

/**
 * Throws a 429 CoronerError when this address has used the shared server key
 * too often in the last hour. Requests with the user's own key pass freely.
 */
export function limitServerKey(headers: Headers, body: Record<string, unknown>): void {
  if (userKeyFrom(body)) return;
  if (!serverKeyLimiter(clientAddress(headers))) {
    throw new CoronerError(
      "The coroner has examined enough bodies from your address for one hour. Try again later, or use your own AI key under ⚙ Settings.",
      429
    );
  }
}
