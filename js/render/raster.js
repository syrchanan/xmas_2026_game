// Drawing primitives on the low-res buffer: a Uint32Array of 0xRRGGBB, one entry per tile.
import { W, H } from '../game/track-geom.js';

export const createBuffer = () => new Uint32Array(W * H);

export function px(buf, x, y, c) {
  x |= 0; y |= 0;
  if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c;
}

export function rect(buf, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(buf, i, j, c);
}

export function disc(buf, cx, cy, r, c) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r2) px(buf, x, y, c);
    }
}

// sprite: array of equal-length strings; palette maps a char to a colour (others are transparent).
// The sprite faces +x and is rotated about its centre with nearest-neighbour sampling.
export function blitRotated(buf, sprite, palette, cx, cy, angle) {
  const sh = sprite.length, sw = sprite[0].length;
  const cos = Math.cos(-angle), sin = Math.sin(-angle);
  const rad = Math.ceil(Math.hypot(sw, sh) / 2) + 1;
  for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++)
    for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const sx = Math.floor(dx * cos - dy * sin + sw / 2);
      const sy = Math.floor(dx * sin + dy * cos + sh / 2);
      if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) continue;
      const col = palette[sprite[sy][sx]];
      if (col !== undefined) px(buf, x, y, col);
    }
}
