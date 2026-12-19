// Between races: a short story event with 2–3 choices that carry into the next race.
import { W, H, UI_W } from '../game/track-geom.js';
import { EVENTS, drawEvent, effectLines, fillRival, eventById } from '../game/events.js';
import { drawVignette, VW, VH } from '../render/vignettes.js';
import { PAL } from '../render/track.js';
import { FACTIONS } from '../game/factions.js';
import { hash2 } from '../util.js';
import { text, panel, setFont, wrapLines, inRect, COL } from '../render/ui.js';
import { input } from '../input.js';

const U = UI_W / W; // tiles → UI units
const VX = 9, VY = Math.round((H - VH) / 2);
const COL_X = (VX + VW) * U + 7, COL_W = 192 - COL_X - 8; // right-hand text column (UI units)

export class InterludeScene {
  constructor(game, { raceIndex, eventId }) {
    this.game = game;
    this.raceIndex = raceIndex;
    if (eventById(eventId)) this.draw = { event: eventById(eventId), rival: game.rivalFor() };
    else this.draw = drawEvent(Math.random, game.seenEvents, game.playerFaction);
    game.seenEvents.push(this.draw.event.id);
    this.sel = 0;
    this.chosen = -1;
    this.clock = 0;
    this.t = 0;
    this.buildBuffer();
  }

  buildBuffer() {
    const buf = new Uint32Array(W * H);
    const marble = [PAL.cream, PAL.cream, 0xe8dcc2, PAL.marble2];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = marble[Math.floor(hash2(x, y, 11) * marble.length)];
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < 2) c = PAL.terra;
      else if (edge === 3) c = PAL.lapis;
      buf[y * W + x] = c;
    }
    drawVignette(buf, this.draw.event.art, VX, VY, { you: FACTIONS[this.game.playerFaction].color, rival: FACTIONS[this.draw.rival].color });
    this.buf = buf;
  }

  fill(str) { return fillRival(str, this.draw.rival); }

  update(dt) {
    this.clock += dt;
    const ev = this.draw.event;
    // Debug: N cycles through every event to check the art and text.
    if (this.game.debug && input.wasPressed('KeyN')) {
      const i = (EVENTS.indexOf(ev) + 1) % EVENTS.length;
      this.draw = { event: EVENTS[i], rival: this.draw.rival };
      this.sel = 0; this.chosen = -1;
      return this.buildBuffer();
    }
    if (this.chosen >= 0) {
      this.t += dt;
      if (this.t > 2.5 || (this.t > 0.4 && (input.wasPressed('Enter', 'Space') || input.click))) this.finish();
      return;
    }
    const n = ev.choices.length;
    if (input.wasPressed('ArrowUp', 'KeyW')) this.sel = (this.sel + n - 1) % n;
    if (input.wasPressed('ArrowDown', 'KeyS')) this.sel = (this.sel + 1) % n;
    if (input.mouse) this.rows?.forEach((r, i) => { if (inRect(input.mouse, r)) this.sel = i; });
    const clicked = input.click && this.rows ? this.rows.findIndex((r) => inRect(input.click, r)) : -1;
    if (clicked >= 0) this.sel = clicked;
    if (this.clock > 0.5 && (input.wasPressed('Enter') || clicked >= 0)) {
      this.chosen = this.sel;
      this.game.boons[this.raceIndex] = { id: ev.id, choice: this.chosen, rival: this.draw.rival };
    }
  }

  finish() { this.game.go('race', { raceIndex: this.raceIndex }); }

  render(buf) { buf.set(this.buf); }

  drawUI(ctx) {
    const ev = this.draw.event;
    const next = this.game.races[this.raceIndex];
    // A smooth panel behind the text: small type over tile grout is hard to read.
    panel(ctx, COL_X - 4, 5, 192 - COL_X, 98);
    text(ctx, `THE ROAD TO ${next.name}`, COL_X, 13, 2.4, COL.terra, 'left', 700);
    let y = 18.5;
    text(ctx, ev.title.toUpperCase(), COL_X, y, 5, COL.black, 'left', 900);
    y += 6;
    setFont(ctx, 3.3, { book: true, italic: true });
    ctx.fillStyle = COL.black; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const l of wrapLines(ctx, this.fill(ev.story), COL_W)) { ctx.fillText(l, COL_X, y); y += 3.9; }
    y += 2.5;

    this.rows = [];
    ev.choices.forEach((ch, i) => {
      const lines = effectLines(ch, this.draw.rival);
      const h = 6.4 + lines.length * 3.1;
      const r = { x: COL_X - 2, y, w: COL_W + 4, h };
      this.rows.push(r);
      const sel = this.chosen >= 0 ? i === this.chosen : i === this.sel;
      const dim = this.chosen >= 0 && i !== this.chosen;
      ctx.globalAlpha = dim ? 0.3 : 1;
      ctx.fillStyle = sel ? 'rgba(181,86,58,0.14)' : 'rgba(29,26,22,0.04)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      if (sel) { ctx.fillStyle = COL.terra; ctx.fillRect(r.x, r.y, 0.8, r.h); }
      text(ctx, `${sel ? '▸ ' : ''}${this.fill(ch.label)}`, COL_X + 1, y + 3, 3, sel ? COL.terra : COL.black, 'left', 700);
      lines.forEach((l, k) => {
        const col = l.good === null ? '#7a6c58' : l.good ? COL.olive : COL.red;
        text(ctx, l.text, COL_X + 3, y + 6.6 + k * 3.1, 2.4, col, 'left', 400);
      });
      ctx.globalAlpha = 1;
      y += h + 1.5;
    });

    if (this.chosen >= 0) {
      setFont(ctx, 3.3, { book: true, italic: true });
      ctx.globalAlpha = Math.min(1, this.t * 3);
      ctx.fillStyle = COL.terra; ctx.textAlign = 'left';
      wrapLines(ctx, this.fill(ev.choices[this.chosen].outcome), COL_W).forEach((l, k) => ctx.fillText(l, COL_X, y + 2 + k * 3.9));
      ctx.globalAlpha = 1;
    } else {
      text(ctx, '↑ ↓ to choose  ·  Enter to decide', COL_X + COL_W / 2, 97, 2.3, '#7a6c58', 'center', 400);
    }
  }
}
