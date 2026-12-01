// ─── Helpers shared by the AI API routes ──────────────────────────────────────

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

// The caps are pure, so they live (and are tested) in lib/types.ts
export { capText, MAX_LONG_TEXT, MAX_SHORT_TEXT } from "./types";

/** 500 response used when the server has no API key configured */
export function missingKeyResponse(): NextResponse | null {
  if (process.env.ANTHROPIC_API_KEY) return null;
  return NextResponse.json(
    {
      error:
        "The coroner has no licence to practise. Set ANTHROPIC_API_KEY in .env.local (or your Vercel project settings) and restart the server.",
    },
    { status: 500 }
  );
}

/**
 * Logs the real error on the server and returns an in-character message
 * that says what went wrong and what to do next.
 */
export function coronerErrorResponse(err: unknown, route: string): NextResponse {
  console.error(`${route} API error:`, err);

  let status = 500;
  let error = "The coroner's quill ran dry. Check your connection and try again.";

  if (err instanceof Anthropic.AuthenticationError) {
    status = 401;
    error =
      "The coroner's credentials were refused. Check that ANTHROPIC_API_KEY is correct, then try again.";
  } else if (err instanceof Anthropic.RateLimitError) {
    status = 429;
    error = "The coroner is overwhelmed with bodies. Wait a minute and try again.";
  } else if (err instanceof Anthropic.APIError && (err.status ?? 0) >= 500) {
    status = 503;
    error = "The morgue is closed for repairs. Try again in a few minutes.";
  }

  return NextResponse.json({ error }, { status });
}
