// POST /api/verdict
// Reads the findings of several autopsies and names the pattern that keeps
// killing the applications. Stores nothing.

import { NextRequest, NextResponse } from "next/server";
import { VERDICT_SCHEMA, validateVerdict } from "@/lib/autopsy";
import { MIN_VERDICT_CASES, parseModelJson, sanitiseVerdictCases } from "@/lib/types";
import { callAi, CoronerError, resolveAiTarget } from "@/lib/aiProvider";
import {
  coronerErrorResponse,
  limitServerKey,
  missingKeyResponse,
  providerFrom,
  userKeyFrom,
} from "@/lib/apiHelpers";

export const maxDuration = 60;

const SYSTEM = `You are Dr. Cornelius Grimsby, a darkly funny Victorian coroner who specialises in failed job applications. You are handed the findings of several autopsies on one candidate's applications. Your task is to find the pattern: the cause that keeps recurring.

RULES:
- Use only the findings given. Never invent facts, companies or numbers.
- pattern: a short headline (at most 80 characters) naming the recurring cause.
- verdict: two or three short sentences, at most 60 words in all, kind first and funny second. Say how many of the cases share the pattern.
- If no cause recurs, say so honestly in the verdict and name the closest thing to a pattern.
- advice: exactly 3 concrete, specific actions that would break the pattern, not platitudes; each at most 25 words.
- Never insult the candidate.
- Respond ONLY with valid JSON matching the provided schema.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const target = resolveAiTarget(userKeyFrom(body), providerFrom(body), process.env);
    if (!target) return missingKeyResponse();
    limitServerKey(request.headers, body);

    // Caps every finding and keeps at most MAX_VERDICT_CASES (api-routes.md, input validation)
    const cases = sanitiseVerdictCases(body.cases);
    if (cases.length < MIN_VERDICT_CASES) {
      throw new CoronerError(
        `The coroner needs at least ${MIN_VERDICT_CASES} autopsies to see a pattern. Request more autopsies, then ask again.`,
        400
      );
    }

    const findings = cases
      .map((c, i) =>
        [
          `Case ${i + 1}: ${c.role || "unknown role"} at ${c.company || "unknown company"}, died at: ${c.stage || "unknown stage"}`,
          `Cause of death: ${c.causeOfDeath}`,
          `Fatal wound: ${c.fatalWound}`,
          c.contributingFactors.length > 0
            ? `Contributing factors: ${c.contributingFactors.join("; ")}`
            : null,
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n");

    const response = await callAi(target.provider, target.apiKey, {
      model: target.model,
      baseURL: target.baseURL,
      system: SYSTEM,
      userMessage: `Here are the findings of ${cases.length} autopsies. What keeps killing these applications?\n\n${findings}`,
      maxTokens: 8000,
      tool: {
        name: "coroner_verdict",
        description: "The pattern across several autopsies of failed job applications",
        schema: VERDICT_SCHEMA,
      },
    });

    const verdict =
      response.type === "tool_result" ? response.result : parseModelJson(response.text);

    if (!validateVerdict(verdict)) {
      throw new CoronerError(
        "The coroner could not reach a verdict — the evidence would not settle. Try again."
      );
    }

    return NextResponse.json({
      pattern: verdict.pattern.slice(0, 120),
      verdict: verdict.verdict,
      advice: verdict.advice,
    });
  } catch (err: unknown) {
    return coronerErrorResponse(err, "Verdict");
  }
}
