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
  parseLocalDate,
  formatLocalDate,
  daysSince,
  capText,
  MAX_LONG_TEXT,
  MAX_SHORT_TEXT,
} from "@/lib/types";
import type {
  Application,
  ApplicationStatus,
  ApplicationStage,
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
        // Compare as local dates: new Date("YYYY-MM-DD") is UTC midnight,
        // which is the previous evening west of Greenwich
        expect(parseLocalDate(result) >= start).toBe(true);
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
});

// ─── 5. Autopsy reports (validator tests: Properties 8 and 9 below) ──────────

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

describe("clampEpitaph", () => {
  it("never displays an epitaph longer than 60 characters", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (raw) => {
        const clamped = clampEpitaph(raw);
        expect(clamped.length).toBeLessThanOrEqual(60);
      })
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
describe("capText (input caps used by both API routes)", () => {
  it("never returns more than the limit", () => {
    // Validates: Requirements 6.1, 6.2
    fc.assert(
      fc.property(fc.string({ maxLength: 12000 }), (s) => {
        expect(capText(s, MAX_LONG_TEXT).length).toBeLessThanOrEqual(MAX_LONG_TEXT);
        expect(capText(s, MAX_SHORT_TEXT).length).toBeLessThanOrEqual(MAX_SHORT_TEXT);
      })
    );
  });

  it("leaves strings at or under the limit unchanged", () => {
    // Validates: Requirements 6.1, 6.2
    fc.assert(
      fc.property(fc.string({ maxLength: MAX_LONG_TEXT }), (s) => {
        expect(capText(s, MAX_LONG_TEXT)).toBe(s);
      })
    );
  });

  it("turns non-strings into an empty string without throwing", () => {
    fc.assert(
      fc.property(fc.anything().filter((v) => typeof v !== "string"), (v) => {
        expect(capText(v, MAX_LONG_TEXT)).toBe("");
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

// ─── Local calendar dates (display) ───────────────────────────────────────────
// Run with TZ=America/New_York to catch dates read as UTC midnight,
// which display one day early west of Greenwich.

describe("parseLocalDate / formatLocalDate", () => {
  it("round-trips every YYYY-MM-DD string through the local calendar", () => {
    fc.assert(
      fc.property(isoDateArb, (dateStr) => {
        expect(getLocalDateString(parseLocalDate(dateStr))).toBe(dateStr);
      })
    );
  });

  it("displays the same day of the month that was stored", () => {
    fc.assert(
      fc.property(isoDateArb, (dateStr) => {
        const day = String(Number(dateStr.slice(8, 10)));
        expect(formatLocalDate(dateStr, { day: "numeric" })).toBe(day);
      })
    );
  });

  it("formats a known date in full", () => {
    expect(formatLocalDate("2026-11-03")).toBe("November 3, 2026");
  });
});

describe("daysSince", () => {
  it("counts whole days between a timestamp and now", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3650 }), (days) => {
        const now = Date.UTC(2026, 11, 1, 12);
        const then = new Date(now - days * 86400000).toISOString();
        expect(daysSince(then, now)).toBe(days);
      })
    );
  });
});

// ─── Import checks ───────────────────────────────────────────────────────────

describe("importData — checks every record", () => {
  it("strips ids so the database can assign new ones", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(baseAppArb, fc.integer({ min: 1 })), { maxLength: 10 }),
        (pairs) => {
          const withIds = pairs.map(([app, id]) => ({ ...app, id }));
          const imported = importData({ applications: withIds });
          expect(imported).toHaveLength(withIds.length);
          for (const app of imported) expect(app).not.toHaveProperty("id");
        }
      )
    );
  });

  it("skips records with a missing or malformed required field, keeps the rest", () => {
    // Values that are invalid for every required field
    const anyField = fc.tuple(
      fc.constantFrom("company", "role", "dateApplied", "stage", "status", "lastUpdated"),
      fc.constantFrom<unknown>(undefined, null, 42, "")
    );
    // A non-empty string is a fine company name, but not a date, stage or status
    const dateOrEnumField = fc.tuple(
      fc.constantFrom("dateApplied", "stage", "status", "lastUpdated"),
      fc.constantFrom<unknown>("not-a-date-or-enum", "2026-13-45")
    );
    fc.assert(
      fc.property(
        baseAppArb,
        baseAppArb,
        fc.oneof(anyField, dateOrEnumField),
        (good, bad, [field, badValue]) => {
          const broken = { ...bad, [field]: badValue };
          const imported = importData({ applications: [good, broken] });
          expect(imported).toEqual([good]);
        }
      )
    );
  });

  it("drops a malformed autopsy but keeps the application", () => {
    fc.assert(
      fc.property(baseAppArb, (app) => {
        const [imported] = importData({
          applications: [{ ...app, autopsy: { causeOfDeath: 7 } }],
        });
        expect(imported).toEqual(app);
        expect(imported).not.toHaveProperty("autopsy");
      })
    );
  });

  it("throws a readable error for anything that isn't an export file", () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(null),
          fc.integer(),
          fc.string(),
          fc.array(fc.anything()),
          fc.record({ applications: fc.oneof(fc.integer(), fc.string(), fc.constant(null)) })
        ),
        (payload) => {
          expect(() => importData(payload)).toThrow(/applications/);
        }
      )
    );
  });
});

// ─── rejection-email-intake spec, Requirement 10 ─────────────────────────────

import { validateParsedRejection } from "@/lib/autopsy";
import {
  findMatchingActiveApplication,
  buildIntakeInitialValues,
  parseModelJson,
} from "@/lib/types";
import type { ParsedRejection } from "@/lib/types";

const confidenceArb = fc.constantFrom<ParsedRejection["confidence"]>("high", "medium", "low");

const validParsedRejectionArb: fc.Arbitrary<ParsedRejection> = fc.record({
  company: fc.string(),
  role: fc.string(),
  stageReached: fc.string(),
  rejectionDate: fc.string(),
  confidence: confidenceArb,
});

/** Independent statement of "valid", used only to judge fc.anything() values */
function isValidParsedRejectionShape(v: unknown): boolean {
  if (v === null || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    ["company", "role", "stageReached", "rejectionDate"].every((k) => typeof r[k] === "string") &&
    ["high", "medium", "low"].includes(r.confidence as string)
  );
}

describe("validateParsedRejection", () => {
  it("Property A: accepts every object with all five fields and a valid confidence", () => {
    fc.assert(
      fc.property(validParsedRejectionArb, (parsed) => {
        expect(validateParsedRejection(parsed)).toBe(true);
      })
    );
  });

  it("Property B: rejects, without throwing, objects missing a field or with a bad confidence", () => {
    const incompleteArb = fc
      .record({
        company: fc.option(fc.string(), { nil: undefined }),
        role: fc.option(fc.string(), { nil: undefined }),
        stageReached: fc.option(fc.string(), { nil: undefined }),
        rejectionDate: fc.option(fc.string(), { nil: undefined }),
        confidence: fc.option(fc.oneof(confidenceArb, fc.string()), { nil: undefined }),
      })
      .filter((o) => !isValidParsedRejectionShape(o));
    fc.assert(
      fc.property(incompleteArb, (value) => {
        expect(() => validateParsedRejection(value)).not.toThrow();
        expect(validateParsedRejection(value)).toBe(false);
      })
    );
    fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(() => validateParsedRejection(value)).not.toThrow();
        expect(validateParsedRejection(value)).toBe(isValidParsedRejectionShape(value));
      })
    );
  });
});

describe("findMatchingActiveApplication", () => {
  // Company names with at least one visible character
  const companyArb = fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim().length > 0);
  const variantArb = (company: string) =>
    fc
      .tuple(
        fc.array(fc.boolean(), { minLength: company.length, maxLength: company.length }),
        fc.constantFrom("", " ", "  ", "\t"),
        fc.constantFrom("", " ", "\n")
      )
      .map(
        ([upper, before, after]) =>
          before +
          [...company].map((ch, i) => (upper[i] ? ch.toUpperCase() : ch.toLowerCase())).join("") +
          after
      );

  it("Property C: finds the Active application from any casing or surrounding whitespace", () => {
    fc.assert(
      fc.property(
        baseAppArb,
        companyArb.chain((company) => fc.tuple(fc.constant(company), variantArb(company))),
        fc.array(baseAppArb, { maxLength: 5 }),
        (base, [company, variant], others) => {
          // Only test variants that differ from the name by case and outer whitespace alone
          fc.pre(variant.trim().toLowerCase() === company.trim().toLowerCase());
          const target = { ...base, company, status: "Active" as const } as Application;
          // Make sure no other Active application has the same company, so target is the match
          const rest = others.map((o) =>
            o.status === "Active" && o.company.trim().toLowerCase() === company.trim().toLowerCase()
              ? { ...o, status: "Rejected" as const }
              : o
          ) as Application[];
          expect(findMatchingActiveApplication(variant, [...rest, target])).toBe(target);
        }
      )
    );
  });

  it("Property D: returns undefined when no Active application has that company", () => {
    fc.assert(
      fc.property(companyArb, fc.array(baseAppArb, { maxLength: 10 }), (company, apps) => {
        const key = company.trim().toLowerCase();
        const noMatch = apps.filter(
          (a) => !(a.status === "Active" && a.company.trim().toLowerCase() === key)
        ) as Application[];
        expect(findMatchingActiveApplication(company, noMatch)).toBeUndefined();
      })
    );
  });
});

describe("buildIntakeInitialValues", () => {
  it("prefills Rejected, keeps the pasted email, uses today for a missing or bad date, and only known stages", () => {
    fc.assert(
      fc.property(
        validParsedRejectionArb,
        fc.oneof(isoDateArb, fc.string()),
        fc.oneof(stageArb, fc.string()),
        fc.string(),
        (parsed, date, stage, email) => {
          const today = "2026-12-01";
          const values = buildIntakeInitialValues(
            { ...parsed, rejectionDate: date, stageReached: stage },
            email,
            today
          );
          expect(values.status).toBe("Rejected");
          expect(values.rejectionEmail).toBe(email);
          const realDate =
            /^\d{4}-\d{2}-\d{2}$/.test(date) && getLocalDateString(parseLocalDate(date)) === date;
          expect(values.rejectionDate).toBe(realDate ? date : today);
          const knownStages = ["Applied", "Recruiter screen", "Technical interview", "Final round"];
          expect(values.stage).toBe(knownStages.includes(stage) ? stage : undefined);
        }
      )
    );
  });
});

describe("parseModelJson", () => {
  it("reads JSON with or without a json code fence, and returns null for non-JSON", () => {
    const fence = "`".repeat(3);
    fc.assert(
      fc.property(fc.jsonValue(), fc.boolean(), (value, fenced) => {
        const text = JSON.stringify(value);
        const input = fenced ? `${fence}json\n${text}\n${fence}` : text;
        expect(parseModelJson(input)).toEqual(JSON.parse(text));
      })
    );
    expect(parseModelJson("The coroner declines to answer.")).toBeNull();
  });
});

// ─── bring-your-own-key spec, Requirement 10 ─────────────────────────────────

import {
  resolveApiKey,
  selectProvider,
  buildOpenAiCompatibleParams,
  pickGeminiModel,
  AI_PROVIDERS,
} from "@/lib/aiProvider";

describe("resolveApiKey", () => {
  const emptyArb = fc.constantFrom<string | undefined>(undefined, "");

  it("returns the user key whenever it is non-empty", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.option(fc.string(), { nil: undefined }),
        (user, server) => {
          expect(resolveApiKey(user, server)).toBe(user);
        }
      )
    );
  });

  it("returns the server key when the user key is absent or empty", () => {
    fc.assert(
      fc.property(emptyArb, fc.string({ minLength: 1 }), (user, server) => {
        expect(resolveApiKey(user, server)).toBe(server);
      })
    );
  });

  it("returns null when both are absent or empty", () => {
    fc.assert(
      fc.property(emptyArb, emptyArb, (user, server) => {
        expect(resolveApiKey(user, server)).toBeNull();
      })
    );
  });
});

describe("selectProvider", () => {
  const providerArb = fc.constantFrom(...AI_PROVIDERS);

  it("returns anthropic whenever there is no user key", () => {
    fc.assert(
      fc.property(fc.option(fc.oneof(providerArb, fc.string()), { nil: undefined }), (p) => {
        expect(selectProvider(p, false)).toBe("anthropic");
      })
    );
  });

  it("returns anthropic for an unrecognised provider, even with a user key", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !(AI_PROVIDERS as string[]).includes(s)),
        (p) => {
          expect(selectProvider(p, true)).toBe("anthropic");
        }
      )
    );
  });

  it("returns the requested provider when it is recognised and there is a user key", () => {
    fc.assert(
      fc.property(providerArb, (p) => {
        expect(selectProvider(p, true)).toBe(p);
      })
    );
  });
});

describe("buildOpenAiCompatibleParams (provider quirks)", () => {
  const requestArb = fc.record({
    model: fc.constant("unused"),
    system: fc.string(),
    userMessage: fc.string(),
    maxTokens: fc.integer({ min: 1, max: 20000 }),
    tool: fc.option(
      fc.record({
        name: fc.stringMatching(/^[a-z_]{1,20}$/),
        description: fc.string(),
        schema: fc.constant({ type: "object", properties: {} } as Record<string, unknown>),
      }),
      { nil: undefined }
    ),
  });
  const compatibleArb = fc.constantFrom<"openai" | "gemini" | "deepseek">("openai", "gemini", "deepseek");

  it("forces the named tool when there is one, and sends system then user messages", () => {
    fc.assert(
      fc.property(compatibleArb, requestArb, (provider, req) => {
        const p = buildOpenAiCompatibleParams(provider, "m", req);
        const messages = p.messages as { role: string; content: string }[];
        expect(messages.map((m) => m.role)).toEqual(["system", "user"]);
        if (req.tool) {
          expect(p.tool_choice).toEqual({ type: "function", function: { name: req.tool.name } });
        } else {
          expect(p.tools).toBeUndefined();
        }
      })
    );
  });

  it("gpt-5 gets max_completion_tokens, never max_tokens; DeepSeek has thinking off and at most 8192; Gemini at least 8192", () => {
    fc.assert(
      fc.property(requestArb, (req) => {
        const gpt = buildOpenAiCompatibleParams("openai", "gpt-5", req);
        expect(gpt.max_tokens).toBeUndefined();
        expect(gpt.max_completion_tokens).toBeGreaterThan(req.maxTokens);

        const ds = buildOpenAiCompatibleParams("deepseek", "deepseek-flash", req);
        expect(ds.thinking).toEqual({ type: "disabled" });
        expect(ds.max_tokens).toBeLessThanOrEqual(8192);

        const gem = buildOpenAiCompatibleParams("gemini", "gemini-2.5-flash", req);
        expect(gem.max_tokens).toBeGreaterThanOrEqual(8192);
      })
    );
  });
});

describe("pickGeminiModel", () => {
  it("picks the newest stable Flash model, comparing versions part by part", () => {
    expect(
      pickGeminiModel([
        "gemini-2.5-flash",
        "gemini-3.8-flash",
        "gemini-3.10-flash",
        "gemini-3.10-flash-lite",
        "gemini-4.0-flash-preview",
        "gemini-3.10-pro",
      ])
    ).toBe("gemini-3.10-flash");
    expect(pickGeminiModel(["gemini-2.5-pro"])).toBe("");
  });
});

// ─── Server fallback: any OpenAI-compatible service ──────────────────────────

import { resolveAiTarget, jsonInsteadOfTool, DEFAULT_MODEL } from "@/lib/aiProvider";

describe("resolveAiTarget", () => {
  const keyArb = fc.string({ minLength: 1, maxLength: 40 });
  const maybeArb = fc.option(keyArb, { nil: undefined });
  const envArb = fc.record({
    ANTHROPIC_API_KEY: maybeArb,
    AI_BASE_URL: maybeArb,
    AI_MODEL: maybeArb,
    AI_API_KEY: maybeArb,
  });

  it("a user key always wins, with the provider the user chose", () => {
    fc.assert(
      fc.property(keyArb, fc.constantFrom(...AI_PROVIDERS), envArb, (userKey, provider, env) => {
        expect(resolveAiTarget(userKey, provider, env)).toEqual({
          provider,
          apiKey: userKey,
          model: DEFAULT_MODEL[provider],
        });
      })
    );
  });

  it("without a user key, a complete AI_* setting beats ANTHROPIC_API_KEY", () => {
    fc.assert(
      fc.property(keyArb, keyArb, keyArb, maybeArb, (base, model, key, anthropic) => {
        const env = { AI_BASE_URL: base, AI_MODEL: model, AI_API_KEY: key, ANTHROPIC_API_KEY: anthropic };
        expect(resolveAiTarget(undefined, "openai", env)).toEqual({
          provider: "custom",
          apiKey: key,
          model,
          baseURL: base,
        });
      })
    );
  });

  it("an incomplete AI_* setting is ignored: Anthropic if its key is set, otherwise null", () => {
    fc.assert(
      fc.property(envArb, maybeArb, (env, anthropic) => {
        fc.pre(!(env.AI_BASE_URL && env.AI_MODEL && env.AI_API_KEY));
        const target = resolveAiTarget(undefined, undefined, { ...env, ANTHROPIC_API_KEY: anthropic });
        if (anthropic) {
          expect(target).toEqual({ provider: "anthropic", apiKey: anthropic, model: DEFAULT_MODEL.anthropic });
        } else {
          expect(target).toBeNull();
        }
      })
    );
  });
});

describe("custom service requests", () => {
  const tool = { name: "parse_rejection", description: "d", schema: { type: "object", properties: { a: { type: "string" } } } };

  it("sends exactly 8192 max_tokens and no provider-specific fields", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20000 }), (maxTokens) => {
        const p = buildOpenAiCompatibleParams("custom", "deepseek-ai/DeepSeek-V4.1-Flash", {
          model: "x", system: "s", userMessage: "u", maxTokens,
        });
        expect(p.max_tokens).toBe(8192);
        expect(p.thinking).toBeUndefined();
        expect(p.reasoning_effort).toBeUndefined();
        expect(p.max_completion_tokens).toBeUndefined();
      })
    );
  });

  it("jsonInsteadOfTool drops the tool and puts its schema in the system prompt", () => {
    const req = { model: "m", system: "Be kind.", userMessage: "u", maxTokens: 10, tool };
    const json = jsonInsteadOfTool(req);
    expect(json.tool).toBeUndefined();
    expect(json.system.startsWith("Be kind.")).toBe(true);
    expect(json.system).toContain(JSON.stringify(tool.schema));
    expect(jsonInsteadOfTool({ ...req, tool: undefined })).toEqual({ ...req, tool: undefined });
  });
});

describe("parseModelJson — replies from reasoning models", () => {
  it("ignores <think> blocks and words around the JSON object", () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string({ minLength: 1, maxLength: 8 }), fc.oneof(fc.string(), fc.integer(), fc.boolean())),
        fc.string().filter((s) => !s.includes("{") && !s.includes("}")),
        (obj, words) => {
          const text = `<think>Let me consider {this} carefully.</think>\n${words}\n${JSON.stringify(obj)}\n${words}`;
          expect(parseModelJson(text)).toEqual(obj);
        }
      )
    );
  });
});

// ─── Omens: the atmosphere follows the data (spooky-ui.md) ───────────────────

import { computeOmens, graveWeathering, graveTilt, ghostPresence } from "@/lib/types";
import {
  setSoundEnabled,
  playDeathKnell,
  playGhostWail,
  playHeartbeat,
  playResurrection,
} from "@/lib/sound";

/** today minus n days, as YYYY-MM-DD */
const minusDays = (today: string, n: number) => {
  const d = parseLocalDate(today);
  d.setDate(d.getDate() - n);
  return getLocalDateString(d);
};

describe("computeOmens", () => {
  const today = "2026-12-02";
  const now = parseLocalDate(today).getTime() + 12 * 3600 * 1000;

  // Graves dead `ages` days ago, plus some living applications
  const sceneArb = fc.record({
    deathAges: fc.array(fc.integer({ min: 0, max: 400 }), { maxLength: 12 }),
    silentDays: fc.array(fc.integer({ min: 0, max: 200 }), { maxLength: 8 }),
    threshold: fc.integer({ min: 1, max: 90 }),
  });
  const build = (deathAges: number[], silentDays: number[]) => {
    const base = {
      company: "Acme", role: "Engineer", dateApplied: "2026-01-01", stage: "Applied" as const,
      notes: "", rejectionEmail: "", cooldownMonths: 6,
    };
    const graves = deathAges.map((age, i) => ({
      ...base, id: i + 1, status: (i % 2 ? "Ghosted" : "Rejected") as ApplicationStatus,
      dateOfDeath: minusDays(today, age), lastUpdated: new Date(now).toISOString(),
    }));
    const living = silentDays.map((days, i) => ({
      ...base, id: 100 + i, status: "Active" as const,
      lastUpdated: new Date(now - days * 86400000).toISOString(),
    }));
    return [...graves, ...living] as Application[];
  };

  it("counts deaths in the last 30 days and colours the moon by them", () => {
    fc.assert(
      fc.property(sceneArb, ({ deathAges, silentDays, threshold }) => {
        const omens = computeOmens(build(deathAges, silentDays), threshold, today, now);
        const expected = deathAges.filter((age) => age < 30).length;
        expect(omens.recentDeaths).toBe(expected);
        expect(omens.moon).toBe(expected >= 3 ? "blood" : expected >= 1 ? "ominous" : "pale");
      })
    );
  });

  it("thickens the fog with each ghost, from 0.3 to full at three", () => {
    fc.assert(
      fc.property(sceneArb, ({ deathAges, silentDays, threshold }) => {
        const omens = computeOmens(build(deathAges, silentDays), threshold, today, now);
        const ghosts = silentDays.filter((d) => d >= threshold).length;
        expect(omens.ghosts).toBe(ghosts);
        expect(omens.fog).toBeCloseTo(0.3 + (0.7 * Math.min(ghosts, 3)) / 3, 10);
        expect(omens.fog).toBeGreaterThanOrEqual(0.3);
        expect(omens.fog).toBeLessThanOrEqual(1);
      })
    );
  });

  it("darkens the edges with the share of applications that died", () => {
    fc.assert(
      fc.property(sceneArb, ({ deathAges, silentDays, threshold }) => {
        const apps = build(deathAges, silentDays);
        const { gloom } = computeOmens(apps, threshold, today, now);
        const share = apps.length ? deathAges.length / apps.length : 0;
        expect(gloom).toBeCloseTo(0.2 + 0.5 * share, 10);
        expect(gloom).toBeGreaterThanOrEqual(0.2);
        expect(gloom).toBeLessThanOrEqual(0.7);
      })
    );
  });
});

describe("grave weathering", () => {
  it("is fresh under 14 days, settled under 180, ancient after", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2000 }), (age) => {
        const today = "2026-12-02";
        const w = graveWeathering(minusDays(today, age), today);
        expect(w).toBe(age < 14 ? "fresh" : age < 180 ? "settled" : "ancient");
      })
    );
  });

  it("only old graves lean, and never more than 2.4 degrees", () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ min: 0, max: 100000 }), { nil: undefined }),
        fc.constantFrom("fresh" as const, "settled" as const, "ancient" as const),
        (id, w) => {
          const tilt = graveTilt(id, w);
          if (w === "fresh") expect(tilt).toBe(0);
          expect(Math.abs(tilt)).toBeLessThanOrEqual(w === "ancient" ? 2.4 + 1e-9 : 1.2 + 1e-9);
          expect(graveTilt(id, w)).toBe(tilt); // the same grave always leans the same way
        }
      )
    );
  });
});

describe("ghostPresence", () => {
  it("fades from 0.95 at the threshold to 0.45, and burns red-eyed at twice the threshold", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000 }), fc.integer({ min: 1, max: 120 }), (days, threshold) => {
        const { opacity, redEyes } = ghostPresence(days, threshold);
        expect(opacity).toBeGreaterThanOrEqual(0.45);
        expect(opacity).toBeLessThanOrEqual(0.95);
        expect(redEyes).toBe(days >= 2 * threshold);
        // Never more visible after more silence
        expect(ghostPresence(days + 1, threshold).opacity).toBeLessThanOrEqual(opacity);
      })
    );
  });
});

describe("sound", () => {
  it("is a silent no-op where Web Audio is missing", () => {
    expect(() => {
      setSoundEnabled(true);
      playDeathKnell();
      playGhostWail();
      playHeartbeat();
      playResurrection();
      setSoundEnabled(false);
    }).not.toThrow();
  });
});

// ─── Gmail: reading rejection emails ─────────────────────────────────────────

import {
  buildGmailQuery,
  decodeBase64Url,
  extractText,
  headerValue,
  htmlToText,
  toFoundEmail,
} from "@/lib/gmail";

const toBase64Url = (text: string) =>
  Buffer.from(text, "utf-8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("Gmail helpers", () => {
  it("decodes any UTF-8 text from Gmail's base64url", () => {
    fc.assert(
      fc.property(fc.fullUnicodeString(), (text) => {
        expect(decodeBase64Url(toBase64Url(text))).toBe(text);
      })
    );
  });

  it("turns HTML email into readable text", () => {
    expect(
      htmlToText("<style>p { color: red }</style><p>Hi&nbsp;Jim,</p><p>We regret &amp; apologise.</p>")
    ).toBe("Hi Jim,\nWe regret & apologise.");
    expect(htmlToText("Line one<br>Line two<br/>Line three")).toBe("Line one\nLine two\nLine three");
    expect(htmlToText("&lt;not a tag&gt;")).toBe("<not a tag>");
  });

  it("prefers the plain-text part, skips attachments, and falls back to HTML", () => {
    const plain = { mimeType: "text/plain", body: { data: toBase64Url("Plain body\r\nline 2") } };
    const html = { mimeType: "text/html", body: { data: toBase64Url("<p>HTML body</p>") } };
    const attachment = { mimeType: "text/plain", filename: "cv.txt", body: { data: toBase64Url("attached") } };

    expect(extractText({ mimeType: "multipart/alternative", parts: [html, plain] })).toBe("Plain body\nline 2");
    expect(
      extractText({ mimeType: "multipart/mixed", parts: [attachment, { mimeType: "multipart/alternative", parts: [html] }] })
    ).toBe("HTML body");
    expect(extractText(undefined)).toBe("");
  });

  it("builds a message the coroner can read, with From, Date and Subject first", () => {
    const email = toFoundEmail({
      id: "m1",
      snippet: "Thank you for interviewing &amp; your time",
      payload: {
        mimeType: "text/plain",
        headers: [
          { name: "from", value: "Talent <careers@phantom.example>" },
          { name: "Date", value: "Tue, 3 Nov 2026 09:14:00 +1100" },
          { name: "Subject", value: "Your application" },
        ],
        body: { data: toBase64Url("We decided not to proceed.") },
      },
    });
    expect(email.text).toBe(
      "From: Talent <careers@phantom.example>\nDate: Tue, 3 Nov 2026 09:14:00 +1100\nSubject: Your application\n\nWe decided not to proceed."
    );
    expect(email.snippet).toBe("Thank you for interviewing & your time");
    expect(headerValue({ headers: [] }, "Subject")).toBe("");
    expect(toFoundEmail({ id: "m2", payload: {} }).subject).toBe("(no subject)");
  });

  it("searches only recent, received mail for rejection phrases", () => {
    const q = buildGmailQuery(90);
    expect(q.startsWith("newer_than:90d -in:chats -in:sent (")).toBe(true);
    expect(q).toContain('"unfortunately" OR ');
    expect(q).toContain('"regret to inform"');
    expect(q.endsWith(")")).toBe(true);
  });
});

// ─── Backups: the data lives only in this browser ────────────────────────────

import { unbackedCount, BACKUP_NUDGE_AT } from "@/lib/types";
import { requestPersistentStorage } from "@/lib/backup";

describe("unbackedCount", () => {
  it("counts exactly the applications added after the last backup", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 500 }), { maxLength: 30 }),
        fc.option(fc.integer({ min: 0, max: 500 }), { nil: undefined }),
        (ids, lastBackupMaxId) => {
          const apps = ids.map((id) => ({ id }) as Application);
          const expected = ids.filter((id) => id > (lastBackupMaxId ?? 0)).length;
          expect(unbackedCount(apps, lastBackupMaxId)).toBe(expected);
        }
      )
    );
  });

  it("is zero right after a backup of everything, and nudges from the third new one", () => {
    const apps = [1, 2, 3, 4].map((id) => ({ id }) as Application);
    expect(unbackedCount(apps, 4)).toBe(0);
    expect(unbackedCount(apps, 1)).toBe(BACKUP_NUDGE_AT);
    expect(unbackedCount(apps, undefined)).toBe(4);
  });
});

describe("requestPersistentStorage", () => {
  it("resolves to false, without throwing, where the browser API is missing", async () => {
    await expect(requestPersistentStorage()).resolves.toBe(false);
  });
});

describe("computeOmens — eyes and ravens", () => {
  const today = "2026-12-02";
  const now = parseLocalDate(today).getTime() + 12 * 3600 * 1000;
  const base = {
    company: "Acme", role: "Engineer", dateApplied: "2026-01-01", stage: "Applied" as const,
    notes: "", rejectionEmail: "", cooldownMonths: 6,
  };
  const report = {
    causeOfDeath: "c", fatalWound: "w", contributingFactors: ["f"], lessons: ["l"],
    preventionPlan: ["a", "b", "c"], epitaph: "e",
  };

  it("eyes = graves without an autopsy; ravens = active applications not yet ghosts", () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { maxLength: 10 }), // each grave: examined?
        fc.array(fc.integer({ min: 0, max: 200 }), { maxLength: 10 }), // each active: days silent
        fc.integer({ min: 1, max: 90 }),
        (examined, silentDays, threshold) => {
          const graves = examined.map((done, i) => ({
            ...base, id: i + 1, status: "Rejected" as const, dateOfDeath: "2026-06-01",
            lastUpdated: new Date(now).toISOString(), ...(done ? { autopsy: report } : {}),
          }));
          const living = silentDays.map((days, i) => ({
            ...base, id: 100 + i, status: "Active" as const,
            lastUpdated: new Date(now - days * 86400000).toISOString(),
          }));
          const omens = computeOmens([...graves, ...living] as Application[], threshold, today, now);
          expect(omens.unexamined).toBe(examined.filter((done) => !done).length);
          expect(omens.waiting).toBe(silentDays.filter((d) => d < threshold).length);
        }
      )
    );
  });
});

// ─── Risen graves: each grave rises once ─────────────────────────────────────

import { vi } from "vitest";
import {
  risenGraveIds,
  canResurrect,
  planProgress,
  deathDateProblem,
  parseGhostThreshold,
  buildVerdictCases,
  sanitiseVerdictCases,
  MAX_VERDICT_CASES,
  MAX_FINDING_TEXT,
} from "@/lib/types";
import { validateVerdict } from "@/lib/autopsy";
import { createRateLimiter, clientAddress } from "@/lib/rateLimit";
import { wrapText, tombstoneFileName } from "@/lib/shareCard";
import { stripThinking } from "@/lib/types";

describe("risen graves", () => {
  const base = {
    company: "Acme", role: "Engineer", dateApplied: "2025-01-01", stage: "Applied" as const,
    notes: "", rejectionEmail: "", cooldownMonths: 6, lastUpdated: "2025-01-01T00:00:00.000Z",
  };
  const report = {
    causeOfDeath: "c", fatalWound: "w", contributingFactors: ["f"], lessons: ["l"],
    preventionPlan: ["one", "two", "three"], epitaph: "e",
  };

  it("a grave can resurrect iff it is ready and no application has risen from it", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ ready: fc.boolean(), risen: fc.boolean() }), { maxLength: 12 }),
        (shape) => {
          const graves = shape.map((g, i) => ({
            ...base, id: i + 1, status: "Rejected" as const, dateOfDeath: "2025-01-01",
            resurrectionDate: g.ready ? "2025-07-01" : "2999-01-01",
          }));
          const children = shape.flatMap((g, i) =>
            g.risen ? [{ ...base, id: 1000 + i, status: "Active" as const, parentGraveId: i + 1 }] : []
          );
          const apps = [...graves, ...children] as Application[];
          const risen = risenGraveIds(apps);
          graves.forEach((grave, i) => {
            expect(canResurrect(grave as Application, risen)).toBe(shape[i].ready && !shape[i].risen);
          });
          const stats = computeDashboardStats(apps);
          expect(stats.readyToResurrect).toBe(shape.filter((g) => g.ready && !g.risen).length);
          expect(stats.risen).toBe(shape.filter((g) => g.risen).length);
        }
      )
    );
  });

  it("resurrecting carries the prevention plan, and the grave can't rise twice", () => {
    const grave = {
      ...base, id: 7, status: "Rejected" as const, dateOfDeath: "2025-01-01",
      resurrectionDate: "2025-07-01", autopsy: report,
    } as Application;
    expect(canResurrect(grave, risenGraveIds([grave]))).toBe(true);
    const child = { ...buildResurrectedApplication(grave, [false, false, false]), id: 8 } as Application;
    expect(child.preventionPlan).toEqual(report.preventionPlan);
    expect(child.preventionPlan).not.toBe(report.preventionPlan); // a copy, not shared
    expect(canResurrect(grave, risenGraveIds([grave, child]))).toBe(false);
  });

  it("a resurrected application starts again from Applied, wherever its grave died", () => {
    fc.assert(
      fc.property(stageArb, (stage) => {
        const grave = { ...base, id: 3, stage, stageOfDeath: stage, status: "Rejected" as const } as Application;
        expect(buildResurrectedApplication(grave, []).stage).toBe("Applied");
      })
    );
  });

  it("plan progress counts ticks, never more than the plan has steps", () => {
    fc.assert(
      fc.property(
        fc.option(fc.array(fc.string(), { minLength: 1, maxLength: 5 }), { nil: undefined }),
        fc.array(fc.boolean(), { maxLength: 8 }),
        (plan, ticks) => {
          const app = { ...base, status: "Active", preventionPlan: plan, preventionPlanChecklist: ticks } as Application;
          // The plan's own length wins; an older record without one counts its ticks
          const total = plan?.length ?? ticks.length;
          const expected = total === 0 ? null : { total, done: ticks.slice(0, total).filter(Boolean).length };
          expect(planProgress(app)).toEqual(expected);
        }
      )
    );
  });

  it("imports keep a risen application's plan", () => {
    const [imported] = importData({
      applications: [{ ...base, status: "Active", parentGraveId: 3, preventionPlan: ["a", "b", "c"], preventionPlanChecklist: [true, false, false] }],
    });
    expect(imported.preventionPlan).toEqual(["a", "b", "c"]);
    const [broken] = importData({ applications: [{ ...base, status: "Active", preventionPlan: [1, 2] }] });
    expect(broken).not.toHaveProperty("preventionPlan");
  });
});

describe("the demo graves on every day of judging", () => {
  it("Cryptex and Spectre are ready to rise from 1 December to 31 January", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      for (let day = 0; day < 62; day++) {
        vi.setSystemTime(new Date(2026, 11, 1 + day, 12));
        vi.resetModules();
        const { SAMPLE_APPLICATIONS } = await import("@/lib/sampleData");
        const { isReadyToResurrect: ready } = await import("@/lib/types");
        for (const company of ["Cryptex Ventures", "Spectre Systems"]) {
          const grave = SAMPLE_APPLICATIONS.find((a) => a.company === company) as Application;
          expect(ready(grave), `${company} on day ${day}`).toBe(true);
        }
      }
    } finally {
      vi.useRealTimers();
    }
  });
});

// ─── Form checks ─────────────────────────────────────────────────────────────

describe("deathDateProblem", () => {
  it("accepts a death iff it falls between the application and today", () => {
    fc.assert(
      fc.property(isoDateArb, isoDateArb, isoDateArb, (applied, died, today) => {
        const ok = died >= applied && died <= today;
        expect(deathDateProblem(applied, died, today) === null).toBe(ok);
      })
    );
  });
});

describe("parseGhostThreshold", () => {
  it("accepts every whole number of days from 1 to 365", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 365 }), (n) => {
        expect(parseGhostThreshold(String(n))).toBe(n);
      })
    );
  });

  it("rejects an empty box, zero, too many days, signs, decimals and words", () => {
    for (const text of ["", " ", "0", "00", "366", "1000", "-3", "+5", "2.5", "1e2", "abc"]) {
      expect(parseGhostThreshold(text), JSON.stringify(text)).toBeNull();
    }
  });
});

// ─── The coroner's verdict ───────────────────────────────────────────────────

describe("verdict cases", () => {
  const report = (n: number) => ({
    causeOfDeath: `cause ${n}`, fatalWound: `wound ${n}`, contributingFactors: ["f"], lessons: ["l"],
    preventionPlan: ["a", "b", "c"], epitaph: "e",
  });

  it("sends only examined graves, newest death first, at most MAX_VERDICT_CASES", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ status: statusArb, examined: fc.boolean(), died: isoDateArb }), { maxLength: 40 }),
        (rows) => {
          const apps = rows.map((r, i) => ({
            company: `C${i}`, role: "R", dateApplied: "2020-01-01", stage: "Applied", status: r.status,
            notes: "", rejectionEmail: "", cooldownMonths: 6, lastUpdated: "2020-01-01T00:00:00Z",
            dateOfDeath: r.died, ...(r.examined ? { autopsy: report(i) } : {}),
          })) as Application[];
          const cases = buildVerdictCases(apps);
          const eligible = apps.filter((a) => isGrave(a.status) && a.autopsy);
          expect(cases.length).toBe(Math.min(eligible.length, MAX_VERDICT_CASES));
          for (const c of cases) {
            expect(eligible.some((a) => a.company === c.company)).toBe(true);
          }
          const deaths = cases.map((c) => apps.find((a) => a.company === c.company)!.dateOfDeath!);
          expect([...deaths].sort().reverse()).toEqual(deaths);
        }
      )
    );
  });

  it("the server's copy is capped and never throws, whatever is sent", () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        expect(sanitiseVerdictCases(raw).length).toBeLessThanOrEqual(MAX_VERDICT_CASES);
      })
    );
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            company: fc.string({ maxLength: 400 }), role: fc.string({ maxLength: 400 }), stage: fc.string(),
            causeOfDeath: fc.string({ maxLength: 900 }), fatalWound: fc.string({ maxLength: 900 }),
            contributingFactors: fc.array(fc.string({ maxLength: 900 }), { maxLength: 6 }),
          }),
          { maxLength: 30 }
        ),
        (raw) => {
          for (const c of sanitiseVerdictCases(raw)) {
            expect(c.company.length).toBeLessThanOrEqual(MAX_SHORT_TEXT);
            expect(c.role.length).toBeLessThanOrEqual(MAX_SHORT_TEXT);
            expect(c.causeOfDeath.length).toBeLessThanOrEqual(MAX_FINDING_TEXT);
            expect(c.fatalWound.length).toBeLessThanOrEqual(MAX_FINDING_TEXT);
            expect(c.contributingFactors.length).toBeLessThanOrEqual(3);
            for (const f of c.contributingFactors) expect(f.length).toBeLessThanOrEqual(MAX_FINDING_TEXT);
            expect(c.causeOfDeath.length + c.fatalWound.length).toBeGreaterThan(0);
          }
        }
      )
    );
  });

  it("validateVerdict accepts exactly a pattern, a verdict and three steps of advice", () => {
    const good = { pattern: "Salary talks too late", verdict: "Three of four died of it.", advice: ["a", "b", "c"] };
    expect(validateVerdict(good)).toBe(true);
    expect(validateVerdict({ ...good, advice: ["a", "b"] })).toBe(false);
    expect(validateVerdict({ ...good, advice: ["a", "b", ""] })).toBe(false);
    expect(validateVerdict({ ...good, pattern: "" })).toBe(false);
    expect(validateVerdict({ ...good, verdict: 3 })).toBe(false);
    fc.assert(fc.property(fc.anything(), (v) => { validateVerdict(v); }));
  });
});

// ─── The limit on the shared server key ──────────────────────────────────────

describe("createRateLimiter", () => {
  it("never allows more than the limit within one window, then allows again", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 10 }),
        fc.array(fc.integer({ min: 0, max: 999 }), { maxLength: 40 }),
        (limit, offsets) => {
          const allow = createRateLimiter({ limit, windowMs: 1000 });
          const times = [...offsets].sort((a, b) => a - b);
          const allowed = times.filter((t) => allow("1.2.3.4", 10_000 + t)).length;
          expect(allowed).toBe(Math.min(limit, times.length));
          expect(allow("1.2.3.4", 10_000 + 1000 + 999)).toBe(true); // the window has passed
        }
      )
    );
  });

  it("counts each address on its own and forgets the stalest past maxKeys", () => {
    const allow = createRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 2 });
    expect(allow("a", 0)).toBe(true);
    expect(allow("b", 0)).toBe(true);
    expect(allow("a", 1)).toBe(false);
    expect(allow("c", 2)).toBe(true); // "b" is now the stalest and is forgotten
    expect(allow("b", 3)).toBe(true);
  });

  it("reads the caller's address from the first forwarded hop", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientAddress(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientAddress(new Headers())).toBe("unknown");
  });
});

// ─── The shareable tombstone ─────────────────────────────────────────────────

describe("wrapText", () => {
  const measure = (s: string) => s.length * 10;
  const wordArb = fc.stringMatching(/^[a-zA-Z]{1,14}$/);

  it("keeps every word in order, and each line fits unless it is one long word", () => {
    fc.assert(
      fc.property(fc.array(wordArb, { maxLength: 30 }), fc.integer({ min: 30, max: 400 }), (words, width) => {
        const lines = wrapText(words.join(" "), width, measure);
        expect(lines.join(" ")).toBe(words.join(" "));
        for (const line of lines) {
          expect(measure(line) <= width || !line.includes(" ")).toBe(true);
        }
      })
    );
  });

  it("stops at maxLines and marks the cut with an ellipsis", () => {
    fc.assert(
      fc.property(fc.array(wordArb, { minLength: 1, maxLength: 30 }), fc.integer({ min: 1, max: 4 }), (words, maxLines) => {
        const full = wrapText(words.join(" "), 120, measure);
        const cut = wrapText(words.join(" "), 120, measure, maxLines);
        expect(cut.length).toBe(Math.min(full.length, maxLines));
        if (full.length > maxLines) expect(cut[cut.length - 1].endsWith("…")).toBe(true);
        else expect(cut).toEqual(full);
      })
    );
  });
});

describe("stripThinking", () => {
  it("removes every thinking block and keeps the reply", () => {
    fc.assert(
      fc.property(fc.array(fc.stringMatching(/^[^<>]*$/), { maxLength: 4 }), fc.stringMatching(/^[^<>]*$/), (thoughts, reply) => {
        const text = thoughts.map((t) => `<think>${t}</think>`).join("\n") + reply;
        expect(stripThinking(text)).toBe(reply.trim());
      })
    );
    expect(stripThinking("<THINK>plan</THINK>\nDear Ms. Vale,")).toBe("Dear Ms. Vale,");
  });
});

describe("tombstoneFileName", () => {
  it("is always a safe PNG file name", () => {
    fc.assert(
      fc.property(fc.string(), (company) => {
        expect(tombstoneFileName(company)).toMatch(/^tombstone-[a-z0-9-]{1,40}\.png$/);
      })
    );
    expect(tombstoneFileName("Phantom Analytics, Inc.")).toBe("tombstone-phantom-analytics-inc.png");
  });
});

// ─── Walking through time ────────────────────────────────────────────────────

import { addDays, daysBetween, endOfDay, graveyardAt } from "@/lib/types";

describe("calendar arithmetic", () => {
  it("addDays and daysBetween undo each other, across daylight saving", () => {
    fc.assert(
      fc.property(isoDateArb, fc.integer({ min: -800, max: 800 }), (date, n) => {
        const later = addDays(date, n);
        expect(later).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(daysBetween(date, later)).toBe(n);
        expect(addDays(later, -n)).toBe(date);
      })
    );
  });

  it("endOfDay is the last millisecond of that local day", () => {
    fc.assert(
      fc.property(isoDateArb, (date) => {
        expect(getLocalDateString(new Date(endOfDay(date)))).toBe(date);
        expect(getLocalDateString(new Date(endOfDay(date) + 1))).toBe(addDays(date, 1));
      })
    );
  });
});

describe("graveyardAt", () => {
  // An application's life: applied, perhaps updated, perhaps dead, all in order
  const lifeArb = fc
    .record({
      start: fc.integer({ min: 0, max: 400 }),
      updatedAfter: fc.integer({ min: 0, max: 120 }),
      diedAfter: fc.option(fc.integer({ min: 0, max: 120 }), { nil: undefined }),
      status: statusArb,
      stage: stageArb,
    });
  const base = "2025-01-01";
  const build = (lives: { start: number; updatedAfter: number; diedAfter?: number; status: Application["status"]; stage: ApplicationStage }[]) =>
    lives.map((l, i) => {
      const applied = addDays(base, l.start);
      const app: Application = {
        id: i + 1, company: `C${i}`, role: "R", dateApplied: applied, stage: l.stage, status: l.status,
        notes: "", rejectionEmail: "", cooldownMonths: 6,
        lastUpdated: new Date(endOfDay(addDays(applied, l.updatedAfter)) - 3600000).toISOString(),
      };
      if (isGrave(l.status)) {
        const died = addDays(applied, l.diedAfter ?? l.updatedAfter);
        app.dateOfDeath = died;
        app.stageOfDeath = l.stage;
        app.resurrectionDate = computeResurrectionDate(died, 6);
      }
      return app;
    });

  it("shows only what existed that day, and nothing from its future", () => {
    fc.assert(
      fc.property(fc.array(lifeArb, { maxLength: 25 }), fc.integer({ min: -10, max: 700 }), (lives, offset) => {
        const apps = build(lives);
        const day = addDays(base, offset);
        const then = graveyardAt(apps, day);
        expect(then.map((a) => a.id)).toEqual(apps.filter((a) => a.dateApplied <= day).map((a) => a.id));
        for (const a of then) {
          expect(a.dateApplied <= day).toBe(true);
          if (isGrave(a.status)) {
            expect(a.dateOfDeath! <= day).toBe(true);
          } else {
            // The living carry no death, and no news from after that day
            expect(a.dateOfDeath).toBeUndefined();
            expect(a.resurrectionDate).toBeUndefined();
            expect(new Date(a.lastUpdated).getTime()).toBeLessThanOrEqual(endOfDay(day));
          }
        }
      })
    );
  });

  it("a grave that died later was alive then, and dies on its own date", () => {
    const [grave] = build([{ start: 0, updatedAfter: 30, diedAfter: 30, status: "Rejected", stage: "Final round" }]);
    const before = graveyardAt([grave], addDays(grave.dateOfDeath!, -1))[0];
    expect(before.status).toBe("Active");
    expect(before.stageOfDeath).toBeUndefined();
    expect(before.autopsy).toBe(grave.autopsy);
    expect(graveyardAt([grave], grave.dateOfDeath!)[0]).toBe(grave);
  });

  it("tonight's graveyard is the graveyard itself", () => {
    fc.assert(
      fc.property(fc.array(lifeArb, { maxLength: 25 }), (lives) => {
        const apps = build(lives);
        const latest = apps.reduce((max, a) => {
          const updated = getLocalDateString(new Date(a.lastUpdated));
          return [max, updated, a.dateOfDeath ?? ""].sort().pop()!;
        }, base);
        expect(graveyardAt(apps, latest)).toEqual(apps);
      })
    );
  });

  it("the omens can be read for any day of the walk", () => {
    fc.assert(
      fc.property(fc.array(lifeArb, { maxLength: 25 }), fc.integer({ min: 0, max: 700 }), (lives, offset) => {
        const day = addDays(base, offset);
        const then = graveyardAt(build(lives), day);
        const omens = computeOmens(then, 30, day, endOfDay(day));
        expect(omens.recentDeaths).toBeLessThanOrEqual(then.filter((a) => isGrave(a.status)).length);
        expect(omens.waiting + omens.ghosts).toBe(then.filter((a) => a.status === "Active").length);
      })
    );
  });
});

// ─── Graveyard Wrapped: the year in review ───────────────────────────────────

import { computeYearInTheGrave } from "@/lib/types";

describe("computeYearInTheGrave", () => {
  const wound = (n: number) => ({
    causeOfDeath: "c", fatalWound: `wound ${n % 3}`, contributingFactors: ["f"], lessons: ["l"],
    preventionPlan: ["a", "b", "c"], epitaph: `epitaph ${n}`,
  });
  const appArb = fc.record({
    applied: isoDateArb,
    died: fc.option(isoDateArb, { nil: undefined }),
    status: statusArb,
    stage: stageArb,
    examined: fc.boolean(),
    risen: fc.boolean(),
    silentDays: fc.integer({ min: 0, max: 200 }),
  });
  const now = new Date(2026, 11, 2, 12).getTime();
  type Row = { applied: string; died?: string; status: ApplicationStatus; stage: ApplicationStage; examined: boolean; risen: boolean; silentDays: number };
  const build = (rows: Row[]) =>
    rows.map((r, i) => {
      const app: Application = {
        id: i + 1, company: `C${i}`, role: "R", dateApplied: r.applied, stage: r.stage, status: r.status,
        notes: "", rejectionEmail: "", cooldownMonths: 6,
        lastUpdated: new Date(now - r.silentDays * 86400000).toISOString(),
      };
      if (isGrave(r.status)) {
        app.dateOfDeath = r.died ?? r.applied;
        app.stageOfDeath = r.stage;
        if (r.examined) app.autopsy = wound(i);
      }
      if (r.risen && r.status === "Active") app.parentGraveId = 999;
      return app;
    });

  it("its numbers agree with each other and with the applications", () => {
    fc.assert(
      fc.property(fc.array(appArb, { maxLength: 40 }), fc.integer({ min: 2020, max: 2030 }), (rows, year) => {
        const apps = build(rows);
        const y = computeYearInTheGrave(apps, year, now);
        const diedThatYear = apps.filter((a) => isGrave(a.status) && a.dateOfDeath!.startsWith(`${year}-`));
        expect(y.year).toBe(year);
        expect(y.applied).toBe(apps.filter((a) => a.dateApplied.startsWith(`${year}-`)).length);
        expect(y.deaths).toBe(diedThatYear.length);
        expect(y.rejected + y.ghosted).toBe(y.deaths);
        expect(y.examined).toBe(diedThatYear.filter((a) => a.autopsy).length);
        expect(y.risen).toBeLessThanOrEqual(y.applied);
        expect(y.deadliestStage === null).toBe(y.deaths === 0);
        if (y.deadliestStage) {
          for (const stage of ["Applied", "Recruiter screen", "Technical interview", "Final round"]) {
            const count = diedThatYear.filter((a) => a.stageOfDeath === stage).length;
            expect(y.deadliestStage.count).toBeGreaterThanOrEqual(count);
          }
        }
        expect(y.topWound === null).toBe(y.examined === 0);
        if (y.topWound) {
          const counts = new Map<string, number>();
          for (const a of diedThatYear) if (a.autopsy) counts.set(a.autopsy.fatalWound, (counts.get(a.autopsy.fatalWound) ?? 0) + 1);
          expect(y.topWound.count).toBe(Math.max(...counts.values()));
          expect(counts.get(y.topWound.wound)).toBe(y.topWound.count);
        }
        const silences = apps.filter((a) => a.status === "Active").map((a) => daysSince(a.lastUpdated, now)).filter((d) => d >= 1);
        expect(y.longestSilence?.days ?? 0).toBe(silences.length ? Math.max(...silences) : 0);
      })
    );
  });

  it("an empty year is all zeros, with nothing to boast of", () => {
    const y = computeYearInTheGrave([], 2026, now);
    expect(y).toEqual({
      year: 2026, applied: 0, deaths: 0, rejected: 0, ghosted: 0, examined: 0, risen: 0, offers: 0,
      deadliestStage: null, topWound: null, longestSilence: null, epitaph: null,
    });
  });

  it("the demo's longest silence is the red-eyed ghost", async () => {
    const { SAMPLE_APPLICATIONS } = await import("@/lib/sampleData");
    const apps = SAMPLE_APPLICATIONS.map((a, i) => ({ ...a, id: i + 1 })) as Application[];
    // The year of the newest demo application, so the test holds in early January too
    const year = Number(apps.find((a) => a.company === "Nightshade Labs")!.dateApplied.slice(0, 4));
    const y = computeYearInTheGrave(apps, year);
    expect(y.applied).toBeGreaterThan(0);
    expect(y.longestSilence?.company).toBe("Revenant Technologies");
  });
});

// ─── The coroner's voice ─────────────────────────────────────────────────────

import { autopsyScript, verdictScript, pickCoronerVoice, canSpeak, speakLines } from "@/lib/speech";

describe("what the coroner reads aloud", () => {
  const textArb = fc.stringMatching(/^[A-Za-z][A-Za-z ,']{0,40}[A-Za-z.!?]$/);
  const reportArb = fc.record({
    causeOfDeath: textArb,
    fatalWound: textArb,
    contributingFactors: fc.array(textArb, { minLength: 1, maxLength: 3 }),
    lessons: fc.array(textArb, { minLength: 1, maxLength: 3 }),
    preventionPlan: fc.array(textArb, { minLength: 3, maxLength: 3 }),
    epitaph: textArb,
  });

  it("reads every finding in order, each as a finished sentence", () => {
    fc.assert(
      fc.property(reportArb, fc.constantFrom("Rejected", "Ghosted"), (report, status) => {
        const lines = autopsyScript({ role: "Data Scientist", company: "Phantom Analytics", status }, report);
        const all = lines.join(" ");
        expect(lines[0]).toContain("The Data Scientist at Phantom Analytics");
        expect(lines[1]).toBe(status === "Ghosted" ? "Missing, presumed dead." : "Deceased.");
        expect(all).toContain(report.causeOfDeath.replace(/[.!?]$/, ""));
        expect(all).toContain(report.fatalWound.replace(/[.!?]$/, ""));
        report.preventionPlan.forEach((step, i) => {
          expect(lines.some((l) => l.startsWith(`${["One", "Two", "Three"][i]}: ${step.replace(/[.!?]$/, "")}`))).toBe(true);
        });
        expect(lines.at(-1)).toContain(report.epitaph.replace(/[.!?]$/, ""));
        for (const line of lines) expect(line).toMatch(/[.!?…"”]$/);
      })
    );
  });

  it("reads a verdict: the pattern, then three steps", () => {
    const lines = verdictScript({ pattern: "Salary talks come too late", verdict: "Two of four died of it", advice: ["Ask early", "Research bands", "Say a range"] }, 4);
    expect(lines).toEqual([
      "The verdict of the coroner, on 4 cases.",
      "Salary talks come too late.",
      "Two of four died of it.",
      "To break the pattern.",
      "One: Ask early.",
      "Two: Research bands.",
      "Three: Say a range.",
    ]);
  });
});

describe("pickCoronerVoice", () => {
  const v = (name: string, lang: string) => ({ name, lang });

  it("prefers a low-sounding British voice, and never mistakes Female for Male", () => {
    expect(pickCoronerVoice([v("Google UK English Female", "en-GB"), v("Google UK English Male", "en-GB")])?.name).toBe("Google UK English Male");
    expect(pickCoronerVoice([v("Microsoft Libby", "en-GB"), v("Microsoft Ryan Online", "en-GB"), v("Microsoft Guy", "en-US")])?.name).toBe("Microsoft Ryan Online");
    expect(pickCoronerVoice([v("Samantha", "en-US"), v("Daniel", "en-US")])?.name).toBe("Daniel");
    expect(pickCoronerVoice([v("Amélie", "fr-FR"), v("Karen", "en-AU")])?.name).toBe("Karen");
    expect(pickCoronerVoice([v("Amélie", "fr-FR")])).toBeNull();
    expect(pickCoronerVoice([])).toBeNull();
  });

  it("always picks an English voice when there is one", () => {
    fc.assert(
      fc.property(fc.array(fc.record({ name: fc.string(), lang: fc.constantFrom("en-GB", "en-US", "en_GB", "fr-FR", "de-DE", "ja-JP") })), (voices) => {
        const chosen = pickCoronerVoice(voices);
        const english = voices.filter((x) => x.lang.startsWith("en"));
        if (english.length === 0) expect(chosen).toBeNull();
        else expect(english).toContain(chosen);
      })
    );
  });

  it("is silent, without throwing, where the browser can't speak", () => {
    expect(canSpeak()).toBe(false);
    let ended = false;
    const stop = speakLines(["Hello."], () => { ended = true; });
    expect(ended).toBe(true);
    stop();
  });
});

// ─── Resurrection reminders: the calendar file ───────────────────────────────

import { upcomingRisings, buildResurrectionCalendar, icsEscape, icsFold, icsTimestamp, reminderFileName } from "@/lib/calendar";

describe("resurrection reminders", () => {
  const today = "2026-12-02";
  const encoder = new TextEncoder();
  const unfold = (ics: string) => ics.replace(/\r\n /g, "");
  // One pass, as a calendar app reads it: "\\n" is a backslash then "n", not a newline
  const unescape = (v: string) => v.replace(/\\([nN\\;,])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
  const graveArb = fc.record({
    status: statusArb,
    rises: isoDateArb,
    risen: fc.boolean(),
    company: fc.string({ minLength: 1, maxLength: 60 }),
    role: fc.string({ minLength: 1, maxLength: 60 }),
    examined: fc.boolean(),
  });
  const build = (rows: { status: Application["status"]; rises: string; risen: boolean; company: string; role: string; examined: boolean }[]) => {
    const apps: Application[] = [];
    rows.forEach((r, i) => {
      const app: Application = {
        id: i + 1, company: r.company, role: r.role, dateApplied: "2020-01-01", stage: "Applied", status: r.status,
        notes: "", rejectionEmail: "", cooldownMonths: 6, lastUpdated: "2020-01-01T00:00:00Z",
        resurrectionDate: r.rises,
      };
      if (r.examined) app.autopsy = { causeOfDeath: "c", fatalWound: "w", contributingFactors: ["f"], lessons: ["l"], preventionPlan: ["Ask, early; often", "Two\nlines", "🦇 three"], epitaph: "e" };
      apps.push(app);
      if (r.risen) apps.push({ ...app, id: 1000 + i, status: "Active", parentGraveId: i + 1, resurrectionDate: undefined });
    });
    return apps;
  };

  it("lists every grave still to rise from today on, soonest first, and no others", () => {
    fc.assert(
      fc.property(fc.array(graveArb, { maxLength: 20 }), (rows) => {
        const apps = build(rows);
        const coming = upcomingRisings(apps, today);
        const expected = rows.filter((r) => (r.status === "Rejected" || r.status === "Ghosted") && r.rises >= today && !r.risen).length;
        expect(coming.length).toBe(expected);
        const dates = coming.map((a) => a.resurrectionDate!);
        expect([...dates].sort()).toEqual(dates);
      })
    );
  });

  it("is a well-formed calendar: CRLF lines of at most 75 bytes, one dated event per grave", () => {
    fc.assert(
      fc.property(fc.array(graveArb, { maxLength: 12 }), (rows) => {
        const graves = upcomingRisings(build(rows), today);
        const ics = buildResurrectionCalendar(graves, "20261202T101500Z");
        expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
        expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
        expect(/[^\r]\n/.test(ics)).toBe(false); // no bare line feeds
        for (const line of ics.split("\r\n")) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
        const lines = unfold(ics).split("\r\n");
        expect(lines.filter((l) => l === "BEGIN:VEVENT").length).toBe(graves.length);
        const starts = lines.filter((l) => l.startsWith("DTSTART;VALUE=DATE:")).map((l) => l.slice(19));
        expect(starts).toEqual(graves.map((g) => g.resurrectionDate!.replace(/-/g, "")));
        const uids = lines.filter((l) => l.startsWith("UID:"));
        expect(new Set(uids).size).toBe(uids.length);
        const summaries = lines.filter((l) => l.startsWith("SUMMARY:")).map((l) => unescape(l.slice(8)));
        graves.forEach((g, i) => expect(summaries[i]).toBe(`☽ ${g.company} may rise again: reapply for ${g.role}`));
      })
    );
  });

  it("carries the prevention plan, escaped and intact", () => {
    const [grave] = upcomingRisings(build([{ status: "Rejected", rises: "2027-01-05", risen: false, company: "Acme, Inc; Ltd", role: "Engineer", examined: true }]), today);
    const ics = unfold(buildResurrectionCalendar([grave], icsTimestamp("2026-12-02T10:15:00.123Z")));
    expect(ics).toContain("DTSTAMP:20261202T101500Z");
    expect(ics).toContain("DTEND;VALUE=DATE:20270106");
    expect(ics).toContain("TRIGGER:PT9H");
    const description = unescape(ics.split("\r\n").find((l) => l.startsWith("DESCRIPTION:The cooldown"))!.slice(12));
    expect(description).toContain("1. Ask, early; often\n2. Two\nlines\n3. 🦇 three");
    expect(ics).toContain("SUMMARY:☽ Acme\\, Inc\\; Ltd may rise again: reapply for Engineer");
  });

  it("folding keeps every character whole and unfolds to the original", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400, unit: "grapheme" }), (text) => {
        const folded = icsFold(`DESCRIPTION:${icsEscape(text)}`);
        for (const line of folded.split("\r\n")) {
          expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
          expect(new TextDecoder("utf-8", { fatal: true }).decode(encoder.encode(line))).toBe(line);
        }
        expect(unescape(folded.replace(/\r\n /g, "").slice(12))).toBe(text.replace(/\r\n/g, "\n"));
      })
    );
  });

  it("names a grave's reminder file safely", () => {
    fc.assert(
      fc.property(fc.string(), (company) => {
        expect(reminderFileName(company)).toMatch(/^rise-again-[a-z0-9-]{1,40}\.ics$/);
      })
    );
  });
});

// ─── graveyard-shift-v4, Properties 1–5 ──────────────────────────────────────

import { importDataWithLinks, relinkParents } from "@/lib/types";

describe("linked import", () => {
  it("Property 1: relinkParents follows links inside the file and drops the rest", () => {
    // **Validates: Requirements 1.3, 1.4, 1.5**
    const parentArb = fc.oneof(
      fc.constant<number | undefined>(undefined),
      fc.integer({ min: 1, max: 1000 }), // may or may not be in the file
      fc.integer({ min: 5000, max: 5100 }) // never in the file
    );
    const caseArb = fc
      .uniqueArray(fc.integer({ min: 1, max: 1000 }), { minLength: 1, maxLength: 10 })
      .chain((sourceIds) =>
        fc.tuple(
          fc.constant(sourceIds),
          fc.uniqueArray(fc.integer({ min: 1001, max: 2000 }), {
            minLength: sourceIds.length,
            maxLength: sourceIds.length,
          }),
          fc.array(fc.tuple(baseAppArb, parentArb), {
            minLength: sourceIds.length,
            maxLength: sourceIds.length,
          })
        )
      );
    fc.assert(
      fc.property(caseArb, ([sourceIds, newIds, entries]) => {
        const apps = entries.map(([base, parent]) => {
          const a = { ...base } as Application;
          if (parent !== undefined) a.parentGraveId = parent;
          return a;
        });
        const result = relinkParents(apps, sourceIds, newIds);
        const withParent = apps.map((a, i) => ({ a, i })).filter(({ a }) => a.parentGraveId !== undefined);
        expect(result).toHaveLength(withParent.length);
        withParent.forEach(({ a, i }, k) => {
          expect(result[k].id).toBe(newIds[i]);
          const at = sourceIds.indexOf(a.parentGraveId as number);
          if (at >= 0) expect(result[k].parentGraveId).toBe(newIds[at]);
          else expect(result[k].parentGraveId).toBeUndefined();
          const p = result[k].parentGraveId;
          expect(p === undefined || newIds.includes(p)).toBe(true);
        });
      }),
      { numRuns: 100 }
    );
  });

  it("Property 2: importDataWithLinks agrees with importData and reports each record's source id", () => {
    // **Validates: Requirements 1.1, 1.2**
    const brokenArb = fc.oneof(
      fc.constant(null),
      fc.constant(7),
      fc.constant("x"),
      fc.record({ id: fc.integer({ min: 1, max: 100 }), company: fc.constant("") })
    );
    const entryArb = fc.oneof(
      fc.tuple(fc.constant(true), baseAppArb, fc.option(fc.integer({ min: 1, max: 1000 }), { nil: undefined })),
      fc.tuple(fc.constant(false), brokenArb, fc.constant<number | undefined>(undefined))
    );
    fc.assert(
      fc.property(fc.array(entryArb, { maxLength: 12 }), (entries) => {
        const raws: unknown[] = entries.map(([valid, rec, id]) =>
          valid ? (id === undefined ? rec : { ...(rec as object), id }) : rec
        );
        const expectedIds = entries.filter(([valid]) => valid).map(([, , id]) => id);
        const payload = { applications: raws };
        const linked = importDataWithLinks(payload);
        expect(linked.applications).toEqual(importData(payload));
        expect(linked.sourceIds).toHaveLength(linked.applications.length);
        expect(linked.sourceIds).toEqual(expectedIds);
      }),
      { numRuns: 100 }
    );
  });
});

describe("the demo flag", () => {
  it("Property 3: survives a round trip, and nothing else becomes demo", () => {
    // **Validates: Requirement 2.8**
    const notTrueArb = fc.oneof(
      fc.constant(false),
      fc.constant(undefined),
      fc.constant(null),
      fc.string(),
      fc.integer()
    );
    fc.assert(
      fc.property(baseAppArb, notTrueArb, (base, other) => {
        const flagged = { ...base, id: 1, demo: true } as Application;
        expect(importData(exportData([flagged]))[0].demo).toBe(true);
        const unflagged = { ...base, id: 1, demo: other } as unknown as Application;
        const back = importData(exportData([unflagged]))[0];
        expect("demo" in back).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it("Property 4: demo records are never waiting for a backup", () => {
    // **Validates: Requirement 2.9**
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(fc.integer({ min: 1, max: 500 }), fc.boolean()), {
          selector: ([id]) => id,
          maxLength: 20,
        }),
        fc.option(fc.integer({ min: 0, max: 500 }), { nil: undefined }),
        (rows, lastBackupMaxId) => {
          const apps = rows.map(([id, demo]) => (demo ? { id, demo: true } : { id })) as Application[];
          const expected = rows.filter(([id, demo]) => !demo && id > (lastBackupMaxId ?? 0)).length;
          expect(unbackedCount(apps, lastBackupMaxId)).toBe(expected);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("Property 5: a demo grave rises as demo; a real one does not", () => {
    // **Validates: Requirement 2.7**
    fc.assert(
      fc.property(
        baseAppArb,
        fc.integer({ min: 1, max: 10_000 }),
        fc.array(fc.boolean(), { maxLength: 5 }),
        (base, id, checklist) => {
          const grave = { ...base, id, status: "Rejected" } as Application;
          expect(buildResurrectedApplication({ ...grave, demo: true }, checklist).demo).toBe(true);
          expect("demo" in buildResurrectedApplication({ ...grave, demo: undefined }, checklist)).toBe(false);
          expect("demo" in buildResurrectedApplication(grave, checklist)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe("the demo's risen pair on every day of judging", () => {
  it("Property 6: the child is consistent with its grave from 1 December to 31 January", async () => {
    // **Validates: Requirements 2.5, 2.6**
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      for (let day = 0; day < 62; day++) {
        const now = new Date(2026, 11, 1 + day, 12);
        vi.setSystemTime(now);
        vi.resetModules();
        const { SAMPLE_RISEN_GRAVE, sampleRisenChild } = await import("@/lib/sampleData");
        const { isGhost: ghost, canResurrect: can, risenGraveIds: risen, daysBetween: between, getLocalDateString: today } =
          await import("@/lib/types");
        fc.assert(
          fc.property(fc.integer({ min: 1, max: 10_000 }), (id) => {
            const grave = { ...SAMPLE_RISEN_GRAVE, id } as Application;
            const child = { ...sampleRisenChild(id), id: id + 1 } as Application;
            const plan = grave.autopsy!.preventionPlan;
            expect(child.status).toBe("Active");
            expect(ghost(child, 30, now.getTime())).toBe(false);
            expect(child.parentGraveId).toBe(id);
            expect(child.preventionPlan).toEqual(plan);
            expect(child.preventionPlanChecklist).toHaveLength(plan.length);
            expect(child.preventionPlanChecklist!.filter(Boolean)).toHaveLength(2);
            expect(between(grave.dateOfDeath!, today(now))).toBeGreaterThanOrEqual(200);
            expect(can(grave, risen([grave, child]))).toBe(false);
          }),
          { numRuns: 5 }
        );
      }
    } finally {
      vi.useRealTimers();
    }
  });
});

import { wrappedYears, defaultWrappedYear } from "@/lib/types";

describe("Graveyard Wrapped year choice", () => {
  const wrappedAppArb = fc
    .record({
      base: baseAppArb,
      dateOfDeath: fc.option(isoDateArb, { nil: undefined }),
    })
    .map(({ base, dateOfDeath }) => ({ ...base, dateOfDeath }) as Application);
  const appsArb = fc.array(wrappedAppArb, { maxLength: 30 });

  // Any day in the generated range, plus a forced January day of any year in range
  const januaryArb = fc
    .tuple(fc.integer({ min: 2020, max: 2030 }), fc.integer({ min: 1, max: 31 }))
    .map(([y, d]) => `${y}-01-${String(d).padStart(2, "0")}`);
  const todayArb = fc.oneof(isoDateArb, januaryArb);

  it("Property 7: picks a year worth wrapping", () => {
    // **Validates: Requirements 3.1, 3.2**
    fc.assert(
      fc.property(appsArb, todayArb, (apps, today) => {
        const years = wrappedYears(apps);

        for (let i = 1; i < years.length; i++) expect(years[i]).toBeLessThan(years[i - 1]);
        for (const year of years) {
          const y = computeYearInTheGrave(apps, year);
          expect(y.applied + y.deaths + y.offers).toBeGreaterThan(0);
        }

        const chosen = defaultWrappedYear(apps, today);
        const current = Number(today.slice(0, 4));
        if (years.length > 0) expect(years).toContain(chosen);
        else expect(chosen).toBe(current);
        if (today.slice(5, 7) === "01" && years.includes(current - 1)) {
          expect(chosen).toBe(current - 1);
        }
      }),
      { numRuns: 100 }
    );
  });

  it("with no applications it returns the current year, in January too", () => {
    expect(defaultWrappedYear([], "2027-01-15")).toBe(2027);
    expect(defaultWrappedYear([], "2026-06-15")).toBe(2026);
  });
});

// ─── graveyard-shift-v4: one-click progress (Properties 8 and 9) ─────────────

import { STAGE_ORDER, nextStage, buildAdvanceStagePatch, buildOfferPatch } from "@/lib/types";

describe("one-click progress", () => {
  const appArb: fc.Arbitrary<Application> = baseAppArb.map((a) => ({ ...a, id: 1 }) as Application);

  it("Property 8: advancing a stage moves exactly one step forward", () => {
    // **Validates: Requirements 4.1, 4.2**
    fc.assert(
      fc.property(stageArb, appArb, fc.integer({ min: 1, max: 365 }), (stage, app, threshold) => {
        const i = STAGE_ORDER.indexOf(stage);
        expect(nextStage(stage)).toBe(i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null);

        const patch = buildAdvanceStagePatch(app);
        if (app.status !== "Active" || app.stage === "Final round") {
          expect(patch).toEqual({});
        } else {
          expect(Object.keys(patch).sort()).toEqual(["lastUpdated", "stage"]);
          expect(patch.stage).toBe(nextStage(app.stage));
          expect(isGhost({ ...app, ...patch } as Application, threshold)).toBe(false);
        }
      }),
      { numRuns: 100 }
    );
  });

  it("Property 9: only the living can receive an offer", () => {
    // **Validates: Requirements 4.3**
    fc.assert(
      fc.property(appArb, (app) => {
        const patch = buildOfferPatch(app);
        if (app.status !== "Active") {
          expect(patch).toEqual({});
        } else {
          expect(Object.keys(patch).sort()).toEqual(["lastUpdated", "status"]);
          expect(patch.status).toBe("Offer");
          expect(isValidTransition(app.status, "Offer")).toBe(true);
        }
      }),
      { numRuns: 100 }
    );
  });
});

// ─── graveyard-shift-v4: the premonition ─────────────────────────────────────

import { premonitionFor } from "@/lib/types";

// Feature: graveyard-shift-v4, Property 10: a premonition only repeats what the dead have taught
describe("premonitionFor", () => {
  // A small pool, so steps repeat across graves; each is varied by case and spacing.
  // "   " is blank and must never become a warning.
  const stepArb = fc
    .tuple(
      fc.constantFrom("Call the recruiter", "send a thank-you note", "Ask about the team", "Practice system design", "   "),
      fc.boolean(),
      fc.constantFrom("", " ", "  ")
    )
    .map(([base, upper, pad]) => `${pad}${upper ? base.toUpperCase() : base}${pad}`);

  const planArb = fc.array(stepArb, { maxLength: 3 });

  const graveArb = fc.record({
    base: baseAppArb,
    status: fc.constantFrom<ApplicationStatus>("Rejected", "Ghosted", "Active", "Offer"),
    stageOfDeath: fc.option(stageArb, { nil: undefined }),
    withDate: fc.boolean(),
    autopsy: fc.option(
      fc.tuple(validAutopsyArb, planArb).map(([a, plan]) => ({ ...a, preventionPlan: plan })),
      { nil: undefined }
    ),
  });

  const norm = (s: string) => s.trim().toLowerCase();

  it("repeats only unique, unused, trimmed steps from graves that died at the stage, newest death first", () => {
    // **Validates: Requirements 5.1, 5.2, 5.3**
    fc.assert(
      fc.property(
        baseAppArb,
        fc.option(planArb, { nil: undefined }),
        fc.array(graveArb, { maxLength: 8 }),
        fc.integer({ min: 0, max: 5 }),
        fc.boolean(),
        (appBase, ownPlan, graveSpecs, max, useDefaultMax) => {
          const app = { ...appBase, id: 1, preventionPlan: ownPlan } as Application;
          // Unique death dates by position, so "most recent" is unambiguous; the first grave may have none.
          const apps = graveSpecs.map(
            (g, i) =>
              ({
                ...g.base,
                id: i + 2,
                status: g.status,
                stageOfDeath: g.stageOfDeath,
                dateOfDeath: g.withDate || i > 0 ? `2024-01-${String(i + 10).padStart(2, "0")}` : undefined,
                autopsy: g.autopsy,
              }) as Application
          );
          const limit = useDefaultMax ? 3 : max;
          const result = useDefaultMax ? premonitionFor(app, apps) : premonitionFor(app, apps, max);

          const fallen = apps
            .filter((g) => isGrave(g.status) && (g.stageOfDeath ?? g.stage) === app.stage)
            .sort((a, b) => (b.dateOfDeath ?? "").localeCompare(a.dateOfDeath ?? ""));

          if (app.status !== "Active" || fallen.length === 0) {
            expect(result).toBeNull();
            return;
          }
          expect(result).not.toBeNull();
          const p = result!;
          expect(p.stage).toBe(app.stage);
          expect(p.deaths).toBe(fallen.length);
          expect(p.examined).toBe(fallen.filter((g) => g.autopsy).length);
          expect(p.warnings.length).toBeLessThanOrEqual(limit);

          const keys = p.warnings.map(norm);
          expect(new Set(keys).size).toBe(keys.length);
          const own = new Set((app.preventionPlan ?? []).map(norm));
          const taught = new Set(fallen.flatMap((g) => g.autopsy?.preventionPlan ?? []).map((s) => s.trim()));
          for (const w of p.warnings) {
            expect(own.has(norm(w))).toBe(false);
            expect(norm(w)).not.toBe("");
            expect(w).toBe(w.trim());
            expect(taught.has(w)).toBe(true);
          }

          // The first warning is the first unused step of the newest examined grave that has one.
          const firstUnused = fallen
            .flatMap((g) => g.autopsy?.preventionPlan ?? [])
            .find((s) => norm(s) !== "" && !own.has(norm(s)));
          if (limit > 0 && firstUnused !== undefined) {
            expect(p.warnings[0]).toBe(firstUnused.trim());
          } else {
            expect(p.warnings).toEqual([]);
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  it("drops a step that differs from an earlier one, or from the application's own plan, only by case and spacing", () => {
    const base = { company: "Acme", role: "Dev", dateApplied: "2024-01-01", cooldownMonths: 3, notes: "", rejectionEmail: "", lastUpdated: "2024-01-01T00:00:00.000Z" };
    const report = (plan: string[]) => ({ causeOfDeath: "c", fatalWound: "w", contributingFactors: ["f"], lessons: ["l"], preventionPlan: plan, epitaph: "e" });
    const app = { ...base, id: 1, stage: "Applied", status: "Active", preventionPlan: ["ask about the team"] } as Application;
    const old = { ...base, id: 2, stage: "Applied", status: "Rejected", dateOfDeath: "2024-02-01", autopsy: report(["Old step"]) } as Application;
    const recent = {
      ...base, id: 3, stage: "Applied", status: "Ghosted", dateOfDeath: "2024-03-01",
      autopsy: report(["  CALL the recruiter ", "call the recruiter", " Ask About The Team", "Send a note"]),
    } as Application;
    expect(premonitionFor(app, [old, recent])).toEqual({
      stage: "Applied", deaths: 2, examined: 2, warnings: ["CALL the recruiter", "Send a note", "Old step"],
    });
  });
});

// ─── graveyard-shift-v4: the coroner's tour ──────────────────────────────────

import { TOUR_STEPS, nextAvailableStep } from "@/lib/tour";

// Feature: graveyard-shift-v4, Property 11: the tour never lands on a missing anchor
describe("nextAvailableStep", () => {
  it("Property 11: returns the nearest present step in the direction, or null", () => {
    // **Validates: Requirements 11.1**
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: TOUR_STEPS.length, maxLength: TOUR_STEPS.length }),
        fc.integer({ min: -1, max: TOUR_STEPS.length }),
        fc.constantFrom<1 | -1>(1, -1),
        (pattern, from, direction) => {
          const present = new Set(TOUR_STEPS.filter((_, i) => pattern[i]).map((s) => s.anchor));
          const result = nextAvailableStep(TOUR_STEPS, from, direction, (a) => present.has(a));
          const candidates: number[] = [];
          for (let i = from + direction; i >= 0 && i < TOUR_STEPS.length; i += direction) {
            if (present.has(TOUR_STEPS[i].anchor)) candidates.push(i);
          }
          if (result === null) return candidates.length === 0;
          return (
            (result - from) * direction > 0 &&
            present.has(TOUR_STEPS[result].anchor) &&
            result === candidates[0]
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  it("every tour text has at most 45 words, and the anchors come in the agreed order", () => {
    for (const step of TOUR_STEPS) {
      expect(step.text.trim().split(/\s+/).length).toBeLessThanOrEqual(45);
    }
    expect(TOUR_STEPS.map((s) => s.anchor)).toEqual([
      "title", "departed", "unexamined", "ready", "ghosts", "premonition", "timewalk", "dashboard",
    ]);
  });
});
