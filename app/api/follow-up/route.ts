import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { role, company, stage, daysSince, notes } = body;

    if (!role || !company || !stage) {
      return NextResponse.json(
        { error: "role, company, and stage are required" },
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
    console.error("Follow-up API error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to draft follow-up: ${message}` },
      { status: 500 }
    );
  }
}
