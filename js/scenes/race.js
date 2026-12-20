import { createRace, updateRace, forceWin } from '../game/race.js';
import { FACTIONS } from '../game/factions.js';
import { buildBackground, drawFrame } from '../render/track.js';

const WAVE_TIME = 3; // seconds for the Mexican wave to go once round the stands
const HUSH_TIME = 0.7; // the crowd's intake of breath when you crash, before the roar
import { hud, bannerText, text, panel, speechBubble, COL } from '../render/ui.js';
import { MARCUS, BOX } from '../config.js';
import { RIVALS } from '../game/rivals.js';
import { PULV } from '../render/track.js';
import { UI_W, W } from '../game/track-geom.js';
import { drawHowTo } from '../render/howto.js';
import { input, playerControls } from '../input.js';
import { roman } from '../util.js';
import { boonChoice, fillRival } from '../game/events.js';
import * as sfx from '../audio.js';
import { throwItems, updateItems } from '../render/items.js';
import { Parade } from './parade.js';
import { cheerName } from '../game/charioteers.js';
import { PHYS, VS } from '../game/chariot.js';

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
    this.boon = game.boons[raceIndex];
    this.race = createRace(this.cfg, game.playerFaction, Date.now(), { boon: this.boon });
    this.boonLabel = this.boon ? fillRival(boonChoice(this.boon).label, this.boon.rival) : '';
    this.bg = buildBackground(this.cfg.site);
    this.hint = this.race.site?.hint ?? '';
    // One rival, picked at random, has a word for you before each race.
    const rivals = this.race.ais.map((a) => RIVALS[a.c.faction]).filter(Boolean);
    this.taunt = rivals.length ? rivals[Math.floor(Math.random() * rivals.length)] : null;
    this.clock = 0;
    this.paused = false;
    this.message = null;
    this.cheer = 0;
    this.hushT = 0;
    this.waveT = -1;
    this.fans = Object.fromEntries(Object.keys(FACTIONS).map((f) => [f, { cheer: 0, slump: 0 }]));
    this.shouts = [];
    // Whoever is in the box of honour comments on the race: Marcus in Rome, governors elsewhere.
    this.site = this.cfg.site ?? 'roma';
    this.speaker = this.site === 'roma' ? { ...MARCUS, ...BOX.roma } : BOX[this.site];
    this.bubble = null;
    this.bubbleCooldown = 0;
    // Shown once before the first race of a new game; also available from the pause menu.
    this.howTo = raceIndex === 0 && !game.seenHowTo;
    this.cracks = new Map(this.race.chariots.map((c) => [c, 0]));
    this.lastPlace = 0;
    this.jeerT = 0; // boos follow the gasp when you crash
    // The parade before the start; shorter when you're back for another go at a race you lost.
    this.parade = game.noParade ? null : new Parade(this, { quick: game.losses[raceIndex] > 0 });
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
    if (this.game.debug && input.wasPressed('KeyV')) this.waveT = 0; // check the crowd wave
    if (this.game.debug && input.wasPressed('KeyT')) { this.shower(10); throwItems(this.race, ['palm', 'cabbage'], 2, this.race.player.x, this.race.player.y, 10); }

    if (this.parade) {
      if (this.parade.update(dt)) this.parade = null;
      sfx.crowd(0.15 + this.cheer * 0.35);
      this.cheer = Math.max(0, this.cheer - dt * 0.6);
      this.updateCrowd(dt);
      return;
    }

    updateRace(this.race, playerControls(), dt);
    for (const e of this.race.events) this.onEvent(e);
    this.sounds();
    this.race.events.length = 0;
    updateItems(this.race, dt);
    if (this.message) { this.message.t -= dt; if (this.message.t <= 0) this.message = null; }
    this.cheer = Math.max(0, this.cheer - dt * 0.6);
    this.updateCrowd(dt);
    if (this.bubble && (this.bubble.t -= dt) <= 0) this.bubble = null;
    this.bubbleCooldown -= dt;

    if (this.race.phase === 'done') this.game.go('results', { race: this.race, raceIndex: this.raceIndex, bg: this.bg });
  }

  distToPlayer(c) { const p = this.race.player; return Math.hypot(c.x - p.x, c.y - p.y); }

  // Continuous sounds, asked for every frame: the crowd's murmur, your team's hooves, and
  // a crack for every whip stroke (rivals' quieter with distance).
  sounds() {
    const race = this.race, p = race.player;
    sfx.crowd(0.12 + this.cheer * 0.3);
    if (race.phase !== 'countdown' && !p.crashed) sfx.hooves(Math.min(1, p.speed / (PHYS.baseTop * PHYS.whipMul)));
    for (const c of race.chariots) {
      if (c.cracks !== this.cracks.get(c)) {
        this.cracks.set(c, c.cracks);
        sfx.crack(c.isPlayer ? 1 : 0.4 * (1 - Math.min(1, this.distToPlayer(c) / 80)));
      }
    }
    if (this.jeerT > 0 && (this.jeerT -= 1 / 60) <= 0) sfx.jeer(0.8);
    // Losing a place (other than by crashing) draws a few boos.
    if (race.phase === 'running' && this.lastPlace && p.place > this.lastPlace && !p.crashed && !p.finished) sfx.jeer(0.35);
    this.lastPlace = p.place;
  }

  onEvent(e) {
    const say = (s, sub, t = 1.4) => (this.message = { s, sub, t });
    const mine = e.who?.isPlayer;
    if (e.type === 'go') {
      if (this.site === 'roma') {
        const colour = FACTIONS[this.game.playerFaction].label;
        const greenBlue = ['prasina', 'veneta'].includes(this.game.playerFaction);
        this.speak(`${MARCUS.start} ${(greenBlue ? MARCUS.startGreenBlue : MARCUS.startOther).replace('{colour}', colour)}`, 3);
      } else this.speak(this.speaker.start, 3);
    } else if (e.type === 'bump') {
      const p = this.race.player;
      if ((e.a === p || e.b === p) && e.speed > 3 * VS) { sfx.bump(Math.min(1, e.speed / (10 * VS))); this.game.shake(e.speed / VS * 0.4); }
    } else if (e.type === 'crash') {
      say('NAVFRAGIVM!', mine ? 'You crashed' : FACTIONS[e.who.faction].name);
      const near = 1 - Math.min(1, this.distToPlayer(e.who) / 60);
      sfx.crash(mine ? 1 : 0.3 + 0.5 * near);
      if (mine) this.jeerT = HUSH_TIME;
      this.game.shake(mine ? 9 : 3 * near);
      if (!mine) sfx.roar(0.7);
      this.fans[e.who.faction].slump = 2;
      if (mine) {
        this.hushT = HUSH_TIME;
        this.shout('VAE!');
        this.speak(this.speaker.crash, 3);
        // Somebody always brings a cabbage.
        if (Math.random() < 0.6) throwItems(this.race, ['cabbage'], 1 + (Math.random() < 0.4), e.who.x, e.who.y, 6);
      } else {
        this.cheer = 1;
        this.speak(this.speaker.rivalCrash, 1);
      }
    } else if (e.type === 'falseStart') {
      sfx.jeer(0.5);
      this.game.shake(2);
    } else if (e.type === 'flyingStart') {
      this.shout('VOLANS!');
      this.cheer = Math.max(this.cheer, 0.6);
      sfx.roar(0.6);
    } else if (e.type === 'spared') {
      say('THE GODS SPARE YOU', 'The haruspex was right', 2);
    } else if (e.type === 'finalLap') {
      say('VLTIMVS CVRSVS', 'Final lap', 1.8);
      this.cheer = 0.6;
      this.waveT = 0;
      this.shout('IO!');
      sfx.roar(0.8);
      this.speak(this.speaker.finalLap, 3);
      if (this.race.player.place === 1) { this.shower(5); this.shout(this.horseCry()); }
    } else if (e.type === 'overtake') {
      this.fans[e.who.faction].cheer = 1.5;
      if (mine) {
        this.cheer = Math.max(this.cheer, 0.4);
        this.shout(Math.random() < 0.5 ? 'EVGE!' : this.horseCry());
        sfx.roar(0.5);
        const lines = this.speaker.overtake;
        this.speak(lines[Math.floor(Math.random() * lines.length)], 2);
      }
    } else if (e.type === 'lead') {
      this.fans[e.who.faction].cheer = 1.5;
      if (mine) { this.shout('NIKA!'); this.shower(4); }
    } else if (e.type === 'finish' && this.race.finishOrder.length === 1) {
      say(mine ? 'VICTORIA!' : 'FINIS', mine ? '' : `${FACTIONS[e.who.faction].name} wins`, 3);
      this.cheer = 1;
      this.fans[e.who.faction].cheer = 4;
      if (mine) {
        this.waveT = 0; this.shout(`${FACTIONS[e.who.faction].name}!`); sfx.fanfare(); sfx.roar(1);
        this.shower(16);
        throwItems(this.race, ['palm'], 1, e.who.x, e.who.y, 4);
      }
      else sfx.jeer(0.6);
    }
  }

  // The crowd calls your horses by name.
  horseCry() {
    const h = this.game.me.horses;
    return `IO ${cheerName(h[Math.floor(Math.random() * h.length)])}!`;
  }

  // Flowers and coins for the player, landing around (and a little ahead of) the chariot.
  shower(n) {
    const p = this.race.player;
    throwItems(this.race, ['rose', 'pink', 'lily', 'coin'], n, p.x + Math.cos(p.heading) * 8, p.y + Math.sin(p.heading) * 8, 12);
  }

  updateCrowd(dt) {
    if (this.hushT > 0 && (this.hushT -= dt) <= 0) this.cheer = 1; // the gasp, then the roar
    if (this.waveT >= 0 && (this.waveT += dt) > WAVE_TIME) this.waveT = -1;
    for (const f in this.fans) {
      const m = this.fans[f];
      m.cheer = Math.max(0, m.cheer - dt);
      m.slump = Math.max(0, m.slump - dt);
    }
    for (const s of this.shouts) s.t += dt;
    this.shouts = this.shouts.filter((s) => s.t < 1.4);
  }

  // A Latin shout floating up from the stands (top or bottom, clear of the HUD).
  shout(s) {
    if (this.shouts.some((o) => o.t < 0.5)) return;
    const top = Math.random() < 0.4;
    const x = top ? (Math.random() < 0.5 ? 55 + Math.random() * 22 : 115 + Math.random() * 35) : 25 + Math.random() * 142;
    this.shouts.push({ s, x, y: top ? 8 : 101, t: 0 });
  }

  // The box's speaker. Higher priority lines can interrupt and skip the cool-down.
  speak(line, prio) {
    const h = this.game.me.horses;
    line = line.replaceAll('{horse}', h[Math.floor(Math.random() * h.length)]);
    // Equal priority may replace a line once it has been up long enough to read the start of.
    if (this.bubble && (this.bubble.prio > prio || (this.bubble.prio === prio && this.bubble.t > 3))) return;
    if (this.bubbleCooldown > 0 && prio < 3) return;
    this.bubble = { line, prio, t: 4.5 };
    this.bubbleCooldown = 10;
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, {
      clock: this.clock, cheer: this.cheer, debug: this.game.debug, box: this.site,
      crowd: { hush: this.hushT > 0 ? 1 : 0, wave: this.waveT >= 0 ? this.waveT / WAVE_TIME : -1, fans: this.fans },
    });
    if (this.parade) this.parade.render(buf);
  }

  drawUI(ctx) {
    const race = this.race;
    if (this.parade) {
      if (!this.howTo) this.parade.drawUI(ctx);
      if (this.paused) this.drawPause(ctx);
      if (this.howTo) drawHowTo(ctx, this.paused ? 'Enter to return' : 'Enter to continue');
      return;
    }
    hud(ctx, race, this.clock);

    for (const s of this.shouts) {
      ctx.globalAlpha = Math.min(1, (1.4 - s.t) * 2);
      bannerText(ctx, s.s, s.x, s.y - s.t * 4, 3.6, COL.cream);
      ctx.globalAlpha = 1;
    }
    if (this.bubble) {
      const tailX = (PULV.x + PULV.w) * (UI_W / W) + 1;
      speechBubble(ctx, this.bubble.line, { x: tailX + 3, y: 3, w: 154 - tailX, size: 2.8, tailX, alpha: Math.min(1, this.bubble.t * 2), label: this.speaker.title });
    }

    if (race.phase === 'countdown') {
      panel(ctx, 56, 23, 80, 26 + (this.hint ? 3.6 : 0) + (this.boonLabel ? 5 : 0));
      text(ctx, `RACE ${roman(this.raceIndex + 1)} OF ${roman(this.game.races.length)}`, 96, 28.5, 2.2, COL.terra);
      text(ctx, this.cfg.name, 96, 33.5, 5.5, COL.black);
      text(ctx, `${roman(race.laps)} LAPS`, 96, 39, 2.6, COL.terra);
      if (this.cfg.flavor) text(ctx, this.cfg.flavor, 96, 42.8, 2.3, COL.black, 'center', 400);
      if (this.hint) text(ctx, this.hint, 96, 46.4, 2.3, COL.olive, 'center', 700);
      if (this.boonLabel) text(ctx, `Your choice: ${this.boonLabel}`, 96, this.hint ? 51.6 : 48, 2.3, COL.terra, 'center', 700);
      bannerText(ctx, 'Whip as the mappa falls', 96, 72, 4.4);
      if (race.falseStart) bannerText(ctx, 'VITIVM!', 96, 80, 6);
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

    if (this.paused) this.drawPause(ctx);
    if (this.howTo) drawHowTo(ctx, this.paused ? 'Enter to return' : 'Enter to continue');
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(29,26,22,0.55)';
    ctx.fillRect(0, 0, 192, 108);
    panel(ctx, 66, 38, 60, 28);
    text(ctx, 'PAVSA', 96, 47, 7);
    text(ctx, 'P to resume', 96, 55, 2.8, COL.terra);
    text(ctx, 'H: how to race', 96, 59.5, 2.8, COL.terra);
    if (this.boonLabel) bannerText(ctx, `Your choice: ${this.boonLabel}`, 96, 70, 3);
  }
}
