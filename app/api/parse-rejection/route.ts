// POST /api/parse-rejection (rejection-email-intake spec, Requirement 3)
// Reads a pasted rejection email and returns the facts it states. Stores nothing.

import { NextRequest, NextResponse } from "next/server";
import { PARSE_REJECTION_SCHEMA, validateParsedRejection } from "@/lib/autopsy";
import { parseModelJson } from "@/lib/types";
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
} from "@/lib/apiHelpers";

export const maxDuration = 60;

const SYSTEM = `You read job rejection emails and extract facts for a job-application tracker.

RULES:
- Use only facts stated in the email. Never invent or guess company names, job titles or dates.
- Use an empty string for any field the email does not state.
- company: the hiring company's name exactly as written. Not the job board, applicant-tracking system or recruiting agency, unless it is the only company named.
- role: the job title exactly as written.
- stageReached: one of "Applied", "Recruiter screen", "Technical interview", "Final round", only when the email makes the stage clear (for example, it thanks the candidate for interviewing with the engineering team). Otherwise an empty string.
- rejectionDate: YYYY-MM-DD, only when the email shows the full date it was sent. Otherwise an empty string.
- confidence: "high" when company and role are both clearly stated, "medium" when one is missing or unclear, "low" when neither is clear.
- Call the parse_rejection tool with your answer.`;

const INCONCLUSIVE =
  "The examination was inconclusive — the email did not yield a readable report. Try again or fill in the fields manually.";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const userKey = userKeyFrom(body);
    const key = resolveApiKey(userKey, process.env.ANTHROPIC_API_KEY);
    if (!key) return missingKeyResponse();
    const provider = selectProvider(providerFrom(body), !!userKey);

    const email = capText(body.email, MAX_LONG_TEXT);
    if (!email.trim()) {
      throw new CoronerError(
        "The coroner requires a specimen. Paste the rejection email first.",
        400
      );
    }

    const response = await callAi(provider, key, {
      model: DEFAULT_MODEL[provider],
      system: SYSTEM,
      userMessage: `Extract the facts from this rejection email:\n\n<email>\n${email}\n</email>`,
      maxTokens: 1024,
      tool: {
        name: "parse_rejection",
        description: "Facts extracted from a job rejection email",
        schema: PARSE_REJECTION_SCHEMA,
      },
    });

    const parsed =
      response.type === "tool_result" ? response.result : parseModelJson(response.text);

    if (!validateParsedRejection(parsed)) throw new CoronerError(INCONCLUSIVE);

    return NextResponse.json(parsed);
  } catch (err: unknown) {
    return coronerErrorResponse(err, "Parse-rejection");
  }
}
