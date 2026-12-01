import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { validateAutopsyReport, AUTOPSY_SCHEMA } from "@/lib/autopsy";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { role, company, stage, notes, rejectionEmail } = body;

    if (!role || !stage) {
      return NextResponse.json(
        { error: "role and stage are required" },
        { status: 400 }
      );
    }

    // Cap inputs to stay within token limits (Requirement 6.1, 6.2)
    const truncatedNotes = (notes || "").slice(0, 5000);
    const truncatedRejectionEmail = (rejectionEmail || "").slice(0, 5000);

    const context = [
      `Role: ${role}`,
      `Company: ${company || "unknown"}`,
      `Stage reached before rejection: ${stage}`,
      truncatedNotes ? `Candidate notes: ${truncatedNotes}` : null,
      truncatedRejectionEmail
        ? `Rejection email received:\n${truncatedRejectionEmail}`
        : null,
    ]
      .filter(Boolean)
      .join("\n\n");

    const response = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 16000,
      system: `You are Dr. Cornelius Grimsby, a darkly funny Victorian coroner who specialises in the post-mortem analysis of failed job applications. You write autopsy reports that are equal parts wit and genuine wisdom. Your voice is theatrical and slightly macabre, but always kind and constructive — you are helping the living avoid the same fate.

RULES:
- Never insult the candidate personally.
- Never invent facts not present in the input. If evidence is thin, say the evidence is inconclusive.
- Keep the epitaph to 60 characters or fewer.
- The preventionPlan must contain exactly 3 concrete, specific actions (not vague platitudes).
- contributingFactors: 1–3 items. lessons: 1–3 items.
- Write causeOfDeath as one complete sentence.
- Respond ONLY with valid JSON matching the provided schema.`,
      messages: [
        {
          role: "user",
          content: `Please conduct an autopsy on the following failed job application:\n\n${context}`,
        },
      ],
      tools: [
        {
          name: "autopsy_report",
          description: "Structured autopsy report for a failed job application",
          input_schema: AUTOPSY_SCHEMA,
        },
      ],
      tool_choice: { type: "auto" },
    });

    // Extract tool use result
    const toolUse = response.content.find((block) => block.type === "tool_use");
    if (toolUse && toolUse.type === "tool_use") {
      const report = toolUse.input as Record<string, unknown>;

      // Clamp epitaph
      if (typeof report.epitaph === "string" && report.epitaph.length > 60) {
        report.epitaph = report.epitaph.slice(0, 57) + "...";
      }

      // Validate before returning (Requirement 5.4, 5.5)
      if (!validateAutopsyReport(report)) {
        return NextResponse.json(
          {
            error:
              "The coroner's report failed validation — the examination was inconclusive.",
          },
          { status: 500 }
        );
      }

      return NextResponse.json(report);
    }

    // Fallback: try parsing text content as JSON
    const textBlock = response.content.find((block) => block.type === "text");
    if (textBlock && textBlock.type === "text") {
      try {
        const parsed = JSON.parse(textBlock.text);
        if (parsed.epitaph && parsed.epitaph.length > 60) {
          parsed.epitaph = parsed.epitaph.slice(0, 57) + "...";
        }

        // Validate before returning (Requirement 5.4, 5.5)
        if (!validateAutopsyReport(parsed)) {
          return NextResponse.json(
            {
              error:
                "The coroner's report failed validation — the examination was inconclusive.",
            },
            { status: 500 }
          );
        }

        return NextResponse.json(parsed);
      } catch {
        // fall through
      }
    }

    return NextResponse.json(
      {
        error:
          "The coroner's quill ran dry — no structured report was produced.",
      },
      { status: 500 }
    );
  } catch (err: unknown) {
    console.error("Autopsy API error:", err);
    const message =
      err instanceof Error ? err.message : "An unknown error occurred";
    return NextResponse.json(
      { error: `The coroner's examination failed: ${message}` },
      { status: 500 }
    );
  }
}
