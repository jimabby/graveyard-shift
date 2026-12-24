"use client";

import Link from "next/link";
import { Interactive } from "@/components/ui/Interactive";
import { useState, useSyncExternalStore } from "react";
import { Preview } from "@/components/ui/SharePreview";
import { drawRecapCard } from "@/lib/shareCard";
import { parseTotals, recapAlt, type Totals } from "@/lib/recap";

const fields = [
  ["applied", "Applications sent"], ["rejected", "Rejections"],
  ["ghosted", "Ghosted"], ["offers", "Offers"],
] as const;
const blank = { applied: "", rejected: "0", ghosted: "0", offers: "0" };

// Use the visitor's local year, even when the static page was built last December.
const subscribe = () => () => {};
const localYear = () => new Date().getFullYear();

export function CardMaker({ currentYear: buildYear }: { currentYear: number }) {
  const currentYear = useSyncExternalStore(subscribe, localYear, () => buildYear);
  const [selectedYear, setYear] = useState<number>();
  const year = selectedYear ?? currentYear;
  const [entries, setEntries] = useState<Totals>(blank);
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const result = parseTotals(year, entries);
  const invalid = typeof result === "string";
  const sample = !started;
  const recap = sample ? { year, applied: 73, rejected: 28, ghosted: 16, offers: 2 } : invalid ? null : result;
  const show = sample || submitted;

  return <main className="gs-page">
    <nav className="gs-nav">
      <Link href="/" prefetch={false} className="gs-brand">☽ Graveyard Shift</Link>
      <a href="/practice">Interview practice ↗</a>
    </nav>
    <div className="gs-wrap-grid">
      <section>
        <div className="gs-kicker">The annual report</div>
        <h1>Your year in<br /><em>the graveyard</em></h1>
        <p className="gs-lead">How many applications went out? How many vanished into the mist? Make a shareable card with just four numbers.</p>
        <form onSubmit={e => {
          e.preventDefault();
          setSubmitted(true);
          setStarted(true);
          if (!invalid) requestAnimationFrame(() => document.getElementById("recap-result")?.focus());
        }}>
          <Interactive label="Card totals">
            <label className="gs-year">Year of application
              <select value={year} onChange={e => {
                setYear(Number(e.target.value));
                setSubmitted(false);
              }}>
                {Array.from({ length: 6 }, (_, i) => <option key={i}>{currentYear - i}</option>)}
              </select>
            </label>
            <div className="gs-fields">
              {fields.map(([key, label]) => <label key={key}>{label}
                <input type="text" inputMode="numeric" maxLength={6} autoComplete="off" placeholder="0"
                  value={entries[key]} onFocus={e => e.target.select()} onChange={e => {
                    setStarted(true);
                    setSubmitted(false);
                    setEntries({ ...entries, [key]: e.target.value });
                  }} />
              </label>)}
            </div>
            <p className="gs-hint">Count each application once by its latest outcome. Include pending applications only in the total sent.</p>
            {submitted && invalid && <p role="alert" className="gs-error">{result}</p>}
            <div className="gs-actions">
              <button type="submit" className="gs-btn gs-gold">Make my card →</button>
              <button type="button" className="gs-btn" onClick={() => {
                setEntries(blank); setYear(currentYear); setStarted(false); setSubmitted(false);
              }}>Reset</button>
            </div>
            <p className="gs-hint">No sign-in. Your numbers stay in this tab and disappear on reload.</p>
          </Interactive>
        </form>
      </section>
      <section tabIndex={-1} id="recap-result" aria-label="Card preview" className="gs-poster">
        {show && recap ? <>
          <span className="gs-kicker">{sample ? "Sample card" : "Your anonymous card"}</span>
          <Preview key={JSON.stringify([sample, recap])} make={() => drawRecapCard(recap, sample)}
            alt={recapAlt(recap, sample)} name={sample ? "sample-graveyard.png" : "graveyard-" + year + ".png"} />
        </> : <div className="gs-placeholder">
          <div aria-hidden="true">☽</div>
          Your card will appear here after you check the counts.
        </div>}
      </section>
    </div>
    <aside className="gs-next">
      <div><div className="gs-kicker">Hiro Practice</div><h2>One minute for your next interview.</h2></div>
      <a href="/practice" className="gs-btn">Try a free question →</a>
    </aside>
  </main>;
}
