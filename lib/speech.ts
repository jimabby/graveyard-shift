// ─── The coroner's voice ─────────────────────────────────────────────────────
//
// Dr. Grimsby reads a report aloud on request, with the browser's own speech
// synthesis: no audio files, no AI call, nothing sent anywhere. The scripts he
// reads and the choice of voice are pure, so they are tested.

import type { AutopsyReport, CoronerVerdict } from "./types";

/** A sentence, ending in a full stop unless it already ends in punctuation */
function sentence(text: string): string {
  const t = text.trim();
  return /[.!?…"”]$/.test(t) ? t : `${t}.`;
}

const ORDINAL = ["One", "Two", "Three", "Four", "Five"];

/** What the coroner says for an autopsy: one entry per pause */
export function autopsyScript(
  subject: { role: string; company: string; status: string },
  report: AutopsyReport
): string[] {
  const lines = [
    sentence(`Post-mortem examination. The ${subject.role} at ${subject.company}`),
    subject.status === "Ghosted" ? "Missing, presumed dead." : "Deceased.",
    sentence(`Cause of death: ${report.causeOfDeath}`),
    sentence(`The fatal wound: ${report.fatalWound}`),
  ];
  if (report.contributingFactors.length > 0) {
    lines.push(sentence(`Contributing factors: ${report.contributingFactors.map((f) => f.trim().replace(/[.]$/, "")).join("; ")}`));
  }
  if (report.lessons.length > 0) {
    lines.push(sentence(`Lessons from the autopsy: ${report.lessons.map((l) => l.trim().replace(/[.]$/, "")).join("; ")}`));
  }
  lines.push("The prevention plan, for the next life.");
  report.preventionPlan.forEach((step, i) => lines.push(sentence(`${ORDINAL[i] ?? i + 1}: ${step}`)));
  if (report.epitaph.trim()) lines.push(sentence(`And on the stone: ${report.epitaph}`));
  return lines;
}

/** What the coroner says for his verdict across the autopsies */
export function verdictScript(verdict: CoronerVerdict, cases: number): string[] {
  return [
    sentence(`The verdict of the coroner, on ${cases} cases`),
    sentence(verdict.pattern),
    sentence(verdict.verdict),
    "To break the pattern.",
    ...verdict.advice.map((step, i) => sentence(`${ORDINAL[i] ?? i + 1}: ${step}`)),
  ];
}

/** Names of English voices that tend to sound low and grave, best first ("Female" is not "male") */
const GRAVE_VOICES = [/george/i, /daniel/i, /arthur/i, /ryan/i, /thomas/i, /\bguy\b/i, /david/i, /james/i, /\bmale\b/i];

/**
 * The voice to read with: a British English voice with a low-sounding name if
 * there is one, then any such English voice, then any British, then any
 * English voice; null when the browser has no English voice.
 */
export function pickCoronerVoice<V extends { name: string; lang: string }>(voices: V[]): V | null {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const british = english.filter((v) => /en[-_]gb/i.test(v.lang));
  const grave = (list: V[]) => {
    for (const name of GRAVE_VOICES) {
      const match = list.find((v) => name.test(v.name));
      if (match) return match;
    }
    return null;
  };
  return grave(british) ?? grave(english) ?? british[0] ?? english[0] ?? null;
}

/** Whether this browser can speak at all */
export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/**
 * Reads the lines aloud, slowly and low, after stopping anything already
 * being read. Calls onEnd when the last line finishes or reading stops.
 * Returns a function that stops reading.
 */
export function speakLines(lines: string[], onEnd: () => void): () => void {
  if (!canSpeak() || lines.length === 0) {
    onEnd();
    return () => {};
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = pickCoronerVoice(synth.getVoices());
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onEnd();
  };
  lines.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.rate = 0.86;
    u.pitch = 0.55;
    if (i === lines.length - 1) u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
  return () => {
    synth.cancel();
    finish();
  };
}
