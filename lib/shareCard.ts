// ─── A tombstone to share ────────────────────────────────────────────────────
//
// Draws one grave as a 1200 × 630 PNG (the size social sites preview), so a
// rejection can be mourned in public. Everything is drawn on a canvas in the
// browser: no images are fetched and nothing is uploaded.

import type { Application, ApplicationStage, YearInTheGrave } from "./types";
import { publicRecap, type Recap } from "./recap";
import { formatLocalDate } from "./types";

/**
 * Splits text into lines no wider than `maxWidth` by `measure`. A single word
 * wider than that gets a line to itself. With `maxLines`, the last kept line
 * ends in "…". Pure: the canvas's measureText is passed in.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
  maxLines: number = Infinity
): string[] {
  if (maxLines < 1) return [];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  let last = `${kept[maxLines - 1]}…`;
  while (last.length > 1 && measure(last) > maxWidth) {
    last = `${last.slice(0, -2).trimEnd()}…`;
  }
  kept[maxLines - 1] = last;
  return kept;
}

/** A file name for the image, from the company's name */
export function tombstoneFileName(company: string): string {
  const slug = company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `tombstone-${slug || "grave"}.png`;
}

const FELL_AT: Record<ApplicationStage, string> = {
  Applied: "Fell at the first gate",
  "Recruiter screen": "Fell at the recruiter screen",
  "Technical interview": "Fell at the technical interview",
  "Final round": "Fell at the final round",
};

const W = 1200;
const H = 630;
const DISPLAY = '"IM Fell English SC", Georgia, serif';
const BODY = '"IM Fell English", Georgia, serif';

/** Draws the grave and returns it as a PNG */
export async function drawTombstoneCard(app: Application, personal = false): Promise<Blob> {
  // The page's fonts come from Google Fonts; make sure they are loaded before drawing
  await Promise.all([
    document.fonts.load(`48px ${DISPLAY}`),
    document.fonts.load(`28px ${BODY}`),
    document.fonts.load(`italic 28px ${BODY}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the image.");

  drawNight(ctx, W, H, { x: 1050, y: 110, r: 52 });
  const stone = drawStone(ctx);
  drawInscription(ctx, app, stone, personal);

  // Signature on the ground
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#8888a8";
  ctx.font = `26px ${DISPLAY}`;
  ctx.textAlign = "left";
  ctx.fillText("☽ Graveyard Shift", 44, H - 30);
  ctx.font = `20px ${BODY}`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#6f6c8c";
  ctx.fillText(window.location.host + "/wrapped", W - 44, H - 32, 530);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made."))), "image/png")
  );
}

/** The night: sky, seeded stars, a moon (pale, or blood red) and rolling ground */
function drawNight(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  moonAt: { x: number; y: number; r: number; blood?: boolean }
) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#07070f");
  sky.addColorStop(0.7, moonAt.blood ? "#1a0f1c" : "#141025");
  sky.addColorStop(1, "#0d1a0d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars from a seeded sequence, so every card has the same sky
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < Math.round((w * h) / 8400); i++) {
    const x = next() * w;
    const y = next() * h * 0.62;
    ctx.globalAlpha = 0.25 + next() * 0.6;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, next() < 0.2 ? 2 : 1.2, next() < 0.2 ? 2 : 1.2);
  }
  ctx.globalAlpha = 1;

  // The moon, pale or blood red
  const { x, y, r, blood } = moonAt;
  ctx.save();
  ctx.shadowColor = blood ? "rgba(200,40,30,0.7)" : "rgba(240,232,192,0.55)";
  ctx.shadowBlur = 60;
  const moon = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r * 1.08);
  moon.addColorStop(0, blood ? "#ffb4a0" : "#fffff0");
  moon.addColorStop(0.6, blood ? "#c8382a" : "#f0e8c0");
  moon.addColorStop(1, blood ? "#5a0e0e" : "#cfc28a");
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  for (const [dx, dy, dr] of [[0.3, -0.27, 0.19], [-0.3, 0.3, 0.13], [-0.15, -0.35, 0.12]]) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, dr * r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling ground
  const ground = ctx.createLinearGradient(0, h - 130, 0, h);
  ground.addColorStop(0, "#132413");
  ground.addColorStop(1, "#0a140a");
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, h - 90);
  ctx.quadraticCurveTo(w * 0.25, h - 125, w * 0.5, h - 102);
  ctx.quadraticCurveTo(w * 0.75, h - 80, w, h - 115);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
}

interface StoneBox {
  left: number;
  right: number;
  top: number;
  base: number;
}

function drawStone(ctx: CanvasRenderingContext2D): StoneBox {
  const box: StoneBox = { left: 330, right: 870, top: 48, base: 560 };
  const { left, right, top, base } = box;

  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(left, base);
    ctx.lineTo(left, top + 90);
    ctx.bezierCurveTo(left, top - 18, right, top - 18, right, top + 90);
    ctx.lineTo(right, base);
    ctx.closePath();
  };

  // Shadow cast on the ground, then the stone
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(612, base + 6, 300, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const face = ctx.createLinearGradient(left, 0, right, 0);
  face.addColorStop(0, "#3a3a54");
  face.addColorStop(0.55, "#2c2c42");
  face.addColorStop(1, "#1d1d2c");
  ctx.fillStyle = face;
  outline();
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#4a4a6e";
  ctx.stroke();

  // A crack near one shoulder
  ctx.strokeStyle = "rgba(8,8,16,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(right - 4, top + 120);
  ctx.lineTo(right - 30, top + 146);
  ctx.lineTo(right - 22, top + 170);
  ctx.lineTo(right - 48, top + 204);
  ctx.stroke();

  // Turned earth at the foot
  ctx.fillStyle = "#3a2718";
  ctx.beginPath();
  ctx.ellipse(600, base + 2, 310, 26, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#4d3420";
  ctx.beginPath();
  ctx.ellipse(600, base + 6, 250, 16, 0, Math.PI, 0);
  ctx.fill();

  return box;
}

function drawInscription(ctx: CanvasRenderingContext2D, app: Application, stone: StoneBox, personal: boolean) {
  const cx = (stone.left + stone.right) / 2;
  const width = stone.right - stone.left - 90;
  type Line = { text: string; font: string; color: string; height: number };
  const lines: Line[] = [];
  const add = (text: string, font: string, color: string, height: number, maxLines: number) => {
    ctx.font = font;
    for (const t of wrapText(text, width, (s) => ctx.measureText(s).width, maxLines)) {
      lines.push({ text: t, font, color, height });
    }
  };
  const gap = (height: number) => lines.push({ text: "", font: "", color: "", height });

  add(app.status === "Ghosted" ? "Missing · presumed dead" : "R · I · P", `26px ${DISPLAY}`, "#9a96b8", 40, 1);
  gap(6);
  if (personal) {
    add(app.company, `48px ${DISPLAY}`, "#efe6cc", 54, 2);
    add(app.role, `italic 28px ${BODY}`, "#b4b2d2", 36, 2);
    gap(10);
    const died = app.dateOfDeath ? `  ·  † ${formatLocalDate(app.dateOfDeath, { day: "numeric", month: "short", year: "numeric" })}` : "";
    add(`Applied ${formatLocalDate(app.dateApplied, { day: "numeric", month: "short", year: "numeric" })}${died}`, `22px ${BODY}`, "#a8a4c4", 32, 2);
    const stage = app.stageOfDeath ?? app.stage;
    add(FELL_AT[stage] ?? "", `italic 22px ${BODY}`, "#8f8cae", 32, 1);
    gap(16);
    if (app.autopsy?.epitaph) {
      add(`“${app.autopsy.epitaph}”`, `italic 30px ${BODY}`, "#e6dcc0", 40, 3);
    } else {
      add("Awaiting the coroner's examination", `italic 24px ${BODY}`, "#8f8cae", 34, 1);
    }
  } else {
    const stage = app.stageOfDeath ?? app.stage;
    add(app.status === "Ghosted" ? "The silent inbox" : "One more rejection", `46px ${DISPLAY}`, "#efe6cc", 55, 2);
    add(FELL_AT[stage] || "One application laid to rest", `italic 28px ${BODY}`, "#c6bce1", 42, 2);
    gap(22);
    add(app.status === "Ghosted" ? "“They promised to be in touch.”" : "“A strong field of candidates.”",
      `italic 30px ${BODY}`, "#e6dcc0", 39, 2);
    if (app.demo) add("SAMPLE", `20px ${BODY}`, "#e8c870", 34, 1);
  }

  // Centre the inscription on the stone's face, below the arch
  const total = lines.reduce((sum, l) => sum + l.height, 0);
  const faceTop = stone.top + 60;
  const faceBottom = stone.base - 40;
  let y = faceTop + Math.max(0, (faceBottom - faceTop - total) / 2);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const line of lines) {
    if (line.text) {
      ctx.font = line.font;
      // Letters carved into the stone: a dark edge under a light face
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillText(line.text, cx + 1, y + 2);
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, cx, y);
    }
    y += line.height;
  }
}

// ─── Graveyard Wrapped: the year as a shareable card ─────────────────────────

export const STAGE_PHRASE: Record<ApplicationStage, string> = {
  Applied: "the application itself",
  "Recruiter screen": "the recruiter screen",
  "Technical interview": "the technical interview",
  "Final round": "the final round",
};

const CARD_W = 1080;
const CARD_H = 1350;

/**
 * Draws "My <year> in the Graveyard" as a 1080 × 1350 PNG (a portrait post):
 * four counts, then the deadliest stage, the commonest fatal wound, the
 * longest silence, the coroner's verdict if there is one, and an epitaph.
 */
export async function drawPersonalYearCard(year: YearInTheGrave, verdictPattern?: string): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`48px ${DISPLAY}`),
    document.fonts.load(`28px ${BODY}`),
    document.fonts.load(`italic 28px ${BODY}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the image.");

  drawNight(ctx, CARD_W, CARD_H, { x: 905, y: 165, r: 78, blood: year.deaths >= 3 });
  const left = 84;
  const width = CARD_W - left * 2;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // Title
  ctx.fillStyle = "#e8c870";
  ctx.font = `96px ${DISPLAY}`;
  ctx.fillText(`My ${year.year}`, left, 180);
  ctx.fillStyle = "#efe6cc";
  ctx.font = `58px ${DISPLAY}`;
  ctx.fillText("in the Graveyard", left, 252);
  ctx.fillStyle = "#9a96b8";
  ctx.font = `italic 26px ${BODY}`;
  ctx.fillText("A year of job applications, as the coroner saw it", left, 300);

  // Four counts
  const tiles: [number, string][] = [
    [year.applied, year.applied === 1 ? "application sent" : "applications sent"],
    [year.deaths, "laid to rest"],
    [year.risen, "rose again"],
    [year.offers, year.offers === 1 ? "offer won" : "offers won"],
  ];
  const tileW = (width - 36) / 2;
  const tileH = 150;
  tiles.forEach(([value, label], i) => {
    const x = left + (i % 2) * (tileW + 36);
    const y = 348 + Math.floor(i / 2) * (tileH + 24);
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.strokeStyle = "rgba(200,168,75,0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, tileW, tileH, 14);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = i === 1 ? "#e88070" : i === 3 ? "#e8c870" : "#d8c8ff";
    ctx.font = `84px ${DISPLAY}`;
    ctx.fillText(String(value), x + tileW / 2, y + 88);
    ctx.fillStyle = "#b4b2d2";
    ctx.font = `28px ${BODY}`;
    ctx.fillText(label, x + tileW / 2, y + 128);
    ctx.textAlign = "left";
  });

  // Findings, each a gold heading over its words, while there is room.
  // The one-line findings come first, so a long wound or verdict is what gives way.
  let y = 348 + 2 * tileH + 24 + 60;
  const bottom = CARD_H - 250;
  const finding = (heading: string, text: string, font: string, maxLines: number) => {
    ctx.font = font;
    const lines = wrapText(text, width, (s) => ctx.measureText(s).width, maxLines);
    const needed = 34 + lines.length * 42 + 26;
    if (y + needed > bottom) return;
    ctx.fillStyle = "#c8a84b";
    ctx.font = `24px ${DISPLAY}`;
    ctx.fillText(heading, left, y);
    y += 42;
    ctx.fillStyle = "#efe6cc";
    ctx.font = font;
    for (const line of lines) {
      ctx.fillText(line, left, y);
      y += 42;
    }
    y += 26;
  };
  if (year.deadliestStage) {
    const { stage, count } = year.deadliestStage;
    finding("Deadliest stage", `${STAGE_PHRASE[stage]} · ${count} ${count === 1 ? "death" : "deaths"}`, `32px ${BODY}`, 1);
  }
  if (year.longestSilence) {
    const { company, days } = year.longestSilence;
    finding("Longest silence", `${company} · ${days} days and counting`, `32px ${BODY}`, 1);
  }
  if (verdictPattern) finding("The coroner's verdict", verdictPattern, `italic 30px ${BODY}`, 2);
  if (year.topWound) {
    const times = year.topWound.count > 1 ? `  (×${year.topWound.count})` : "";
    finding("Most common fatal wound", `${year.topWound.wound}${times}`, `italic 30px ${BODY}`, 2);
  }

  // An epitaph from the year, carved at the foot
  if (year.epitaph) {
    ctx.textAlign = "center";
    ctx.font = `italic 34px ${BODY}`;
    const lines = wrapText(`“${year.epitaph}”`, width, (s) => ctx.measureText(s).width, 2);
    let ey = CARD_H - 205 - (lines.length - 1) * 22;
    ctx.fillStyle = "#e6dcc0";
    for (const line of lines) {
      ctx.fillText(line, CARD_W / 2, ey);
      ey += 44;
    }
    ctx.fillStyle = "#8f8cae";
    ctx.font = `italic 22px ${BODY}`;
    ctx.fillText("— an epitaph from this year", CARD_W / 2, ey + 4);
  }

  // Signature on the ground
  ctx.textAlign = "left";
  ctx.fillStyle = "#8888a8";
  ctx.font = `30px ${DISPLAY}`;
  ctx.fillText("☽ Graveyard Shift", left, CARD_H - 40);
  ctx.textAlign = "right";
  ctx.fillStyle = "#6f6c8c";
  ctx.font = `22px ${BODY}`;
  ctx.fillText(window.location.host, CARD_W - left, CARD_H - 42);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made."))), "image/png")
  );
}
// Anonymous portrait. The manual tool and the dashboard use the same artwork.
// Copy across numbers only, even if a caller supplied an entire annual report.
export async function drawRecapCard(input: Recap, demo = false): Promise<Blob> {
  const r = publicRecap(input);
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Image export is unavailable in this browser.");
  await Promise.all([document.fonts.load("62px " + DISPLAY), document.fonts.load("italic 36px " + BODY)])
    .catch(() => undefined);
  drawNight(g, CARD_W, CARD_H, { x: 850, y: 221, r: 110 });
  const sand = "#fff0c0", lilac = "#c4adee", fog = "#f4eefa";
  const ink = (text: string, x: number, y: number, font: string, color: string, width = 900) => {
    g.fillStyle = color;
    g.font = font;
    g.fillText(text, x, y, width);
  };
  const line = (y: number) => {
    g.fillStyle = "#776789";
    g.fillRect(78, y, CARD_W - 156, 2);
  };
  ink(demo ? "SAMPLE   /   " + r.year : "YEAR IN REVIEW   /   " + r.year, 80, 111, "bold 29px monospace", lilac);
  ink("My job hunt", 73, 238, "106px " + DISPLAY, fog, 631);
  ink("in the graveyard", 78, 321, "italic 66px " + BODY, sand, 644);
  line(386);
  const entries: [number, string, string][] = [
    [r.applied, "Applications", fog], [r.rejected, "Rejections", "#ffa596"],
    [r.ghosted, "Ghosted", lilac], [r.offers, "Offers", sand],
  ];
  for (const [index, [count, label, color]] of entries.entries()) {
    const baseline = 493 + index * 148;
    ink(label, 84, baseline, "55px " + BODY, fog);
    g.textAlign = "right";
    ink(String(count), 990, baseline, "84px " + DISPLAY, color, 435);
    g.textAlign = "left";
    line(baseline + 41);
  }
  // A receding line of gravestones below the four findings.
  for (let i = 0; i < 19; i++) {
    g.save();
    g.translate(26 + i * 58, 1268 - 31 * Math.sin(i / 4));
    g.rotate(Math.sin(i * 14) * 0.15);
    const h = 50 + (i * 37) % 80;
    g.fillStyle = i % 2 ? "#322c49" : "#231f36";
    if (i % 3 === 0) {
      g.fillRect(-7, -h, 14, h);
      g.fillRect(-24, -h + 15, 48, 14);
    } else {
      g.beginPath();
      g.roundRect(-19, -h, 38, h, [18, 18, 0, 0]);
      g.fill();
    }
    g.restore();
  }
  g.textAlign = "center";
  ink(r.offers ? "Somewhere, a door opened." : "Still applying. Still alive.", 540, 1082, "italic 48px " + BODY, sand);
  g.fillStyle = "#0a0a13";
  g.fillRect(0, 1245, CARD_W, 105);
  g.textAlign = "left";
  ink("Graveyard Shift", 54, 1312, "42px " + DISPLAY, fog, 360);
  g.textAlign = "right";
  ink(window.location.host + "/wrapped", CARD_W - 54, 1308, "26px monospace", lilac, 558);
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Image export failed. Please try again.")), "image/png")
  );
}
