import { FACTIONS } from '../game/factions.js';
import { drawFrame, PULV } from '../render/track.js';
import { panel, text, button, inRect, speechBubble, COL } from '../render/ui.js';
import { UI_W, W } from '../game/track-geom.js';
import { verdict } from '../game/taunts.js';
import { RIVALS } from '../game/rivals.js';
import { updateItems } from '../render/items.js';
import { input } from '../input.js';
import { roman } from '../util.js';
import { ENABLE_INTERLUDES, BOX } from '../config.js';

// The standings sit left of centre, leaving room for the box's verdict bubble on the right.
const CX = 66;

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
    this.last = raceIndex === game.races.length - 1;
    if (!this.won) game.losses[raceIndex]++;
    this.clock = 0;
    const bw = this.won && this.last ? 54 : 40;
    this.btn = { x: CX - bw / 2, y: 84, w: bw, h: 8 };
    this.site = race.cfg.site ?? 'roma';
    this.verdict = verdict(race, BOX[this.site].verdict);
  }

  update(dt) {
    this.clock += dt;
    updateItems(this.race, dt);
    const go = input.wasPressed('Enter', 'Space') || (input.click && inRect(input.click, this.btn));
    // A beat before accepting input, so a last whip crack on Space doesn't skip this screen.
    if (!go || this.clock < 1) return;
    if (this.won && this.last) return this.game.go('reveal', { race: this.race, bg: this.bg });
    if (this.won && ENABLE_INTERLUDES) return this.game.go('interlude', { raceIndex: this.raceIndex + 1 });
    this.game.go('race', { raceIndex: this.won ? this.raceIndex + 1 : this.raceIndex });
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, { clock: this.clock, cheer: this.won ? 0.5 : 0, box: this.site });
  }

  drawUI(ctx) {
    ctx.fillStyle = 'rgba(29,26,22,0.35)';
    ctx.fillRect(0, 0, 192, 108);
    panel(ctx, CX - 44, 18, 88, 80);
    text(ctx, this.won ? 'VICTORIA' : 'CLADES', CX, 28, 8, this.won ? COL.lapis : COL.red, 'center', 900);
    text(ctx, this.won ? 'The crowd roars your name' : 'Defeat. The horses are ready again.', CX, 35, 2.6, COL.terra);

    this.race.order.forEach((c, i) => {
      const y = 45 + i * 8;
      const f = FACTIONS[c.faction];
      ctx.fillStyle = `#${c.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(CX - 28, y - 2, 4, 4);
      ctx.lineWidth = 0.3;
      ctx.strokeStyle = COL.black;
      ctx.strokeRect(CX - 28, y - 2, 4, 4);
      text(ctx, roman(i + 1), CX - 32, y, 4, COL.black, 'right');
      text(ctx, f.name + (c.isPlayer ? '  (you)' : ''), CX - 21, y, 3.4, c.isPlayer ? COL.lapis : COL.black, 'left');
      const who = c.isPlayer ? this.game.me?.name : RIVALS[c.faction]?.short;
      if (who) text(ctx, who, CX - 21, y + 3, 2.1, COL.terra, 'left', 400);
      const t = c.finished ? fmtTime(c.finishTime) : c.out ? 'NAVFRAGIVM' : '—';
      text(ctx, t, CX + 32, y, 2.8, COL.terra, 'right', 400);
    });

    // The box's verdict on your race, typed out.
    const tailX = (PULV.x + PULV.w) * (UI_W / W) + 1;
    speechBubble(ctx, this.verdict, {
      x: tailX + 3, y: 3, w: 186 - tailX, size: 3, tailX, label: BOX[this.site].title,
      shown: Math.max(0, (this.clock - 0.6) * 32),
    });

    const hover = inRect(input.mouse, this.btn);
    button(ctx, !this.won ? 'RACE AGAIN' : this.last ? 'TO THE EMPEROR' : 'CONTINUE', this.btn, hover);
  }
}
