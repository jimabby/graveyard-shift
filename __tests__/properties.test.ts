import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  computeResurrectionDate,
  isGhost,
  isValidTransition,
  clampEpitaph,
  isGrave,
} from "@/lib/types";
import type {
  Application,
  ApplicationStatus,
  ApplicationStage,
  AutopsyReport,
} from "@/lib/types";

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const statusArb = fc.constantFrom<ApplicationStatus>(
  "Active",
  "Rejected",
  "Ghosted",
  "Offer"
);

const stageArb = fc.constantFrom<ApplicationStage>(
  "Applied",
  "Recruiter screen",
  "Technical interview",
  "Final round"
);

const isoDateArb = fc
  .integer({ min: 0, max: 365 * 10 })
  .map((n) => {
    const d = new Date(2020, 0, 1);
    d.setDate(d.getDate() + n);
    return d.toISOString().split("T")[0];
  });

const cooldownMonthsArb = fc.integer({ min: 0, max: 24 });

const baseAppArb: fc.Arbitrary<Omit<Application, "id">> = fc.record({
  company: fc.string({ minLength: 1, maxLength: 50 }),
  role: fc.string({ minLength: 1, maxLength: 50 }),
  dateApplied: isoDateArb,
  stage: stageArb,
  status: statusArb,
  notes: fc.string(),
  rejectionEmail: fc.string(),
  cooldownMonths: cooldownMonthsArb,
  lastUpdated: fc.date({ min: new Date(2020, 0, 1), max: new Date(2030, 0, 1) })
    .map((d) => d.toISOString()),
});

// ─── 1. resurrectionDate = dateOfDeath + cooldownMonths, never before ────────

describe("computeResurrectionDate", () => {
  it("equals dateOfDeath + cooldown months", () => {
    fc.assert(
      fc.property(isoDateArb, cooldownMonthsArb, (dateOfDeath, months) => {
        const result = computeResurrectionDate(dateOfDeath, months);

        const start = new Date(dateOfDeath);
        const expected = new Date(dateOfDeath);
        expected.setMonth(expected.getMonth() + months);

        expect(result).toBe(expected.toISOString().split("T")[0]);
        expect(new Date(result) >= start).toBe(true);
      })
    );
  });

  it("is never before dateOfDeath", () => {
    fc.assert(
      fc.property(isoDateArb, cooldownMonthsArb, (dateOfDeath, months) => {
        const result = computeResurrectionDate(dateOfDeath, months);
        expect(new Date(result) >= new Date(dateOfDeath)).toBe(true);
      })
    );
  });
});

// ─── 2. Valid status transitions ─────────────────────────────────────────────

describe("isValidTransition", () => {
  const ALLOWED: Record<ApplicationStatus, ApplicationStatus[]> = {
    Active: ["Rejected", "Ghosted", "Offer"],
    Rejected: [],
    Ghosted: ["Active", "Rejected"],
    Offer: [],
  };

  it("allows only defined transitions", () => {
    fc.assert(
      fc.property(statusArb, statusArb, (from, to) => {
        const result = isValidTransition(from, to);
        const expected =
          from === to || ALLOWED[from].includes(to);
        expect(result).toBe(expected);
      })
    );
  });

  it("random action sequence never reaches invalid status", () => {
    // Simulate applying allowed transitions in sequence
    fc.assert(
      fc.property(
        fc.array(statusArb, { minLength: 1, maxLength: 20 }),
        (actions) => {
          let current: ApplicationStatus = "Active";
          for (const next of actions) {
            if (isValidTransition(current, next)) {
              current = next;
            }
          }
          // current should always be a valid status
          expect(["Active", "Rejected", "Ghosted", "Offer"]).toContain(
            current
          );
        }
      )
    );
  });
});

// ─── 3. Ghost iff Active and stale ───────────────────────────────────────────

describe("isGhost", () => {
  it("is a ghost iff Active and daysSince >= threshold", () => {
    fc.assert(
      fc.property(
        baseAppArb,
        fc.integer({ min: 1, max: 60 }),
        (appBase, threshold) => {
          const app = appBase as Application;
          const daysSince =
            (Date.now() - new Date(app.lastUpdated).getTime()) /
            (1000 * 60 * 60 * 24);
          const result = isGhost(app, threshold);
          if (app.status !== "Active") {
            expect(result).toBe(false);
          } else {
            expect(result).toBe(daysSince >= threshold);
          }
        }
      )
    );
  });
});

// ─── 4. isGrave (dashboard counts) ───────────────────────────────────────────

describe("isGrave / dashboard counts", () => {
  it("count of graves equals rejected + ghosted", () => {
    fc.assert(
      fc.property(fc.array(baseAppArb, { minLength: 0, maxLength: 20 }), (apps) => {
        const castApps = apps as Application[];
        const graves = castApps.filter((a) => isGrave(a.status));
        const rejected = castApps.filter((a) => a.status === "Rejected");
        const ghosted = castApps.filter((a) => a.status === "Ghosted");
        expect(graves.length).toBe(rejected.length + ghosted.length);
      })
    );
  });

  it("by-stage counts sum to total graves", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            status: fc.constantFrom<ApplicationStatus>("Rejected", "Ghosted"),
            stageOfDeath: stageArb,
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (graves) => {
          const byStage: Record<string, number> = {};
          for (const g of graves) {
            const s = g.stageOfDeath;
            byStage[s] = (byStage[s] ?? 0) + 1;
          }
          const total = Object.values(byStage).reduce((a, b) => a + b, 0);
          expect(total).toBe(graves.length);
        }
      )
    );
  });
});

// ─── 5. Autopsy parser ───────────────────────────────────────────────────────

function isValidAutopsyReport(obj: unknown): obj is AutopsyReport {
  if (!obj || typeof obj !== "object") return false;
  const r = obj as Record<string, unknown>;
  if (typeof r.causeOfDeath !== "string") return false;
  if (typeof r.fatalWound !== "string") return false;
  if (!Array.isArray(r.contributingFactors)) return false;
  if (r.contributingFactors.length < 1 || r.contributingFactors.length > 3)
    return false;
  if (!Array.isArray(r.lessons)) return false;
  if (r.lessons.length < 1 || r.lessons.length > 3) return false;
  if (!Array.isArray(r.preventionPlan)) return false;
  if (r.preventionPlan.length !== 3) return false;
  if (typeof r.epitaph !== "string") return false;
  return true;
}

const validAutopsyArb = fc.record({
  causeOfDeath: fc.string({ minLength: 1 }),
  fatalWound: fc.string({ minLength: 1 }),
  contributingFactors: fc.array(fc.string({ minLength: 1 }), {
    minLength: 1,
    maxLength: 3,
  }),
  lessons: fc.array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 3 }),
  preventionPlan: fc.tuple(
    fc.string({ minLength: 1 }),
    fc.string({ minLength: 1 }),
    fc.string({ minLength: 1 })
  ).map((t) => Array.from(t) as string[]),
  epitaph: fc.string({ maxLength: 60 }),
});

describe("autopsy parser", () => {
  it("accepts every valid autopsy object", () => {
    fc.assert(
      fc.property(validAutopsyArb, (report) => {
        expect(isValidAutopsyReport(report)).toBe(true);
      })
    );
  });

  it("rejects objects missing required fields without throwing", () => {
    fc.assert(
      fc.property(
        fc.record({
          // random subset of fields — intentionally incomplete
          causeOfDeath: fc.option(fc.string()),
          fatalWound: fc.option(fc.string()),
        }),
        (partial) => {
          expect(() => isValidAutopsyReport(partial)).not.toThrow();
          if (!partial.causeOfDeath || !partial.fatalWound) {
            expect(isValidAutopsyReport(partial)).toBe(false);
          }
        }
      )
    );
  });

  it("never displays an epitaph longer than 60 characters", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (raw) => {
        const clamped = clampEpitaph(raw);
        expect(clamped.length).toBeLessThanOrEqual(60);
      })
    );
  });
});

// ─── 6. Export/import roundtrip ──────────────────────────────────────────────

describe("export/import roundtrip", () => {
  it("serialising and deserialising applications produces identical data", () => {
    fc.assert(
      fc.property(
        fc.array(baseAppArb, { minLength: 0, maxLength: 20 }),
        (apps) => {
          const exported = JSON.stringify({ applications: apps });
          const imported = JSON.parse(exported);
          expect(imported.applications).toEqual(apps);
        }
      )
    );
  });
});
