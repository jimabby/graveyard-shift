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
