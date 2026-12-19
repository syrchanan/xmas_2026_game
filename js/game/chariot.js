import { clamp } from '../util.js';
import { SCALE } from './track-geom.js';

// Speeds are in tiles/s, so they scale with the track. SPEED_MUL makes racing faster
// relative to the track without changing how turning feels.
const SPEED_MUL = 1.2;
export const VS = SCALE * SPEED_MUL;

export const PHYS = {
  baseTop: 18 * VS,     // tiles/s
  whipMul: 1.3,
  accel: 8 * VS,
  whipAccel: 12 * VS,
  brakeDecel: 20 * VS,
  drag: 4 * VS,
  steerMax: 2.6,        // rad/s at full lock, at low speed
  steerHighSpeed: 0.8,  // fraction of steerMax left at whip speed (less agile when fast)
  steerRate: 6,         // how fast steering input ramps (1/s); makes key taps gentle
  aSafe: 28 * SCALE * SPEED_MUL ** 2, // lateral accel (v·ω) above which the skid meter builds
  // Holding full lock through a whole turn at top speed should end in a crash (≈1.7s).
  skidGain: 2.7,
  skidDecay: 0.8,
  scrub: 0.15,          // speed lost per unit of excess lateral accel
  // Each crack buys a short surge for a chunk of stamina; holding the key re-cracks as each surge ends.
  crackCost: 0.2,
  surge: 0.9,           // seconds of whip speed per crack
  crackCooldown: 0.35,
  recover: 0.05,        // stamina/s while cruising
  recoverBrake: 0.16,   // reining in restores stamina fastest
  recoverDraft: 0.1,    // extra while tucked in behind a rival
  draftSpeed: 1.02,
  tired: 0.3,           // below this stamina the horses fade: slower, and less grip
  tiredSpeed: 0.8,      // top-speed factor at empty
  tiredGrip: 0.85,      // grip factor at empty
  pushDecay: 5,
};

export const CR = 2.1;     // radius of each collision circle
export const C_OFF = 2.2;  // circles sit fore (horses) and aft (car) of the centre

export function createChariot(o) {
  return {
    faction: o.faction,
    color: o.color,
    isPlayer: !!o.isPlayer,
    x: o.x, y: o.y, heading: o.heading || 0,
    speed: 0, stamina: 1,
    steer: 0, omega: 0, lat: 0, skid: 0,
    surge: 0, crackCooldown: 0, cracks: 0, drafting: false,
    pushX: 0, pushY: 0,
    crashed: false, crashTimer: 0, crashVX: 0, crashVY: 0, spin: 0, crashTime: 0,
    out: false, ghost: 0,
    topSpeedMul: o.topSpeedMul ?? 1, grip: o.grip ?? 1, sturdiness: o.sturdiness ?? 1, boost: 1,
    recoverMul: 1, crackCostMul: 1, blessed: false, // set by interlude choices
    accelMul: 1, heft: 1, // set by faction traits
    surf: { speed: 1, grip: 1 }, // the ground under it (venue quirks)
    lapsCompleted: 0, cpIndex: 0, cpTotal: 0, started: false,
    finished: false, finishTime: 0, progress: 0,
  };
}

export function circles(c) {
  const hx = Math.cos(c.heading) * C_OFF, hy = Math.sin(c.heading) * C_OFF;
  return [[c.x + hx, c.y + hy], [c.x - hx, c.y - hy]];
}

// 0 when fresh, rising to 1 as stamina runs from the tired line down to empty.
export const tiredness = (c) => Math.max(0, 1 - c.stamina / PHYS.tired);
export const isTired = (c) => c.stamina < PHYS.tired;
export const isWhipping = (c) => c.surge > 0;

export function topSpeed(c) {
  const fade = 1 - (1 - PHYS.tiredSpeed) * tiredness(c);
  return PHYS.baseTop * c.topSpeedMul * c.boost * fade * (c.drafting ? PHYS.draftSpeed : 1) * c.surf.speed;
}

export function gripOf(c) {
  return c.grip * c.surf.grip * (1 - (1 - PHYS.tiredGrip) * tiredness(c));
}

// Steering authority falls off above half speed, so the chariot is less agile when fast.
export function maxTurnRate(c) {
  const P = PHYS;
  const lowSpeed = Math.min(1, 0.35 + c.speed / (8 * VS)); // can still turn when nearly stopped
  const f = clamp((c.speed - P.baseTop * 0.5) / (P.baseTop * P.whipMul - P.baseTop * 0.5), 0, 1);
  return P.steerMax * lowSpeed * (1 - (1 - P.steerHighSpeed) * f);
}

// ctrl: { steer: -1..1, crack: bool (pressed this step), whipHeld: bool, brake: bool }
export function updateChariot(c, ctrl, dt) {
  const P = PHYS;
  if (c.crackCooldown > 0) c.crackCooldown -= dt;
  const wantCrack = ctrl.crack || (ctrl.whipHeld && c.surge < 0.1);
  const cost = P.crackCost * c.crackCostMul;
  if (wantCrack && !ctrl.brake && c.crackCooldown <= 0 && c.stamina >= cost * 0.5) {
    c.stamina = Math.max(0, c.stamina - cost);
    c.surge = P.surge;
    c.crackCooldown = P.crackCooldown;
    c.cracks++;
  }
  if (ctrl.brake) c.surge = 0;
  const whip = c.surge > 0;
  if (whip) c.surge -= dt;

  const top = topSpeed(c);
  const target = ctrl.brake ? 0 : top * (whip ? P.whipMul : 1);
  if (c.speed < target) c.speed = Math.min(target, c.speed + (whip ? P.whipAccel : P.accel) * c.accelMul * dt);
  else c.speed = Math.max(target, c.speed - (ctrl.brake ? P.brakeDecel : P.drag) * dt);

  if (!whip) c.stamina += ((ctrl.brake ? P.recoverBrake : P.recover) + (c.drafting ? P.recoverDraft : 0)) * c.recoverMul * dt;
  c.stamina = clamp(c.stamina, 0, 1);

  const rate = (ctrl.steerRate ?? P.steerRate) * dt;
  c.steer += clamp(ctrl.steer - c.steer, -rate, rate);

  const omegaDes = c.steer * maxTurnRate(c);
  const latDes = Math.abs(c.speed * omegaDes);
  const aSafe = P.aSafe * gripOf(c);
  let omega = omegaDes;
  if (latDes > aSafe) {
    c.skid += (latDes / aSafe - 1) * P.skidGain * dt;
    c.speed = Math.max(0, c.speed - (latDes - aSafe) * P.scrub * dt);
    // Understeer: overcooked corners push you wide instead of turning tighter.
    omega = omegaDes * (0.55 + (0.45 * aSafe) / latDes);
  } else {
    c.skid = Math.max(0, c.skid - P.skidDecay * dt);
  }
  c.omega = omega;
  c.lat = latDes;
  c.heading += omega * dt;

  const k = Math.exp(-P.pushDecay * dt);
  c.pushX *= k;
  c.pushY *= k;
  c.x += (Math.cos(c.heading) * c.speed + c.pushX) * dt;
  c.y += (Math.sin(c.heading) * c.speed + c.pushY) * dt;
  if (c.ghost > 0) c.ghost -= dt;
}

export function crashChariot(c, time, rng) {
  c.crashed = true;
  c.crashTimer = c.isPlayer ? 2 : 1.6;
  c.crashVX = Math.cos(c.heading) * c.speed * 0.6 + c.pushX;
  c.crashVY = Math.sin(c.heading) * c.speed * 0.6 + c.pushY;
  c.spin = (rng() < 0.5 ? -1 : 1) * (6 + (c.speed / VS) * 0.3);
  c.speed = 0;
  c.skid = 0;
  c.steer = 0;
  c.surge = 0;
  c.crashTime = time;
}

export function updateCrashed(c, dt) {
  c.x += c.crashVX * dt;
  c.y += c.crashVY * dt;
  const k = Math.exp(-3 * dt);
  c.crashVX *= k;
  c.crashVY *= k;
  c.heading += c.spin * dt;
  c.spin *= Math.exp(-1.5 * dt);
  c.crashTimer -= dt;
}
