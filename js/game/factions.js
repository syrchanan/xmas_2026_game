// traits multiply a chariot's stats, for the player and rivals alike. Keep them subtle (≈±5%):
// they flavour a faction, interlude choices are the bigger lever.
export const FACTIONS = {
  prasina: {
    name: 'PRASINA', label: 'Green', color: 0x3f8a3a, motto: "The people's team",
    traits: { recover: 1.2, sturdy: 0.85 },
  },
  veneta: {
    name: 'VENETA', label: 'Blue', color: 0x2f5d8a, motto: 'Old money, fine harness',
    traits: { grip: 1.06, sturdy: 1.25, accel: 0.92 },
  },
  russata: {
    name: 'RVSSATA', label: 'Red', color: 0xa8382b, motto: 'Hot blood, hard elbows',
    traits: { crack: 0.94, heft: 1.25, sturdy: 0.8 },
  },
  albata: {
    name: 'ALBATA', label: 'White', color: 0xf2eee4, motto: 'Light and quick',
    traits: { speed: 1.02, accel: 1.06, grip: 0.97 },
  },
};

export const FACTION_IDS = Object.keys(FACTIONS);

export function applyTraits(c) {
  const t = FACTIONS[c.faction].traits;
  c.topSpeedMul *= t.speed ?? 1;
  c.accelMul *= t.accel ?? 1;
  c.grip *= t.grip ?? 1;
  c.sturdiness *= t.sturdy ?? 1;
  c.recoverMul *= t.recover ?? 1;
  c.crackCostMul *= t.crack ?? 1;
  c.heft *= t.heft ?? 1;
}

const pct = (m) => `${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`;

// Short lines for the faction banners: { text, good }.
export function traitLines(id) {
  const t = FACTIONS[id].traits, out = [];
  if (t.speed) out.push({ text: `${pct(t.speed)} top speed`, good: t.speed > 1 });
  if (t.accel) out.push({ text: `${pct(t.accel)} acceleration`, good: t.accel > 1 });
  if (t.crack) out.push({ text: `${pct(t.crack)} whip cost`, good: t.crack < 1 });
  if (t.heft) out.push({ text: 'bumps hit harder', good: t.heft > 1 });
  if (t.grip) out.push({ text: `${pct(t.grip)} grip`, good: t.grip > 1 });
  if (t.sturdy) out.push({ text: `${pct(t.sturdy)} sturdiness`, good: t.sturdy > 1 });
  if (t.recover) out.push({ text: `${pct(t.recover)} recovery`, good: t.recover > 1 });
  return out.sort((a, b) => b.good - a.good);
}
