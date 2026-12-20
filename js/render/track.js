import { hash2, shade, hex } from '../util.js';
import { W, H, CY, AX, BX, R_IN, R_OUT, FINISH_X, SCALE, project, pointAt, CHECKPOINTS, FINISH_T } from '../game/track-geom.js';
import { GRID_D } from '../game/race.js';
import { FACTIONS } from '../game/factions.js';
import { SITES, inDrift } from '../game/sites.js';
import { px, rect, disc, blitRotated } from './raster.js';
import { drawItems } from './items.js';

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
// Includes each faction's exact colour, so those spectators can react as its supporters.
const CROWD_LOUD = [hex('#3f8a3a'), hex('#2f5d8a'), hex('#a8382b'), hex('#f2eee4'), PAL.terra];

// Decoration sizes are designed at SCALE 1 and scaled up with the track.
const sc = (v) => Math.round(v * SCALE);

const SPINA_HR = Math.round(R_IN - 0.5);
const SPINA_X0 = AX + sc(3), SPINA_X1 = BX - sc(3);
const SPINA_Y0 = CY - SPINA_HR, SPINA_Y1 = CY + SPINA_HR;
// Lap markers: seven eggs and seven dolphins in bronze frames that span the spina.
const MK = 5; // one marker per 5 tiles (4-wide sprite + gap)
const FRAME_W = 7 * MK + 3;
const EGG_X = AX + sc(10), DOLPHIN_X = BX - sc(10) - FRAME_W;
const MARK_BASE = CY + SPINA_HR - 2; // row of the pegs the markers sit on
const MID_X = Math.round((AX + BX) / 2);
const PULV_W = sc(25) | 1;
export const PULV = { x: Math.round(W / 2 - PULV_W / 2), y: sc(3), w: PULV_W, h: sc(12) };

// Static layer, built once per race, in the look of the venue (js/game/sites.js).
export function buildBackground(siteId = 'roma') {
  const site = SITES[siteId];
  const pal = { ...PAL, rim: PAL.terra, ...site.pal };
  const deco = decoration(site.deco);
  const buf = new Uint32Array(W * H);
  const crowd = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const pr = project(x + 0.5, y + 0.5);
      const n = hash2(x, y, 1);
      let c;
      if (pr.d <= R_OUT) {
        c = n < 0.62 ? pal.sand1 : n < 0.95 ? pal.sand2 : pal.sand3;
        if (site.isTurf?.(x, y)) c = n < 0.6 ? pal.turf : pal.turf2;
        else if (pal.drift && inDrift(x, y)) c = (x + 2 * y) % 5 === 0 ? pal.drift2 : pal.drift; // wind ripples
      } else if (pr.d <= R_OUT + 1) {
        c = PAL.cream;
      } else if (pr.d <= R_OUT + 2) {
        c = pal.rim;
      } else if (deco.has(i)) {
        c = deco.get(i);
      } else {
        const k = Math.floor(pr.d - R_OUT - 2);
        const aisle = x >= AX && x <= BX && (x - AX) % sc(22) === sc(11);
        if (aisle || k % 3 === 2) c = pal.step;
        else if (n < site.crowdDensity) {
          const h = hash2(x, y, 2);
          c = h < 0.1 ? CROWD_LOUD[Math.floor(h * 10 * CROWD_LOUD.length)] : CROWD[Math.floor(hash2(x, y, 3) * CROWD.length)];
          crowd.push(i);
        }
        else c = pal.seat;
      }
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = PAL.terra;
      buf[i] = c;
    }
  }
  drawPulvinar(buf, siteId);
  drawSpina(buf);
  drawMeta(buf, AX, -1);
  drawMeta(buf, BX, 1);
  for (let y = Math.ceil(CY + R_IN); y < CY + R_OUT; y++) px(buf, FINISH_X, y, PAL.white);
  // For crowd reactions: each spectator's angle round the stadium (0..1, for the wave) and
  // which spectators wear a faction's colour (its supporters).
  const crowdAng = new Float32Array(crowd.length);
  const fans = Object.fromEntries(Object.keys(FACTIONS).map((f) => [f, []]));
  const byColor = new Map(Object.entries(FACTIONS).map(([f, v]) => [v.color, f]));
  crowd.forEach((i, k) => {
    const x = i % W, y = (i / W) | 0;
    crowdAng[k] = (Math.atan2(y - CY, x - W / 2) / (2 * Math.PI) + 1) % 1;
    const f = byColor.get(buf[i]);
    if (f) fans[f].push(i);
  });
  for (const f in fans) fans[f] = Uint32Array.from(fans[f]);
  return { buf, crowd: Uint32Array.from(crowd), crowdAng, fans, dust: pal.dust, dust2: pal.dust2, fires: deco.fires };
}

// Venue decoration in the corners of the stands, as a map of tile index → colour.
const CORNERS = [[12, 10], [28, 7], [262, 8], [276, 15], [12, 151], [28, 155], [262, 154], [277, 146], [279, 62], [279, 100]];
function decoration(kind) {
  const tmp = new Uint32Array(W * H).fill(0xffffffff);
  const fires = []; // tile indices that flicker (Roma's braziers)
  const at = (x, y, c) => px(tmp, x, y, c);
  if (kind === 'trees') {
    // Plane trees seen from above: dark canopy, lighter crown, a few sunlit leaves.
    for (const [x, y] of CORNERS) {
      disc(tmp, x, y, 6.5, hex('#2f4a22'));
      disc(tmp, x - 1, y - 1, 4.8, hex('#4a6b2e'));
      disc(tmp, x - 2, y - 2, 2.6, hex('#6b8a3e'));
      for (let k = 0; k < 6; k++) at(x - 5 + hash2(k, x, 3) * 9, y - 5 + hash2(k, y, 4) * 9, hex('#86a052'));
    }
  } else if (kind === 'palms') {
    // Date palms from above: fronds radiating from a dark crown.
    for (const [x, y] of CORNERS) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + hash2(x, y, 9);
        leaf(tmp, x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, a, 4, 1.3, k % 2 ? hex('#4f7a2c') : hex('#6b9a3a'));
      }
      disc(tmp, x, y, 1.6, hex('#6a4a28'));
    }
  } else if (kind === 'banners') {
    // Purple and gold banners along the straights, and striped awnings over the corners.
    for (let x = AX + sc(4); x <= BX - sc(4); x += sc(14)) {
      for (const [y0, dir] of [[CY - R_OUT - 3, -1], [CY + R_OUT + 3, 1]]) {
        if (Math.abs(x - W / 2) < sc(16) && dir < 0) continue; // clear of the imperial box
        for (let k = 0; k < 4; k++) { at(x, y0 + dir * k, PAL.purple); at(x + 1, y0 + dir * k, PAL.purple); }
        at(x, y0 + dir * 4, PAL.gold); at(x + 1, y0, PAL.gold);
      }
    }
    // Bronze braziers on stone bases, seen from above; their fire flickers (drawFire).
    for (const [x, y] of CORNERS) {
      disc(tmp, x + 0.5, y + 0.5, 5, MARK_BG);
      disc(tmp, x + 0.5, y + 0.5, 4.2, PAL.bronze);
      disc(tmp, x + 0.5, y + 0.5, 3, FIRE[0]);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        if ((i + 0.5) ** 2 + (j + 0.5) ** 2 <= 9) fires.push((y + j) * W + x + i);
      }
    }
  }
  leftStrip(kind, tmp);
  const out = new Map();
  for (let i = 0; i < tmp.length; i++) if (tmp[i] !== 0xffffffff) out.set(i, tmp[i]);
  out.fires = fires;
  return out;
}

// The strip of stands behind the left turn, dressed for the venue.
const STRIP_X0 = 1, STRIP_X1 = sc(9), STRIP_Y0 = CY - sc(34), STRIP_Y1 = CY + sc(35);
function leftStrip(kind, tmp) {
  const at = (x, y, c) => px(tmp, x, y, c);
  const xm = (STRIP_X0 + STRIP_X1) / 2;
  if (kind === 'trees') {
    // A clipped hedge: a dark band with rounded, lighter clumps along its top.
    for (let y = STRIP_Y0; y < STRIP_Y1; y++) for (let x = STRIP_X0 + 1; x < STRIP_X1 - 1; x++) {
      const n = hash2(x, y, 21);
      at(x, y, n < 0.15 ? hex('#3a5a28') : hex('#2f4a22'));
    }
    for (let y = STRIP_Y0 + 3; y < STRIP_Y1 - 2; y += 5) {
      disc(tmp, xm - 1, y + 0.5, 2.6, hex('#557a32'));
      at(xm - 2, y - 1, hex('#6b8a3e')); at(xm - 1, y, hex('#86a052'));
    }
  } else if (kind === 'palms') {
    // A palm grove on sand.
    for (let y = STRIP_Y0; y < STRIP_Y1; y++) for (let x = STRIP_X0 + 1; x < STRIP_X1 - 1; x++) at(x, y, hash2(x, y, 22) < 0.7 ? hex('#d6a964') : hex('#c89a58'));
    for (let y = STRIP_Y0 + 6, k = 0; y < STRIP_Y1 - 4; y += 11, k++) {
      const x = xm + (k % 2 ? 2 : -2);
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2 + k;
        leaf(tmp, x + Math.cos(a) * 3, y + Math.sin(a) * 3, a, 3.4, 1.1, f % 2 ? hex('#4f7a2c') : hex('#6b9a3a'));
      }
      disc(tmp, x, y, 1.3, hex('#6a4a28'));
    }
  } else if (kind === 'banners') {
    // A colonnade from above: a terracotta tiled roof, columns along its track side.
    for (let y = STRIP_Y0; y < STRIP_Y1; y++) for (let x = STRIP_X0 + 1; x < STRIP_X1 - 2; x++) {
      at(x, y, (x - STRIP_X0) % 3 === 0 ? hex('#8f3f2a') : PAL.terra); // rows of roof tiles
    }
    for (let y = STRIP_Y0; y < STRIP_Y1; y++) { at(STRIP_X1 - 2, y, MARK_BG); at(STRIP_X1 - 1, y, MARK_BG); } // the shaded walk
    for (let y = STRIP_Y0 + 1; y < STRIP_Y1 - 1; y += 5) rect(tmp, STRIP_X1 - 2, y, 2, 2, PAL.white); // columns
  }
}

const FIRE = [hex('#c8461e'), hex('#e8862a'), hex('#f4c84a'), hex('#fbe7a0')];
function drawFire(buf, bg, time) {
  if (!bg.fires?.length) return;
  const slot = Math.floor(time * 10);
  for (const i of bg.fires) {
    const n = hash2(i, slot, 31);
    buf[i] = FIRE[n < 0.3 ? 0 : n < 0.65 ? 1 : n < 0.92 ? 2 : 3];
  }
}

// The box of honour: the emperor's pulvinar in Rome, a governor's box in the provinces.
const BOX = {
  roma: { fill: PAL.cream, stripe: PAL.purple, pillar: PAL.marble2, base: PAL.terra, seat: PAL.gold, cushion: PAL.purple, seatW: 3 },
  carthago: { fill: hex('#dcbf90'), stripe: PAL.ochre, pillar: PAL.cream, base: PAL.terra, seat: PAL.bronze, cushion: PAL.terra, seatW: 3 },
  lugdunum: { fill: hex('#d8c29a'), stripe: PAL.olive, pillar: PAL.wood, base: PAL.wood, seat: PAL.wood, cushion: PAL.wood, seatW: 5 },
};
function drawPulvinar(buf, siteId) {
  const b = BOX[siteId] ?? BOX.roma;
  const { x, y, w, h } = PULV;
  rect(buf, x - 1, y - 1, w + 2, h + 2, PAL.black);
  rect(buf, x, y, w, h, b.fill);
  rect(buf, x, y + 2, w, h - 4, shade(b.fill, 0.72)); // shade under the awning
  for (let i = 0; i < w; i++) px(buf, x + i, y, i % 2 ? b.stripe : PAL.cream); // awning edge
  for (let i = 0; i < w; i++) px(buf, x + i, y + 1, b.stripe);
  for (let i = 2; i < w; i += sc(4)) rect(buf, x + i, y + 2, 1, h - 4, b.pillar);
  rect(buf, x, y + h - 2, w, 2, b.base);
  const cx = x + (w >> 1);
  const seat = sc(3) | 1, sw = sc(b.seatW) | 1;
  rect(buf, cx - (sw >> 1), y + sc(4), sw, seat, b.seat); // the seat of honour (empty unless the emperor attends)
  px(buf, cx, y + sc(4) + (seat >> 1), b.cushion);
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
  // Lap-marker frames: bronze border around a dark backing so the markers stand out.
  for (const fx of [EGG_X, DOLPHIN_X]) {
    rect(buf, fx, SPINA_Y0 + 1, FRAME_W, SPINA_Y1 - SPINA_Y0 - 1, PAL.bronze);
    rect(buf, fx + 1, SPINA_Y0 + 2, FRAME_W - 2, SPINA_Y1 - SPINA_Y0 - 3, MARK_BG);
  }
  // Small statues on the lower half, clear of the marker frames.
  for (const sx of [AX + sc(6), BX - sc(6)]) {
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
  drawCrowd(buf, bg, time, opts.cheer ?? 0, opts.crowd);
  drawFire(buf, bg, time);
  drawLapMarkers(buf, race);
  for (const w of race.wrecks) drawWreck(buf, w);
  drawGates(buf, race);

  for (const p of race.dust) px(buf, p.x, p.y, p.life > 0.45 ? bg.dust ?? DUST : bg.dust2 ?? DUST2);
  drawItems(buf, race);

  const list = race.chariots.filter((c) => !c.out).sort((a, b) => a.y - b.y);
  for (const c of list) drawChariot(buf, c, race, time);

  drawObelisk(buf);
  drawMappa(buf, race, time);
  if (opts.box) drawBoxParty(buf, opts.box);
  else if (opts.emperor) drawEmperor(buf);
  if (opts.prizes) drawPrizes(buf, opts.prizes.t);
  if (opts.debug) drawDebug(buf, race);
}

// react (optional): { hush: 0..1, wave: 0..1 or -1, fans: { faction: { cheer, slump } } }
const mix = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
};

function drawCrowd(buf, bg, time, cheer, react) {
  const crowd = bg.crowd;
  // A few spectators stand up at a time; the set changes in quarter-second steps.
  const slot = Math.floor(time * 4);
  const hush = react?.hush ?? 0;
  const p = (0.03 + cheer * 0.25) * (1 - hush);
  const wave = react?.wave ?? -1;
  for (let k = 0; k < crowd.length; k++) {
    const i = crowd[k];
    if (hush) buf[i] = shade(buf[i], 1 - 0.3 * hush);
    else if (hash2(i, slot, 5) < p) buf[i] = shade(buf[i], 1.25);
    if (wave >= 0) {
      const dd = Math.abs(((bg.crowdAng[k] - wave + 1.5) % 1) - 0.5);
      // Spectators in the band stand with arms up: lighter, with the odd raised hand in skin tone.
      if (dd < 0.04) buf[i] = hash2(i, 0, 8) < 0.25 ? PAL.skin : mix(buf[i], PAL.white, 0.65 - dd * 8);
    }
  }
  if (!react?.fans) return;
  // Supporters jump up when their chariot gains a place, and slump when it crashes.
  const fast = Math.floor(time * 8);
  for (const f in react.fans) {
    const m = react.fans[f];
    if (!(m.cheer > 0 || m.slump > 0)) continue;
    for (const i of bg.fans[f] ?? []) {
      if (m.slump > 0) buf[i] = shade(buf[i], 0.55);
      else if (hash2(i, fast, 6) < 0.7) buf[i] = shade(buf[i], 1.35);
    }
  }
}

const MARK_BG = hex('#3a3128');
const EGG = hex('#fbf8f0'), EGG_SHADE = hex('#d8ccb2');
const DOLPHIN = hex('#6fa3d6'), DOLPHIN_SHADE = PAL.lapis;
// Spent dolphins are dimmed so the bright ones still to go are easy to count.
const DOLPHIN_DOWN = hex('#4b4f58'), DOLPHIN_DOWN_SHADE = hex('#41444c');
// Top-down, sitting on the peg; 'a' = main colour, 's' = shade.
const EGG_SPRITE = ['.aa.', 'aaas', 'aaas', 'aaas', 'aaas', '.as.'];
const DOLPHIN_SPRITE = ['.a..', 'aa..', 'aas.', '.aas', '.aas', '..as', '..a.', '.a.a']; // snout up, flukes down

function sprite(buf, x, rows, a, sh, flip) {
  const n = rows.length;
  rows.forEach((row, i) => {
    const y = MARK_BASE - n + (flip ? n - 1 - i : i);
    for (let j = 0; j < row.length; j++) if (row[j] !== '.') px(buf, x + j, y, row[j] === 'a' ? a : sh);
  });
}

// Like the real ones, they count the leader's laps: an egg is taken down and a dolphin turned
// nose-down for each lap completed. The one that just changed flashes gold for a moment.
function drawLapMarkers(buf, race) {
  const n = Math.min(race.laps, 7);
  const done = Math.min(race.leaderLaps, n);
  const flash = race.phase === 'running' && race.time - (race.lapMarkTime ?? -9) < 1.6 && Math.floor(race.time * 6) % 2 === 0;
  for (let k = 0; k < n; k++) {
    const x0 = EGG_X + 2 + k * MK, x1 = DOLPHIN_X + 2 + k * MK;
    const lit = flash && k === done - 1;
    rect(buf, x0 + 1, MARK_BASE, 2, 1, PAL.bronze);
    rect(buf, x1 + 1, MARK_BASE, 2, 1, PAL.bronze);
    if (k >= done) sprite(buf, x0, EGG_SPRITE, EGG, EGG_SHADE, false);
    else if (lit) sprite(buf, x0, EGG_SPRITE, PAL.gold, PAL.ochre, false);
    if (k >= done) sprite(buf, x1, DOLPHIN_SPRITE, DOLPHIN, DOLPHIN_SHADE, false);
    else sprite(buf, x1, DOLPHIN_SPRITE, lit ? PAL.gold : DOLPHIN_DOWN, lit ? PAL.ochre : DOLPHIN_DOWN_SHADE, true);
  }
}

// Wreckage: a dark scorch about the size of what you'd hit (WRECK_R), then splintered planks,
// a broken wheel rim and shards in the stable's colour, so it stands out from the sand.
const SCORCH = hex('#5e4128'), SCORCH_EDGE = hex('#8a6a44');
function drawWreck(buf, w) {
  const h = (k, s) => hash2(w.seed, k, s);
  disc(buf, w.x, w.y, 4, SCORCH_EDGE);
  disc(buf, w.x, w.y, 3.2, SCORCH);
  for (let k = 0; k < 4; k++) {
    const a = h(k, 3) * Math.PI, cx = w.x + (h(k, 4) - 0.5) * 3.5, cy = w.y + (h(k, 5) - 0.5) * 3.5;
    line(buf, cx - Math.cos(a) * 2.4, cy - Math.sin(a) * 2.4, cx + Math.cos(a) * 2.4, cy + Math.sin(a) * 2.4, k % 2 ? PAL.wood : hex('#b07a48'));
  }
  const wx = w.x + (h(9, 1) - 0.5) * 2, wy = w.y + (h(9, 2) - 0.5) * 2;
  for (let k = 0; k < 8; k++) { // most of a wheel rim, a segment missing
    const a = (k / 10) * Math.PI * 2 + h(9, 3) * 6;
    px(buf, wx + Math.cos(a) * 2, wy + Math.sin(a) * 2, PAL.black);
  }
  for (let k = 0; k < 8; k++) {
    const a = h(k, 1) * Math.PI * 2, r = 0.8 + h(k, 2) * 2.6;
    px(buf, w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, k % 2 ? shade(w.color, 0.7) : w.color);
  }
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

// The start signal: a white cloth held out below the box, fluttering, until it is dropped. It's what
// the player watches for, so it's big and outlined.
const MAPPA_LINE = hex('#2a211a');
function drawMappa(buf, race, time = 0) {
  const cx = PULV.x + (PULV.w >> 1);
  let y, wob = 0;
  if (race.phase === 'countdown') {
    y = PULV.y + PULV.h + 1;
    wob = Math.round(Math.sin(time * 9) * 0.6);
    // A feint: the cloth jerks down as if dropping, then is pulled back.
    const since = race.countdownTotal - race.countdown - (race.feintAt ?? -9);
    if (since > 0 && since < 0.35) { y += Math.round(Math.sin(since / 0.35 * Math.PI) * sc(3)); wob = 1; }
  }
  else if (race.time < 0.9) { y = PULV.y + PULV.h + 1 + race.time * 12 * SCALE; wob = Math.round(Math.sin(race.time * 20) * 1.5); }
  else return;
  const w = sc(5) | 1, h = sc(4), x = cx - (w >> 1) + wob;
  y = Math.floor(y);
  rect(buf, x - 1, y - 1, w + 2, h + 2, MAPPA_LINE);
  rect(buf, x, y, w, h, PAL.white);
  for (let i = 1; i < w; i += 2) px(buf, x + i, y + h - 1, PAL.marble2); // fringe
}

// The party in the box of honour, front-on, as tile sprites (one character per tile).
// h hair, s skin, e eyes, w white toga, p purple, l laurel, g gold/bronze, m iron, c crest,
// r red cloak, k belt, f fasces rods, b wood, t stola, a palla, x grey hair.
const PARTY_COL = {
  h: hex('#4a3322'), x: hex('#b9b2a6'), s: PAL.skin, e: PAL.black, w: PAL.white, p: PAL.purple,
  l: PAL.olive, g: PAL.gold, n: PAL.bronze, m: hex('#9a9ca0'), c: hex('#c0392b'), r: hex('#a8382b'),
  k: PAL.horseHead, f: hex('#8a5a32'), b: PAL.wood, t: hex('#3f7a8a'), a: PAL.ochre,
};
const FIG = {
  // Marcus: laurel, greying hair and beard, purple toga with a gold brooch.
  marcus: ['.l.l.l.', '.xxxxx.', '.seses.', '.xsssx.', '..xxx..', 'ppppppp', 'ppgpppp', 'ppppppp', 'ppppppp', '.ppppp.'],
  // A provincial governor: senator's tunic with the two broad purple stripes, under a white toga.
  governor: ['.hhhhh.', '.seses.', '.sssss.', '..sss..', 'wwwwwww', 'wpwwwpw', 'wpwwwpw', 'wpwwwpw', '.wwwww.'],
  proconsul: ['.xxxxx.', '.seses.', '.sssss.', '..sss..', 'wwwwwww', 'wpwwwpw', 'wpwwwpw', 'wwwwwww', '.wwwww.'],
  // The proconsul's wife: hair up in a bun, ochre palla over a teal stola.
  wife: ['..hhh..', '.hhhhh.', '.seses.', '.sssss.', '..sss..', '.aaaaa.', 'attttta', 'attttta', '.ttttt.', '.ttttt.'],
  // A lictor standing with the fasces: rods bound round an axe.
  lictor: ['mm.hhhhh', 'mf.seses', '.f.sssss', '.f..sss.', '.fsrrrrr', '.f.rrrrr', '.f.rrrrr', '.f.kkkkk', '.f.rrrrr', '.f.ss.ss'],
  // A Praetorian: crested helmet, bronze cuirass, red cloak, spear.
  guard: ['m..ccc..', 'b.mmmmm.', 'b.seses.', 'b.sssss.', 'b.rnnnr.', 'bsrnnnr.', 'b.rnnnr.', 'b.rkkkr.', 'b.rrrrr.', 'b..s.s..'],
};
const PARTY_LINE = hex('#2a211a');
// Outlined, so the figures read against any venue's box.
function stamp(buf, x, y, rows, flip = false) {
  const at = (i, j) => {
    const row = rows[j];
    if (!row || i < 0 || i >= row.length) return null;
    return PARTY_COL[row[flip ? row.length - 1 - i : i]] ?? null;
  };
  const w = Math.max(...rows.map((r) => r.length));
  for (let j = -1; j <= rows.length; j++) {
    for (let i = -1; i <= w; i++) {
      const c = at(i, j);
      if (c !== null) px(buf, x + i, y + j, c);
      else if (at(i - 1, j) !== null || at(i + 1, j) !== null || at(i, j - 1) !== null || at(i, j + 1) !== null) px(buf, x + i, y + j, PARTY_LINE);
    }
  }
}
// Who sits in the box at each venue: the seated dignitary on the seat of honour, a companion beside.
export function drawBoxParty(buf, siteId) {
  const cx = PULV.x + (PULV.w >> 1), seatY = PULV.y + sc(3), floor = PULV.y + PULV.h - 2;
  const seated = { lugdunum: 'governor', carthago: 'proconsul', roma: 'marcus' }[siteId] ?? 'marcus';
  stamp(buf, cx - 3, seatY, FIG[seated]);
  if (siteId === 'lugdunum') stamp(buf, cx - 14, floor - FIG.lictor.length, FIG.lictor);
  else if (siteId === 'carthago') stamp(buf, cx + 6, seatY + 1, FIG.wife);
  else stamp(buf, cx + 7, floor - FIG.guard.length, FIG.guard, true);
}

// Kept for the reveal ceremony, which always happens in Rome.
export function drawEmperor(buf) { drawBoxParty(buf, 'roma'); }

const DUST = hex('#efe0bc'), DUST2 = hex('#d6bf90');
const LEAF = hex('#3f7a32'), LEAF2 = hex('#6f9f42'), LEAF_DARK = hex('#2c5424'), RIBBON = hex('#a8382b');

// Filled ellipse along angle ang: half-length len, half-width w.
function leaf(buf, x, y, ang, len, w, col) {
  const c = Math.cos(ang), s = Math.sin(ang), r = Math.ceil(len) + 1;
  for (let j = Math.floor(y - r); j <= y + r; j++)
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      const dx = i + 0.5 - x, dy = j + 0.5 - y;
      const u = dx * c + dy * s, v = -dx * s + dy * c;
      if ((u / len) ** 2 + (v / w) ** 2 <= 1) px(buf, i, j, col);
    }
}

function line(buf, x0, y0, x1, y1, col) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) || 1;
  for (let k = 0; k <= n; k++) px(buf, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, col);
}

// The victor's laurel wreath and palm branch, laid large over the track between the
// imperial box and the spina. t in [0,1] grows them in leaf by leaf.
function drawPrizes(buf, t) {
  const top = CY - R_OUT + sc(9), bottom = CY - R_IN - sc(1);
  const h = bottom - top;
  drawWreath(buf, W / 2 - sc(20), (top + bottom) / 2, h * 0.44, clamp01(t * 1.6));
  drawPalm(buf, W / 2 + sc(10), bottom, h, clamp01(t * 1.6 - 0.4));
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function drawWreath(buf, cx, cy, r, t) {
  if (t <= 0) return;
  const n = 11, gap = 0.45;
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    const off = Math.abs(((a - Math.PI / 2 + Math.PI) % (Math.PI * 2)) - Math.PI);
    if (off > gap) px(buf, cx + Math.cos(a) * r, cy + Math.sin(a) * r, LEAF_DARK);
  }
  // Two branches rise from the ribbon at the bottom and meet at the top.
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      if (i / n > t) break;
      const a = Math.PI / 2 + side * (gap + (i / (n - 1)) * (Math.PI - gap - 0.15));
      const sx = cx + Math.cos(a) * r, sy = cy + Math.sin(a) * r;
      const along = Math.atan2(Math.cos(a) * side, -Math.sin(a) * side);
      const len = r * 0.2;
      for (const tilt of [-0.55, 0.55]) {
        const d = along + tilt * side;
        leaf(buf, sx + Math.cos(d) * len * 0.9, sy + Math.sin(d) * len * 0.9, d, len, len * 0.42, tilt < 0 ? LEAF : LEAF2);
      }
    }
  }
  if (t > 0.3) {
    const by = cy + r;
    leaf(buf, cx - 1.6, by, 0.4, 1.8, 1.1, RIBBON);
    leaf(buf, cx + 1.6, by, -0.4, 1.8, 1.1, RIBBON);
    line(buf, cx - 0.5, by, cx - 3, by + r * 0.4, RIBBON);
    line(buf, cx + 0.5, by, cx + 3, by + r * 0.4, RIBBON);
    px(buf, cx, by, PAL.gold);
  }
}

// A single victory frond arching up and over to the right.
function drawPalm(buf, bx, by, h, t) {
  if (t <= 0) return;
  const pt = (u) => ({ x: bx + Math.sin(u * 1.7) * h * 0.4, y: by - u * h * 0.95 + u * u * h * 0.12 });
  const steps = Math.ceil(h * 2);
  const shown = Math.floor(steps * t);
  let since = 0;
  for (let k = 0; k <= shown; k++) {
    const u = k / steps;
    const p = pt(u), q = pt(u + 1 / steps);
    px(buf, p.x, p.y, u < 0.15 ? PAL.wood : LEAF_DARK);
    since += Math.hypot(q.x - p.x, q.y - p.y);
    if (u < 0.15 || since < 2.4) continue;
    since = 0;
    // Leaflets sweep towards the tip, longest mid-frond.
    const dir = Math.atan2(q.y - p.y, q.x - p.x);
    const L = h * 0.3 * Math.sin(Math.PI * Math.min(1, (u - 0.12) / 0.9)) ** 0.6 + 1;
    for (const side of [-1, 1]) {
      const a = dir + side * 0.7;
      line(buf, p.x, p.y, p.x + Math.cos(a) * L, p.y + Math.sin(a) * L, side < 0 ? LEAF : LEAF2);
    }
  }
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
