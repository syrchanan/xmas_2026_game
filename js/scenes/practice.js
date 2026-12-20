import { createRace, updateRace } from '../game/race.js';
import { PHYS } from '../game/chariot.js';
import { buildBackground, drawFrame } from '../render/track.js';
import { hud, bannerText, text, setFont, wrapLines, COL } from '../render/ui.js';
import { drawHowTo } from '../render/howto.js';
import { input, playerControls } from '../input.js';

// One slow, steady rival to draft behind.
const PRACTICE_CFG = { name: 'PRACTICE', laps: 999, ai: { skill: 0.9, aggression: 0, topSpeedMul: 0.88 } };

// Each step: a prompt and a test that it's done. `s` is per-step scratch state.
const STEPS = [
  {
    say: 'You\'re off when the white cloth below the box drops (whip too early and your horses rear). Steer with ← → (or A D) around the turning posts. Drive half a lap.',
    start: (p, s) => (s.cp = p.cpTotal),
    done: (p, s) => p.cpTotal - s.cp >= 4,
  },
  {
    say: 'Tap ↑ or Space to crack the whip: a short surge of speed for a chunk of stamina. Hold it to keep cracking. Crack it three times.',
    start: (p, s) => (s.cracks = p.cracks),
    done: (p, s) => p.cracks - s.cracks >= 3,
  },
  {
    say: 'Keep cracking until the stamina bar drops below the line. Your horses tire: slower, and they slip in turns.',
    done: (p) => p.stamina < PHYS.tired,
  },
  {
    say: 'Hold ↓ (or S) to rein in. It restores stamina fastest. Recover well above the line.',
    done: (p, s, ctrl, dt) => {
      if (ctrl.brake) s.braked = (s.braked || 0) + dt;
      return s.braked > 0.5 && p.stamina > PHYS.tired + 0.15;
    },
  },
  {
    say: 'Hold a full turn at top speed. Watch for dust and the red SKID bar, then ease off or rein in before it fills.',
    done: (p, s) => {
      s.peak = Math.max(s.peak || 0, p.skid);
      if (p.crashed) s.crashed = true;
      return s.crashed || (s.peak > 0.35 && p.skid < 0.05);
    },
  },
  {
    say: 'Catch the other chariot and tuck in close behind it. DRAFTING shows under your stamina while you recover faster.',
    done: (p, s, ctrl, dt) => {
      if (p.drafting) s.draft = (s.draft || 0) + dt;
      return s.draft > 2.5;
    },
  },
  { say: 'You are ready for the Circus. Esc returns to the title; keep driving as long as you like.' },
];

export class PracticeScene {
  constructor(game) {
    this.game = game;
    this.bg = buildBackground();
    this.clock = 0;
    this.step = 0;
    this.s = {};
    this.praise = 0;
    this.howTo = false;
    this.newRace();
  }

  newRace() {
    const race = createRace(PRACTICE_CFG, this.game.playerFaction);
    const pacer = race.ais[0];
    race.chariots = [race.player, pacer.c];
    race.order = race.chariots.slice();
    race.ais = [pacer];
    this.race = race;
    STEPS[this.step].start?.(race.player, this.s);
  }

  update(dt) {
    if (this.howTo) {
      if (input.wasPressed('Enter', 'Escape', 'KeyH') || input.click) this.howTo = false;
      return;
    }
    if (input.wasPressed('Escape')) return this.game.go('title', {});
    if (input.wasPressed('KeyH')) { this.howTo = true; return; }
    this.clock += dt;
    this.praise = Math.max(0, this.praise - dt);

    const ctrl = playerControls();
    updateRace(this.race, ctrl, dt);
    this.race.events.length = 0;
    const p = this.race.player;

    const step = STEPS[this.step];
    if (step.done && this.race.phase === 'running' && step.done(p, this.s, ctrl, dt)) {
      this.step++;
      this.s = {};
      STEPS[this.step].start?.(p, this.s);
      this.praise = 1.4;
    }
    // The pacer is needed for drafting, so bring it back if it wrecks.
    if (this.race.ais[0].c.out) this.newRace();
  }

  render(buf) {
    drawFrame(buf, this.bg, this.race, { clock: this.clock });
  }

  drawUI(ctx) {
    const race = this.race;
    hud(ctx, race, this.clock, { practice: true });

    if (race.phase === 'countdown') bannerText(ctx, 'TRAINING GROUND', 96, 34, 8);
    if (this.praise > 0) bannerText(ctx, 'BENE!', 96, 34, 8);

    // The current lesson, on a dark band at the bottom of the screen.
    const last = this.step === STEPS.length - 1;
    setFont(ctx, 3.2, { book: true });
    const lines = wrapLines(ctx, STEPS[this.step].say, 150);
    const bh = 7 + lines.length * 4;
    ctx.fillStyle = 'rgba(29,26,22,0.82)';
    ctx.fillRect(16, 104 - bh, 160, bh);
    text(ctx, last ? 'DONE' : `LESSON ${this.step + 1} OF ${STEPS.length - 1}`, 20, 104 - bh + 2.6, 2, COL.ochre, 'left', 700);
    text(ctx, 'H: how to race  ·  Esc: title', 172, 104 - bh + 2.6, 2, COL.ochre, 'right', 400);
    setFont(ctx, 3.2, { book: true });
    ctx.fillStyle = COL.cream;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 96, 104 - bh + 7 + i * 4));

    if (this.howTo) drawHowTo(ctx, 'Enter to return');
  }
}
