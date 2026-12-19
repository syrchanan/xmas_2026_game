// The box of honour's verdict on the player's race. Lines live in BOX in js/config.js; each kind
// of verdict has several, and {n} is filled with a number in Roman numerals.
import { roman } from '../util.js';

const WHIP_HAPPY = 60;
const MANY_PASSES = 5;

// Every notable thing about this race, as [key, n]. One is picked at random, so a habit (say,
// crashing every race) doesn't earn the same remark every time.
export function verdictKeys(race) {
  const p = race.player, st = race.stats;
  const out = [];
  if (p.place === 1) {
    if (st.margin < 0.5) out.push(['photo']);
    if (st.worstPlace >= 4) out.push(['comeback']);
    if (st.crashes > 0) out.push(['crashWin']);
    if (p.finishTime > 0 && st.leadTime >= p.finishTime * 0.95) out.push(['wire']);
    if (p.cracks >= WHIP_HAPPY) out.push(['whipHappy', p.cracks]);
    if (p.cracks === 0) out.push(['noWhip']);
    if (st.margin > 5) out.push(['mile', Math.round(st.margin)]);
    if (st.overtakes >= MANY_PASSES) out.push(['passes', st.overtakes]);
    if (!out.length) out.push(['win']);
    return out;
  }
  if (st.crashes >= 2) out.push(['crashed', st.crashes]);
  else if (st.crashes === 1) out.push(['crashedOnce']);
  if (p.place === 2 && p.finished && -st.margin < 1) out.push(['close', Math.max(1, Math.round(-st.margin * 10))]);
  if (p.cracks >= WHIP_HAPPY) out.push(['whipHappy', p.cracks]);
  if (p.place === race.chariots.length) out.push(['last']);
  if (!out.length) out.push(['lose']);
  return out;
}

let lastLine = '';

export function verdict(race, lines, rand = Math.random) {
  const keys = verdictKeys(race).filter(([k]) => lines[k]);
  if (!keys.length) return '';
  const [key, n] = keys[Math.floor(rand() * keys.length)];
  const pool = [].concat(lines[key]);
  // Don't say the same thing twice running (e.g. after a restart).
  const fresh = pool.length > 1 ? pool.filter((l) => l !== lastLine) : pool;
  lastLine = fresh[Math.floor(rand() * fresh.length)];
  return lastLine.replaceAll('{n}', n !== undefined ? roman(n) : '');
}
