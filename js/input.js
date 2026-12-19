import { UI_W, UI_H } from './game/track-geom.js';

const GAME_KEYS = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyP', 'Escape', 'Enter',
]);

const down = new Set();
const pressed = new Set();
let click = null;
let mouse = null;
let canvas = null;

function toUnits(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * UI_W, y: ((e.clientY - r.top) / r.height) * UI_H };
}

export function initInput(cv, onBlur) {
  canvas = cv;
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => { down.clear(); onBlur?.(); });
  canvas.addEventListener('mousemove', (e) => (mouse = toUnits(e)));
  canvas.addEventListener('mouseleave', () => (mouse = null));
  canvas.addEventListener('click', (e) => (click = toUnits(e)));
}

export const input = {
  isDown: (...codes) => codes.some((c) => down.has(c)),
  wasPressed: (...codes) => codes.some((c) => pressed.has(c)),
  get click() { return click; },
  get mouse() { return mouse; },
  // Edge-triggered state lives until a fixed update step has had a chance to see it.
  endStep() { pressed.clear(); click = null; },
  consumeClick() { click = null; }, // e.g. a click on the mute icon shouldn't also reach the scene
};

export function playerControls() {
  return {
    steer: (input.isDown('ArrowRight', 'KeyD') ? 1 : 0) - (input.isDown('ArrowLeft', 'KeyA') ? 1 : 0),
    // Tap for single cracks, or hold to keep cracking as each surge ends.
    crack: input.wasPressed('ArrowUp', 'KeyW', 'Space'),
    whipHeld: input.isDown('ArrowUp', 'KeyW', 'Space'),
    brake: input.isDown('ArrowDown', 'KeyS'),
  };
}
