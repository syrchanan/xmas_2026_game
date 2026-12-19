// World units are buffer tiles. The track is a stadium shape around the segment
// joining the two metae (AX,CY)-(BX,CY). Any point maps to (t, d):
//   t in [0,4): 0-1 bottom straight (left→right), 1-2 right turn,
//               2-3 top straight (right→left), 3-4 left turn  → counter-clockwise
//   d: distance from the spina's centre segment.

// SCALE sets how fine the mosaic is: the grid is 192×108 × SCALE tiles and the track grows
// with it, while chariot sprites stay the same number of tiles (so they get relatively smaller).
export const SCALE = 1.5;
const s = (v) => Math.round(v * SCALE);

export const W = s(192);
export const H = s(108);
// UI is laid out in fixed 192×108 units regardless of SCALE.
export const UI_W = 192;
export const UI_H = 108;

export const CY = s(54);
export const AX = s(52);
export const BX = s(140);
export const LS = BX - AX;

export const R_IN = 4.5 * SCALE - 0.25;  // spina + metae
export const R_OUT = 36 * SCALE;         // outer wall

export const FINISH_X = s(76);
export const FINISH_T = (FINISH_X - AX) / LS;
export const N_CP = 8;

const PI = Math.PI;

export function wrapT(t) {
  t %= 4;
  return t < 0 ? t + 4 : t;
}

export function project(x, y) {
  if (x >= AX && x <= BX) {
    if (y >= CY) return { t: (x - AX) / LS, d: y - CY, nx: 0, ny: 1 };
    return { t: 2 + (BX - x) / LS, d: CY - y, nx: 0, ny: -1 };
  }
  if (x > BX) {
    const dx = x - BX, dy = y - CY, d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    return { t: 1 + (PI / 2 - a) / PI, d, nx: dx / d, ny: dy / d };
  }
  const dx = x - AX, dy = y - CY, d = Math.hypot(dx, dy);
  let a = Math.atan2(dy, dx);
  if (a < 0) a += 2 * PI;
  return { t: 3 + ((3 * PI) / 2 - a) / PI, d, nx: dx / d, ny: dy / d };
}

export function pointAt(t, d) {
  t = wrapT(t);
  if (t < 1) return { x: AX + t * LS, y: CY + d };
  if (t < 2) {
    const a = PI / 2 - (t - 1) * PI;
    return { x: BX + d * Math.cos(a), y: CY + d * Math.sin(a) };
  }
  if (t < 3) return { x: BX - (t - 2) * LS, y: CY - d };
  const a = (3 * PI) / 2 - (t - 3) * PI;
  return { x: AX + d * Math.cos(a), y: CY + d * Math.sin(a) };
}

export function tangentAt(t) {
  t = wrapT(t);
  if (t < 1) return 0;
  if (t < 2) return -(t - 1) * PI;
  if (t < 3) return PI;
  return PI - (t - 3) * PI;
}

export const isArc = (t) => Math.floor(wrapT(t)) % 2 === 1;

// Tiles travelled per unit of t at distance d.
export const segLen = (t, d) => (isArc(t) ? PI * Math.max(d, 1) : LS);

// 0 at the finish line, increasing in race direction.
export const progressOf = (t) => wrapT(t - FINISH_T);

export const CHECKPOINTS = Array.from({ length: N_CP }, (_, k) => (k * 4) / N_CP);

// Signed along-track distance (tiles) from a to b, positive if b is ahead. Local approximation.
export function trackGap(a, b) {
  let dt = wrapT(b.t - a.t);
  if (dt > 2) dt -= 4;
  return dt * segLen(a.t, a.d);
}
