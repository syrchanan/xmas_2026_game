import { FACTIONS } from '../game/factions.js';
import { drawFrame } from '../render/track.js';
import { panel, text, button, inRect, COL } from '../render/ui.js';
import { input } from '../input.js';
import { roman } from '../util.js';

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = (s - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${sec}`;
}

export class ResultsScene {
  constructor(game, { race, raceIndex, bg }) {
    this.game = game;
    this.race = race;
    this.raceIndex = raceIndex;
    this.bg = bg;
    this.won = race.player.place === 1;
    this.clock = 0;
    this.btn = { x: 76, y: 80, w: 40, h: 8 };
  }

  update(dt) {
    this.clock += dt;
    const go = input.wasPressed('Enter', 'Space') || (input.click && inRect(input.click, this.btn));
    if (!go || this.clock < 0.4) return;
    const next = this.won ? (this.raceIndex + 1) % this.game.races.length : this.raceIndex;
    this.game.go('race', { raceIndex: next });
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, { clock: this.clock, cheer: this.won ? 0.5 : 0 });
  }

  drawUI(ctx) {
    ctx.fillStyle = 'rgba(29,26,22,0.35)';
    ctx.fillRect(0, 0, 192, 108);
    panel(ctx, 52, 14, 88, 80);
    text(ctx, this.won ? 'VICTORIA' : 'CLADES', 96, 24, 8, this.won ? COL.lapis : COL.red, 'center', 900);
    text(ctx, this.won ? 'The crowd roars your name' : 'Defeat. The horses are ready again.', 96, 31, 2.6, COL.terra);

    this.race.order.forEach((c, i) => {
      const y = 41 + i * 8;
      const f = FACTIONS[c.faction];
      ctx.fillStyle = `#${c.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(68, y - 2, 4, 4);
      ctx.lineWidth = 0.3;
      ctx.strokeStyle = COL.black;
      ctx.strokeRect(68, y - 2, 4, 4);
      text(ctx, roman(i + 1), 64, y, 4, COL.black, 'right');
      text(ctx, f.name + (c.isPlayer ? '  (you)' : ''), 75, y, 3.4, c.isPlayer ? COL.lapis : COL.black, 'left');
      const t = c.finished ? fmtTime(c.finishTime) : c.out ? 'NAVFRAGIVM' : '—';
      text(ctx, t, 128, y, 2.8, COL.terra, 'right', 400);
    });

    const hover = inRect(input.mouse, this.btn);
    button(ctx, this.won ? 'CONTINUE' : 'RACE AGAIN', this.btn, hover);
  }
}
