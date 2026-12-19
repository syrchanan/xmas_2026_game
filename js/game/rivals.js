// The rival stables' charioteers (invented names, not historical drivers), each with a driving
// habit. Modifiers are relative to the race's AI settings; anything left out is neutral.
//   aggression, mistakes: multipliers. margin: added to the cornering margin (negative = more cautious).
//   reserve: multiplier on the stamina kept back for the final lap (0 = whips freely from the off).
// Tuned against the full balance sweep so no rival makes one faction's game harder than another's.
export const RIVALS = {
  russata: {
    name: 'Fulvius Ferox', short: 'Ferox', epithet: 'the Fierce',
    taunt: 'Keep left. Or don\'t.',
    mods: { aggression: 1.5 },
  },
  veneta: {
    name: 'Calpurnius Severus', short: 'Severus', epithet: 'the Stern',
    taunt: 'Races are won by those who finish them.',
    mods: { mistakes: 0.7, margin: -0.04, reserve: 1.1 },
  },
  albata: {
    name: 'Albinus Celer', short: 'Celer', epithet: 'the Swift',
    taunt: 'You will see my back by the first turn.',
    mods: { reserve: 0.6, mistakes: 1.2 },
  },
  prasina: {
    name: 'Aelius Crescens', short: 'Crescens', epithet: 'the Rising',
    taunt: 'Watch me on the last lap. Everyone does.',
    mods: { reserve: 1.1, margin: -0.09 }, // careful through the turns, saving the horses for the end
  },
};

export function applyPersona(ai, faction) {
  const m = RIVALS[faction]?.mods ?? {};
  ai.aggression *= m.aggression ?? 1;
  ai.mistakeMul *= m.mistakes ?? 1;
  ai.marginAdd = m.margin ?? 0;
  ai.reserveMul = m.reserve ?? 1;
}
