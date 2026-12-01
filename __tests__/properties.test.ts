import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  computeResurrectionDate,
  isGhost,
  isValidTransition,
  clampEpitaph,
  isGrave,
  buildNewApplication,
  buildMarkRejectedPatch,
  buildMarkAlivePatch,
  buildBuryGhostPatch,
  buildResurrectedApplication,
  getLocalDateString,
  isReadyToResurrect,
  exportData,
  importData,
  computeDashboardStats,
} from "@/lib/types";
import type {
  Application,
  ApplicationStatus,
  ApplicationStage,
  AutopsyReport,
  NewApplicationFields,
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

        // Mirror the local-date arithmetic used in computeResurrectionDate:
        // parse as local midnight (not UTC) by splitting the string manually.
        const [y, m, d] = dateOfDeath.split("-").map(Number);
        const start = new Date(y, m - 1, d);
        const expected = new Date(y, m - 1, d);
        expected.setMonth(expected.getMonth() + months);

        // Format as YYYY-MM-DD using local components, matching getLocalDateString.
        const pad = (n: number) => String(n).padStart(2, "0");
        const expectedStr = `${expected.getFullYear()}-${pad(expected.getMonth() + 1)}-${pad(expected.getDate())}`;

        expect(result).toBe(expectedStr);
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

// Feature: graveyard-shift-v2, Property 1: buildNewApplication Rejected sets death fields
describe("buildNewApplication — Rejected path", () => {
  it("sets dateOfDeath, stageOfDeath, and resurrectionDate when status=Rejected", () => {
    // Property: for any NewApplicationFields with status='Rejected' and a rejectionDate,
    // buildNewApplication returns an object with status=Rejected, dateOfDeath=rejectionDate,
    // stageOfDeath=fields.stage, resurrectionDate=computeResurrectionDate(rejectionDate, cooldownMonths)
    fc.assert(
      fc.property(
        isoDateArb,
        stageArb,
        cooldownMonthsArb,
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        fc.string(),
        fc.string(),
        (rejectionDate, stage, cooldownMonths, company, role, notes, rejectionEmail) => {
          const fields: NewApplicationFields = {
            company,
            role,
            dateApplied: rejectionDate,
            stage,
            status: "Rejected",
            notes,
            rejectionEmail,
            cooldownMonths,
            rejectionDate,
          };
          const settings = { defaultCooldownMonths: cooldownMonths };
          const result = buildNewApplication(fields, settings);

          expect(result.status).toBe("Rejected");
          expect(result.dateOfDeath).toBe(rejectionDate);
          expect(result.stageOfDeath).toBe(stage);
          expect(result.resurrectionDate).toBe(
            computeResurrectionDate(rejectionDate, cooldownMonths)
          );
        }
      )
    );
  });
});

// ─── 7. buildNewApplication Active path omits death fields ───────────────────
// Feature: graveyard-shift-v2, Property 2: buildNewApplication Active omits death fields

describe("buildNewApplication — Active path", () => {
  const activeFieldsArb: fc.Arbitrary<NewApplicationFields> = fc.record({
    company: fc.string({ minLength: 1, maxLength: 50 }),
    role: fc.string({ minLength: 1, maxLength: 50 }),
    dateApplied: isoDateArb,
    stage: stageArb,
    status: fc.constant("Active" as const),
    notes: fc.string(),
    rejectionEmail: fc.string(),
    cooldownMonths: cooldownMonthsArb,
  });

  it("omits dateOfDeath, stageOfDeath, and resurrectionDate when status is Active", () => {
    // Validates: Requirements 4.1
    fc.assert(
      fc.property(activeFieldsArb, (fields) => {
        const result = buildNewApplication(fields, {
          defaultCooldownMonths: fields.cooldownMonths,
        });
        expect(result.dateOfDeath).toBeUndefined();
        expect(result.stageOfDeath).toBeUndefined();
        expect(result.resurrectionDate).toBeUndefined();
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 3: buildMarkRejectedPatch valid transition
describe("buildMarkRejectedPatch", () => {
  // Only Active and Ghosted can transition to Rejected
  const rejectableAppArb: fc.Arbitrary<Omit<Application, "id">> = fc.record({
    company: fc.string({ minLength: 1, maxLength: 50 }),
    role: fc.string({ minLength: 1, maxLength: 50 }),
    dateApplied: isoDateArb,
    stage: stageArb,
    status: fc.constantFrom<ApplicationStatus>("Active", "Ghosted"),
    notes: fc.string(),
    rejectionEmail: fc.string(),
    cooldownMonths: cooldownMonthsArb,
    lastUpdated: fc
      .date({ min: new Date(2020, 0, 1), max: new Date(2030, 0, 1) })
      .map((d) => d.toISOString()),
  });

  it("produces valid transition and correct fields", () => {
    // **Validates: Requirements 4.2**
    fc.assert(
      fc.property(rejectableAppArb, isoDateArb, (appBase, rejectionDate) => {
        const app = appBase as Application;
        // Precondition: transition must be valid (always true for Active/Ghosted → Rejected)
        expect(isValidTransition(app.status, "Rejected")).toBe(true);

        const patch = buildMarkRejectedPatch(app, rejectionDate);

        expect(patch).toEqual({
          status: "Rejected",
          dateOfDeath: rejectionDate,
          stageOfDeath: app.stage,
          resurrectionDate: computeResurrectionDate(
            rejectionDate,
            app.cooldownMonths
          ),
        });
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 5: buildMarkAlivePatch status and timestamp
// Validates: Requirements 4.4
describe("buildMarkAlivePatch", () => {
  it("sets status to Active and updates lastUpdated to a valid ISO datetime", () => {
    fc.assert(
      fc.property(baseAppArb, (appBase) => {
        const app = appBase as Application;
        const before = new Date();
        const patch = buildMarkAlivePatch(app);

        // Status must be Active
        expect(patch.status).toBe("Active");

        // lastUpdated must be a valid ISO datetime
        expect(typeof patch.lastUpdated).toBe("string");
        const parsed = new Date(patch.lastUpdated!);
        expect(isNaN(parsed.getTime())).toBe(false);

        // Timestamp must not predate the moment before the call
        expect(parsed.getTime()).toBeGreaterThanOrEqual(before.getTime());
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 4: buildBuryGhostPatch Ghosted transition
describe("buildBuryGhostPatch", () => {
  // Only Active and Ghosted can transition to Ghosted
  const buryableAppArb: fc.Arbitrary<Omit<Application, "id">> = fc.record({
    company: fc.string({ minLength: 1, maxLength: 50 }),
    role: fc.string({ minLength: 1, maxLength: 50 }),
    dateApplied: isoDateArb,
    stage: stageArb,
    status: fc.constantFrom<ApplicationStatus>("Active", "Ghosted"),
    notes: fc.string(),
    rejectionEmail: fc.string(),
    cooldownMonths: cooldownMonthsArb,
    lastUpdated: fc
      .date({ min: new Date(2020, 0, 1), max: new Date(2030, 0, 1) })
      .map((d) => d.toISOString()),
  });

  it("produces a Ghosted patch with today's dateOfDeath and correct resurrectionDate", () => {
    // **Validates: Requirements 4.3**
    fc.assert(
      fc.property(buryableAppArb, (appBase) => {
        const app = appBase as Application;
        const today = getLocalDateString();
        const patch = buildBuryGhostPatch(app);
        expect(patch.status).toBe("Ghosted");
        expect(patch.dateOfDeath).toBe(today);
        expect(patch.resurrectionDate).toBe(
          computeResurrectionDate(patch.dateOfDeath!, app.cooldownMonths)
        );
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 7: No resurrectionDate without dateOfDeath
describe("No resurrectionDate without dateOfDeath", () => {
  // Sub-property a: Active new application never gets a resurrectionDate
  it("buildNewApplication with Active status never sets resurrectionDate", () => {
    // Validates: Requirement 3.2
    const activeFieldsArb: fc.Arbitrary<NewApplicationFields> = fc.record({
      company: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.string({ minLength: 1, maxLength: 50 }),
      dateApplied: isoDateArb,
      stage: stageArb,
      status: fc.constant("Active" as const),
      notes: fc.string(),
      rejectionEmail: fc.string(),
      cooldownMonths: cooldownMonthsArb,
    });

    fc.assert(
      fc.property(activeFieldsArb, cooldownMonthsArb, (fields, defaultCooldown) => {
        const result = buildNewApplication(fields, {
          defaultCooldownMonths: defaultCooldown,
        });
        expect(result.resurrectionDate).toBeUndefined();
      })
    );
  });

  // Sub-property b: buildMarkAlivePatch never includes a resurrectionDate key
  it("buildMarkAlivePatch result never contains a resurrectionDate key", () => {
    // Validates: Requirement 3.2
    fc.assert(
      fc.property(baseAppArb, (appBase) => {
        const app = appBase as Application;
        const patch = buildMarkAlivePatch(app);
        expect(Object.prototype.hasOwnProperty.call(patch, "resurrectionDate")).toBe(false);
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 8: validateAutopsyReport accepts valid reports
import { validateAutopsyReport } from "@/lib/autopsy";

describe("validateAutopsyReport — accepts all valid reports", () => {
  it("returns true for every valid AutopsyReport generated by validAutopsyArb", () => {
    // **Validates: Property 8**
    fc.assert(
      fc.property(validAutopsyArb, (report) => {
        expect(validateAutopsyReport(report)).toBe(true);
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 6: buildResurrectedApplication fields
describe("buildResurrectedApplication", () => {
  const graveArb: fc.Arbitrary<Application> = fc
    .record({
      id: fc.integer({ min: 1 }),
      company: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.string({ minLength: 1, maxLength: 50 }),
      dateApplied: isoDateArb,
      stage: stageArb,
      status: fc.constantFrom<ApplicationStatus>("Rejected", "Ghosted"),
      notes: fc.string(),
      rejectionEmail: fc.string(),
      cooldownMonths: cooldownMonthsArb,
      lastUpdated: fc
        .date({ min: new Date(2020, 0, 1), max: new Date(2030, 0, 1) })
        .map((d) => d.toISOString()),
    })
    .map((r) => r as Application);

  const checklistArb = fc.array(fc.boolean());

  it("returns Active status, correct parentGraveId, checklist, required fields, and no death fields", () => {
    // **Validates: Requirements 4.5**
    fc.assert(
      fc.property(graveArb, checklistArb, (grave, checklist) => {
        const result = buildResurrectedApplication(grave, checklist);

        // Status must be Active
        expect(result.status).toBe("Active");

        // parentGraveId must match grave.id
        expect(result.parentGraveId).toBe(grave.id);

        // preventionPlanChecklist must deeply equal checklist
        expect(result.preventionPlanChecklist).toEqual(checklist);

        // Required fields must be present
        expect(typeof result.company).toBe("string");
        expect(typeof result.role).toBe("string");
        expect(typeof result.stage).toBe("string");
        expect(typeof result.dateApplied).toBe("string");
        expect(typeof result.lastUpdated).toBe("string");
        expect(typeof result.cooldownMonths).toBe("number");

        // Death fields must be absent
        expect(result.dateOfDeath).toBeUndefined();
        expect(result.stageOfDeath).toBeUndefined();
        expect(result.resurrectionDate).toBeUndefined();
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 10: Input truncation never exceeds 5000 chars
describe("input truncation (autopsy route inline slice)", () => {
  it("truncated string never exceeds 5000 characters", () => {
    // Validates: Requirements 6.1, 6.2
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(s.slice(0, 5000).length).toBeLessThanOrEqual(5000);
      })
    );
  });

  it("strings at or under 5000 chars are unchanged by truncation", () => {
    // Validates: Requirements 6.1, 6.2
    fc.assert(
      fc.property(fc.string({ maxLength: 5000 }), (s) => {
        expect(s.slice(0, 5000)).toBe(s);
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 9: validateAutopsyReport rejects incomplete objects

describe("validateAutopsyReport — rejects incomplete objects", () => {
  // Arbitrary that generates an object missing at least one required field.
  // Each field is wrapped in fc.option (which can produce null/undefined),
  // but we filter to keep only cases where at least one field is absent.
  const incompleteAutopsyArb = fc
    .record({
      causeOfDeath: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
      fatalWound: fc.option(fc.string({ minLength: 1 }), { nil: undefined }),
      contributingFactors: fc.option(
        fc.array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 3 }),
        { nil: undefined }
      ),
      lessons: fc.option(
        fc.array(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 3 }),
        { nil: undefined }
      ),
      preventionPlan: fc.option(
        fc.tuple(
          fc.string({ minLength: 1 }),
          fc.string({ minLength: 1 }),
          fc.string({ minLength: 1 })
        ).map((t) => Array.from(t) as string[]),
        { nil: undefined }
      ),
      epitaph: fc.option(fc.string({ maxLength: 60 }), { nil: undefined }),
    })
    .filter(
      (obj) =>
        obj.causeOfDeath === undefined ||
        obj.fatalWound === undefined ||
        obj.contributingFactors === undefined ||
        obj.lessons === undefined ||
        obj.preventionPlan === undefined ||
        obj.epitaph === undefined
    );

  it("returns false without throwing for any object missing at least one required field", () => {
    // **Validates: Requirements 5.1**
    fc.assert(
      fc.property(incompleteAutopsyArb, (partial) => {
        expect(() => validateAutopsyReport(partial)).not.toThrow();
        expect(validateAutopsyReport(partial)).toBe(false);
      })
    );
  });

  it("returns false for completely empty object", () => {
    expect(() => validateAutopsyReport({})).not.toThrow();
    expect(validateAutopsyReport({})).toBe(false);
  });

  it("returns false for null and non-object values without throwing", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.integer(),
          fc.string(),
          fc.boolean()
        ),
        (value) => {
          expect(() => validateAutopsyReport(value)).not.toThrow();
          expect(validateAutopsyReport(value)).toBe(false);
        }
      )
    );
  });
});

// Feature: graveyard-shift-v2, Property 11: getLocalDateString returns YYYY-MM-DD
describe("getLocalDateString", () => {
  it("returns a string matching YYYY-MM-DD for any date", () => {
    // **Validates: Property 11**
    fc.assert(
      fc.property(
        fc.date({ min: new Date(2000, 0, 1), max: new Date(2050, 11, 31) }),
        (date) => {
          const result = getLocalDateString(date);
          expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          expect(result).toBe(date.toLocaleDateString("en-CA"));
        }
      )
    );
  });
});

// Feature: graveyard-shift-v2, Property 12: isReadyToResurrect iff resurrectionDate ≤ today
describe("isReadyToResurrect", () => {
  it("returns true iff resurrectionDate <= today for any YYYY-MM-DD string", () => {
    // **Validates: Property 12**
    fc.assert(
      fc.property(
        baseAppArb,
        isoDateArb,
        (appBase, resurrectionDate) => {
          const app = { ...(appBase as Application), resurrectionDate };
          const today = getLocalDateString();
          const expected = resurrectionDate <= today;
          expect(isReadyToResurrect(app)).toBe(expected);
        }
      )
    );
  });

  it("returns false when resurrectionDate is undefined", () => {
    fc.assert(
      fc.property(baseAppArb, (appBase) => {
        const app = { ...(appBase as Application), resurrectionDate: undefined };
        expect(isReadyToResurrect(app)).toBe(false);
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 13: computeResurrectionDate correct calendar month
describe("computeResurrectionDate — correct calendar month", () => {
  it("returns YYYY-MM-DD, is not before the input date, and lands on the correct calendar month with year adjustment", () => {
    // **Validates: Property 13**
    fc.assert(
      fc.property(isoDateArb, cooldownMonthsArb, (dateStr, months) => {
        const result = computeResurrectionDate(dateStr, months);

        // Must match YYYY-MM-DD format
        expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);

        // Must not be before the input date (lexicographic comparison is valid for ISO dates)
        expect(result >= dateStr).toBe(true);

        // Mirror the exact Date.setMonth arithmetic the production function uses.
        // setMonth can overflow into the next month when the day doesn't exist in the
        // target month (e.g. Jan 29 + 1 month → Mar 1 in a non-leap year), so we
        // cannot use naive totalMonths / 12 arithmetic for the expected value.
        const [iy, im, id] = dateStr.split("-").map(Number);
        const expected = new Date(iy, im - 1, id);
        expected.setMonth(expected.getMonth() + months);

        const pad = (n: number) => String(n).padStart(2, "0");
        const expectedStr = `${expected.getFullYear()}-${pad(expected.getMonth() + 1)}-${pad(expected.getDate())}`;

        expect(result).toBe(expectedStr);
      })
    );
  });
});

// Feature: graveyard-shift-v2, Property 15: exportData / importData round-trip
describe("exportData / importData round-trip", () => {
  it("importData(exportData(apps)) deeply equals apps for any array of applications", () => {
    // **Validates: Property 15**
    fc.assert(
      fc.property(
        fc.array(baseAppArb, { minLength: 0, maxLength: 20 }),
        (apps) => {
          const castApps = apps as Application[];
          expect(importData(exportData(castApps))).toEqual(castApps);
        }
      )
    );
  });
});

// Feature: graveyard-shift-v2, Property 14: computeDashboardStats byStage sums to totalGraves
describe("computeDashboardStats — byStage sums to totalGraves", () => {
  it("sum of byStage values equals totalGraves", () => {
    // **Validates: Property 14**
    fc.assert(
      fc.property(
        fc.array(baseAppArb, { minLength: 0, maxLength: 20 }),
        (apps) => {
          const castApps = apps as Application[];
          const stats = computeDashboardStats(castApps);

          const byStageSum = Object.values(stats.byStage).reduce(
            (acc, n) => acc + n,
            0
          );
          expect(byStageSum).toBe(stats.totalGraves);
        }
      )
    );
  });

  it("rejected + ghosted equals totalGraves", () => {
    // **Validates: Property 14**
    fc.assert(
      fc.property(
        fc.array(baseAppArb, { minLength: 0, maxLength: 20 }),
        (apps) => {
          const castApps = apps as Application[];
          const stats = computeDashboardStats(castApps);

          expect(stats.rejected + stats.ghosted).toBe(stats.totalGraves);
        }
      )
    );
  });
});
