// Prize ceremony after the final race, then the mosaic reveal of the real prize.
import { GIFT, CEREMONY, RACES } from '../config.js';
import { unseal, hash2, mulberry32, clamp, angleDiff, shade } from '../util.js';
import { W, H, UI_W, AX, BX, LS, R_OUT, FINISH_X, SCALE, project, pointAt, wrapT } from '../game/track-geom.js';
import { createRace } from '../game/race.js';
import { aiControl } from '../game/ai.js';
import { updateChariot, VS } from '../game/chariot.js';
import { collideWalls } from '../game/collisions.js';
import { buildBackground, drawFrame, PAL, PULV } from '../render/track.js';
import { tileJitter } from '../render/mosaic.js';
import { bannerText, text, panel, inRect, wrapLines, setFont, COL } from '../render/ui.js';
import { input } from '../input.js';

const U = UI_W / W; // tile units → UI units
const sc = (v) => Math.round(v * SCALE);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const fade = (t, start, dur = 0.8) => clamp((t - start) / dur, 0, 1);

const CHEER = 2.8, PRIZES = 2.6;
const SCATTER = 0.8, STAGGER = 0.6, FLY = 1.9;
const TYPE_RATE = 32; // chars/s for the emperor's line

export class RevealScene {
  constructor(game, data) {
    this.game = game;
    if (data.race) { this.race = data.race; this.bg = data.bg; }
    else this.debugSetup();
    this.player = this.race.player;
    this.race.playerAuto.cooldown = true;
    // Anyone still mid-crash becomes wreckage now; the ceremony doesn't run the race engine.
    for (const c of this.race.chariots) {
      if (c.crashed && !c.isPlayer) {
        c.crashed = false;
        c.out = true;
        this.race.wrecks.push({ x: c.x, y: c.y, color: c.color, seed: 1 });
      }
    }
    this.s = {
      title: unseal(GIFT.title),
      subtitle: unseal(GIFT.subtitle),
      edition: unseal(GIFT.edition),
      arrival: unseal(GIFT.arrival),
      note: GIFT.note ? unseal(GIFT.note) : '', // optional
    };
    this.cover = null;
    this.loadCover();
    this.clock = 0;
    this.playBtn = { x: 164, y: 99, w: 25, h: 6 };
    this.setPhase('cheer');
  }

  // ?debug=1 → R jumps here without a finished race: fake one.
  debugSetup() {
    this.race = createRace(RACES[RACES.length - 1], this.game.playerFaction, 7, { demo: true });
    const p = this.race.player;
    const start = pointAt((FINISH_X + sc(20) - AX) / LS, R_OUT * 0.55);
    Object.assign(p, { x: start.x, y: start.y, heading: 0, speed: 8 * VS, finished: true, place: 1 });
    this.bg = buildBackground();
  }

  loadCover() {
    const img = new Image();
    img.onload = () => (this.cover = img);
    img.onerror = () => (this.cover = placeholderCover(this.s));
    img.src = unseal(GIFT.coverImage);
  }

  setPhase(name) {
    this.phase = name;
    this.t = 0;
    if (name === 'drive') this.startDrive();
    if (name === 'scatter') this.startScatter();
  }

  update(dt) {
    this.clock += dt;
    this.t += dt;
    const skip = input.wasPressed('Enter', 'Space') || !!input.click;

    if (this.phase !== 'scatter' && this.phase !== 'cover') this.settleRivals(dt);

    switch (this.phase) {
      case 'cheer': {
        // The victor slows to a halt while the crowd roars.
        updateChariot(this.player, { steer: aiControl(this.race.playerAuto, this.race, dt).steer, crack: false, brake: true }, dt);
        collideWalls(this.player);
        if (this.t > CHEER || skip) this.setPhase('drive');
        break;
      }
      case 'drive':
        this.updateDrive();
        if (this.t >= this.driveDur || skip) { this.t = this.driveDur; this.updateDrive(); this.setPhase('prizes'); }
        break;
      case 'prizes':
        if (this.t > PRIZES || skip) this.setPhase('emperor');
        break;
      case 'emperor': {
        const typed = (this.t - 0.4) * TYPE_RATE >= CEREMONY.emperor.length;
        // Waits for the player so there's time to read; a first press just finishes the typing.
        if (skip && !typed) this.t = 0.4 + CEREMONY.emperor.length / TYPE_RATE;
        else if (skip) this.setPhase('scatter');
        break;
      }
      case 'scatter':
        if (this.t > SCATTER + STAGGER + FLY) this.setPhase('cover');
        break;
      case 'cover':
        if (this.t > 5 && (inRect(input.click, this.playBtn) || input.wasPressed('Enter'))) this.game.go('title', {});
        break;
    }
  }

  // Everyone else reins in and stops where they are.
  settleRivals(dt) {
    for (const c of this.race.chariots) {
      if (c.isPlayer || c.out || c.crashed) continue;
      updateChariot(c, { steer: 0, crack: false, brake: true }, dt);
      collideWalls(c);
    }
  }

  // Scripted drive along the track to beneath the imperial box, ending face-on to the emperor.
  startDrive() {
    const pr = project(this.player.x, this.player.y);
    this.t0 = pr.t;
    this.d0 = pr.d;
    const t1 = 2 + (BX - (PULV.x + PULV.w / 2)) / LS;
    this.dT = wrapT(t1 - pr.t);
    if (this.dT < 0.3) this.dT += 4;
    this.d1 = R_OUT - sc(5);
    this.driveDur = clamp(this.dT * 1.7, 3, 6.5);
  }

  updateDrive() {
    const p = this.player;
    const u = clamp(this.t / this.driveDur, 0, 1);
    const e = easeInOut(u);
    const pos = pointAt(this.t0 + this.dT * e, this.d0 + (this.d1 - this.d0) * e);
    const mx = pos.x - p.x, my = pos.y - p.y;
    let heading = Math.hypot(mx, my) > 0.01 ? Math.atan2(my, mx) : p.heading;
    const turn = clamp((u - 0.8) / 0.2, 0, 1);
    heading += angleDiff(-Math.PI / 2, heading) * turn;
    p.x = pos.x; p.y = pos.y; p.heading = heading;
    p.speed = 0; p.skid = 0; p.omega = 0;
  }

  // --- The mosaic reveal ---

  startScatter() {
    const n = W * H;
    const src = Uint32Array.from(this.lastFrame);
    const { buf: F, rect } = composeReveal(this.cover ?? placeholderCover(this.s));
    this.final = F;
    this.coverRect = rect;
    const rng = mulberry32(2026);
    const perm = new Uint32Array(n);
    for (let i = 0; i < n; i++) perm[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }

    const a = (this.anim = {
      n,
      sx: new Float32Array(n), sy: new Float32Array(n),
      ex: new Float32Array(n), ey: new Float32Array(n),
      tx: new Float32Array(n), ty: new Float32Array(n),
      delay: new Float32Array(n),
      scol: src, tcol: new Uint32Array(n),
      xs: new Float32Array(n), ys: new Float32Array(n), cols: new Uint32Array(n),
    });
    const cx = W / 2, cy = H / 2;
    for (let i = 0; i < n; i++) {
      const x = i % W, y = (i / W) | 0;
      a.sx[i] = x; a.sy[i] = y;
      let dx = x - cx + (rng() - 0.5) * 20, dy = y - cy + (rng() - 0.5) * 20;
      const len = Math.hypot(dx, dy) || 1;
      const dist = (0.25 + rng() * 0.6) * W * 0.5;
      a.ex[i] = x + (dx / len) * dist; a.ey[i] = y + (dy / len) * dist;
      const k = perm[i], kx = k % W, ky = (k / W) | 0;
      a.tx[i] = kx; a.ty[i] = ky;
      // Land on exactly the colour the grid pass will draw there.
      a.tcol[i] = shade(F[k], tileJitter(kx, ky));
      a.delay[i] = rng() * STAGGER;
    }
  }

  present(mosaic, buf) {
    if (this.phase !== 'scatter') {
      this.render(buf);
      mosaic.present(buf);
      return;
    }
    const a = this.anim, t = this.t;
    for (let i = 0; i < a.n; i++) {
      if (t < SCATTER) {
        const e = 1 - (1 - t / SCATTER) ** 3;
        a.xs[i] = a.sx[i] + (a.ex[i] - a.sx[i]) * e;
        a.ys[i] = a.sy[i] + (a.ey[i] - a.sy[i]) * e;
        a.cols[i] = a.scol[i];
      } else {
        const e = easeInOut(clamp((t - SCATTER - a.delay[i]) / FLY, 0, 1));
        a.xs[i] = a.ex[i] + (a.tx[i] - a.ex[i]) * e;
        a.ys[i] = a.ey[i] + (a.ty[i] - a.ey[i]) * e;
        a.cols[i] = mix(a.scol[i], a.tcol[i], e);
      }
    }
    mosaic.presentTiles(a.n, a.xs, a.ys, a.cols);
  }

  render(buf) {
    if (this.phase === 'cover') { buf.set(this.final); return; }
    const prizes = this.phase === 'prizes' || this.phase === 'emperor'
      ? { t: this.phase === 'prizes' ? this.t / 1.6 : 1 }
      : null;
    drawFrame(buf, this.bg, this.race, {
      clock: this.clock,
      cheer: this.phase === 'cheer' ? 1 : 0.4,
      emperor: true,
      prizes,
    });
    this.lastFrame = buf;
  }

  drawUI(ctx) {
    const t = this.t;
    switch (this.phase) {
      case 'cheer':
        ctx.globalAlpha = fade(t, 0, 0.4);
        bannerText(ctx, 'VICTORIA!', 96, 60, 14);
        ctx.globalAlpha = fade(t, 1.2);
        bannerText(ctx, CEREMONY.summons, 96, 72, 4.2);
        ctx.globalAlpha = 1;
        break;
      case 'drive':
        bannerText(ctx, CEREMONY.summons, 96, 72, 4.2);
        break;
      case 'prizes':
        ctx.globalAlpha = fade(t, 0.3);
        bannerText(ctx, CEREMONY.prizes, 96, 72, 4.2);
        ctx.globalAlpha = 1;
        break;
      case 'emperor':
        this.drawBubble(ctx, CEREMONY.emperor.slice(0, Math.max(0, Math.floor((t - 0.4) * TYPE_RATE))));
        break;
      case 'cover':
        this.drawCoverText(ctx);
        break;
    }
  }

  drawBubble(ctx, str) {
    const x = 114, y = 4, w = 74;
    setFont(ctx, 3.6, { italic: true, book: true });
    const lines = wrapLines(ctx, CEREMONY.emperor, w - 8);
    const h = 10 + lines.length * 4.4;
    const boxRight = (PULV.x + PULV.w) * U;
    ctx.fillStyle = COL.cream;
    ctx.strokeStyle = COL.black;
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(boxRight + 1, y + 7);
    ctx.lineTo(x, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.fillRect(x - 0.3, y + 6.3, 0.8, 3.4); // hide the tail's seam
    text(ctx, 'IMPERATOR', x + 4, y + 3.5, 2.2, COL.terra, 'left');
    // Lay out the full line so the words don't jump as it types.
    let left = str.length;
    setFont(ctx, 3.6, { italic: true, book: true });
    ctx.fillStyle = COL.black;
    ctx.textAlign = 'left';
    lines.forEach((line, i) => {
      const shown = line.slice(0, Math.max(0, left));
      left -= line.length + 1;
      ctx.fillText(shown, x + 4, y + 8.5 + i * 4.4);
    });
    if (str.length >= CEREMONY.emperor.length && Math.floor(this.clock * 2) % 2 === 0) {
      text(ctx, 'Enter ▸', x + w - 3, y + h - 2.6, 2.2, COL.terra, 'right', 400);
    }
  }

  drawCoverText(ctx) {
    const t = this.t;
    const r = this.coverRect;
    // Crisp full-resolution cover fades in over its mosaic version.
    ctx.globalAlpha = fade(t, 1.2, 1.5);
    ctx.drawImage(this.coverSource(), r.x * U, r.y * U, r.w * U, r.h * U);

    const left = (r.x + r.w + sc(12)) * U, right = (W - sc(14)) * U;
    const colW = right - left, mid = (left + right) / 2;

    // Smooth marble behind the text so grout lines don't cut through small letters.
    ctx.globalAlpha = fade(t, 0, 0.6);
    panel(ctx, left - 5, 11, colW + 10, 91);
    this.playBtn = { x: right - 34, y: 94, w: 35, h: 6 };

    // Without a note, centre the title block in the panel.
    const oy = this.s.note ? 0 : 20;
    ctx.globalAlpha = fade(t, 0.2);
    setFont(ctx, 11, { weight: 900 });
    const size = Math.min(11, (11 * colW) / ctx.measureText(this.s.title).width);
    text(ctx, this.s.title, mid, 24 + oy, size, COL.black, 'center', 900);
    ctx.globalAlpha = fade(t, 0.8);
    setFont(ctx, 4, { italic: true, book: true });
    if (ctx.measureText(this.s.subtitle).width > colW) setFont(ctx, (4 * colW) / ctx.measureText(this.s.subtitle).width, { italic: true, book: true });
    ctx.fillStyle = COL.black;
    ctx.textAlign = 'center';
    ctx.fillText(this.s.subtitle, mid, 33 + oy);
    ctx.globalAlpha = fade(t, 1.4);
    ctx.fillStyle = COL.terra;
    ctx.fillRect(mid - 12, 37.5 + oy, 24, 0.3);
    // The edition may span several lines (\n in the config).
    const edLines = this.s.edition.split('\n');
    setFont(ctx, 2.8);
    const widest = Math.max(...edLines.map((l) => ctx.measureText(l).width));
    const edSize = Math.min(2.8, (2.8 * colW) / widest);
    edLines.forEach((l, i) => text(ctx, l, mid, 42 + oy + i * 3.8, edSize, COL.black, 'center', 400));
    ctx.globalAlpha = fade(t, 2.0);
    text(ctx, this.s.arrival, mid, 47.5 + oy + (edLines.length - 1) * 3.8, 3.2, COL.terra, 'center', 700);

    // The personal note, shrunk to fit the space left in the column.
    if (this.s.note) {
      ctx.globalAlpha = fade(t, 3.6, 1.5);
      const top = 56, bottom = 91;
      let fs = 4, lines;
      for (; fs > 2.4; fs -= 0.2) {
        setFont(ctx, fs, { italic: true, book: true });
        lines = wrapLines(ctx, this.s.note, colW);
        if (lines.length * fs * 1.4 <= bottom - top) break;
      }
      ctx.fillStyle = '#3a2a1c';
      ctx.textAlign = 'left';
      lines.forEach((line, i) => ctx.fillText(line, left, top + i * fs * 1.4));
    }

    ctx.globalAlpha = fade(t, 5) * (inRect(input.mouse, this.playBtn) ? 1 : 0.7);
    text(ctx, 'Play again (Enter)', this.playBtn.x + this.playBtn.w, this.playBtn.y + 3, 2.4, COL.terra, 'right', 400);
    ctx.globalAlpha = 1;
  }

  coverSource() {
    return this.cover ?? placeholderCover(this.s);
  }
}

function mix(a, b, e) {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * e);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * e);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * e);
  return ((r | 0) << 16) | ((g | 0) << 8) | (bl | 0);
}

// The final picture the tiles fly into: marble field, frame, and the cover sampled into tiles.
function composeReveal(cover) {
  const buf = new Uint32Array(W * H);
  const marble = [PAL.cream, PAL.cream, 0xe8dcc2, PAL.marble2];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = marble[Math.floor(hash2(x, y, 11) * marble.length)];
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (edge < 2) c = PAL.terra;
    else if (edge === 3) c = PAL.lapis;
    buf[y * W + x] = c;
  }
  const ch = H - 2 * sc(16);
  const aspect = (cover.naturalWidth || cover.width) / (cover.naturalHeight || cover.height);
  const cw = Math.min(Math.round(ch * aspect), Math.round(W * 0.45));
  const rect = { x: Math.round(W * 0.3 - cw / 2), y: sc(16), w: cw, h: ch };
  const fill = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) buf[j * W + i] = c; };
  fill(rect.x - 2, rect.y - 2, cw + 4, ch + 4, PAL.gold);
  fill(rect.x - 1, rect.y - 1, cw + 2, ch + 2, PAL.black);

  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const cctx = cv.getContext('2d');
  cctx.imageSmoothingQuality = 'high';
  cctx.drawImage(cover, 0, 0, cw, ch);
  const px = cctx.getImageData(0, 0, cw, ch).data;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const o = (j * cw + i) * 4;
    buf[(rect.y + j) * W + rect.x + i] = (px[o] << 16) | (px[o + 1] << 8) | px[o + 2];
  }
  return { buf, rect };
}

let placeholder = null;
// Stand-in cover until the real photo is in place.
function placeholderCover(s) {
  if (placeholder) return placeholder;
  const cv = document.createElement('canvas');
  cv.width = 400; cv.height = 600;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, '#6b2318');
  g.addColorStop(1, '#2e0e09');
  c.fillStyle = g;
  c.fillRect(0, 0, 400, 600);
  c.strokeStyle = '#d9a640';
  c.lineWidth = 6;
  c.strokeRect(18, 18, 364, 564);
  c.lineWidth = 2;
  c.strokeRect(30, 30, 340, 540);
  c.beginPath();
  c.arc(200, 310, 95, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#c8902e';
  c.beginPath();
  c.arc(200, 290, 38, 0, Math.PI * 2);
  c.fill();
  c.fillRect(150, 330, 100, 55);
  c.fillStyle = '#d9a640';
  c.textAlign = 'center';
  c.font = '700 46px Cinzel, Georgia, serif';
  c.fillText(s.title, 200, 130, 330);
  c.font = '400 22px Cinzel, Georgia, serif';
  c.fillText(s.subtitle.split(' — ')[0].toUpperCase(), 200, 490, 330);
  c.font = '400 14px Georgia, serif';
  c.fillStyle = 'rgba(217,166,64,0.6)';
  c.fillText('(placeholder cover)', 200, 545);
  placeholder = cv;
  return cv;
}
