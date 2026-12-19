import { FACTIONS, FACTION_IDS, traitLines } from '../game/factions.js';
import { bannerText, text, inRect, COL } from '../render/ui.js';
import { input } from '../input.js';

const BW = 34, GAP = 5, TOP = 27, BH = 46;
const X0 = (192 - (4 * BW + 3 * GAP)) / 2;
const rectFor = (i) => ({ x: X0 + i * (BW + GAP), y: TOP, w: BW, h: BH });
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;

export class FactionScene {
  constructor(game, { demo }) {
    this.game = game;
    this.demo = demo;
    this.sel = Math.max(0, FACTION_IDS.indexOf(game.playerFaction));
    this.clock = 0;
  }

  update(dt) {
    this.clock += dt;
    this.demo.update(dt);
    if (input.wasPressed('ArrowLeft', 'KeyA')) this.sel = (this.sel + 3) % 4;
    if (input.wasPressed('ArrowRight', 'KeyD')) this.sel = (this.sel + 1) % 4;
    for (let i = 0; i < 4; i++) {
      if (inRect(input.mouse, rectFor(i))) this.sel = i;
      if (inRect(input.click, rectFor(i))) { this.sel = i; return this.choose(); }
    }
    if (this.clock > 0.3 && input.wasPressed('Enter', 'Space')) this.choose();
  }

  choose() {
    this.game.playerFaction = FACTION_IDS[this.sel];
    this.game.newGame();
    this.game.go('race', { raceIndex: 0 });
  }

  render(buf) { this.demo.render(buf); }

  drawUI(ctx) {
    ctx.fillStyle = 'rgba(29,26,22,0.45)';
    ctx.fillRect(0, 0, 192, 108);
    bannerText(ctx, 'CHOOSE YOUR FACTION', 96, 18, 7);

    FACTION_IDS.forEach((id, i) => {
      const f = FACTIONS[id];
      const r = rectFor(i);
      const on = i === this.sel;
      const y = r.y - (on ? 2 : 0);
      // Banner with a swallowtail hem.
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(r.x, y);
        ctx.lineTo(r.x + r.w, y);
        ctx.lineTo(r.x + r.w, y + r.h);
        ctx.lineTo(r.x + r.w / 2, y + r.h - 7);
        ctx.lineTo(r.x, y + r.h);
        ctx.closePath();
      };
      path();
      ctx.fillStyle = css(f.color);
      ctx.fill();
      ctx.lineWidth = on ? 1 : 0.5;
      ctx.strokeStyle = on ? '#e0b040' : COL.black;
      ctx.stroke();
      ctx.fillStyle = '#7a4f2c';
      ctx.fillRect(r.x - 2, y - 2, r.w + 4, 2); // the pole
      const ink = id === 'albata' ? COL.black : COL.cream;
      text(ctx, f.name, r.x + r.w / 2, y + 14, 3.6, ink);
      text(ctx, f.label, r.x + r.w / 2, y + 20, 2.6, ink, 'center', 400);
      if (on) text(ctx, '◆', r.x + r.w / 2, y + 27, 3, '#e0b040');

      // Motto and traits on a dark plate under the banner, so they read over the race behind.
      const lines = traitLines(id), ty = r.y + r.h + 2;
      ctx.fillStyle = on ? 'rgba(29,26,22,0.85)' : 'rgba(29,26,22,0.6)';
      ctx.fillRect(r.x - 1, ty, r.w + 2, 6 + lines.length * 3.6);
      ctx.font = 'italic 400 2.6px "EB Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COL.cream;
      ctx.fillText(f.motto, r.x + r.w / 2, ty + 3);
      lines.forEach((l, k) => text(ctx, l.text, r.x + r.w / 2, ty + 6.6 + k * 3.6, 2.4, l.good ? '#b9d98a' : '#f09a86', 'center', 600));
    });

    text(ctx, '← →  choose     Enter  race', 96, 101, 2.6, COL.cream, 'center', 400);
  }
}
