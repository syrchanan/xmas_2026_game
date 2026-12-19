import { RACES, DEBUG } from './config.js';
import { Mosaic } from './render/mosaic.js';
import { createBuffer } from './render/raster.js';
import { initInput, input } from './input.js';
import { UI_W } from './game/track-geom.js';
import { RaceScene } from './scenes/race.js';
import { ResultsScene } from './scenes/results.js';

const STEP = 1 / 60;
const SCENES = { race: RaceScene, results: ResultsScene };

const params = new URLSearchParams(location.search);
const debug = DEBUG || params.get('debug') === '1';

const canvas = document.getElementById('game');
const mosaic = new Mosaic(canvas);
const buf = createBuffer();

const game = {
  debug,
  races: RACES,
  playerFaction: 'prasina', // faction select arrives in M2
  scene: null,
  go(name, data) { this.scene = new SCENES[name](this, data); },
};

window.addEventListener('resize', () => mosaic.resize());
initInput(canvas, () => game.scene?.onBlur?.());

let acc = 0;
let last = performance.now();

function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  let steps = 0;
  while (acc >= STEP && steps < 8) {
    game.scene.update(STEP);
    input.endStep();
    acc -= STEP;
    steps++;
  }
  if (steps === 8) acc = 0;

  game.scene.render(buf);
  mosaic.present(buf);
  const ctx = mosaic.ctx;
  const u = mosaic.canvas.width / UI_W; // UI units → backing pixels
  ctx.setTransform(u, 0, 0, u, 0, 0);
  game.scene.drawUI(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  requestAnimationFrame(frame);
}

async function boot() {
  // Wait briefly for Cinzel so the first frames aren't drawn in a fallback font.
  await Promise.race([document.fonts.load('700 16px Cinzel'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const start = debug && params.has('race') ? Math.max(0, Math.min(RACES.length - 1, (parseInt(params.get('race'), 10) || 1) - 1)) : 0;
  game.go('race', { raceIndex: start });
  last = performance.now();
  requestAnimationFrame(frame);
}

boot();
