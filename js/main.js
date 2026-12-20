import { RACES, DEBUG } from './config.js';
import { Mosaic } from './render/mosaic.js';
import { createBuffer } from './render/raster.js';
import { initInput, input } from './input.js';
import { UI_W } from './game/track-geom.js';
import { TitleScene } from './scenes/title.js';
import { FactionScene } from './scenes/faction.js';
import { RaceScene } from './scenes/race.js';
import { ResultsScene } from './scenes/results.js';
import { RevealScene } from './scenes/reveal.js';
import { PracticeScene } from './scenes/practice.js';
import { InterludeScene } from './scenes/interlude.js';
import { FACTION_IDS } from './game/factions.js';
import { unlockAudio, toggleMute, isMuted, tick as audioTick } from './audio.js';
import { consoleEgg } from './egg.js';
import { inRect } from './render/ui.js';
import { makeCharioteer } from './game/charioteers.js';
import { RIVAL_HORSES } from './game/rivals.js';

const STEP = 1 / 60;
const SCENES = { title: TitleScene, faction: FactionScene, race: RaceScene, results: ResultsScene, reveal: RevealScene, practice: PracticeScene, interlude: InterludeScene };

const params = new URLSearchParams(location.search);
const debug = DEBUG || params.get('debug') === '1';

const canvas = document.getElementById('game');
const mosaic = new Mosaic(canvas);
const buf = createBuffer();

const game = {
  debug,
  races: RACES,
  playerFaction: 'prasina',
  losses: RACES.map(() => 0),
  scene: null,
  seenHowTo: false,
  boons: [],      // interlude choice for each race index
  seenEvents: [],  // interlude events already drawn this run
  me: makeCharioteer(Math.random, RIVAL_HORSES), // the player's charioteer: a new face each game
  noParade: debug && params.has('noparade'),
  newGame() {
    this.losses = RACES.map(() => 0); this.boons = []; this.seenEvents = [];
    this.me = makeCharioteer(Math.random, RIVAL_HORSES);
  },
  rivalFor() { const r = FACTION_IDS.filter((f) => f !== this.playerFaction); return r[Math.floor(Math.random() * r.length)]; },
  go(name, data) { this.scene = new SCENES[name](this, data); },
  shakeAmt: 0,
  shake(amount) { if (!reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, amount); },
};

const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const MUTE_RECT = { x: 184, y: 100, w: 7, h: 7 };

// Browsers only allow audio after a user gesture.
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
});
window.addEventListener('pointerdown', unlockAudio);

window.addEventListener('resize', () => mosaic.resize());
initInput(canvas, () => game.scene?.onBlur?.());

let acc = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  acc += dt;
  last = now;
  let steps = 0;
  while (acc >= STEP && steps < 8) {
    if (inRect(input.click, MUTE_RECT)) { toggleMute(); input.consumeClick(); }
    game.scene.update(STEP);
    input.endStep();
    acc -= STEP;
    steps++;
  }
  if (steps === 8) acc = 0;

  if (game.scene.present) game.scene.present(mosaic, buf);
  else {
    game.scene.render(buf);
    mosaic.present(buf);
  }
  const ctx = mosaic.ctx;
  const u = mosaic.canvas.width / UI_W; // UI units → backing pixels
  ctx.setTransform(u, 0, 0, u, 0, 0);
  game.scene.drawUI(ctx);
  drawMuteIcon(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  audioTick(dt);
  // Screen shake moves the canvas element itself, so the mosaic's tile cache is unaffected.
  if (game.shakeAmt > 0.05) {
    const a = game.shakeAmt;
    canvas.style.transform = `translate(${((Math.random() - 0.5) * a).toFixed(1)}px, ${((Math.random() - 0.5) * a).toFixed(1)}px)`;
    game.shakeAmt *= Math.exp(-dt * 9);
  } else if (game.shakeAmt) { game.shakeAmt = 0; canvas.style.transform = ''; }
  requestAnimationFrame(frame);
}

async function boot() {
  // Wait briefly for every face we draw with, so text isn't first laid out (and wrapped) in a
  // fallback font and then visibly re-flowed when the real one arrives.
  const faces = ['400 16px Cinzel', '700 16px Cinzel', '900 16px Cinzel', '16px "EB Garamond"', 'italic 16px "EB Garamond"'];
  await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  if (debug && params.has('reveal')) game.go('reveal', {});
  else if (debug && params.has('practice')) game.go('practice', {});
  else if (debug && params.has('interlude')) {
    game.go('interlude', { raceIndex: Math.max(1, Math.min(RACES.length - 1, (parseInt(params.get('interlude'), 10) || 2) - 1)), eventId: params.get('event') });
  }
  else if (debug && params.has('race')) {
    game.go('race', { raceIndex: Math.max(0, Math.min(RACES.length - 1, (parseInt(params.get('race'), 10) || 1) - 1)) });
  } else game.go('title', {});
  last = performance.now();
  requestAnimationFrame(frame);
}

// A small speaker in the corner; click it or press M.
function drawMuteIcon(ctx) {
  const { x, y } = MUTE_RECT;
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = 'rgba(29,26,22,0.6)';
  ctx.fillRect(x, y, MUTE_RECT.w, MUTE_RECT.h);
  ctx.fillStyle = '#efe6d2';
  ctx.beginPath();
  ctx.moveTo(x + 1, y + 2.6); ctx.lineTo(x + 2.2, y + 2.6); ctx.lineTo(x + 3.6, y + 1.2);
  ctx.lineTo(x + 3.6, y + 5.8); ctx.lineTo(x + 2.2, y + 4.4); ctx.lineTo(x + 1, y + 4.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = isMuted() ? '#f09a86' : '#efe6d2';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  if (isMuted()) { ctx.moveTo(x + 4.4, y + 2.4); ctx.lineTo(x + 6.2, y + 4.6); ctx.moveTo(x + 6.2, y + 2.4); ctx.lineTo(x + 4.4, y + 4.6); }
  else { ctx.arc(x + 3.8, y + 3.5, 1.3, -0.9, 0.9); ctx.moveTo(x + 5.8, y + 1.6); ctx.arc(x + 3.8, y + 3.5, 2.5, -0.9, 0.9); }
  ctx.stroke();
  ctx.restore();
}

consoleEgg();
boot();
