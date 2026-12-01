import { NextRequest, NextResponse } from "next/server";
import { validateAutopsyReport, AUTOPSY_SCHEMA } from "@/lib/autopsy";
import { clampEpitaph, parseModelJson } from "@/lib/types";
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

// Give the model time to finish a full report before the platform times out
export const maxDuration = 60;

const SYSTEM = `You are Dr. Cornelius Grimsby, a darkly funny Victorian coroner who specialises in the post-mortem analysis of failed job applications. You write autopsy reports that are equal parts wit and genuine wisdom. Your voice is theatrical and slightly macabre, but always kind and constructive — you are helping the living avoid the same fate.

RULES:
- Never insult the candidate personally.
- Never invent facts not present in the input. If evidence is thin, say the evidence is inconclusive.
- Keep the epitaph to 60 characters or fewer.
- The preventionPlan must contain exactly 3 concrete, specific actions (not vague platitudes).
- contributingFactors: 1–3 items. lessons: 1–3 items.
- Write causeOfDeath as one complete sentence.
- Respond ONLY with valid JSON matching the provided schema.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    // User key first, server key as fallback (bring-your-own-key Requirement 5)
    const userKey = userKeyFrom(body);
    const key = resolveApiKey(userKey, process.env.ANTHROPIC_API_KEY);
    if (!key) return missingKeyResponse();
    const provider = selectProvider(providerFrom(body), !!userKey);

    // Cap every input so a public deployment can't be fed unbounded text (Requirement 6)
    const role = capText(body.role, MAX_SHORT_TEXT);
    const company = capText(body.company, MAX_SHORT_TEXT);
    const stage = capText(body.stage, MAX_SHORT_TEXT);
    const truncatedNotes = capText(body.notes, MAX_LONG_TEXT);
    const truncatedRejectionEmail = capText(body.rejectionEmail, MAX_LONG_TEXT);

    if (!role || !stage) {
      throw new CoronerError(
        "The coroner needs at least a role and a stage to examine. Fill them in and try again.",
        400
      );
    }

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

    const response = await callAi(provider, key, {
      model: DEFAULT_MODEL[provider],
      system: SYSTEM,
      userMessage: `Please conduct an autopsy on the following failed job application:\n\n${context}`,
      maxTokens: 16000,
      tool: {
        name: "autopsy_report",
        description: "Structured autopsy report for a failed job application",
        schema: AUTOPSY_SCHEMA,
      },
    });

    // Tool result, or JSON written as text as a fallback
    const report =
      response.type === "tool_result" ? response.result : parseModelJson(response.text);

    if (report === null || typeof report !== "object") {
      throw new CoronerError(
        "The coroner's quill ran dry — no structured report was produced. Try again."
      );
    }

    const r = report as Record<string, unknown>;
    if (typeof r.epitaph === "string") r.epitaph = clampEpitaph(r.epitaph);

    // Validate whichever provider wrote it (Requirement 5.4, 5.5; BYOK Requirement 7)
    if (!validateAutopsyReport(r)) {
      throw new CoronerError(
        "The coroner's report failed validation — the examination was inconclusive."
      );
    }

    return NextResponse.json(r);
  } catch (err: unknown) {
    return coronerErrorResponse(err, "Autopsy");
  }
}
