import { createRace, updateRace, forceWin, COUNTDOWN } from '../game/race.js';
import { FACTIONS } from '../game/factions.js';
import { buildBackground, drawFrame } from '../render/track.js';
import { hud, bannerText, text, panel, COL } from '../render/ui.js';
import { drawHowTo } from '../render/howto.js';
import { input, playerControls } from '../input.js';
import { roman } from '../util.js';

// After 3 losses on a race, quietly ease its rivals a little more with each further loss.
export function easedConfig(cfg, losses) {
  const n = Math.min(4, Math.max(0, losses - 2));
  if (!n) return cfg;
  const ai = cfg.ai;
  return {
    ...cfg,
    ai: {
      skill: Math.max(0.2, ai.skill - 0.08 * n),
      aggression: ai.aggression * (1 - 0.2 * n),
      topSpeedMul: ai.topSpeedMul * (1 - 0.025 * n),
    },
  };
}

export class RaceScene {
  constructor(game, { raceIndex }) {
    this.game = game;
    this.raceIndex = raceIndex;
    this.cfg = easedConfig(game.races[raceIndex], game.losses[raceIndex]);
    this.race = createRace(this.cfg, game.playerFaction);
    this.bg = buildBackground();
    this.clock = 0;
    this.paused = false;
    this.message = null;
    this.cheer = 0;
    // Shown once before the first race of a new game; also available from the pause menu.
    this.howTo = raceIndex === 0 && !game.seenHowTo;
  }

  onBlur() { if (this.race.phase !== 'done') this.paused = true; }

  update(dt) {
    if (this.howTo) {
      if (input.wasPressed('Enter', 'Escape', 'KeyH') || input.click) {
        this.howTo = false;
        this.game.seenHowTo = true;
      }
      return;
    }
    if (input.wasPressed('Escape', 'KeyP')) this.paused = !this.paused;
    if (this.paused) {
      if (input.wasPressed('KeyH')) this.howTo = true;
      return;
    }
    this.clock += dt;
    if (this.game.debug && input.wasPressed('KeyF')) forceWin(this.race);
    if (this.game.debug && input.wasPressed('KeyR')) return this.game.go('reveal', {});

    updateRace(this.race, playerControls(), dt);
    for (const e of this.race.events) this.onEvent(e);
    this.race.events.length = 0;
    if (this.message) { this.message.t -= dt; if (this.message.t <= 0) this.message = null; }
    this.cheer = Math.max(0, this.cheer - dt * 0.6);

    if (this.race.phase === 'done') this.game.go('results', { race: this.race, raceIndex: this.raceIndex, bg: this.bg });
  }

  onEvent(e) {
    const say = (s, sub, t = 1.4) => (this.message = { s, sub, t });
    if (e.type === 'crash') {
      say('NAVFRAGIVM!', e.who.isPlayer ? 'You crashed' : FACTIONS[e.who.faction].name);
      this.cheer = 1;
    } else if (e.type === 'finalLap') {
      say('VLTIMVS CVRSVS', 'Final lap', 1.8);
      this.cheer = 0.6;
    } else if (e.type === 'overtake') {
      this.cheer = Math.max(this.cheer, 0.4);
    } else if (e.type === 'finish' && this.race.finishOrder.length === 1) {
      say(e.who.isPlayer ? 'VICTORIA!' : 'FINIS', e.who.isPlayer ? '' : `${FACTIONS[e.who.faction].name} wins`, 3);
      this.cheer = 1;
    }
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, { clock: this.clock, cheer: this.cheer, debug: this.game.debug });
  }

  drawUI(ctx) {
    const race = this.race;
    hud(ctx, race, this.clock);

    if (race.phase === 'countdown') {
      const n = Math.ceil(race.countdown);
      panel(ctx, 56, 23, 80, 26);
      text(ctx, `RACE ${roman(this.raceIndex + 1)} OF ${roman(this.game.races.length)}`, 96, 28.5, 2.2, COL.terra);
      text(ctx, this.cfg.name, 96, 33.5, 5.5, COL.black);
      text(ctx, `${roman(race.laps)} LAPS`, 96, 39, 2.6, COL.terra);
      if (this.cfg.flavor) text(ctx, this.cfg.flavor, 96, 42.8, 2.3, COL.black, 'center', 400);
      if (n <= COUNTDOWN) bannerText(ctx, roman(n), 96, 72, 14);
      ctx.fillStyle = 'rgba(29,26,22,0.8)';
      ctx.fillRect(40, 98, 112, 6);
      text(ctx, '←/→ steer  ·  ↑ or space: whip  ·  ↓ rein in  ·  P pause', 96, 101.2, 2.4, COL.cream, 'center', 400);
    } else if (race.time < 0.8) {
      bannerText(ctx, 'AVE!', 96, 72, 12 + race.time * 6);
    }

    if (this.message) {
      bannerText(ctx, this.message.s, 96, 34, 8);
      if (this.message.sub) bannerText(ctx, this.message.sub, 96, 41, 3);
    }

    if (this.paused) {
      ctx.fillStyle = 'rgba(29,26,22,0.55)';
      ctx.fillRect(0, 0, 192, 108);
      panel(ctx, 66, 38, 60, 28);
      text(ctx, 'PAVSA', 96, 47, 7);
      text(ctx, 'P to resume', 96, 55, 2.8, COL.terra);
      text(ctx, 'H: how to race', 96, 59.5, 2.8, COL.terra);
    }
    if (this.howTo) drawHowTo(ctx, this.paused ? 'Enter to return' : 'Enter to take your place');
  }
}
