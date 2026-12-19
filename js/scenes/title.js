import { createRace, updateRace } from '../game/race.js';
import { createAI, aiControl } from '../game/ai.js';
import { FACTION_IDS } from '../game/factions.js';
import { R_IN, R_OUT } from '../game/track-geom.js';
import { buildBackground, drawFrame } from '../render/track.js';
import { bannerText, text, button, inRect, COL } from '../render/ui.js';
import { input } from '../input.js';

const DEMO_CFG = { name: 'DEMO', laps: 999, ai: { skill: 0.7, aggression: 0, topSpeedMul: 1 } };

// AI-only race running behind the title and faction screens.
export class DemoRace {
  constructor() {
    this.bg = buildBackground();
    this.clock = 0;
    this.restart();
  }

  restart() {
    const faction = FACTION_IDS[Math.floor(Math.random() * FACTION_IDS.length)];
    this.race = createRace(DEMO_CFG, faction, (Math.random() * 1e9) | 0, { demo: true });
    this.bot = createAI(this.race.player, { skill: 0.7, aggression: 0 }, (R_IN + R_OUT) / 2 - 6, Math.random);
  }

  update(dt) {
    this.clock += dt;
    const race = this.race;
    updateRace(race, aiControl(this.bot, race, dt), dt);
    race.events.length = 0;
    // Start over before the track fills with wreckage.
    if (race.time > 70 || race.chariots.filter((c) => c.out).length >= 2) this.restart();
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, { clock: this.clock });
  }
}

export class TitleScene {
  constructor(game, data = {}) {
    this.game = game;
    this.demo = data.demo ?? new DemoRace();
    this.clock = 0;
    this.btn = { x: 76, y: 64, w: 40, h: 9 };
    this.practiceBtn = { x: 80, y: 76, w: 32, h: 6.5 };
  }

  update(dt) {
    this.clock += dt;
    this.demo.update(dt);
    if (this.game.debug && input.wasPressed('KeyR')) return this.game.go('reveal', {});
    if (this.clock > 0.3 && (input.wasPressed('Enter', 'Space') || inRect(input.click, this.btn))) {
      this.game.go('faction', { demo: this.demo });
    } else if (this.clock > 0.3 && (input.wasPressed('KeyT') || inRect(input.click, this.practiceBtn))) {
      this.game.go('practice', {});
    }
  }

  render(buf) { this.demo.render(buf); }

  drawUI(ctx) {
    ctx.fillStyle = 'rgba(29,26,22,0.25)';
    ctx.fillRect(0, 0, 192, 108);
    bannerText(ctx, 'CIRCVS MAXIMVS', 96, 30, 15);
    bannerText(ctx, 'Three races. One laurel.', 96, 42, 3.6);
    button(ctx, 'BEGIN', this.btn, inRect(input.mouse, this.btn));
    button(ctx, 'PRACTICE', this.practiceBtn, inRect(input.mouse, this.practiceBtn));
    bannerText(ctx, 'Enter to begin  ·  T to practice', 96, 87, 2.6);
  }
}
