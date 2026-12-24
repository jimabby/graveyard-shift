import { describe, it, expect, vi } from "vitest";
import { parseTotals, publicRecap, recapSource } from "@/lib/recap";
import { drawRecapCard, drawTombstoneCard } from "@/lib/shareCard";
import { SAMPLE_RISEN_GRAVE } from "@/lib/sampleData";
import { computeYearInTheGrave } from "@/lib/types";

const counts = { applied: "80", rejected: "24", ghosted: "42", offers: "1" };

describe("anonymous recap", () => {
  it("accepts pending applications and rejects invalid cohort counts", () => {
    expect(parseTotals(2026, counts)).toEqual({ year: 2026, applied: 80, rejected: 24, ghosted: 42, offers: 1 });
    for (const applied of ["", "0", "66", "-1", "1.4", "1e2", "9999999"]) {
      expect(typeof parseTotals(2026, { ...counts, applied })).toBe("string");
    }
  });
  it("keeps demo records separate and allows cross-year outcomes in the dashboard", () => {
    const own = { ...SAMPLE_RISEN_GRAVE, dateApplied: "2025-12-22", dateOfDeath: "2026-02-01", demo: false };
    const example = { ...own, demo: true };
    const source = recapSource([example, own]);
    expect(source.records).toEqual([own]);
    expect(source.omittedDemo).toBe(true);
    expect(recapSource([example]).demoOnly).toBe(true);
    const report = computeYearInTheGrave(source.records, 2026, Date.now());
    expect(publicRecap(report)).toEqual({
      year: 2026, applied: 0, rejected: 1, ghosted: 0, offers: 0,
    });
    expect(() => publicRecap({ ...report, applied: NaN })).toThrow();
  });
  it("never paints arbitrary record text or exact dates on public cards", async () => {
    const text: string[] = [];
    const ctx = new Proxy({
      fillText: (s: string) => text.push(s),
      measureText: (s: string) => ({ width: s.length * 10 }),
    }, {
      get: (target, prop) => Reflect.get(target, prop) ?? (() => ({ addColorStop() {} })),
    });
    const fonts = Object.getOwnPropertyDescriptor(document, "fonts");
    Object.defineProperty(document, "fonts", { value: { load: async () => [] }, configurable: true });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(cb => cb(new Blob()));
    try {
      const grave = { ...SAMPLE_RISEN_GRAVE, company: "PRIVATE Employer", role: "PRIVATE Role",
        dateApplied: "2026-01-10", dateOfDeath: "2026-01-18", notes: "PRIVATE notes",
        rejectionEmail: "PRIVATE email", autopsy: { ...SAMPLE_RISEN_GRAVE.autopsy!,
          epitaph: "PRIVATE epitaph", fatalWound: "PRIVATE wound" } };
      await drawTombstoneCard(grave);
      expect(text.join(" ")).not.toMatch(/PRIVATE|2026|Jan/);
      await drawRecapCard(computeYearInTheGrave([grave], 2026, Date.now()), true);
      expect(text.join(" ")).not.toContain("PRIVATE");
      expect(text.join(" ")).toContain("SAMPLE");
      await drawTombstoneCard(grave, true);
      expect(text.join(" ")).toContain("PRIVATE Employer");
    } finally {
      vi.restoreAllMocks();
      if (fonts) Object.defineProperty(document, "fonts", fonts);
      else Reflect.deleteProperty(document, "fonts");
    }
  });
});
