// ─── Autopsy schema and validator ────────────────────────────────────────────

export type { AutopsyReport } from './types';

// JSON schema used for Claude tool use
export const AUTOPSY_SCHEMA = {
  type: "object" as const,
  properties: {
    causeOfDeath: {
      type: "string",
      description: "One sentence summarising why this application failed.",
    },
    fatalWound: {
      type: "string",
      description: "The single most critical factor that ended this application.",
    },
    contributingFactors: {
      type: "array",
      items: { type: "string" },
      minItems: 1,
      maxItems: 3,
      description: "1–3 secondary factors that contributed to the rejection.",
    },
    lessons: {
      type: "array",
      items: { type: "string" },
      minItems: 1,
      maxItems: 3,
      description: "1–3 actionable lessons the candidate should take away.",
    },
    preventionPlan: {
      type: "array",
      items: { type: "string" },
      minItems: 3,
      maxItems: 3,
      description: "Exactly 3 concrete, specific actions the candidate can take to avoid this fate next time.",
    },
    epitaph: {
      type: "string",
      maxLength: 60,
      description: "A short, darkly poetic epitaph for the tombstone — maximum 60 characters.",
    },
  },
  required: [
    "causeOfDeath",
    "fatalWound",
    "contributingFactors",
    "lessons",
    "preventionPlan",
    "epitaph",
  ],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

function isArrayOfNonEmptyStrings(v: unknown, min: number, max: number): boolean {
  if (!Array.isArray(v)) return false;
  if (v.length < min || v.length > max) return false;
  return v.every(isNonEmptyString);
}

// ─── Validator ────────────────────────────────────────────────────────────────

import type { AutopsyReport } from './types';

/**
 * Pure type guard for AutopsyReport. Never throws.
 * Returns true only when every field is present and correctly typed.
 */
export function validateAutopsyReport(value: unknown): value is AutopsyReport {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;

  if (!isNonEmptyString(v.causeOfDeath)) return false;
  if (!isNonEmptyString(v.fatalWound)) return false;
  if (!isArrayOfNonEmptyStrings(v.contributingFactors, 1, 3)) return false;
  if (!isArrayOfNonEmptyStrings(v.lessons, 1, 3)) return false;
  if (!isArrayOfNonEmptyStrings(v.preventionPlan, 3, 3)) return false;
  if (typeof v.epitaph !== "string") return false;

  return true;
}

// ─── Rejection email intake (rejection-email-intake spec) ─────────────────────

import type { ParsedRejection } from "./types";

/** Tool schema for POST /api/parse-rejection. Every field is required; "" means not stated. */
export const PARSE_REJECTION_SCHEMA = {
  type: "object" as const,
  properties: {
    company: {
      type: "string",
      description: "Hiring company name, exactly as stated in the email. Empty string if not found.",
    },
    role: {
      type: "string",
      description: "Job title, exactly as stated. Empty string if not found.",
    },
    stageReached: {
      type: "string",
      description:
        "One of: Applied, Recruiter screen, Technical interview, Final round. Empty string if the email doesn't make the stage clear.",
    },
    rejectionDate: {
      type: "string",
      description: "Date the rejection was sent, as YYYY-MM-DD. Empty string if the email doesn't show a full date.",
    },
    confidence: {
      type: "string",
      enum: ["high", "medium", "low"],
      description: "Overall confidence in the extraction.",
    },
  },
  required: ["company", "role", "stageReached", "rejectionDate", "confidence"],
};

const CONFIDENCE = ["high", "medium", "low"];

/**
 * Pure type guard for ParsedRejection. Never throws.
 * Fields other than confidence may be empty: the email may not say.
 */
export function validateParsedRejection(value: unknown): value is ParsedRejection {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.company === "string" &&
    typeof v.role === "string" &&
    typeof v.stageReached === "string" &&
    typeof v.rejectionDate === "string" &&
    typeof v.confidence === "string" &&
    CONFIDENCE.includes(v.confidence)
  );
}

// ─── The coroner's verdict across autopsies (POST /api/verdict) ──────────────

import type { CoronerVerdict } from "./types";

/** Tool schema for POST /api/verdict */
export const VERDICT_SCHEMA = {
  type: "object" as const,
  properties: {
    pattern: {
      type: "string",
      maxLength: 80,
      description: "A short headline naming the cause that keeps recurring, at most 80 characters.",
    },
    verdict: {
      type: "string",
      description:
        "Two or three short sentences (at most 60 words) in the coroner's voice: what keeps killing these applications, citing how many of the cases share it.",
    },
    advice: {
      type: "array",
      items: { type: "string" },
      minItems: 3,
      maxItems: 3,
      description: "Exactly 3 concrete actions that would break the pattern, each at most 25 words.",
    },
  },
  required: ["pattern", "verdict", "advice"],
};

/** Pure type guard for CoronerVerdict. Never throws. */
export function validateVerdict(value: unknown): value is CoronerVerdict {
  if (value === null || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    isNonEmptyString(v.pattern) &&
    isNonEmptyString(v.verdict) &&
    isArrayOfNonEmptyStrings(v.advice, 3, 3)
  );
}
