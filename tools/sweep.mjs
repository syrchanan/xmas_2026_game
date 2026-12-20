// Balance sweep: win rates for a skilled bot (skill 0.8) for every faction, on every race, and with
// every interlude choice on Carthago and Roma. Checks them against the bounds below.
//
//   node tools/sweep.mjs            # 100 races per cell, all four factions in parallel (a few minutes)
//   node tools/sweep.mjs --n 30     # quicker, noisier
//
// Seeded, so a run is repeatable. A 100-race baseline can still be ~10 points off its true value
// by luck of the seeds; judge a faction by its choices as a group, not one cell.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BOUNDS = {
  LVGDVNVM: { baseline: [90, 100] },
  CARTHAGO: { baseline: [70, 100], cell: [50, 100] },
  ROMA: { baseline: [22, 38], cell: [12, 60] },
};

const args = process.argv.slice(2);
const N = +(args[args.indexOf('--n') + 1] || 0) || 100;
const factionArg = args.indexOf('--faction') >= 0 ? args[args.indexOf('--faction') + 1] : null;

const root = new URL('../js/', import.meta.url);
const { RACES } = await import(new URL('config.js', root));
const { createRace, updateRace } = await import(new URL('game/race.js', root));
const { createAI, aiControl } = await import(new URL('game/ai.js', root));
const { mulberry32 } = await import(new URL('util.js', root));
const { EVENTS } = await import(new URL('game/events.js', root));
const { FACTION_IDS } = await import(new URL('game/factions.js', root));

function winRate(faction, ri, ev, choice) {
  const rivals = FACTION_IDS.filter((f) => f !== faction);
  let wins = 0;
  for (let s = 0; s < N; s++) {
    const boon = ev ? { id: ev.id, choice, rival: rivals[s % 3] } : null;
    const race = createRace(RACES[ri], faction, 5000 + s, { boon });
    const bot = createAI(race.player, { skill: 0.8, aggression: 0 }, 16, mulberry32(77 + s));
    // A human-ish start: whips 0.15-0.5 s after the mappa falls (a flying start within 0.3 s).
    const startAt = 0.15 + mulberry32(991 + s)() * 0.35;
    let started = false, t = 0;
    while (race.phase !== 'done' && t < 400) {
      let ctrl = { steer: 0 };
      if (race.phase !== 'countdown') {
        ctrl = aiControl(bot, race, 1 / 60);
        if (!started) {
          if (race.time >= startAt) { started = true; ctrl = { ...ctrl, crack: true }; }
          else ctrl = { ...ctrl, crack: false, whipHeld: false };
        }
      }
      updateRace(race, ctrl, 1 / 60);
      race.events.length = 0;
      t += 1 / 60;
    }
    if (race.player.place === 1) wins++;
  }
  return Math.round((wins / N) * 100);
}

function sweepFaction(faction) {
  const rows = RACES.map((r, ri) => ({ faction, race: r.name, label: 'baseline', win: winRate(faction, ri) }));
  for (const ev of EVENTS) {
    ev.choices.forEach((ch, i) => {
      if (!ch.you && !ch.rivals && !ch.rival) return; // no effect, so same as baseline
      for (const ri of [1, 2]) rows.push({ faction, race: RACES[ri].name, label: `${ev.id}: ${ch.label}`, win: winRate(faction, ri, ev, i) });
    });
  }
  return rows;
}

if (factionArg) {
  process.send(sweepFaction(factionArg));
} else {
  const self = fileURLToPath(import.meta.url);
  console.log(`Sweeping ${FACTION_IDS.length} factions, ${N} races per cell...`);
  const rows = (await Promise.all(FACTION_IDS.map((f) => new Promise((resolve, reject) => {
    const child = fork(self, ['--faction', f, '--n', String(N)]);
    child.on('message', resolve);
    child.on('error', reject);
  })))).flat();

  const base = (f, race) => rows.find((r) => r.faction === f && r.race === race && r.label === 'baseline').win;
  const out = [];
  console.log('\nBaselines (win %)');
  for (const r of RACES) {
    console.log(`  ${r.name.padEnd(9)} ${FACTION_IDS.map((f) => `${f} ${String(base(f, r.name)).padStart(3)}`).join('   ')}`);
    for (const f of FACTION_IDS) {
      const [lo, hi] = BOUNDS[r.name].baseline;
      if (base(f, r.name) < lo || base(f, r.name) > hi) out.push(`${f} ${r.name} baseline ${base(f, r.name)}% (allowed ${lo}-${hi})`);
    }
  }
  for (const race of ['CARTHAGO', 'ROMA']) {
    const cells = rows.filter((r) => r.race === race && r.label !== 'baseline');
    const d = cells.map((c) => c.win - base(c.faction, race));
    const mean = d.reduce((a, b) => a + b, 0) / d.length;
    const [lo, hi] = BOUNDS[race].cell;
    for (const c of cells) if (c.win < lo || c.win > hi) out.push(`${c.faction} ${race} ${c.label}: ${c.win}% (allowed ${lo}-${hi})`);
    console.log(`\n${race}: choices ${Math.min(...cells.map((c) => c.win))}-${Math.max(...cells.map((c) => c.win))}%, mean change ${mean >= 0 ? '+' : ''}${mean.toFixed(1)}, within ±15 of baseline: ${d.filter((x) => Math.abs(x) <= 15).length}/${d.length}`);
  }
  console.log(out.length ? `\nOUT OF BOUNDS:\n  ${out.join('\n  ')}` : '\nAll within bounds.');
  process.exitCode = out.length ? 1 : 0;
}
