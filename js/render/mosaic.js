// Turns the low-res buffer into a screen of hand-laid tiles separated by grout.
import { W, H } from '../game/track-geom.js';
import { hash2 } from '../util.js';

const GROUT = 0x2a2118;
const MAX_BACKING_W = 2560;

const abgr = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;

// Fixed per-tile brightness jitter (±4%) so the floor looks hand-laid without flickering.
export const tileJitter = (x, y) => 0.96 + 0.08 * hash2(x, y, 7);

export class Mosaic {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.prev = new Int32Array(W * H);
    this.jitter = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.jitter[y * W + x] = tileJitter(x, y);
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    let T = Math.floor(Math.min((window.innerWidth * dpr) / W, (window.innerHeight * dpr) / H));
    T = Math.max(3, Math.min(T, Math.floor(MAX_BACKING_W / W)));
    this.T = T;
    this.grout = Math.max(1, Math.round(T / 8));
    this.canvas.width = W * T;
    this.canvas.height = H * T;
    // Keep the CSS box at an integer multiple of the logical grid where possible.
    const cssT = T / dpr;
    this.canvas.style.width = `${W * cssT}px`;
    this.canvas.style.height = `${H * cssT}px`;
    this.img = this.ctx.createImageData(W * T, H * T);
    this.u32 = new Uint32Array(this.img.data.buffer);
    const g = abgr((GROUT >> 16) & 255, (GROUT >> 8) & 255, GROUT & 255);
    this.u32.fill(g);
    this.prev.fill(-1);
  }

  present(buf) {
    const { T, grout, u32, jitter, prev } = this;
    const s = T - grout;
    const stride = W * T;
    const bevel = s >= 6;
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const i = ty * W + tx;
        const c = buf[i];
        if (prev[i] === c) continue;
        prev[i] = c;
        const f = jitter[i];
        const r = ((c >> 16) & 255) * f, g = ((c >> 8) & 255) * f, b = (c & 255) * f;
        const mid = abgr(Math.min(255, r) | 0, Math.min(255, g) | 0, Math.min(255, b) | 0);
        const hi = bevel ? abgr(Math.min(255, r * 1.08) | 0, Math.min(255, g * 1.08) | 0, Math.min(255, b * 1.08) | 0) : mid;
        const lo = bevel ? abgr((r * 0.9) | 0, (g * 0.9) | 0, (b * 0.9) | 0) : mid;
        let o = ty * T * stride + tx * T;
        for (let row = 0; row < s; row++, o += stride) {
          const col = row === 0 ? hi : row === s - 1 ? lo : mid;
          u32.fill(col, o, o + s);
        }
      }
    }
    this.ctx.putImageData(this.img, 0, 0);
  }

  // Tiles at arbitrary (fractional) tile positions, for the reveal animation.
  // xs/ys are in tile units; cols are 0xRRGGBB.
  presentTiles(n, xs, ys, cols) {
    const { T, grout, u32 } = this;
    const s = T - grout;
    const PW = W * T, PH = H * T;
    u32.fill(abgr((GROUT >> 16) & 255, (GROUT >> 8) & 255, GROUT & 255));
    for (let k = 0; k < n; k++) {
      const x0 = Math.round(xs[k] * T), y0 = Math.round(ys[k] * T);
      if (x0 >= PW || y0 >= PH || x0 + s <= 0 || y0 + s <= 0) continue;
      const c = cols[k];
      const col = abgr((c >> 16) & 255, (c >> 8) & 255, c & 255);
      const xa = Math.max(0, x0), xb = Math.min(PW, x0 + s);
      for (let row = Math.max(0, y0); row < Math.min(PH, y0 + s); row++) u32.fill(col, row * PW + xa, row * PW + xb);
    }
    this.prev.fill(-1); // the next grid present must redraw everything
    this.ctx.putImageData(this.img, 0, 0);
  }
}
