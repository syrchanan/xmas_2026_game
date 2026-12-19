// Small mosaic illustrations for the interlude events, composed from a few shared primitives.
// Coordinates are tiles within the vignette (VW × VH), origin top-left. Figures and animals are
// placed by their feet and face `dir` (1 = right, -1 = left); their own offsets are given as
// (forward, up) so a pose reads the same whichever way it faces.
import { hash2, hex, shade } from '../util.js';
import { W, H } from '../game/track-geom.js';

export const VW = 120, VH = 96;
const FLOOR = 62; // where back wall meets floor
const GROUND = 91; // feet of figures standing at the front
const FIG = 1.3; // figure scale: tall enough (≈52 tiles) for a readable face

const C = {
  skin: hex('#c98d62'), skinD: hex('#a9714c'), hair: hex('#3b2a1e'), grey: hex('#b4aea4'),
  cream: hex('#efe6d2'), white: hex('#f6f2ea'), wood: hex('#7a4f2c'), woodD: hex('#5a3820'),
  woodL: hex('#9a6a40'), straw: hex('#d8b860'), strawD: hex('#b8963e'), stone: hex('#a89a82'),
  stoneD: hex('#857760'), plaster: hex('#e0cfa8'), terra: hex('#b5563a'), ochre: hex('#c8902e'),
  lapis: hex('#2f5d8a'), sky: hex('#c9d6d8'), sea: hex('#3f6f8f'), seaL: hex('#6f9fbf'),
  gold: hex('#e0b040'), goldD: hex('#a87a20'), lead: hex('#8b8d90'), leadD: hex('#5d5f63'),
  black: hex('#1d1a16'), red: hex('#a8382b'), purple: hex('#6a2c5a'), green: hex('#3f8a3a'),
  horse: hex('#7a4a2a'), horseD: hex('#4a2c18'), bay: hex('#5a3a24'), fire: hex('#e8862a'),
  fire2: hex('#f4c84a'), sand: hex('#d9b77e'), sandD: hex('#c4a06a'), wet: hex('#a8855a'),
  night: hex('#23304a'), roast: hex('#b0643a'), roastD: hex('#8a4a2a'), sandal: hex('#4a3020'),
};
const OUTLINE = hex('#2a2118');

// Drawing helpers bound to one vignette. Backdrops draw straight to the image; after subject()
// everything goes to a layer that gets a dark outline, as in Roman figure mosaics.
function canvas(buf, ox, oy) {
  const img = new Int32Array(VW * VH);
  const layer = new Int32Array(VW * VH).fill(-1);
  let target = img;
  const p = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    // A little per-tile variation so flat areas still read as mosaic.
    target[y * VW + x] = shade(c, 0.94 + 0.1 * hash2(ox + x, oy + y, 23));
  };
  const r = (x, y, w, h, c) => { for (let j = 0; j < Math.round(h); j++) for (let i = 0; i < Math.round(w); i++) p(x + i, y + j, c); };
  const e = (cx, cy, rx, ry, c) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) p(x, y, c);
  };
  const d = (cx, cy, rad, c) => e(cx, cy, rad, rad, c);
  // Thick line: a square brush of width w dragged along the segment.
  const l = (x0, y0, x1, y1, w, c) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    const h = (w - 1) / 2;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
      for (let j = -h; j <= h + 0.01; j++) for (let i = -h; i <= h + 0.01; i++) p(x + i, y + j, c);
    }
  };
  // Trapezoid: top width w0 at y0, bottom width w1 at y1, centred on cx.
  const tz = (cx, y0, y1, w0, w1, c) => {
    for (let y = Math.round(y0); y <= Math.round(y1); y++) {
      const w = w0 + ((w1 - w0) * (y - y0)) / Math.max(1, y1 - y0);
      r(Math.round(cx - w / 2), y, Math.max(1, Math.round(w)), 1, c);
    }
  };
  const flush = () => {
    for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
      const i = y * VW + x;
      let c = layer[i] >= 0 ? layer[i] : img[i];
      if (layer[i] < 0) {
        const n = (dx, dy) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < VW && Y < VH && layer[Y * VW + X] >= 0; };
        if (n(1, 0) || n(-1, 0) || n(0, 1) || n(0, -1)) c = OUTLINE;
      }
      const X = ox + x, Y = oy + y;
      if (X >= 0 && Y >= 0 && X < W && Y < H) buf[Y * W + X] = c;
    }
  };
  return { p, r, e, d, l, tz, flush, subject: () => (target = layer), back: () => (target = img) };
}

// Maps (forward, up) offsets from an anchor to vignette coordinates.
const frame = (x, y, dir, s = 1) => (f, u) => [x + dir * f * s, y - u * s];

// ---------------------------------------------------------------- backdrops
function wall(v, top, floor, band) {
  v.r(0, 0, VW, FLOOR, top);
  v.r(0, FLOOR, VW, VH - FLOOR, floor);
  if (band) v.r(0, FLOOR - 2, VW, 2, band);
}
function speckle(v, n, y0, y1, c, seed) {
  for (let k = 0; k < n; k++) v.p(hash2(k, 1, seed) * VW, y0 + hash2(k, 2, seed) * (y1 - y0), c);
}
function stable(v) {
  wall(v, C.plaster, C.straw, C.woodD);
  v.r(0, 0, VW, 4, C.wood);
  for (const x of [2, 58, 114]) v.r(x, 4, 4, FLOOR - 6, C.wood);
  speckle(v, 160, FLOOR, VH, C.strawD, 9);
  speckle(v, 40, 6, FLOOR - 4, hex('#d2bf98'), 10);
}
function yard(v) {
  v.r(0, 0, VW, VH, C.sky);
  v.r(0, 14, VW, FLOOR - 14, C.plaster);
  v.r(0, 12, VW, 3, C.terra);
  // A dark stable doorway with an arch.
  v.r(76, 26, 26, FLOOR - 26, hex('#3a2a1c')); v.e(89, 27, 13, 7, hex('#3a2a1c'));
  v.r(74, 26, 2, FLOOR - 26, C.stone); v.r(102, 26, 2, FLOOR - 26, C.stone);
  v.r(0, FLOOR, VW, VH - FLOOR, C.sandD);
  speckle(v, 120, FLOOR, VH, C.sand, 11);
}
function street(v) {
  v.r(0, 0, VW, VH, C.sky);
  v.r(0, 22, 40, FLOOR - 22, C.plaster); v.tz(20, 16, 22, 34, 44, C.terra);
  v.r(80, 16, 40, FLOOR - 16, hex('#e8dcc2')); v.tz(100, 10, 16, 34, 46, C.terra);
  for (const x of [8, 24, 88, 104]) { v.r(x, 30, 6, 9, C.stoneD); v.r(x, 30, 6, 1, C.wood); }
  v.r(46, 40, 28, FLOOR - 40, hex('#d8c8a6')); // a far house between
  v.r(0, FLOOR, VW, VH - FLOOR, C.stone);
  for (let x = 0; x < VW; x += 9) for (let y = FLOOR + (x % 18 ? 3 : 7); y < VH; y += 8) v.r(x, y, 8, 1, C.stoneD);
}
function temple(v) {
  v.r(0, 0, VW, VH, C.sky);
  v.r(0, 6, VW, 6, C.stone); v.r(0, 12, VW, 2, C.stoneD);
  for (const x of [6, 52, 98]) {
    v.r(x, 14, 12, FLOOR - 16, C.cream);
    for (let k = 2; k < 12; k += 3) v.r(x + k, 14, 1, FLOOR - 16, hex('#d8ccb2')); // fluting
    v.r(x - 1, FLOOR - 3, 14, 3, C.stone); v.r(x - 1, 13, 14, 2, C.stone);
  }
  v.r(0, FLOOR, VW, VH - FLOOR, C.stoneD);
  for (let x = 0; x < VW; x += 12) v.r(x, FLOOR, 1, VH - FLOOR, C.stone);
}
function tavern(v) {
  wall(v, hex('#7a4a30'), C.woodD, C.black);
  v.r(0, 0, VW, 5, C.woodD);
  for (let x = 12; x < VW; x += 30) v.r(x, 0, 3, 5, C.black);
  // A window onto the night.
  v.r(84, 14, 22, 18, C.night);
  for (const [sx, sy] of [[88, 18], [97, 16], [101, 24], [91, 27]]) v.p(sx, sy, C.cream);
  v.r(84, 22, 22, 1, C.woodD); v.r(94, 14, 1, 18, C.woodD);
  v.r(82, 12, 26, 2, C.woodD); v.r(82, 32, 26, 2, C.woodD);
  // Hanging lamp and its glow.
  v.l(40, 0, 40, 11, 1, C.black);
  v.e(40, 18, 10, 8, hex('#8a5a3a')); v.e(40, 16, 5, 4, hex('#a86a3a'));
  v.tz(40, 11, 15, 2, 5, C.gold); v.d(40, 10, 1.2, C.fire2);
}
function dock(v) {
  v.r(0, 0, VW, 40, C.sky);
  v.r(0, 40, VW, 18, C.sea);
  for (let k = 0; k < 30; k++) v.r(hash2(k, 5, 9) * VW, 41 + hash2(k, 6, 9) * 15, 4, 1, C.seaL);
  // A merchant ship: curved hull, mast, square sail.
  v.tz(78, 34, 42, 46, 32, C.woodD); v.r(56, 33, 44, 2, C.wood);
  v.l(100, 33, 104, 28, 2, C.woodD); // sternpost curl
  v.l(78, 8, 78, 33, 2, C.wood); v.l(66, 10, 90, 10, 1, C.wood);
  v.r(67, 11, 22, 14, C.cream); for (let y = 13; y < 25; y += 3) v.r(67, y, 22, 1, hex('#d8ccb2'));
  v.r(0, 58, VW, VH - 58, C.woodL);
  for (let y = 58; y < VH; y += 6) v.r(0, y, VW, 1, C.wood);
}
function arena(v) {
  v.r(0, 0, VW, VH, C.sky);
  v.r(0, 8, VW, 22, hex('#d2c3a4'));
  const cols = [C.cream, C.terra, C.ochre, C.lapis, C.green, C.skin, C.cream, C.red];
  for (let row = 10; row < 29; row += 3) for (let x = 1; x < VW; x += 2) {
    v.p(x, row, cols[Math.floor(hash2(x, row, 9) * cols.length)]);
    v.p(x, row + 1, C.skin);
  }
  v.r(0, 30, VW, 3, C.terra);
  v.r(0, 33, VW, VH, C.sand);
  speckle(v, 200, 33, VH, C.sandD, 12);
}

// ---------------------------------------------------------------- people
// People face the viewer, as in most Roman figure mosaics: clearer at this size than profiles.
// Arm poses: [elbow, hand] as (outward, up) offsets from the shoulder.
const POSE = {
  down: [[0.8, -6.5], [1.2, -12.5]],
  out: [[4, -3.5], [9.5, -3]], // reaching to the side, e.g. offering something
  up: [[2.5, 5], [3, 11]],
  point: [[4.5, -0.5], [10, 1.5]],
  hold: [[0.8, -6.5], [-2.5, -8.5]], // hand in front of the body at the waist
  raise: [[2.8, -5], [3.2, 2]], // forearm up, holding something at shoulder height
  shrug: [[2.6, -5.5], [6.5, -3.5]],
};

// A standing person, feet at (x, y). dir (±1) is the side they're turned toward: their `arm` pose
// is on that side and their eyes glance that way. Options: tunic, skin, hair (null for bald),
// beard, hood, hat, robe (long garment), toga (stripe colour), straps, mouth, arm/farArm, scale.
// Returns where the hands are.
function figure(v, x, y, o = {}) {
  const dir = o.dir ?? 1, s = (o.scale ?? 1) * FIG, P = frame(x, y, dir, s);
  const tunic = o.tunic ?? C.terra, skin = o.skin ?? C.skin, dark = shade(tunic, 0.75);
  const hair = o.hair === null ? null : o.hair ?? C.hair;
  const L = (a, b, w, c) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); v.l(x0, y0, x1, y1, Math.max(1, w * s), c); };
  const E = (f, u, rx, ry, c) => { const [cx, cy] = P(f, u); v.e(cx, cy, rx * s, ry * s, c); };
  const D = (f, u, c) => { const [px, py] = P(f, u); v.p(px, py, c); };

  // Legs and feet (hidden under a robe).
  if (o.robe) {
    const [cx, top] = P(0, 22), [, bot] = P(0, 0.8);
    v.tz(cx, top, bot, 10 * s, 13 * s, tunic);
    L([-2.5, 0.5], [-1, 0.5], 1.4, C.sandal); L([1, 0.5], [2.5, 0.5], 1.4, C.sandal);
  } else {
    L([-1.7, 14], [-1.8, 1.5], 2.2, skin); L([1.7, 14], [1.8, 1.5], 2.2, skin);
    L([-3.2, 0.6], [-1, 0.6], 1.3, C.sandal); L([1, 0.6], [3.2, 0.6], 1.3, C.sandal);
  }
  // Arms go behind the body when hanging, in front when crossing it.
  const arm = (side, pose) => {
    const [el, ha] = POSE[pose];
    const sh = [side * 4.2, 28.5];
    const elbow = [sh[0] + side * el[0], sh[1] + el[1]], hand = [sh[0] + side * ha[0], sh[1] + ha[1]];
    L(sh, elbow, 2.4, dark); // sleeve and upper arm
    L(elbow, hand, 2, skin);
    E(hand[0], hand[1], 1.2, 1.2, skin);
    return P(...hand);
  };
  const nearPose = o.arm ?? 'down', farPose = o.farArm ?? 'down';
  let near, far;
  if (nearPose !== 'hold') near = arm(1, nearPose);
  if (farPose !== 'hold') far = arm(-1, farPose);
  // Body.
  const [cx, top] = P(0, 30), [, hem] = P(0, o.robe ? 20 : 13);
  v.tz(cx, top, hem, 9 * s, 11 * s, tunic);
  E(0, 28.8, 5, 2, tunic); // shoulders
  L([-1.8, 26], [-2.4, o.robe ? 3 : 14], 1, dark); L([1.8, 26], [2.4, o.robe ? 3 : 14], 1, dark); // folds
  if (o.toga) L([-4, 29], [4, 19], 2, o.toga);
  if (o.straps) { L([-4, 28.5], [3.5, 19], 1, C.woodD); L([4, 28.5], [-3.5, 19], 1, C.woodD); }
  if (!o.robe) L([-4.6, 13.5], [4.6, 13.5], 1, dark); // hem
  L([-4.4, 21], [4.4, 21], 1, dark); // belt
  if (nearPose === 'hold') near = arm(1, 'hold');
  if (farPose === 'hold') far = arm(-1, 'hold');
  // Head: hood or hair framing an oval face; eyes glance toward dir.
  if (o.hood) { E(0, 31, 5.5, 2.5, o.hood); E(0, 35.6, 4.6, 5, o.hood); }
  L([0, 30], [0, 32.5], 2.4, skin); // neck
  if (hair) E(0, 36.4, 3.7, 4, hair); // back of the hair, framing the face
  E(0, 35.4, 3, 3.6, skin);
  if (hair && !o.hood) E(0, 38.4, 3.3, 1.5, hair); // over the brow
  if (o.beard) { E(0, 32.8, 2.8, 1.7, o.beard); E(-2.6, 34.2, 0.8, 1.4, o.beard); E(2.6, 34.2, 0.8, 1.4, o.beard); }
  D(-1.2 + 0.5, 35.8, C.black); D(1.2 + 0.5, 35.8, C.black); // eyes, glancing toward dir
  D(0.5, 34.6, o.skinD ?? C.skinD); // nose
  if (o.mouth) { D(0, 33.3, C.black); D(1, 33.3, C.black); } // open: laughing or talking
  else if (!o.beard) D(0.3, 33.3, C.skinD);
  if (o.hat) { const [hx, ht] = P(0, 46), [, hb] = P(0, 38.5); v.tz(hx, ht, hb, 1 * s, 8.5 * s, o.hat); }
  return { near: { x: near[0], y: near[1] }, far: { x: far[0], y: far[1] } };
}

// ---------------------------------------------------------------- animals
// Side-on horse, hooves at (x, y). headDown: tired, nose low.
// Side-on horse, hooves at (x, y). headDown: tired, head hanging below the withers.
function horse(v, x, y, dir = 1, col = C.horse, headDown = false, s = 1.25) {
  const P = frame(x, y, dir, s);
  const L = (a, b, w, c) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); v.l(x0, y0, x1, y1, w * s, c); };
  const E = (f, u, rx, ry, c) => { const [cx, cy] = P(f, u); v.e(cx, cy, rx * s, ry * s, c); };
  const far = shade(col, 0.8), dark = C.horseD;
  // Far legs and tail first, then the body and neck, then the near legs on top.
  L([6, 17], [6.5, 9], 2.2, far); L([6.5, 9], [6.5, 1.5], 1.7, far);
  L([-7, 18], [-9, 10], 2.6, far); L([-9, 10], [-8, 1.5], 1.7, far);
  L([-11.5, 24], [-14, 19], 2.4, dark); L([-14, 19], [-14.5, 10], 2, dark); // tail
  E(0, 21, 8.5, 5, col); // barrel
  E(6.5, 22, 4.4, 5.2, col); // chest
  E(-7.5, 22.5, 5, 5, col); // hindquarters
  // Head carried high, or hanging low when tired; the neck rises from the withers.
  const poll = headDown ? [14, 20] : [13, 35], muzzle = headDown ? [17, 12] : [19, 30];
  L([6, 24], poll, 4.6, col); L([8, 21], [poll[0] - 0.5, poll[1] - 1.5], 3.6, col);
  L([4.5, 26.5], [poll[0] - 1, poll[1] + 0.6], 1.4, dark); // mane
  L(poll, muzzle, 3.6, col); // head
  E(muzzle[0], muzzle[1], 1.5, 1.5, dark);
  const t = 0.3, ux = muzzle[0] - poll[0], uy = muzzle[1] - poll[1], n = Math.hypot(ux, uy);
  // The eye sits a third of the way down the face, toward its upper edge.
  E(poll[0] + ux * t - (uy / n) * 0.9, poll[1] + uy * t + (ux / n) * 0.9, 0.45, 0.45, C.black);
  L([poll[0] - 0.6, poll[1] + 0.6], [poll[0] - 1.4, poll[1] + 3], 1.2, col); // ear
  L([8, 17], [8.5, 9], 2.2, col); L([8.5, 9], [8.5, 1.5], 1.7, col);
  L([-9, 18], [-11, 10], 2.6, col); L([-11, 10], [-10, 1.5], 1.7, col);
  for (const f of [6.5, 8.5, -8, -10]) L([f - 0.3, 0.7], [f + 0.6, 0.7], 1.6, dark); // hooves
}

// A white bull with a garland, side-on, hooves at (x, y), head held low.
function bull(v, x, y, dir = -1, s = 1.3) {
  const P = frame(x, y, dir, s);
  const L = (a, b, w, c) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); v.l(x0, y0, x1, y1, w * s, c); };
  const E = (f, u, rx, ry, c) => { const [cx, cy] = P(f, u); v.e(cx, cy, rx * s, ry * s, c); };
  const col = C.white, far = hex('#d8d2c6');
  L([7, 12], [7, 1], 2.6, far); L([-8, 12], [-8, 1], 2.6, far);
  L([-13, 18], [-15, 8], 1.4, C.grey); E(-15, 7.5, 1, 1.4, C.grey); // tail
  E(0, 16, 12, 7, col); E(8, 17, 6, 7.5, col); // body, deep chest
  E(9.5, 11, 3, 3, col); // dewlap
  L([12, 18], [15.5, 14], 5.5, col); // short neck
  E(16, 13, 3.4, 3.6, col); E(18.5, 11, 2.2, 2, hex('#d8b0a0')); // head, muzzle
  E(16, 14.5, 0.5, 0.5, C.black);
  L([15, 16], [16.5, 19.5], 1.2, C.ochre); L([16.5, 19.5], [19, 21], 1.1, C.ochre); // horn
  for (let i = 0; i < 5; i++) E(11 + i * 0.3, 19.5 - i * 1.6, 0.9, 0.9, i % 2 ? C.green : C.red); // garland
  L([9.5, 12], [9.5, 1], 2.8, col); L([-9.5, 12], [-9.5, 1], 2.8, col);
  for (const f of [7, 9.5, -8, -9.5]) L([f, 0.6], [f, 0.6], 2.4, C.horseD);
}

function dove(v, x, y, dir = 1) {
  const P = frame(x, y, dir), E = (f, u, rx, ry, c) => { const [cx, cy] = P(f, u); v.e(cx, cy, rx, ry, c); };
  E(0, 0, 3, 1.7, C.white); E(2.8, 1.2, 1.4, 1.4, C.white);
  E(-1, 2.2, 2.4, 1.2, hex('#ddd6ca')); // folded wing
  E(-3.6, 0.4, 1.6, 0.8, C.white); // tail
  { const [bx, by] = P(4.3, 1.1); v.p(bx, by, C.ochre); }
  { const [ex, ey] = P(3.1, 1.6); v.p(ex, ey, C.black); }
}

// A whole roast pig lying on a platter; (x, y) is the middle of the platter.
function roastPig(v, x, y, dir = 1, s = 1.3) {
  const P = frame(x, y, dir, s), E = (f, u, rx, ry, c) => { const [cx, cy] = P(f, u); v.e(cx, cy, rx * s, ry * s, c); };
  const L = (a, b, w, c) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); v.l(x0, y0, x1, y1, w * s, c); };
  E(0, 0.5, 12, 1.6, C.grey); // platter
  L([-5, 2.5], [-7, 1.6], 1.4, C.roastD); L([4, 2.5], [6, 1.6], 1.4, C.roastD); // tucked legs
  E(-0.5, 4.2, 8, 3.4, C.roast); // body
  E(-0.5, 5.6, 6, 1, hex('#c8804a')); // crackling highlight
  E(7, 4, 3, 2.6, C.roast); // head
  E(9.6, 3.6, 1.2, 1.2, C.roastD); // snout
  E(10.4, 3.4, 1, 1, C.red); // apple
  L([6, 6], [5, 8], 1.4, C.roastD); // ear
  E(7.4, 5, 0.5, 0.5, C.black);
  L([-8.5, 4.5], [-10, 6], 1, C.roastD); // tail
}

// ---------------------------------------------------------------- objects
function wheel(v, cx, cy, rad, rim = C.woodD, spoke = C.wood, rimW = 1.6) {
  for (let a = 0; a < Math.PI * 2; a += 0.03) {
    for (let t = 0; t < rimW; t += 0.5) v.p(cx + Math.cos(a) * (rad - t), cy + Math.sin(a) * (rad - t), rim);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    v.l(cx + Math.cos(a) * 2, cy + Math.sin(a) * 2, cx + Math.cos(a) * (rad - rimW), cy + Math.sin(a) * (rad - rimW), 1, spoke);
  }
  v.d(cx, cy, 2.2, C.woodD); v.p(cx, cy, C.black);
}

function coinStack(v, x, y, n) {
  for (let k = 0; k < n; k++) v.r(x - 3, y - k - 1, 6, 1, k % 2 ? C.gold : C.goldD);
  v.r(x - 2, y - n - 1, 4, 1, C.fire2); // the top coin catching the light
}

function purse(v, x, y) {
  v.e(x, y + 2.5, 3.4, 3, hex('#8a5a32')); v.tz(x, y - 1.5, y, 2, 4, hex('#8a5a32'));
  v.l(x - 2, y - 0.5, x + 2, y - 0.5, 1, C.goldD); // drawstring
  v.p(x - 1, y + 2, hex('#a87a4a'));
}

function tablet(v, x, y, w = 10, h = 8) {
  v.r(x, y, w, h, C.lead);
  for (let j = 2; j < h - 1; j += 2) for (let i = 1; i < w - 1; i++) if (hash2(i, j, x * 7 + y) < 0.65) v.p(x + i, y + j, C.leadD);
  v.p(x + 1, y + 1, C.black); v.p(x + w - 2, y + 1, C.black); // nail holes
}

function altar(v, x, y) {
  v.r(x - 10, y - 3, 20, 3, C.stoneD); // step
  v.r(x - 8, y - 15, 16, 12, C.stone);
  v.r(x - 9, y - 17, 18, 2, C.cream); // top slab
  v.l(x - 7, y - 12, x, y - 9, 1, C.green); v.l(x, y - 9, x + 7, y - 12, 1, C.green); // carved garland
  v.d(x, y - 9, 1, C.red);
  // Flame: layered tongues.
  v.tz(x, y - 29, y - 18, 1, 9, C.fire); v.tz(x - 2, y - 25, y - 18, 1, 4, C.fire);
  v.tz(x + 2.5, y - 24, y - 18, 1, 4, C.fire); v.tz(x, y - 25, y - 18, 1, 5, C.fire2);
}

// A grain sack lying on its side, tied at one end; (x, y) is the middle of its bottom.
function sack(v, x, y, c = hex('#c9b38a')) {
  v.e(x, y - 4, 7.5, 4, c);
  v.r(x + 7, y - 5, 1, 2, C.woodD); // tie
  v.tz(x + 9.5, y - 7, y - 2, 2, 4, c); // the gathered end
  v.l(x - 4, y - 6, x + 3, y - 6, 1, shade(c, 1.1)); v.l(x - 5, y - 2, x + 4, y - 2, 1, shade(c, 0.82));
}

function amphora(v, x, y, c = C.terra) {
  v.tz(x, y - 10, y - 1, 8, 2, c); v.e(x, y - 12, 4.5, 4, c);
  v.r(x - 1, y - 20, 3, 5, c); v.r(x - 2, y - 21, 5, 1, c);
  v.l(x - 3, y - 18, x - 4, y - 14, 1, c); v.l(x + 3, y - 18, x + 4, y - 14, 1, c); // handles
  v.r(x - 3, y - 13, 7, 1, shade(c, 0.8));
}

function cup(v, x, y, c = C.goldD) { v.tz(x, y - 3, y, 4, 2, c); v.r(x - 0.5, y, 2, 1, c); }

// A table, top at y - h; `cloth` hangs a cloth down its front (hides the legs of anyone behind).
function table(v, x, y, w, h = 10, cloth = null) {
  v.r(x, y - h, w, 2, C.woodL); v.r(x, y - h + 2, w, 1, C.woodD);
  v.r(x + 3, y - h + 3, 2, h - 3, C.woodD); v.r(x + w - 5, y - h + 3, 2, h - 3, C.woodD);
  if (cloth) {
    v.r(x + 1, y - h + 2, w - 2, h - 4, cloth);
    for (let i = x + 4; i < x + w - 2; i += 6) v.r(i, y - h + 3, 1, h - 5, shade(cloth, 0.85)); // folds
  }
}

// Racing chariot side-on, wheel resting on y, facing dir; `col` is its stable's colour.
// The car stands over the axle, high and curved at the front, open at the back.
function chariotSide(v, x, y, dir, col, s = 1.8) {
  const P = frame(x, y, dir, s);
  const L = (a, b, w, c) => { const [x0, y0] = P(...a), [x1, y1] = P(...b); v.l(x0, y0, x1, y1, w * s, c); };
  const R = 5.5;
  L([5, R], [13, R + 1.5], 1.2, C.woodD); L([13, R + 1.5], [22, R + 5], 1.2, C.woodD); // the pole
  // A low side panel rising to a curved breastwork at the front, with a rail along the top.
  for (let f = -5; f <= 6; f += 0.5) {
    const topU = f < 3 ? R + 7 + (f + 5) * 0.5 : R + 11 - (f - 3) ** 2 * 0.9;
    L([f, R + 1], [f, topU], 1, col);
  }
  L([-5, R + 1], [6, R + 1], 1, shade(col, 0.7)); // floor
  L([-5, R + 7], [3, R + 11], 0.8, C.woodD); // top rail
  const [wx, wy] = P(0, R);
  wheel(v, wx, wy, R * s, C.woodD, C.wood, 1.6);
  return { hubX: wx, hubY: wy };
}

function hammer(v, x, y, dir = 1) {
  v.l(x, y, x + dir * 1, y + 7, 1, C.woodL);
  v.r(Math.min(x - dir * 2, x + dir * 3), y - 1.5, 5, 2.5, C.leadD);
}

function whip(v, x, y, dir = 1) {
  v.l(x, y, x + dir * 1, y - 6, 1, C.woodD);
  for (let i = 0; i < 14; i++) v.p(x + dir * (1 + i), y - 6 - Math.sin(i * 0.35) * 5 + i * 0.25, C.black);
}

// Carceres: the starting stalls, arches with lattice doors.
function gates(v, x0, x1, top, bot) {
  v.r(x0, top - 3, x1 - x0, 3, C.terra);
  for (let x = x0; x < x1; x += 14) {
    v.r(x, top, 3, bot - top, C.stone);
    v.r(x + 3, top + 4, 11, bot - top - 4, C.woodD);
    for (let i = x + 5; i < x + 14; i += 3) v.r(i, top + 4, 1, bot - top - 4, C.woodL);
    v.e(x + 8.5, top + 4, 5.5, 3, C.stone);
  }
  v.r(x1, top, 3, bot - top, C.stone);
}

// ---------------------------------------------------------------- scenes
// ctx: { you, rival }: the player's and the named rival's stable colours.
const SCENES = {
  horses(v, ctx) {
    stable(v);
    v.subject();
    // A manger with hay, a tired horse hanging its head, and the trainer shrugging.
    horse(v, 46, 89, 1, C.horse, true, 1.6);
    v.e(78, 87, 7, 3.5, C.strawD); v.e(77, 85.5, 5, 2.5, C.straw); // hay he's barely touching
    figure(v, 100, GROUND, { dir: -1, tunic: C.lapis, arm: 'shrug', farArm: 'shrug', beard: C.hair });
  },
  wheels(v, ctx) {
    street(v);
    v.subject();
    table(v, 4, 90, 30);
    wheel(v, 18, 68, 9); // the old wheel, laid on the bench
    wheel(v, 47, 78, 12, C.leadD, C.wood, 2.4); // iron-rimmed
    wheel(v, 74, 80, 10, hex('#c9a26a'), hex('#e0c890'), 1); // light
    const h = figure(v, 102, GROUND, { dir: -1, tunic: C.ochre, arm: 'up', beard: C.grey, hair: C.grey });
    hammer(v, h.near.x, h.near.y - 1, -1);
  },
  haruspex(v, ctx) {
    temple(v);
    v.subject();
    altar(v, 52, 90);
    dove(v, 54, 44, 1); // a dove, flying up from the offering
    bull(v, 96, 90, -1);
    const h = figure(v, 18, GROUND, { tunic: hex('#a8703a'), robe: true, arm: 'hold', beard: C.grey, hair: C.grey, hat: hex('#7a4a2a') });
    v.e(h.near.x + 1, h.near.y - 1, 2.2, 1.6, hex('#6a2020')); // the liver he reads the omens in
  },
  offer(v, ctx) {
    yard(v);
    v.subject();
    figure(v, 30, GROUND, { tunic: ctx.you, arm: 'down' });
    const h = figure(v, 80, GROUND, { dir: -1, tunic: ctx.rival, arm: 'out', mouth: true });
    purse(v, h.near.x - 1, h.near.y - 4);
  },
  boy(v, ctx) {
    stable(v);
    v.subject();
    const ch = chariotSide(v, 86, 91, -1, ctx.rival);
    v.l(ch.hubX, ch.hubY - 4, ch.hubX, ch.hubY + 2, 1, C.gold); // the linchpin through the hub
    const h = figure(v, 28, GROUND, { tunic: hex('#9c7a58'), arm: 'out', scale: 0.72, hair: hex('#6a4a2a') });
    v.e(h.near.x + 0.5, h.near.y - 0.8, 1.6, 0.8, C.skin); // palm up
  },
  curse(v, ctx) {
    street(v);
    v.subject();
    table(v, 64, 91, 50);
    tablet(v, 68, 72, 10, 8); tablet(v, 81, 71, 10, 9); tablet(v, 95, 72, 11, 8);
    const h = figure(v, 32, GROUND, { tunic: hex('#4a4038'), robe: true, hood: hex('#3a322b'), arm: 'raise' });
    tablet(v, h.near.x - 3, h.near.y - 9, 10, 9);
  },
  auriga(v, ctx) {
    arena(v);
    v.subject();
    const h = figure(v, 30, GROUND, { tunic: C.red, arm: 'up', beard: C.grey, hair: C.grey, straps: true });
    whip(v, h.near.x, h.near.y + 4, 1);
    figure(v, 84, GROUND, { dir: -1, tunic: ctx.you, arm: 'down' });
  },
  grain(v, ctx) {
    dock(v);
    v.subject();
    sack(v, 12, 91); sack(v, 12, 83, hex('#d2bc92'));
    // An open sack, rolled down at the mouth and heaped with grain, and a pile spilled beside it.
    const sk = hex('#c9b38a');
    v.tz(38, 74, 91, 14, 17, sk); v.r(30, 73, 16, 2, shade(sk, 0.85));
    v.e(38, 73, 7, 3, C.straw); v.e(38, 72, 4, 2, C.fire2);
    v.e(54, 90, 7, 2.6, C.straw); v.e(54, 89, 4, 1.6, C.fire2);
    amphora(v, 70, 91);
    figure(v, 94, GROUND, { dir: -1, tunic: C.purple, arm: 'point', beard: C.hair });
  },
  starter(v, ctx) {
    arena(v);
    gates(v, 4, 88, 40, 70);
    v.subject();
    // His near hand open toward the bribe; the far one holds the mappa (the starting cloth) up.
    const o = figure(v, 98, GROUND, { dir: -1, tunic: C.cream, robe: true, arm: 'out', farArm: 'up', toga: C.purple, hair: C.grey });
    v.r(o.far.x - 2, o.far.y + 1, 5, 9, C.red); v.r(o.far.x - 2, o.far.y + 9, 5, 1, C.gold);
    const y = figure(v, 50, GROUND, { tunic: ctx.you, arm: 'out' });
    v.d(y.near.x + 1, y.near.y - 0.5, 1.3, C.gold); // a coin, offered
  },
  feast(v, ctx) {
    tavern(v);
    v.subject();
    // The diners stand behind the table, which hides their legs.
    const a = figure(v, 22, GROUND, { tunic: ctx.you, arm: 'raise' });
    cup(v, a.near.x, a.near.y - 1);
    const b = figure(v, 98, GROUND, { dir: -1, tunic: C.ochre, arm: 'raise', beard: C.hair, mouth: true });
    cup(v, b.near.x, b.near.y - 1);
    table(v, 4, GROUND + 2, 112, 22, hex('#c8b89a'));
    roastPig(v, 58, 70, 1);
    amphora(v, 78, 71, C.terra);
    v.e(36, 68, 3, 1.4, hex('#d8a860')); v.e(42, 68, 2.5, 1.3, hex('#c8984f')); // bread
  },
  water(v, ctx) {
    arena(v);
    v.back(); // the wet patch is part of the ground, not outlined
    v.e(60, 88, 20, 4, C.wet); v.e(54, 84, 10, 2, C.wet);
    v.subject();
    const w = figure(v, 26, GROUND, { tunic: hex('#9c7a58'), arm: 'out' });
    // A bucket tipped forward and the water pouring out of it.
    v.tz(w.near.x + 2, w.near.y - 3, w.near.y + 3, 6, 4, C.woodD); v.r(w.near.x - 1, w.near.y - 3, 6, 1, C.leadD);
    for (let i = 0; i < 14; i++) v.r(w.near.x + 5 + i * 0.8, w.near.y + i * 1.3 - 1, 2, 1, i % 3 ? C.seaL : C.sea);
    figure(v, 100, GROUND, { dir: -1, tunic: C.white, robe: true, arm: 'point', toga: C.purple, hair: C.grey });
  },
  wager(v, ctx) {
    tavern(v);
    v.subject();
    figure(v, 22, GROUND, { tunic: ctx.you, arm: 'hold' });
    figure(v, 98, GROUND, { dir: -1, tunic: C.purple, arm: 'point', beard: C.hair, mouth: true });
    table(v, 4, GROUND + 2, 112, 22, hex('#5a6a3a'));
    coinStack(v, 54, 70, 5); coinStack(v, 62, 70, 3); coinStack(v, 70, 70, 7);
    for (const [dx, dy] of [[40, 67], [45, 68]]) { v.r(dx, dy, 3, 3, C.cream); v.p(dx + 1, dy + 1, C.black); }
    cup(v, 82, 70);
  },
};

// Draws event art into the buffer with a gold-and-black frame.
export function drawVignette(buf, art, ox, oy, colours = {}) {
  const v = canvas(buf, ox, oy);
  SCENES[art](v, { you: colours.you ?? C.green, rival: colours.rival ?? C.lapis });
  v.flush();
  const fill = (x, y, w, h, c) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) buf[j * W + i] = c;
  };
  for (const [d, c] of [[1, C.black], [2, C.gold], [3, C.black]]) {
    fill(ox - d, oy - d, VW + 2 * d, 1, c); fill(ox - d, oy + VH - 1 + d, VW + 2 * d, 1, c);
    fill(ox - d, oy - d, 1, VH + 2 * d, c); fill(ox + VW - 1 + d, oy - d, 1, VH + 2 * d, c);
  }
}
