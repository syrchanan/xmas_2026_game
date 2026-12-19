// Full-resolution UI drawn over the mosaic. Coordinates are in buffer units (192×108);
// the caller scales the context by the tile size.
import { roman } from '../util.js';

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

export function hud(ctx, race, clock) {
  const p = race.player;

  panel(ctx, 2, 2, 46, 13, { meander: false });
  const lap = Math.min(p.lapsCompleted + 1, race.laps);
  text(ctx, 'LAP', 5, 5.6, 3, COL.terra, 'left');
  text(ctx, `${roman(lap)} / ${roman(race.laps)}`, 13, 5.6, 4, COL.black, 'left');
  text(ctx, 'STAMINA', 5, 10.4, 2.2, COL.terra, 'left');
  const flash = p.exhausted && Math.floor(clock * 4) % 2;
  bar(ctx, 18, 9.4, 27, 2, p.stamina, flash ? COL.red : p.exhausted ? '#8a6a3a' : COL.ochre);
  if (p.skid > 0.05) {
    text(ctx, 'SKID', 5, 13.4, 2.2, COL.red, 'left');
    bar(ctx, 18, 12.6, 27, 1.4, p.skid, p.skid > 0.65 && Math.floor(clock * 8) % 2 ? COL.black : COL.red);
  }

  panel(ctx, 158, 2, 32, 13, { meander: false });
  text(ctx, roman(p.place || 1), 172, 8.8, 8, p.place === 1 ? COL.lapis : COL.black, 'right', 900);
  text(ctx, `/ ${roman(race.chariots.length)}`, 174, 9.6, 3.2, COL.terra, 'left');
}
