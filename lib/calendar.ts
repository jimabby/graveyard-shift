// ─── Resurrection reminders: a calendar file ─────────────────────────────────
//
// Each grave can rise again on its resurrection date. This builds an
// iCalendar (.ics) file with one all-day event per date still to come, and a
// reminder at 9 in the morning, so the user hears of it even with the app
// closed. Pure: the browser only downloads the text.

import type { Application } from "./types";
import { addDays, isGrave, risenGraveIds } from "./types";

/** Graves still waiting to rise on a date from `today` on, soonest first */
export function upcomingRisings(applications: Application[], today: string): Application[] {
  const risen = risenGraveIds(applications);
  return applications
    .filter(
      (a) =>
        isGrave(a.status) &&
        a.resurrectionDate !== undefined &&
        a.resurrectionDate >= today &&
        !(a.id != null && risen.has(a.id))
    )
    .sort((a, b) => a.resurrectionDate!.localeCompare(b.resurrectionDate!));
}

/** Text made safe for an iCalendar value: backslashes, semicolons, commas and newlines escaped */
export function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * One content line folded as iCalendar requires: no line longer than 75
 * bytes of UTF-8, each continuation starting with a space. Never splits a character.
 */
export function icsFold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // a continuation's leading space counts
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compact = (date: string) => date.replace(/-/g, "");

/** A file name for one grave's reminder, from the company's name */
export function reminderFileName(company: string): string {
  const slug = company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `rise-again-${slug || "grave"}.ics`;
}

/** A UTC timestamp in iCalendar's form, e.g. 20261202T101500Z */
export function icsTimestamp(iso: string): string {
  return iso.replace(/[-:]/g, "").replace(/\.\d+/, "");
}

/** The calendar for these graves; `stamp` is when it was made (icsTimestamp) */
export function buildResurrectionCalendar(graves: Application[], stamp: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Graveyard Shift//Resurrections//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Graveyard Shift: resurrections",
  ];
  for (const grave of graves) {
    const date = grave.resurrectionDate!;
    const plan = grave.autopsy?.preventionPlan ?? [];
    const description = [
      `The cooldown on ${grave.role} at ${grave.company} ends today: you may apply again.`,
      ...(plan.length > 0
        ? ["", "The coroner's prevention plan:", ...plan.map((step, i) => `${i + 1}. ${step}`)]
        : []),
      "",
      "Open Graveyard Shift and resurrect the grave to start the new application.",
    ].join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:grave-${grave.id ?? "x"}-${compact(date)}@graveyard-shift`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`,
      `SUMMARY:${icsEscape(`☽ ${grave.company} may rise again: reapply for ${grave.role}`)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsEscape(`${grave.company} may rise again today`)}`,
      "TRIGGER:PT9H",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}
