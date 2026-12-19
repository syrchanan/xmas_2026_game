import { hash2, shade, hex } from '../util.js';
import { W, H, CY, AX, BX, R_IN, R_OUT, FINISH_X, SCALE, project, pointAt, CHECKPOINTS, FINISH_T } from '../game/track-geom.js';
import { GRID_D } from '../game/race.js';
import { px, rect, disc, blitRotated } from './raster.js';

export const PAL = {
  sand1: hex('#d9b77e'), sand2: hex('#c9a26a'), sand3: hex('#bf955e'),
  terra: hex('#b5563a'), ochre: hex('#c8902e'), cream: hex('#efe6d2'),
  lapis: hex('#2f5d8a'), olive: hex('#6b7a3a'), black: hex('#1d1a16'),
  marble2: hex('#ddd0b4'), stone: hex('#8a7a62'), seat: hex('#d2c3a4'), step: hex('#b3a283'),
  wood: hex('#7a4f2c'), horse: hex('#7a4a2a'), horseHead: hex('#4a2c18'), skin: hex('#e3b48a'),
  white: hex('#f6f2ea'), bronze: hex('#9c6b2a'), gold: hex('#e0b040'), purple: hex('#6a2c5a'),
};

// Mostly muted togas and tunics, with the odd faction supporter in a strong colour.
const CROWD = [
  PAL.cream, PAL.cream, hex('#e8dcc2'), PAL.skin, hex('#c9a27a'), hex('#9c7a58'),
  hex('#b88a5a'), PAL.ochre, hex('#c07a5a'), hex('#a8906c'),
];
const CROWD_LOUD = [hex('#3f8a3a'), hex('#2f5d8a'), hex('#a8382b'), PAL.terra, hex('#6a2c5a')];

// Decoration sizes are designed at SCALE 1 and scaled up with the track.
const sc = (v) => Math.round(v * SCALE);

const SPINA_HR = Math.round(R_IN - 0.5);
const SPINA_X0 = AX + sc(3), SPINA_X1 = BX - sc(3);
const SPINA_Y0 = CY - SPINA_HR, SPINA_Y1 = CY + SPINA_HR;
const MK = Math.max(2, sc(2)); // lap-marker spacing
const EGG_X = AX + sc(10), DOLPHIN_X = BX - sc(10) - 7 * MK;
const MID_X = Math.round((AX + BX) / 2);
const PULV_W = sc(25) | 1;
const PULV = { x: Math.round(W / 2 - PULV_W / 2), y: sc(3), w: PULV_W, h: sc(12) };

// Static layer, built once per race.
export function buildBackground() {
  const buf = new Uint32Array(W * H);
  const crowd = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const pr = project(x + 0.5, y + 0.5);
      const n = hash2(x, y, 1);
      let c;
      if (pr.d <= R_OUT) {
        c = n < 0.62 ? PAL.sand1 : n < 0.95 ? PAL.sand2 : PAL.sand3;
      } else if (pr.d <= R_OUT + 1) {
        c = PAL.cream;
      } else if (pr.d <= R_OUT + 2) {
        c = PAL.terra;
      } else {
        const k = Math.floor(pr.d - R_OUT - 2);
        const aisle = x >= AX && x <= BX && (x - AX) % sc(22) === sc(11);
        if (aisle || k % 3 === 2) c = PAL.step;
        else if (n < 0.7) {
          const h = hash2(x, y, 2);
          c = h < 0.1 ? CROWD_LOUD[Math.floor(h * 10 * CROWD_LOUD.length)] : CROWD[Math.floor(hash2(x, y, 3) * CROWD.length)];
          crowd.push(i);
        }
        else c = PAL.seat;
      }
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = PAL.terra;
      buf[i] = c;
    }
  }
  drawCarceres(buf);
  drawPulvinar(buf);
  drawSpina(buf);
  drawMeta(buf, AX, -1);
  drawMeta(buf, BX, 1);
  for (let y = Math.ceil(CY + R_IN); y < CY + R_OUT; y++) px(buf, FINISH_X, y, PAL.white);
  return { buf, crowd: Uint32Array.from(crowd) };
}

function drawCarceres(buf) {
  // Decorative starting-stall building in the stands behind the left turn.
  const x0 = 1, x1 = sc(9);
  const y0 = CY - sc(34), y1 = CY + sc(35);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const pr = project(x + 0.5, y + 0.5);
    if (pr.d <= R_OUT + 2) continue;
    const stall = (y - y0) % sc(6);
    let c = PAL.cream;
    if (x === x0) c = PAL.terra;
    else if (stall === 0) c = PAL.stone;
    else if (x > x0 + 2 && stall >= sc(2)) c = PAL.black;
    px(buf, x, y, c);
  }
}

function drawPulvinar(buf) {
  const { x, y, w, h } = PULV;
  rect(buf, x - 1, y - 1, w + 2, h + 2, PAL.black);
  rect(buf, x, y, w, h, PAL.cream);
  for (let i = 0; i < w; i++) px(buf, x + i, y, i % 2 ? PAL.purple : PAL.cream);
  for (let i = 0; i < w; i++) px(buf, x + i, y + 1, PAL.purple);
  for (let i = 2; i < w; i += sc(4)) rect(buf, x + i, y + 2, 1, h - 4, PAL.marble2);
  rect(buf, x, y + h - 2, w, 2, PAL.terra);
  const cx = x + (w >> 1);
  const seat = sc(3) | 1;
  rect(buf, cx - (seat >> 1), y + sc(4), seat, seat, PAL.gold); // the (for now empty) imperial seat
  px(buf, cx, y + sc(4) + (seat >> 1), PAL.purple);
}

function drawSpina(buf) {
  rect(buf, SPINA_X0, SPINA_Y0, SPINA_X1 - SPINA_X0 + 1, SPINA_Y1 - SPINA_Y0 + 1, PAL.stone);
  rect(buf, SPINA_X0 + 1, SPINA_Y0 + 1, SPINA_X1 - SPINA_X0 - 1, SPINA_Y1 - SPINA_Y0 - 1, PAL.cream);
  for (let x = SPINA_X0 + 1; x < SPINA_X1; x++) {
    if (hash2(x, 3) < 0.3) px(buf, x, SPINA_Y0 + 1, PAL.marble2);
    if (hash2(x, 4) < 0.3) px(buf, x, SPINA_Y1 - 1, PAL.marble2);
  }
  // The euripus water channel along the spina.
  for (let x = SPINA_X0 + 3; x <= SPINA_X1 - 3; x++) px(buf, x, CY, PAL.lapis);
  // Lap-marker frames.
  rect(buf, EGG_X - 1, SPINA_Y0 + 1, 7 * MK + 1, SPINA_HR - 1, PAL.bronze);
  rect(buf, DOLPHIN_X - 1, SPINA_Y0 + 1, 7 * MK + 1, SPINA_HR - 1, PAL.bronze);
  // Small statues on the lower half.
  for (const sx of [AX + sc(18), AX + sc(32), BX - sc(32), BX - sc(18)]) {
    px(buf, sx, CY + SPINA_HR - 2, PAL.gold);
    px(buf, sx, CY + SPINA_HR - 1, PAL.bronze);
  }
  rect(buf, MID_X - 1 - sc(2), CY + 1, sc(6), sc(2), PAL.stone); // obelisk plinth
}

function drawMeta(buf, mx, side) {
  disc(buf, mx, CY + 0.5, R_IN - 0.2, PAL.stone);
  disc(buf, mx, CY + 0.5, R_IN - 1.2, PAL.marble2);
  // Three conical posts, on the side facing the turn.
  for (const dy of [-sc(3), 0, sc(3)]) {
    const cx = mx + side * (dy === 0 ? 1.5 : 0.5) * SCALE;
    disc(buf, cx, CY + 0.5 + dy, 1.3 * SCALE, PAL.bronze);
    px(buf, Math.floor(cx), CY + dy, PAL.gold);
  }
}

// --- Dynamic layer ---

// Facing +x: wheels w, car c / o, driver D, faction yoke Y, two pairs of horses (G/H) split by the pole P.
export const CHARIOT = [
  '.ww.YGGGg',
  'occcYHHHh',
  'ocDcYPPPh',
  'occcYHHHh',
  '.ww.YGGGg',
];

export function chariotPalette(color) {
  return {
    w: PAL.black, c: color, o: shade(color, 0.7), D: PAL.skin, Y: shade(color, 0.85),
    P: hex('#4a2c18'), H: PAL.horse, h: PAL.horseHead, G: hex('#9a6238'), g: hex('#5c3820'),
  };
}

export function drawFrame(buf, bg, race, opts = {}) {
  buf.set(bg.buf);
  const time = opts.clock ?? 0;
  drawCrowd(buf, bg.crowd, time, opts.cheer ?? 0);
  drawLapMarkers(buf, race);
  for (const w of race.wrecks) drawWreck(buf, w);
  drawGates(buf, race);

  const list = race.chariots.filter((c) => !c.out).sort((a, b) => a.y - b.y);
  for (const c of list) drawChariot(buf, c, race, time);

  drawObelisk(buf);
  drawMappa(buf, race);
  if (opts.debug) drawDebug(buf, race);
}

function drawCrowd(buf, crowd, time, cheer) {
  // A few spectators stand up at a time; the set changes in quarter-second steps.
  const slot = Math.floor(time * 4);
  const p = 0.03 + cheer * 0.25;
  for (let k = 0; k < crowd.length; k++) {
    const i = crowd[k];
    if (hash2(i, slot, 5) < p) buf[i] = shade(buf[i], 1.25);
  }
}

function drawLapMarkers(buf, race) {
  const n = Math.min(race.laps, 7);
  const done = Math.min(race.leaderLaps, n);
  for (let k = 0; k < n; k++) {
    const ex = EGG_X + k * MK;
    const eggH = Math.max(1, SPINA_HR - 3);
    // Eggs are taken down as laps complete.
    if (k >= done) { rect(buf, ex, SPINA_Y0 + 2, MK - 1, eggH, PAL.white); rect(buf, ex, SPINA_Y0 + 1, MK - 1, 1, PAL.cream); }
    else rect(buf, ex, SPINA_Y0 + 2, MK - 1, eggH, PAL.black);
    // Dolphins tip down, one per completed lap.
    const dx = DOLPHIN_X + k * MK;
    if (k >= done) rect(buf, dx, SPINA_Y0 + 1, MK - 1, SPINA_HR - 2, PAL.lapis);
    else { rect(buf, dx, SPINA_Y0 + SPINA_HR - 2, MK, 1, PAL.lapis); px(buf, dx + MK - 1, SPINA_Y0 + SPINA_HR - 1, PAL.lapis); }
  }
}

function drawWreck(buf, w) {
  const cols = [w.color, shade(w.color, 0.7), PAL.wood, PAL.black, PAL.wood];
  for (let k = 0; k < 11; k++) {
    const a = hash2(w.seed, k, 1) * Math.PI * 2;
    const r = hash2(w.seed, k, 2) * 2.6;
    px(buf, w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, cols[k % cols.length]);
  }
  px(buf, w.x, w.y, PAL.black);
}

function drawGates(buf, race) {
  if (race.time > 1.5) return;
  const open = race.phase === 'countdown' ? 0 : Math.min(1, race.time / 0.5);
  const mids = GRID_D.slice(1).map((d, i) => CY + (d + GRID_D[i]) / 2);
  const posts = [CY + R_IN + 1, ...mids, CY + R_OUT - 1].map(Math.round);
  for (let s = 0; s < posts.length - 1; s++) {
    const a = posts[s], b = posts[s + 1];
    const half = (b - a) / 2;
    for (let y = a + 1; y < b; y++) {
      const fromPost = Math.min(y - a, b - y);
      if (fromPost <= (1 - open) * half + 0.01) px(buf, FINISH_X, y, PAL.wood);
    }
  }
  for (const y of posts) rect(buf, FINISH_X - 1, y, 2, 1, PAL.terra);
}

function drawChariot(buf, c, race, time) {
  if (c.ghost > 0 && Math.floor(time * 12) % 2) return;
  // Swing the rear out a little while skidding.
  const slide = c.crashed ? 0 : -Math.sign(c.omega) * Math.min(c.skid, 1) * 0.35;
  // Snap to 32 directions so the tiles don't shimmer on every tiny heading change.
  const snap = Math.PI / 16;
  blitRotated(buf, CHARIOT, chariotPalette(c.color), c.x, c.y, Math.round((c.heading + slide) / snap) * snap);
  if (c.isPlayer && race.phase === 'countdown' && Math.floor(time * 3) % 2 === 0) {
    px(buf, c.x, c.y - 4, PAL.black);
    px(buf, c.x - 1, c.y - 5, PAL.black);
    px(buf, c.x + 1, c.y - 5, PAL.black);
  }
}

function drawObelisk(buf) {
  // Seen slightly from the side so it reads as standing up out of the spina.
  const x = MID_X - 1, top = CY - sc(6);
  for (let y = top; y <= CY + 1; y++) {
    px(buf, x, y, hex('#b8806a'));
    px(buf, x + 1, y, hex('#9a6450'));
  }
  px(buf, x, top - 1, PAL.gold);
  px(buf, x + 1, top - 1, PAL.ochre);
}

function drawMappa(buf, race) {
  const cx = PULV.x + (PULV.w >> 1);
  let y, wob = 0;
  if (race.phase === 'countdown') y = PULV.y + PULV.h + 1;
  else if (race.time < 0.9) { y = PULV.y + PULV.h + 1 + race.time * 9 * SCALE; wob = Math.round(Math.sin(race.time * 20)); }
  else return;
  rect(buf, cx - 1 + wob, Math.floor(y), sc(3), sc(2), PAL.white);
}

function drawDebug(buf, race) {
  for (const cp of CHECKPOINTS) {
    for (let d = R_IN; d <= R_OUT; d += 1) {
      const p = pointAt(cp + FINISH_T, d);
      px(buf, p.x, p.y, PAL.olive);
    }
  }
  for (const ai of race.ais) {
    for (let t = 0; t < 4; t += 0.02) {
      const p = pointAt(t, ai.laneBase);
      px(buf, p.x, p.y, shade(ai.c.color, 0.8));
    }
  }
}
