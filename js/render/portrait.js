// Charioteer portraits for the parade: a mosaic bust built from a look's parts
// (js/game/charioteers.js), and the slanted team-colour panels they sit on.
import { PARTS } from '../game/charioteers.js';
import { hex, shade } from '../util.js';
import { px } from './raster.js';

export const BUST_W = 22, BUST_H = 26;
const LINE = hex('#2a211a');
const EYE_WHITE = hex('#f4ead2');
const LEATHER = hex('#6b4a2e'), LEATHER_LIT = hex('#8a6440');
const SCAR = hex('#c98a7a');

// Draws into a local grid first so parts can overlap, then stamps it with a dark outline.
export function drawBust(buf, x, y, look, teamColor) {
  const g = new Map();
  const set = (i, j, c) => { if (i >= 0 && i < BUST_W && j >= 0 && j < BUST_H) g.set(j * BUST_W + i, c); };
  const get = (i, j) => (i >= 0 && i < BUST_W && j >= 0 && j < BUST_H ? g.get(j * BUST_W + i) : undefined);
  const skin = hex(PARTS.skin[look.skin]), skinD = shade(skin, 0.8), skinL = shade(skin, 1.08);
  const hair = hex(PARTS.hairCol[look.hairCol]), hairD = shade(hair, 0.75);
  const cx = 11, wide = PARTS.face[look.face] === 'wide';
  const rx = wide ? 6 : 5.2, ry = 7, cyF = 10;

  // Shoulders and tunic in the team colour, bound with the charioteer's leather straps.
  for (let j = 18; j < BUST_H; j++) {
    const hw = Math.min(11, 4 + (j - 18) * 1.6);
    for (let i = Math.ceil(cx - hw); i <= Math.floor(cx + hw); i++) {
      const edge = i - (cx - hw) < 1.5 || cx + hw - i < 1.5;
      set(i, j, edge ? shade(teamColor, 0.78) : teamColor);
    }
  }
  for (const sj of [21, 24]) for (let i = 0; i < BUST_W; i++) if (get(i, sj) !== undefined) set(i, sj, (i + sj) % 3 ? LEATHER : LEATHER_LIT);
  // Neck.
  for (let j = 15; j < 19; j++) for (let i = cx - 2; i <= cx + 2; i++) set(i, j, i === cx + 2 ? skinD : skin);

  // Face: an oval, shaded on the right.
  for (let j = 3; j <= 17; j++) {
    const dy = (j - cyF) / ry;
    if (Math.abs(dy) > 1) continue;
    const hw = rx * Math.sqrt(1 - dy * dy);
    for (let i = Math.ceil(cx - hw); i <= Math.floor(cx + hw); i++) set(i, j, i > cx + hw - 1.5 ? skinD : i < cx - hw + 1.5 ? skinL : skin);
  }
  // Ears.
  for (const s of [-1, 1]) { set(Math.round(cx + s * (rx + 1)), 10, skinD); set(Math.round(cx + s * (rx + 1)), 11, skinD); }

  // Hair.
  const hairStyle = PARTS.hair[look.hair];
  if (hairStyle !== 'bald') {
    const top = hairStyle === 'receding' ? 6 : 7;
    for (let j = 2; j <= top; j++) {
      const dy = (j - cyF) / (ry + 1);
      if (Math.abs(dy) > 1) continue;
      const hw = (rx + 1) * Math.sqrt(1 - dy * dy);
      for (let i = Math.ceil(cx - hw); i <= Math.floor(cx + hw); i++) {
        if (hairStyle === 'receding' && j >= 5 && Math.abs(i - cx) < 3) continue;
        const curl = hairStyle === 'curls' && (i + j) % 2 === 0;
        set(i, j, curl ? hairD : hair);
      }
    }
    // Sideburns, and curls tumbling over the ears.
    for (const s of [-1, 1]) for (let j = 8; j <= (hairStyle === 'curls' ? 11 : 9); j++) set(Math.round(cx + s * rx), j, hair);
  } else {
    set(cx - 2, 5, skinL); set(cx - 1, 4, skinL); // shine on the scalp
  }

  // The leather cap charioteers wore, with its chin strap.
  if (look.helmet) {
    for (let j = 1; j <= 6; j++) {
      const dy = (j - 8) / 7;
      const hw = (rx + 1.2) * Math.sqrt(Math.max(0, 1 - dy * dy));
      for (let i = Math.ceil(cx - hw); i <= Math.floor(cx + hw); i++) set(i, j, j === 6 || i === cx ? LEATHER_LIT : LEATHER);
    }
    for (let j = 7; j <= 14; j++) set(Math.round(cx - rx) + (j > 12 ? 1 : 0), j, LEATHER);
  }

  // Brows (angled down to the middle when scowling), eyes, nose.
  const mouth = PARTS.mouth[look.mouth];
  const browC = look.helmet ? hairD : hair === hex(PARTS.hairCol[3]) ? shade(hair, 0.6) : hairD;
  for (const s of [-1, 1]) {
    const ex = cx + s * 2.5;
    for (let k = -1; k <= 1; k++) set(Math.round(ex + k), 8 + (mouth === 'scowl' && k === -s ? 1 : 0), browC);
    set(Math.round(ex - s * 0.5), 9, LINE);
    set(Math.round(ex + s * 0.5), 9, EYE_WHITE);
  }
  set(cx, 10, skinD); set(cx, 11, skinD); set(cx + 1, 12, skinD);

  // Beard.
  const beard = PARTS.beard[look.beard];
  if (beard !== 'none') {
    for (let j = 11; j <= 18; j++) {
      const dy = (j - cyF) / ry;
      if (Math.abs(dy) > 1.15) continue;
      const hw = rx * Math.sqrt(Math.max(0, 1 - Math.min(1, dy * dy)));
      for (let i = Math.ceil(cx - hw); i <= Math.floor(cx + hw); i++) {
        if (j === 13 && Math.abs(i - cx) <= 2) continue; // leave the lips
        if (beard === 'stubble' && (i + j) % 2) continue;
        if (beard === 'short' && j < 13 && Math.abs(i - cx) < hw - 1.5) continue;
        if (beard !== 'full' && j > 16) continue;
        set(i, j, beard === 'stubble' ? shade(skin, 0.7) : hair);
      }
    }
  }
  // Mouth: smile curls up, scowl turns down.
  const lip = shade(skin, 0.55);
  for (let k = -1; k <= 1; k++) set(cx + k, 13, lip);
  if (mouth === 'smile') { set(cx - 2, 12, lip); set(cx + 2, 12, lip); }
  if (mouth === 'scowl') { set(cx - 2, 14, lip); set(cx + 2, 14, lip); }
  if (look.scar) { set(cx + 2, 8, SCAR); set(cx + 3, 10, SCAR); set(cx + 4, 11, SCAR); set(cx + 3, 9, SCAR); }

  for (let j = -1; j <= BUST_H; j++) {
    for (let i = -1; i <= BUST_W; i++) {
      const c = get(i, j);
      if (c !== undefined) px(buf, x + i, y + j, c);
      else if (j < BUST_H && (get(i - 1, j) !== undefined || get(i + 1, j) !== undefined || get(i, j - 1) !== undefined || get(i, j + 1) !== undefined)) px(buf, x + i, y + j, LINE);
    }
  }
}

// A parallelogram in the team colour, leaning right, with darker diagonal bands and cream edges.
// From row textTop down it is much darker, so cream lettering reads on every colour (even white).
export function drawSlantPanel(buf, x0, y0, w, h, slant, color, textTop = h) {
  const band = shade(color, 0.82), edge = hex('#f4ead2');
  const light = (color >> 16 & 255) + (color >> 8 & 255) + (color & 255) > 600;
  const dark = shade(color, light ? 0.42 : 0.55), dark2 = shade(dark, 0.88);
  for (let j = 0; j < h; j++) {
    const left = Math.round(x0 + slant * (1 - j / (h - 1)));
    for (let i = -1; i <= w; i++) {
      const x = left + i;
      const stripe = (x + j) % 9 < 3;
      const c = i < 0 || i === w ? edge : j >= textTop ? (stripe ? dark2 : dark) : stripe ? band : color;
      px(buf, x, y0 + j, c);
    }
  }
}
