// Full-resolution UI drawn over the mosaic. Coordinates are in buffer units (192×108);
// the caller scales the context by the tile size.
import { roman } from '../util.js';
import { PHYS } from '../game/chariot.js';

export const COL = {
  cream: '#efe6d2', marble: '#e3d6bb', terra: '#b5563a', ochre: '#c8902e',
  lapis: '#2f5d8a', black: '#1d1a16', olive: '#6b7a3a', red: '#a8382b',
};

const FONT = 'Cinzel, "Trajan Pro", Georgia, serif';

export function text(ctx, str, x, y, size, color = COL.black, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Text with a dark outline, for drawing straight onto the track.
export function bannerText(ctx, str, x, y, size, color = COL.cream) {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = COL.black;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function meanderStrip(ctx, x, y, w, u) {
  ctx.beginPath();
  ctx.moveTo(x, y + u);
  ctx.lineTo(x + w, y + u);
  for (let i = x; i + u <= x + w + 0.01; i += u) {
    ctx.moveTo(i, y + u);
    ctx.lineTo(i, y);
    ctx.lineTo(i + u * 0.8, y);
    ctx.lineTo(i + u * 0.8, y + u * 0.7);
    ctx.lineTo(i + u * 0.35, y + u * 0.7);
    ctx.lineTo(i + u * 0.35, y + u * 0.35);
    ctx.lineTo(i + u * 0.6, y + u * 0.35);
  }
  ctx.stroke();
}

export function panel(ctx, x, y, w, h, { meander = true } = {}) {
  const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
  g.addColorStop(0, COL.cream);
  g.addColorStop(1, COL.marble);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = COL.black;
  ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = 0.25;
  ctx.strokeStyle = COL.terra;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (meander && w > 12) {
    const u = 2;
    const n = Math.floor((w - 4) / u);
    const sx = x + (w - n * u) / 2;
    ctx.lineWidth = 0.3;
    meanderStrip(ctx, sx, y + 1.6, n * u, u * 0.8);
    meanderStrip(ctx, sx, y + h - 1.6 - u * 0.8, n * u, u * 0.8);
  }
}

export function button(ctx, label, b, hover) {
  ctx.fillStyle = hover ? '#c9684a' : COL.terra;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.lineWidth = 0.4;
  ctx.strokeStyle = COL.black;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = COL.cream;
  ctx.lineWidth = 0.2;
  ctx.strokeRect(b.x + 0.8, b.y + 0.8, b.w - 1.6, b.h - 1.6);
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 0.2, b.h * 0.45, COL.cream);
}

export const inRect = (p, b) => p && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = COL.black;
  ctx.fillRect(x - 0.3, y - 0.3, w + 0.6, h + 0.6);
  ctx.fillStyle = '#5a4a38';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

export function hud(ctx, race, clock, { practice = false } = {}) {
  const p = race.player;

  panel(ctx, 2, 2, 46, 17, { meander: false });
  if (practice) text(ctx, 'PRACTICE', 5, 5.6, 3.4, COL.terra, 'left');
  else {
    const lap = Math.min(p.lapsCompleted + 1, race.laps);
    text(ctx, 'LAP', 5, 5.6, 3, COL.terra, 'left');
    text(ctx, `${roman(lap)} / ${roman(race.laps)}`, 13, 5.6, 4, COL.black, 'left');
  }
  text(ctx, 'STAMINA', 5, 10.4, 2.2, COL.terra, 'left');
  // Flashes when there isn't enough left to crack the whip.
  const flash = p.stamina < PHYS.crackCost * 0.5 && Math.floor(clock * 4) % 2;
  const tired = p.stamina < PHYS.tired;
  bar(ctx, 18, 9.4, 27, 2, p.stamina, flash ? COL.red : tired ? '#a8703a' : COL.ochre);
  // The line below which the horses tire.
  ctx.fillStyle = COL.black;
  ctx.fillRect(18 + 27 * PHYS.tired - 0.15, 8.8, 0.3, 3.2);
  if (p.skid > 0.05) {
    text(ctx, 'SKID', 5, 13.6, 2.2, COL.red, 'left');
    bar(ctx, 18, 12.9, 27, 1.4, p.skid, p.skid > 0.65 && Math.floor(clock * 8) % 2 ? COL.black : COL.red);
  }
  if (p.drafting) text(ctx, 'DRAFTING · recovering', 18, 16.6, 2, COL.lapis, 'left', 400);

  if (!practice) {
    panel(ctx, 158, 2, 32, 13, { meander: false });
    text(ctx, roman(p.place || 1), 172, 8.8, 8, p.place === 1 ? COL.lapis : COL.black, 'right', 900);
    text(ctx, `/ ${roman(race.chariots.length)}`, 174, 9.6, 3.2, COL.terra, 'left');
  }
}

// Splits text into lines no wider than maxW for the context's current font.
export function wrapLines(ctx, str, maxW) {
  const lines = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
  }
  return lines;
}

const BOOK_FONT = '"EB Garamond", Georgia, serif';

// book: a readable text face for longer passages (Cinzel has no lowercase or italic).
export const setFont = (ctx, size, { weight = 400, italic = false, book = false } = {}) =>
  (ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${book ? BOOK_FONT : FONT}`);

// Speech bubble from the box of honour: a cream box to the right of it, with a tail
// pointing left at tailX. shown: how many characters are visible (for typing out); the full
// line is laid out up front so words don't jump as it types.
export function speechBubble(ctx, str, { x, y, w, size, tailX, shown = Infinity, prompt = '', alpha = 1, label = 'IMPERATOR' }) {
  setFont(ctx, size, { italic: true, book: true });
  const lh = size * 1.22;
  const lines = wrapLines(ctx, str, w - 8);
  const h = 7.9 + size * 0.6 + lines.length * lh;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = COL.cream;
  ctx.strokeStyle = COL.black;
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(tailX, y + 5);
  ctx.lineTo(x, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillRect(x - 0.3, y + 4.3, 0.8, 3.4); // hide the tail's seam
  text(ctx, label, x + 4, y + 3.3, 2.2, COL.terra, 'left');
  let left = shown;
  setFont(ctx, size, { italic: true, book: true });
  ctx.fillStyle = COL.black;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => {
    ctx.fillText(line.slice(0, Math.max(0, left)), x + 4, y + 6.4 + size * 0.5 + i * lh);
    left -= line.length + 1;
  });
  if (prompt) text(ctx, prompt, x + w - 3, y + h - 2.2, 2.2, COL.terra, 'right', 400);
  ctx.globalAlpha = 1;
}
