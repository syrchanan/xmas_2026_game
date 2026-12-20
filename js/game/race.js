import { mulberry32 } from '../util.js';
import { FACTIONS, FACTION_IDS, applyTraits } from './factions.js';
import { createChariot, updateChariot, updateCrashed, crashChariot, VS, PHYS } from './chariot.js';
import { createAI, aiControl } from './ai.js';
import { applyChoice } from './events.js';
import { SITES } from './sites.js';
import { applyPersona } from './rivals.js';
import { collideWalls, collideChariots, collideWrecks, WRECK_R } from './collisions.js';
import {
  project, pointAt, tangentAt, segLen, progressOf, trackGap, CHECKPOINTS, N_CP,
  FINISH_X, CY, R_IN, R_OUT, SCALE,
} from './track-geom.js';

export const COUNTDOWN = 3; // demo/legacy default; real races pick a random moment (see createRace)
const FLY_WINDOW = 0.3;     // whip within this long of the mappa falling: a flying start
const FLY_SPEED = 2 * VS;   // and the team is already moving (kept small: it favours quick-accelerating teams)
const FALSE_HOLD = 0.8;     // whip before it falls: the horses rear and lose this long
// Four starting lanes spread evenly across the track.
export const GRID_D = [0, 1, 2, 3].map((k) => R_IN + ((R_OUT - R_IN) * (k + 0.5)) / 4);
const GRID_X = FINISH_X - 6;
const PLAYER_SLOT = 1;
const END_DELAY = 2.5;
const CP_WINDOW = 0.25;

// opts.demo: no countdown (title-screen background race; the caller drives the player chariot).
export function createRace(cfg, playerFaction, seed = Date.now(), opts = {}) {
  const rng = mulberry32(seed);
  const chariots = [];
  const ais = [];
  const rivals = FACTION_IDS.filter((f) => f !== playerFaction);

  const tight = R_IN + 4.5 + (1 - cfg.ai.skill) * 5 * SCALE;
  const laneOrder = [0, 1, 2].sort(() => rng() - 0.5);

  let r = 0;
  for (let slot = 0; slot < 4; slot++) {
    const isPlayer = slot === PLAYER_SLOT;
    const faction = isPlayer ? playerFaction : rivals[r];
    const c = createChariot({
      faction,
      color: FACTIONS[faction].color,
      isPlayer,
      x: GRID_X,
      y: CY + GRID_D[slot],
      heading: 0,
      topSpeedMul: isPlayer ? 1 : cfg.ai.topSpeedMul,
      sturdiness: isPlayer ? 1.15 : 1,
    });
    applyTraits(c);
    chariots.push(c);
    if (!isPlayer) {
      const ai = createAI(c, cfg.ai, tight + laneOrder[r] * 4 * SCALE, rng);
      ai.tight = tight; // the inside racing line for this field
      ai.slot = laneOrder[r]; // 0 = inside; lanes fill inward as chariots ahead of us in the order drop out
      applyPersona(ai, faction);
      ais.push(ai);
      r++;
    }
  }
  const player = chariots[PLAYER_SLOT];
  // Drives the player's chariot on its cool-down lap after the finish.
  const playerAuto = createAI(player, { skill: 1, aggression: 0 }, (R_IN + R_OUT) / 2, rng);
  playerAuto.cooldown = true;

  const race = {
    cfg, laps: cfg.laps, rng, site: SITES[cfg.site] ?? null,
    chariots, ais, player, playerAuto,
    wrecks: [], obstacles: [],
    phase: opts.demo ? 'running' : 'countdown', countdown: opts.demo ? 0 : COUNTDOWN, time: 0,
    leaderLaps: 0, finishOrder: [], order: chariots.slice(),
    endTimer: 0, events: [],
    dust: [],
    // The player's race, for the box's verdict afterwards (js/game/taunts.js).
    stats: { crashes: 0, overtakes: 0, worstPlace: 1, leadTime: 0, margin: 0 },
  };
  if (!opts.demo) {
    // The mappa falls anywhere from 2 to 5 s in, so its timing can't be learnt. About half the time
    // the dignitary feints first (the cloth jerks but doesn't drop). Both come from one draw so the
    // race's random stream, and with it every balance sim, is unchanged.
    const u = rng();
    race.countdown = 2 + u * 3;
    race.countdownTotal = race.countdown;
    const v = (u * 7919) % 1;
    if (v < 0.5 && race.countdown > 2.6) race.feintAt = 1 + (v * 2) * (race.countdown - 2.2); // seconds in
  }
  if (opts.boon) applyChoice(opts.boon, race);
  return race;
}

export function updateRace(race, playerCtrl, dt) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (playerCtrl?.crack && !race.falseStart) { race.falseStart = true; race.events.push({ type: 'falseStart' }); }
    if (race.countdown <= 0) { race.phase = 'running'; race.events.push({ type: 'go' }); }
    return;
  }
  if (race.phase === 'done') return;
  race.time += dt;

  updateDrafting(race);
  race.obstacles = race.wrecks.concat(
    race.chariots.filter((c) => c.crashed).map((c) => ({ x: c.x, y: c.y, owner: c }))
  );

  for (const c of race.chariots) {
    if (c.out) continue;
    if (c.crashed) {
      updateCrashed(c, dt);
      collideWalls(c);
      if (c.crashTimer <= 0) endCrash(race, c);
      continue;
    }
    let ctrl;
    if (c.isPlayer) {
      ctrl = c.finished ? aiControl(race.playerAuto, race, dt) : playerCtrl;
      ctrl = startControl(race, c, ctrl);
    }
    else {
      const ai = race.ais.find((a) => a.c === c);
      ai.cooldown = c.finished;
      ctrl = aiControl(ai, race, dt);
    }
    if (race.site) c.surf = race.site.surface(c.x, c.y);
    updateChariot(c, ctrl, dt);
    if (c.skid >= 1 && c.ghost <= 0 && !c.finished) crash(race, c, 'skid');
  }

  for (const c of race.chariots) {
    if (c.out || c.crashed) continue;
    if (collideWalls(c) === 'crash') crash(race, c, 'wall');
    else if (collideWrecks(c, race.obstacles, dt) === 'crash') crash(race, c, 'wreck');
  }
  collideChariots(race.chariots, (c) => crash(race, c, 'bump'), (a, b, speed) => race.events.push({ type: 'bump', a, b, speed }));

  for (const c of race.chariots) if (!c.out) updateLap(race, c);
  rubberBand(race);
  rank(race);
  updateStats(race, dt);
  updateDust(race, dt);

  if (race.phase === 'running') {
    const winner = race.finishOrder[0];
    if (race.player.finished || winner) {
      race.phase = 'finishing';
      race.endTimer = END_DELAY;
    }
  } else if (race.phase === 'finishing') {
    race.endTimer -= dt;
    if (race.endTimer <= 0) race.phase = 'done';
  }
}

// Tucked in close behind another chariot: faster stamina recovery and a little slipstream.
const DRAFT_MIN = 3, DRAFT_MAX = 14, DRAFT_SIDE = 4;
function updateDrafting(race) {
  const live = race.chariots.filter((c) => !c.out && !c.crashed);
  const prs = live.map((c) => project(c.x, c.y));
  live.forEach((c, i) => {
    c.drafting = live.some((o, j) => {
      if (o === c) return false;
      const gap = trackGap(prs[i], prs[j]);
      return gap > DRAFT_MIN && gap < DRAFT_MAX && Math.abs(prs[j].d - prs[i].d) < DRAFT_SIDE;
    });
  });
}

// Sand kicked up by skidding (a warning), crashes, whipped-up hooves and loose ground. Purely cosmetic.
const MAX_DUST = 500;
function kickDust(race, c, n, spread = 4, life = 0.5) {
  const hx = Math.cos(c.heading), hy = Math.sin(c.heading);
  while (n > 0 && race.dust.length < MAX_DUST) {
    if (n < 1 && Math.random() > n) break;
    n -= 1;
    const side = (Math.random() - 0.5) * 5;
    race.dust.push({
      x: c.x - hx * 3 - hy * side, y: c.y - hy * 3 + hx * side,
      vx: (Math.random() - 0.5) * spread, vy: (Math.random() - 0.5) * spread,
      life: life + Math.random() * 0.5,
    });
  }
}
function updateDust(race, dt) {
  for (const c of race.chariots) {
    if (c.out) continue;
    let amount = c.crashed ? 1.2 : c.skid > 0.3 ? c.skid : 0;
    if (!c.crashed && c.surge > 0) amount += 0.15; // a light trail behind a whipped team
    if (!c.crashed && c.surf.grip < 1 && c.speed > 3 * VS) amount += 0.5; // loose sand
    if (amount) kickDust(race, c, amount * 40 * dt);
  }
  for (const p of race.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  race.dust = race.dust.filter((p) => p.life > 0);
}

function crash(race, c, cause) {
  if (c.crashed) return;
  if (c.blessed) {
    // The haruspex's offering: this one crash doesn't happen.
    c.blessed = false;
    c.skid = 0;
    c.speed *= 0.7;
    c.ghost = 1;
    race.events.push({ type: 'spared', who: c });
    return;
  }
  crashChariot(c, race.time, race.rng);
  race.events.push({ type: 'crash', who: c, cause });
  if (c.isPlayer) race.stats.crashes++;
  kickDust(race, c, 30, 12, 0.4); // the moment of impact: a burst of sand
}

function endCrash(race, c) {
  c.crashed = false;
  race.wrecks.push({ x: c.x, y: c.y, color: c.color, seed: (race.rng() * 1e9) | 0 });
  if (!c.isPlayer) {
    c.out = true;
    return;
  }
  // Recover a little way ahead, clear of the new wreck, at reduced speed.
  const pr = project(c.x, c.y);
  let d = Math.min(Math.max(pr.d, R_IN + 6), R_OUT - 6);
  let t = pr.t + 7 / segLen(pr.t, d);
  for (let tries = 0; tries < 4; tries++) {
    const p = pointAt(t, d);
    const blocked = race.wrecks.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < WRECK_R + 4);
    if (!blocked) break;
    d = d + 7 > R_OUT - 5 ? R_IN + 6 : d + 7;
  }
  const p = pointAt(t, d);
  c.x = p.x; c.y = p.y;
  c.heading = tangentAt(t);
  c.speed = 6 * VS;
  c.pushX = c.pushY = 0;
  c.ghost = 1.5;
  c.skid = 0;
}

function updateLap(race, c) {
  const p = progressOf(project(c.x, c.y).t);
  const target = CHECKPOINTS[c.cpIndex];
  let rel = p - target;
  if (rel < 0) rel += 4;
  if (rel < CP_WINDOW) {
    if (c.cpIndex === 0) {
      if (c.started) {
        c.lapsCompleted++;
        if (c.lapsCompleted > race.leaderLaps) {
          race.leaderLaps = c.lapsCompleted;
          race.lapMarkTime = race.time;
          if (race.leaderLaps === race.laps - 1) race.events.push({ type: 'finalLap' });
        }
        if (c.lapsCompleted >= race.laps && !c.finished) {
          c.finished = true;
          c.finishTime = race.time;
          race.finishOrder.push(c);
          race.events.push({ type: 'finish', who: c });
          if (c.isPlayer) race.stats.margin = finishMargin(race);
        }
      }
      c.started = true;
    }
    c.cpIndex = (c.cpIndex + 1) % N_CP;
    c.cpTotal++;
  }
  const prev = CHECKPOINTS[(c.cpIndex + N_CP - 1) % N_CP];
  let frac = p - prev;
  if (frac < 0) frac += 4;
  c.progress = c.cpTotal + Math.min(frac / (4 / N_CP), 0.999);
}

// The mappa start: a false start holds the team back; a whip just as the cloth falls is a flying
// start (a free surge with the team already moving).
function startControl(race, c, ctrl) {
  if (race.startDone) return ctrl;
  if (race.falseStart) {
    if (race.time >= FALSE_HOLD) race.startDone = true;
    return { ...ctrl, crack: false, whipHeld: false, brake: true };
  }
  if (race.time > FLY_WINDOW) { race.startDone = true; return ctrl; }
  if (ctrl.crack || ctrl.whipHeld) {
    race.startDone = true;
    c.surge = PHYS.surge;
    c.speed = Math.max(c.speed, FLY_SPEED);
    c.crackCooldown = PHYS.crackCooldown; // this crack is free; don't also charge for it
    c.cracks++;
    race.events.push({ type: 'flyingStart' });
  }
  return ctrl;
}

// Subtle: a few percent either way, relative to the player.
function rubberBand(race) {
  const p = race.player;
  for (const c of race.chariots) {
    if (c.isPlayer) continue;
    const gap = p.progress - c.progress;
    c.boost = gap > 3 ? 1.04 : gap < -4 ? 0.97 : 1;
  }
}

function rank(race) {
  const prev = new Map(race.chariots.map((c) => [c, c.place]));
  const prevLeader = race.order[0];
  race.order = race.chariots.slice().sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished) return a.finishTime - b.finishTime;
    if (a.out !== b.out) return a.out ? 1 : -1;
    if (a.out) return b.crashTime - a.crashTime;
    return b.progress - a.progress;
  });
  race.order.forEach((c, i) => (c.place = i + 1));
  if (race.time <= 1) return;
  for (const c of race.chariots) {
    if (prev.get(c) && c.place < prev.get(c) && !c.out) {
      race.events.push({ type: 'overtake', who: c });
      if (c.isPlayer) race.stats.overtakes++;
    }
  }
  if (race.order[0] !== prevLeader && !race.order[0].out) race.events.push({ type: 'lead', who: race.order[0] });
}

function updateStats(race, dt) {
  const p = race.player, st = race.stats;
  if (race.phase !== 'running' || p.finished) return;
  if (p.place === 1) st.leadTime += dt;
  if (p.lapsCompleted >= 1) st.worstPlace = Math.max(st.worstPlace, p.place);
}

// Seconds the player finished ahead of the next chariot (negative: behind the winner).
// Others may not have finished yet, so the gap is estimated from distance at the player's pace.
function finishMargin(race) {
  const p = race.player, first = race.finishOrder[0];
  if (first !== p) return -(p.finishTime - first.finishTime);
  const others = race.chariots.filter((c) => c !== p && !c.out);
  if (!others.length) return 99;
  const behind = p.progress - Math.max(...others.map((c) => c.progress));
  return behind * (p.finishTime / (race.laps * N_CP));
}

// Debug helper: hand the player the win.
export function forceWin(race) {
  if (race.phase !== 'running') return;
  const p = race.player;
  p.lapsCompleted = race.laps;
  p.finished = true;
  p.finishTime = race.time;
  race.finishOrder.unshift(p);
  race.leaderLaps = race.laps;
  rank(race);
  race.stats.margin = finishMargin(race);
}

