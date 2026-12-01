import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  capText,
  coronerErrorResponse,
  missingKeyResponse,
  MAX_LONG_TEXT,
  MAX_SHORT_TEXT,
} from "@/lib/apiHelpers";

export const maxDuration = 60;

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(request: NextRequest) {
  const noKey = missingKeyResponse();
  if (noKey) return noKey;

  try {
    const body = await request.json().catch(() => ({}));
    const role = capText(body.role, MAX_SHORT_TEXT);
    const company = capText(body.company, MAX_SHORT_TEXT);
    const stage = capText(body.stage, MAX_SHORT_TEXT);
    const notes = capText(body.notes, MAX_LONG_TEXT);
    const daysSince =
      typeof body.daysSince === "number" && Number.isFinite(body.daysSince)
        ? Math.max(0, Math.round(body.daysSince))
        : null;

    if (!role || !company || !stage) {
      return NextResponse.json(
        { error: "The ghost needs a company, role and stage before it can write. Fill them in and try again." },
        { status: 400 }
      );
    }

    const response = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 16000,
      system: `You are a professional career coach helping job seekers draft polite, brief follow-up emails after going silent in an interview process. Write emails that are warm, professional, and no longer than 100 words. Never be pushy or desperate. Use the candidate's voice (first person). Output only the email body — no subject line, no metadata, no commentary.`,
      messages: [
        {
          role: "user",
          content: `Draft a polite follow-up email for this situation:
Company: ${company}
Role: ${role}
Stage: ${stage}
Days since last contact: ${daysSince ?? "unknown"}
${notes ? `Context notes: ${notes}` : ""}

Write a brief, professional follow-up email body.`,
        },
      ],
    });

    const textBlock = response.content.find((block) => block.type === "text");
    const draft = textBlock?.type === "text" ? textBlock.text : "";

    return NextResponse.json({ draft });
  } catch (err: unknown) {
    return coronerErrorResponse(err, "Follow-up");
  }
}
