// Things the crowd throws onto the track: flowers, coins and palm fronds for a hero, the odd
// cabbage for a crash. Cosmetic only: kept on race.items, which the simulation never reads.
import { project, pointAt, R_OUT, W, H } from '../game/track-geom.js';
import { hex, hash2 } from '../util.js';
import { px } from './raster.js';

const MAX_ITEMS = 40;
const REST = 4;   // seconds an item lies on the track
const FADE = 1;   // then crumbles away over this long
const LINE = hex('#8a6a44'); // a soft shadow, not an outline: they should read as small things on the sand
const SHADOW = hex('#6b5236');

// Each kind: tile offsets from the item's centre with their colours.
const KINDS = {
  rose: [[0, 0, '#c0392b'], [1, 0, '#e0604f'], [0, -1, '#e0604f'], [-1, 1, '#4f7a2a']],
  pink: [[0, 0, '#e58fa6'], [1, 0, '#f3b6c6'], [0, -1, '#f3b6c6'], [-1, 1, '#4f7a2a']],
  lily: [[0, 0, '#f4ead2'], [1, 0, '#fffaf0'], [0, -1, '#fffaf0'], [0, 1, '#e3b23c'], [-1, 1, '#4f7a2a']],
  coin: [[0, 0, '#e3b23c'], [1, 0, '#b8862a']],
  palm: [[-2, 1, '#8a5a32'], [-1, 0, '#3e7a2c'], [0, 0, '#5a9a3a'], [1, -1, '#3e7a2c'], [0, -1, '#6fb04a'], [2, -1, '#5a9a3a'], [1, 0, '#6fb04a']],
  cabbage: [[0, 0, '#7fae4f'], [1, 0, '#5f8f3a'], [0, 1, '#5f8f3a'], [1, 1, '#4a7a2e'], [0, -1, '#a9cf78']],
};
const SPRITES = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.map(([x, y, c]) => [x, y, hex(c)])]));

// Throw n items of the given kinds from the stands to land around (x, y).
export function throwItems(race, kinds, n, x, y, spread = 10) {
  race.items ??= [];
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const tx = clampX(x + (Math.random() - 0.5) * 2 * spread);
    const ty = clampY(y + (Math.random() - 0.5) * 2 * spread);
    const from = pointAt(project(tx, ty).t + (Math.random() - 0.5) * 0.1, R_OUT + 6);
    const flight = 0.6 + Math.random() * 0.4;
    race.items.push({
      kind, x0: from.x, y0: from.y, tx, ty, flight, t: -i * 0.06, seed: (Math.random() * 1e9) | 0,
      flip: Math.random() < 0.5,
    });
  }
  if (race.items.length > MAX_ITEMS) race.items.splice(0, race.items.length - MAX_ITEMS);
}

const clampX = (x) => Math.min(W - 3, Math.max(2, x));
const clampY = (y) => Math.min(H - 3, Math.max(2, y));

export function updateItems(race, dt) {
  if (!race.items) return;
  for (const it of race.items) it.t += dt;
  race.items = race.items.filter((it) => it.t < it.flight + REST + FADE);
}

export function drawItems(buf, race) {
  if (!race.items) return;
  for (const it of race.items) {
    if (it.t < 0) continue;
    const s = SPRITES[it.kind];
    if (it.t < it.flight) {
      // In flight: along a lobbed arc, its shadow racing along the ground beneath it.
      const f = it.t / it.flight;
      const gx = it.x0 + (it.tx - it.x0) * f, gy = it.y0 + (it.ty - it.y0) * f;
      const lift = Math.sin(Math.PI * f) * 9;
      px(buf, Math.round(gx), Math.round(gy), SHADOW);
      stamp(buf, s, Math.round(gx), Math.round(gy - lift), it.flip, 0, it.seed);
    } else {
      const fade = Math.max(0, (it.t - it.flight - REST) / FADE);
      stamp(buf, s, Math.round(it.tx), Math.round(it.ty), it.flip, fade, it.seed);
    }
  }
}

// Outlined (darker than the sand), crumbling a tile at a time as it fades.
function stamp(buf, s, x, y, flip, fade, seed) {
  const on = s.filter(([dx, dy], k) => !fade || hash2(seed, k, dx + dy) > fade);
  for (const [dx, dy] of on) {
    const ox = flip ? -dx : dx;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!on.some(([ex, ey]) => (flip ? -ex : ex) === ox + ax && ey === dy + ay)) px(buf, x + ox + ax, y + dy + ay, LINE);
    }
  }
  for (const [dx, dy, c] of on) px(buf, x + (flip ? -dx : dx), y + dy, c);
}
