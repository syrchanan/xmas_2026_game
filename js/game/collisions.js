import { project, R_IN, R_OUT } from './track-geom.js';
import { CR, circles, VS } from './chariot.js';

const INNER_CRASH_SPEED = 10 * VS;  // spina/metae contact above this (moving into it) is a naufragium
const OUTER_CRASH_IMPACT = 13 * VS; // head-on wall hit speed needed to crash
const BUMP_CRASH = 13 * VS;         // relative closing speed that can wreck the weaker chariot (a T-bone, not a side-swipe)
const WRECK_CRASH_SPEED = 14.5 * VS;
export const WRECK_R = 2.4;

const canCrash = (c) => c.ghost <= 0 && !c.finished;

// Returns 'crash' if the chariot should be wrecked, otherwise null.
export function collideWalls(c) {
  let result = null;
  for (const [px, py] of circles(c)) {
    const pr = project(px, py);
    let wx, wy, pen, kind;
    if (pr.d + CR > R_OUT) {
      pen = pr.d + CR - R_OUT; wx = pr.nx; wy = pr.ny; kind = 'outer';
    } else if (pr.d - CR < R_IN) {
      pen = R_IN - (pr.d - CR); wx = -pr.nx; wy = -pr.ny; kind = 'inner';
    } else continue;
    // (wx, wy) points into the wall.
    c.x -= wx * pen;
    c.y -= wy * pen;
    const pIn = c.pushX * wx + c.pushY * wy;
    if (pIn > 0) { c.pushX -= wx * pIn; c.pushY -= wy * pIn; }
    if (c.crashed) {
      const vIn = c.crashVX * wx + c.crashVY * wy;
      if (vIn > 0) { c.crashVX -= 1.5 * vIn * wx; c.crashVY -= 1.5 * vIn * wy; }
      continue;
    }
    const hx = Math.cos(c.heading), hy = Math.sin(c.heading);
    const into = hx * wx + hy * wy;
    if (into <= 0) continue;
    if (canCrash(c)) {
      if (kind === 'inner' && c.speed > INNER_CRASH_SPEED && into > 0.08) result = 'crash';
      if (kind === 'outer' && c.speed * into > OUTER_CRASH_IMPACT) result = 'crash';
    }
    // Scrape: lose speed and slide along the wall.
    c.speed *= 1 - 0.55 * into - 0.04;
    c.heading = Math.atan2(hy - into * wy, hx - into * wx);
  }
  return result;
}

// Chariot-to-chariot bumps. Calls onCrash(chariot) for anyone wrecked by a heavy hit.
export function collideChariots(list, onCrash, onBump) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.crashed || a.out) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.crashed || b.out) continue;
      if (a.ghost > 0 || b.ghost > 0) continue;
      if (Math.abs(a.x - b.x) > 10 || Math.abs(a.y - b.y) > 10) continue;
      // Deepest overlapping circle pair.
      let best = null;
      for (const ca of circles(a)) for (const cb of circles(b)) {
        const dx = cb[0] - ca[0], dy = cb[1] - ca[1];
        const dist = Math.hypot(dx, dy) || 0.001;
        const pen = 2 * CR - dist;
        if (pen > 0 && (!best || pen > best.pen)) best = { nx: dx / dist, ny: dy / dist, pen };
      }
      if (!best) continue;
      const { nx, ny, pen } = best;
      a.x -= nx * pen / 2; a.y -= ny * pen / 2;
      b.x += nx * pen / 2; b.y += ny * pen / 2;

      const avx = Math.cos(a.heading) * a.speed + a.pushX, avy = Math.sin(a.heading) * a.speed + a.pushY;
      const bvx = Math.cos(b.heading) * b.speed + b.pushX, bvy = Math.sin(b.heading) * b.speed + b.pushY;
      const rel = (bvx - avx) * nx + (bvy - avy) * ny;
      if (rel >= 0) continue;
      const j2 = rel * (1 + 0.3) / 2;
      // A heftier chariot takes less of the impulse and gives more.
      const wa = (2 * b.heft) / (a.heft + b.heft), wb = (2 * a.heft) / (a.heft + b.heft);
      applyDV(a, nx * j2 * wa, ny * j2 * wa);
      applyDV(b, -nx * j2 * wb, -ny * j2 * wb);
      onBump?.(a, b, -rel);
      if (-rel > BUMP_CRASH) {
        const sa = a.sturdiness * (0.7 + 0.3 * a.stamina);
        const sb = b.sturdiness * (0.7 + 0.3 * b.stamina);
        const weaker = sa < sb ? a : b;
        if (canCrash(weaker)) onCrash(weaker);
      }
    }
  }
}

// Forward part of an impulse changes speed; the sideways part becomes a decaying push.
function applyDV(c, dvx, dvy) {
  const hx = Math.cos(c.heading), hy = Math.sin(c.heading);
  const fwd = dvx * hx + dvy * hy;
  c.speed = Math.max(0, c.speed + fwd);
  c.pushX += dvx - fwd * hx;
  c.pushY += dvy - fwd * hy;
}

// obstacles: [{x, y}] (wreckage and chariots mid-crash). Returns 'crash' or null.
export function collideWrecks(c, obstacles, dt) {
  let hit = false;
  for (const w of obstacles) {
    if (w.owner === c) continue;
    for (const [px, py] of circles(c)) {
      const dx = px - w.x, dy = py - w.y;
      if (dx * dx + dy * dy < (CR + WRECK_R) * (CR + WRECK_R)) hit = true;
    }
  }
  if (!hit) return null;
  if (c.speed > WRECK_CRASH_SPEED && canCrash(c)) return 'crash';
  c.speed *= Math.exp(-2.5 * dt);
  return null;
}
