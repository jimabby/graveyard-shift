// ─── A tombstone to share ────────────────────────────────────────────────────
//
// Draws one grave as a 1200 × 630 PNG (the size social sites preview), so a
// rejection can be mourned in public. Everything is drawn on a canvas in the
// browser: no images are fetched and nothing is uploaded.

import type { Application, ApplicationStage } from "./types";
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
export async function drawTombstoneCard(app: Application): Promise<Blob> {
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

  drawNight(ctx);
  const stone = drawStone(ctx);
  drawInscription(ctx, app, stone);

  // Signature on the ground
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#8888a8";
  ctx.font = `26px ${DISPLAY}`;
  ctx.textAlign = "left";
  ctx.fillText("☽ Graveyard Shift", 44, H - 30);
  ctx.font = `20px ${BODY}`;
  ctx.textAlign = "right";
  ctx.fillStyle = "#6f6c8c";
  ctx.fillText(window.location.host, W - 44, H - 32);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made."))), "image/png")
  );
}

function drawNight(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#07070f");
  sky.addColorStop(0.7, "#141025");
  sky.addColorStop(1, "#0d1a0d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars from a seeded sequence, so every card has the same sky
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const x = next() * W;
    const y = next() * H * 0.62;
    ctx.globalAlpha = 0.25 + next() * 0.6;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, next() < 0.2 ? 2 : 1.2, next() < 0.2 ? 2 : 1.2);
  }
  ctx.globalAlpha = 1;

  // A pale moon
  ctx.save();
  ctx.shadowColor = "rgba(240,232,192,0.55)";
  ctx.shadowBlur = 60;
  const moon = ctx.createRadialGradient(1035, 95, 8, 1050, 110, 56);
  moon.addColorStop(0, "#fffff0");
  moon.addColorStop(0.6, "#f0e8c0");
  moon.addColorStop(1, "#cfc28a");
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1050, 110, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (const [x, y, r] of [[1066, 96, 10], [1034, 126, 7], [1042, 92, 6]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling ground
  const ground = ctx.createLinearGradient(0, 500, 0, H);
  ground.addColorStop(0, "#132413");
  ground.addColorStop(1, "#0a140a");
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.quadraticCurveTo(300, 505, 600, 528);
  ctx.quadraticCurveTo(900, 550, W, 515);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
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

function drawInscription(ctx: CanvasRenderingContext2D, app: Application, stone: StoneBox) {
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
