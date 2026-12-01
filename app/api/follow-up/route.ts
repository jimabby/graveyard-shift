import { NextRequest, NextResponse } from "next/server";
import {
  callAi,
  CoronerError,
  DEFAULT_MODEL,
  resolveApiKey,
  selectProvider,
} from "@/lib/aiProvider";
import {
  capText,
  coronerErrorResponse,
  missingKeyResponse,
  providerFrom,
  userKeyFrom,
  MAX_LONG_TEXT,
  MAX_SHORT_TEXT,
} from "@/lib/apiHelpers";

export const maxDuration = 60;

// Follow-ups go to real recruiters: plain and professional, no spooky voice (coroner-voice.md)
const SYSTEM = `You are a professional career coach helping job seekers draft polite, brief follow-up emails after going silent in an interview process. Write emails that are warm, professional, and no longer than 100 words. Never be pushy or desperate. Use the candidate's voice (first person). Output only the email body — no subject line, no metadata, no commentary.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const userKey = userKeyFrom(body);
    const key = resolveApiKey(userKey, process.env.ANTHROPIC_API_KEY);
    if (!key) return missingKeyResponse();
    const provider = selectProvider(providerFrom(body), !!userKey);

    const role = capText(body.role, MAX_SHORT_TEXT);
    const company = capText(body.company, MAX_SHORT_TEXT);
    const stage = capText(body.stage, MAX_SHORT_TEXT);
    const notes = capText(body.notes, MAX_LONG_TEXT);
    const daysSince =
      typeof body.daysSince === "number" && Number.isFinite(body.daysSince)
        ? Math.max(0, Math.round(body.daysSince))
        : null;

    if (!role || !company || !stage) {
      throw new CoronerError(
        "The ghost needs a company, role and stage before it can write. Fill them in and try again.",
        400
      );
    }

    const response = await callAi(provider, key, {
      model: DEFAULT_MODEL[provider],
      system: SYSTEM,
      userMessage: `Draft a polite follow-up email for this situation:
Company: ${company}
Role: ${role}
Stage: ${stage}
Days since last contact: ${daysSince ?? "unknown"}
${notes ? `Context notes: ${notes}` : ""}

Write a brief, professional follow-up email body.`,
      maxTokens: 16000,
    });

    const draft = response.type === "text" ? response.text.trim() : "";
    if (!draft) {
      throw new CoronerError(
        "The ghost's quill froze mid-sentence. Try drafting again in a moment."
      );
    }

    return NextResponse.json({ draft });
  } catch (err: unknown) {
    return coronerErrorResponse(err, "Follow-up");
  }
}
