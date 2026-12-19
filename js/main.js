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

const STEP = 1 / 60;
const SCENES = { title: TitleScene, faction: FactionScene, race: RaceScene, results: ResultsScene, reveal: RevealScene, practice: PracticeScene };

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
  newGame() { this.losses = RACES.map(() => 0); },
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

  if (game.scene.present) game.scene.present(mosaic, buf);
  else {
    game.scene.render(buf);
    mosaic.present(buf);
  }
  const ctx = mosaic.ctx;
  const u = mosaic.canvas.width / UI_W; // UI units → backing pixels
  ctx.setTransform(u, 0, 0, u, 0, 0);
  game.scene.drawUI(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  requestAnimationFrame(frame);
}

async function boot() {
  // Wait briefly for Cinzel so the first frames aren't drawn in a fallback font.
  await Promise.race([Promise.all([document.fonts.load('700 16px Cinzel'), document.fonts.load('italic 16px "EB Garamond"')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  if (debug && params.has('reveal')) game.go('reveal', {});
  else if (debug && params.has('practice')) game.go('practice', {});
  else if (debug && params.has('race')) {
    game.go('race', { raceIndex: Math.max(0, Math.min(RACES.length - 1, (parseInt(params.get('race'), 10) || 1) - 1)) });
  } else game.go('title', {});
  last = performance.now();
  requestAnimationFrame(frame);
}

boot();
