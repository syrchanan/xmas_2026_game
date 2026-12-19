import { clamp, angleDiff } from '../util.js';
import { project, pointAt, isArc, segLen, wrapT, trackGap, R_IN, R_OUT, LS, SCALE } from './track-geom.js';
import { PHYS, topSpeed, gripOf, maxTurnRate, VS } from './chariot.js';

const LANE_MIN = R_IN + 4;
const LANE_MAX = R_OUT - 3.5;
const AI_BRAKE = 14 * VS; // decel the AI plans with (below brakeDecel, so it has headroom)
const MISTAKE_RATE = 0.4;  // chance per corner of a mistake, scaled by (1 - skill)^2
const SIDE_GAP = 6.5;      // lateral room (tiles) an AI leaves a chariot it is alongside
const LANE_STEP = 4 * SCALE; // spacing between the AIs' preferred lanes

export function createAI(c, params, laneBase, rng) {
  const ai = {
    c, rng,
    skill: params.skill,
    aggression: params.aggression,
    laneBase,
    lane: project(c.x, c.y).d,
    startLane: project(c.x, c.y).d,
    // Off the gates everyone drag-races in their own lane for a moment before taking a line.
    holdUntil: 1.5 + rng() * 1.5,
    // A slow drift around the racing line, larger for weaker drivers, so lines aren't fixed rails.
    wanderAmp: (0.8 + (1 - params.skill) * 2.5) * SCALE,
    wanderFreq: 0.08 + rng() * 0.12,
    wanderPhase: rng() * Math.PI * 2,
    laneJitter: 0,
    react: 0.1 + (1 - params.skill) * 0.4 * rng(),
    straight: -1,
    mistake: 1,
    clip: false,
    bumpTimer: 0,
    bumpCooldown: 2,
    ignored: new Set(),
    cooldown: false,
    mistakeMul: 1, // set by interlude choices
    startDelay: 0, // held at the gate (bribed starter)
  };
  return ai;
}

// Preferred lane. The inside is the shortest way round, so lanes fill from the inside: an AI moves
// in when the ones assigned inside it have crashed or dropped out, and takes the inside line
// outright whenever nobody is near it there.
function baseLane(ai, race, pr) {
  if (ai.tight === undefined) return ai.laneBase; // the player's autopilot and test bots keep a fixed lane
  const inside = race.ais.filter((o) => o !== ai && o.slot < ai.slot && !o.c.out && !o.c.crashed && !o.c.finished).length;
  const lane = ai.tight + inside * LANE_STEP;
  if (lane === ai.tight) return lane;
  const clear = race.chariots.every((o) => {
    if (o === ai.c || o.out) return true;
    const op = project(o.x, o.y), gap = trackGap(pr, op);
    return gap < -8 || gap > 30 || op.d > lane - 2;
  });
  return clear ? ai.tight : lane;
}

// The racing line for a lane is a stadium at constant d: pure pursuit on it is exact on the arcs.
export function aiControl(ai, race, dt) {
  const c = ai.c;
  if (race.time < ai.startDelay) return { steer: 0, crack: false, brake: true };
  if (race.time < ai.react) return { steer: 0, crack: false, brake: false };
  const pr = project(c.x, c.y);
  const tw = wrapT(pr.t);

  // New straight → decide whether this AI overcooks the coming corner.
  const seg = Math.floor(tw);
  if (seg !== ai.straight) {
    ai.straight = seg;
    ai.laneJitter = (ai.rng() - 0.5) * 3 * SCALE;
    if (seg % 2 === 0) {
      ai.mistake = 1;
      ai.clip = false;
      if (ai.rng() < (1 - ai.skill) ** 2 * MISTAKE_RATE * ai.mistakeMul) {
        // Either overcook the corner or cut it too fine and clip the meta.
        if (ai.rng() < 0.5) ai.mistake = 1.3 + ai.rng() * 0.3;
        else ai.clip = true;
      }
    }
  }

  let slowFor = Infinity;
  let lane;
  const base = baseLane(ai, race, pr);
  if (ai.cooldown) lane = clamp(pr.d, LANE_MIN + 4, LANE_MAX - 4);
  else if (race.time < ai.holdUntil) lane = ai.startLane;
  else lane = base + ai.laneJitter + ai.wanderAmp * Math.sin(race.time * ai.wanderFreq * 2 * Math.PI + ai.wanderPhase);

  if (!ai.cooldown) {
    // Pass slower chariots ahead in our lane, on whichever side is nearer our line.
    for (const o of race.chariots) {
      if (o === c || o.out || o.crashed) continue;
      const op = project(o.x, o.y);
      const gap = trackGap(pr, op);
      if (gap > 0 && gap < 12 * VS && Math.abs(op.d - ai.lane) < 4.5 && c.speed > o.speed - VS) {
        const inn = op.d - 6, out = op.d + 6;
        const innOk = inn >= LANE_MIN, outOk = out <= LANE_MAX;
        lane = innOk && (!outOk || Math.abs(inn - base) < Math.abs(out - base)) ? inn : out;
      }
    }

    // Steer around wreckage; weaker drivers sometimes don't notice it.
    for (const w of race.obstacles) {
      if (w.owner === c) continue;
      const wp = project(w.x, w.y);
      const gap = trackGap(pr, wp);
      if (gap <= 0 || gap > 32 * VS || Math.abs(wp.d - lane) > 6.5) continue;
      if (!ai.ignored.has(w)) {
        if (!w.seenBy) w.seenBy = new Set();
        if (!w.seenBy.has(ai)) {
          w.seenBy.add(ai);
          if (ai.rng() > 0.55 + ai.skill * 0.45) ai.ignored.add(w);
        }
      }
      if (ai.ignored.has(w)) continue;
      const out = wp.d + 7.5, inn = wp.d - 7.5;
      lane = out < LANE_MAX && (inn < LANE_MIN || Math.abs(out - pr.d) < Math.abs(inn - pr.d)) ? out : inn;
      // Still lined up with it and close: slow down rather than plough in.
      if (gap < 14 * VS && Math.abs(wp.d - pr.d) < 5) slowFor = 9 * VS;
    }

    // Don't cut across anyone running alongside: hold our lane until there's room.
    for (const o of race.chariots) {
      if (o === c || o.out) continue;
      const op = project(o.x, o.y);
      if (Math.abs(trackGap(pr, op)) > 9) continue;
      if (op.d > pr.d && lane > pr.d) lane = Math.min(lane, Math.max(pr.d, op.d - SIDE_GAP));
      if (op.d < pr.d && lane < pr.d) lane = Math.max(lane, Math.min(pr.d, op.d + SIDE_GAP));
    }

    // Aggression: lean into the player when alongside (deliberate, so it overrides the above).
    const p = race.player;
    ai.bumpCooldown -= dt;
    if (ai.bumpTimer > 0) ai.bumpTimer -= dt;
    if (p && !p.crashed && !p.finished) {
      const pp = project(p.x, p.y);
      const gap = trackGap(pr, pp);
      if (ai.bumpTimer <= 0 && ai.bumpCooldown <= 0 && Math.abs(gap) < 5 && Math.abs(pp.d - pr.d) < 9) {
        if (ai.rng() < ai.aggression * dt * 1.5) { ai.bumpTimer = 1.0; ai.bumpCooldown = 4; }
      }
      if (ai.bumpTimer > 0) lane = pp.d;
    }
  }

  lane = clamp(lane, LANE_MIN, LANE_MAX);
  if (ai.clip && !ai.cooldown && (isArc(tw) || tw - seg > 0.8)) lane = R_IN + 1.5;
  ai.lane += (lane - ai.lane) * Math.min(1, dt * 3.5);

  // Steering: pure pursuit towards a point ahead on the lane.
  const look = 5 + c.speed * 0.35;
  const tgt = pointAt(pr.t + look / segLen(pr.t, ai.lane), ai.lane);
  const dx = tgt.x - c.x, dy = tgt.y - c.y;
  const Ld = Math.hypot(dx, dy) || 1;
  const alpha = angleDiff(Math.atan2(dy, dx), c.heading);
  let steer;
  if (c.speed < 3 * VS) steer = clamp(alpha * 2, -1, 1);
  else steer = clamp((2 * c.speed * Math.sin(alpha)) / Ld / maxTurnRate(c), -1, 1);

  // Speed: hit the corner at a safe speed for this lane, whip on the straights.
  const margin = 0.68 + 0.28 * ai.skill + (ai.marginAdd ?? 0);
  let vArc = Math.sqrt(PHYS.aSafe * gripOf(c) * margin * ai.lane) * Math.sqrt(ai.mistake);
  const onArc = isArc(tw);
  const distToArc = onArc ? 0 : (1 - (tw - seg)) * LS;
  let vAllowed = onArc ? vArc : Math.sqrt(vArc * vArc + 2 * AI_BRAKE * Math.max(0, distToArc - 2));
  vAllowed = Math.min(vAllowed, slowFor);
  if (ai.cooldown) vAllowed = Math.min(vAllowed, 7 * VS);

  const top = topSpeed(c);
  const finalLap = c.lapsCompleted >= race.laps - 1;
  const reserve = finalLap ? 0 : ai.skill * 0.4 * (ai.reserveMul ?? 1);
  const brake = c.speed > vAllowed + 0.4 * VS;
  const wantWhip = !ai.cooldown && !brake && !onArc && vAllowed > top + 0.3 * VS && c.stamina > reserve + PHYS.crackCost * c.crackCostMul * 0.5;
  // Crack again just as the previous surge runs out.
  return { steer, crack: wantWhip && c.surge < 0.1, brake, steerRate: 10 };
}
