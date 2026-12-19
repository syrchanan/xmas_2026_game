import { clamp } from '../util.js';
import { SCALE } from './track-geom.js';

// Speeds are in tiles/s, so they scale with the track. SPEED_MUL makes racing faster
// relative to the track without changing how turning feels.
const SPEED_MUL = 1.2;
export const VS = SCALE * SPEED_MUL;

export const PHYS = {
  baseTop: 18 * VS,     // tiles/s
  whipMul: 1.3,
  exhaustMul: 0.8,
  accel: 8 * VS,
  whipAccel: 12 * VS,
  brakeDecel: 20 * VS,
  drag: 4 * VS,
  steerMax: 2.6,        // rad/s at full lock
  steerRate: 6,         // how fast steering input ramps (1/s); makes key taps gentle
  aSafe: 28 * SCALE * SPEED_MUL ** 2, // lateral accel (v·ω) above which the skid meter builds
  skidGain: 1.4,
  skidDecay: 0.8,
  scrub: 0.3,           // speed lost per unit of excess lateral accel
  drain: 0.25,          // stamina/s while whipping
  recover: 0.05,
  recoverBrake: 0.16,
  exhaustRecoverAt: 0.25,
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
    speed: 0, stamina: 1, exhausted: false,
    steer: 0, omega: 0, lat: 0, skid: 0, whipping: false,
    pushX: 0, pushY: 0,
    crashed: false, crashTimer: 0, crashVX: 0, crashVY: 0, spin: 0, crashTime: 0,
    out: false, ghost: 0,
    topSpeedMul: o.topSpeedMul ?? 1, grip: o.grip ?? 1, sturdiness: o.sturdiness ?? 1, boost: 1,
    lapsCompleted: 0, cpIndex: 0, cpTotal: 0, started: false,
    finished: false, finishTime: 0, progress: 0,
  };
}

export function circles(c) {
  const hx = Math.cos(c.heading) * C_OFF, hy = Math.sin(c.heading) * C_OFF;
  return [[c.x + hx, c.y + hy], [c.x - hx, c.y - hy]];
}

export function topSpeed(c) {
  return PHYS.baseTop * c.topSpeedMul * c.boost * (c.exhausted ? PHYS.exhaustMul : 1);
}

// ctrl: { steer: -1..1, whip: bool, brake: bool }
export function updateChariot(c, ctrl, dt) {
  const P = PHYS;
  const whip = ctrl.whip && !c.exhausted && c.stamina > 0 && !ctrl.brake;
  c.whipping = whip;
  const top = topSpeed(c);
  const target = ctrl.brake ? 0 : top * (whip ? P.whipMul : 1);
  if (c.speed < target) c.speed = Math.min(target, c.speed + (whip ? P.whipAccel : P.accel) * dt);
  else c.speed = Math.max(target, c.speed - (ctrl.brake ? P.brakeDecel : P.drag) * dt);

  if (whip) c.stamina -= P.drain * dt;
  else c.stamina += (ctrl.brake ? P.recoverBrake : P.recover) * dt;
  c.stamina = clamp(c.stamina, 0, 1);
  if (c.stamina <= 0) c.exhausted = true;
  if (c.exhausted && c.stamina >= P.exhaustRecoverAt) c.exhausted = false;

  const rate = (ctrl.steerRate ?? P.steerRate) * dt;
  c.steer += clamp(ctrl.steer - c.steer, -rate, rate);

  // Some turning even when nearly stopped so a chariot can't get stuck nose-first on a wall.
  const lowSpeed = Math.min(1, 0.35 + c.speed / (8 * VS));
  const omegaDes = c.steer * P.steerMax * lowSpeed;
  const latDes = Math.abs(c.speed * omegaDes);
  const aSafe = P.aSafe * c.grip;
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
