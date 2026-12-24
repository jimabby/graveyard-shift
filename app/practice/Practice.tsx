"use client";

import Link from "next/link";
import { Interactive } from "@/components/ui/Interactive";
import { useEffect, useState } from "react";
import interview from "./interview.json";
import data from "./data.json";
import { saveFile } from "@/lib/backup";

const decks = { "General": interview, "Data engineering": data };
type Deck = keyof typeof decks;

function download(deck: Deck) {
  const rows = decks[deck].map(q => [
    q.question, [q.answer, q.hint, q.follow, q.tip].join("\n\n"), deck,
  ].map(value => '"' + value.replaceAll('"', '""') + '"').join(","));
  const csv = ["question,answer,topic", ...rows].join("\r\n");
  saveFile(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    deck === "General" ? "hiro-general.csv" : "hiro-data-engineering.csv");
}

function Round({ question, index, total, change }: {
  question: typeof interview[number]; index: number; total: number; change: (index: number) => void;
}) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(60);
  const [revealed, setRevealed] = useState(false);
  const [notes, setNotes] = useState(false);
  useEffect(() => {
    if (!deadline) return;
    const tick = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) setDeadline(null);
    }, 200);
    return () => window.clearInterval(tick);
  }, [deadline]);

  function toggleTimer() {
    if (deadline) return setDeadline(null);
    if (!seconds) setSeconds(60);
    setDeadline(Date.now() + (seconds || 60) * 1000);
  }

  return <article className="gs-round">
    <div className="gs-progress" aria-hidden="true"><div style={{ width: ((index + 1) / total) * 100 + "%" }} /></div>
    <div className="gs-between">
      <span className="gs-kicker">Question {String(index + 1).padStart(2, "0")} / {total}</span>
      <span className="gs-time" role="timer">{seconds === 60 ? "01:00" : "00:" + String(seconds).padStart(2, "0")}</span>
    </div>
    <h2 aria-live="polite">{question.question}</h2>
    <p className="gs-hint" role="status">{seconds === 0 ? "Time’s up. Compare your answer or try again." : "Answer aloud in your own words. The timer doesn’t record you."}</p>
    <div className="gs-actions">
      <button className="gs-btn gs-gold" onClick={toggleTimer}>
        {deadline ? "Pause" : seconds === 0 ? "Try again" : seconds === 60 ? "Start 60s" : "Resume"}
      </button>
      <button className="gs-btn" aria-expanded={revealed} onClick={() => {
        setDeadline(null); setRevealed(!revealed);
      }}>{revealed ? "Hide example" : "See example"}</button>
      <button className="gs-btn" lang="zh-Hans" aria-pressed={notes} onClick={() => setNotes(!notes)}>{notes ? "收起提示" : "中文提示"}</button>
    </div>
    {notes && <p className="gs-tip" lang="zh-Hans">{question.hint}</p>}
    {revealed && <div className="gs-answer">
      <div className="gs-kicker">Sample answer</div>
      <p>{question.answer}</p>
      <div className="gs-kicker">Follow-up</div>
      <p>{question.follow}</p>
      {notes && <p className="gs-tip" lang="zh-Hans">{question.tip}</p>}
    </div>}
    <div className="gs-between gs-bottom">
      <button className="gs-btn" disabled={!index} onClick={() => change(index - 1)}>← Previous</button>
      <button className="gs-btn" onClick={() => change((index + 1) % total)}>
        {index + 1 === total ? "Back to start ↺" : "Next question →"}
      </button>
    </div>
  </article>;
}

export default function Practice() {
  const [deck, setDeck] = useState<Deck>("General");
  const [index, setIndex] = useState(0);
  const questions = decks[deck];
  return <main className="gs-page gs-practice">
    <nav className="gs-nav">
      <Link href="/" prefetch={false} className="gs-brand">☽ Graveyard Shift</Link>
      <a href="/wrapped">Make a year card ↗</a>
    </nav>
    <div className="gs-kicker">Hiro Practice</div>
    <h1>Rehearse your <em>next answer.</em></h1>
    <Interactive label="Interview practice">
      <div className="gs-actions">
        {(Object.keys(decks) as Deck[]).map(label => <button className="gs-btn" key={label}
          aria-pressed={deck === label} onClick={() => { setDeck(label); setIndex(0); }}>
          {label} · {decks[label].length}
        </button>)}
      </div>
      {deck === "Data engineering" && <p className="gs-case">
        <strong>Case file.</strong> You’re testing a proposed expense policy against 600 fictional claims.
        It disagrees with 147 recorded decisions. In 38 of those, replaying the old rules gives the same
        result as the proposal. For all remaining disagreements, the old rules match the record.
      </p>}
      <Round key={deck + index} question={questions[index]} total={questions.length} index={index} change={setIndex} />
      <div className="gs-next">
        <div><h2>Take the questions with you.</h2>
          <p className="gs-hint">Open the CSV in Hiro Practice or a spreadsheet.</p></div>
        <button className="gs-btn" onClick={() => download(deck)}>Download {questions.length} questions ↓</button>
      </div>
    </Interactive>
  </main>;
}
