import type { Application, YearInTheGrave } from "./types";

// These are the only values the anonymous year card accepts. No free text.
export type Recap = Pick<YearInTheGrave, "year" | "applied" | "rejected" | "ghosted" | "offers">;
export type Totals = Record<Exclude<keyof Recap, "year">, string>;

export function publicRecap({ year, applied, rejected, ghosted, offers }: Recap): Recap {
  if (![year, applied, rejected, ghosted, offers].every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error("Use whole numbers for your recap.");
  }
  return { year, applied, rejected, ghosted, offers };
}

export function recapSource(applications: Application[]) {
  const own = applications.filter(a => !a.demo);
  return {
    records: own.length ? own : applications,
    demoOnly: !own.length && applications.length > 0,
    omittedDemo: own.length > 0 && own.length < applications.length,
  };
}

// Manual entry counts outcomes of the applications sent in the selected year.
// The dashboard instead counts events in that year, including older applications.
export function parseTotals(year: number, fields: Totals): Recap | string {
  const { applied, rejected, ghosted, offers } = fields;
  if (![applied, rejected, ghosted, offers].every(v => /^\d{1,6}$/.test(v))) {
    return "Fill in each count with a whole number from 0 to 999,999.";
  }
  if (+applied === 0) return "Enter at least one application to make a card.";
  if (+rejected + +ghosted + +offers > +applied) {
    return "Outcomes exceed applications. Count each application once, using its latest outcome.";
  }
  return publicRecap({ year, applied: +applied, rejected: +rejected, ghosted: +ghosted, offers: +offers });
}

export function recapAlt(r: Recap, demo: boolean) {
  return (demo ? "Sample data. " : "") + r.year + " job hunt. Applications sent: " + r.applied +
    ". Rejected: " + r.rejected + ". Ghosted: " + r.ghosted + ". Offers: " + r.offers + ".";
}
