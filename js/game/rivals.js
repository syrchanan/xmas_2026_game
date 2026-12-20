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
    look: { skin: 1, face: 1, hair: 0, hairCol: 0, beard: 1, mouth: 2, helmet: false, scar: true },
    horses: ['Rapax', 'Corax', 'Argutus', 'Glaucus'],
  },
  veneta: {
    name: 'Calpurnius Severus', short: 'Severus', epithet: 'the Stern',
    taunt: 'Races are won by those who finish them.',
    mods: { mistakes: 0.7, margin: -0.04, reserve: 1.1 },
    look: { skin: 0, face: 0, hair: 2, hairCol: 3, beard: 2, mouth: 1, helmet: false, scar: false },
    horses: ['Ingenuus', 'Pompeianus', 'Orientalis', 'Sidereus'],
  },
  albata: {
    name: 'Albinus Celer', short: 'Celer', epithet: 'the Swift',
    taunt: 'You will see my back by the first turn.',
    mods: { reserve: 0.6, mistakes: 1.2 },
    look: { skin: 0, face: 0, hair: 1, hairCol: 4, beard: 0, mouth: 0, helmet: true, scar: false },
    horses: ['Volucer', 'Sagitta', 'Lampon', 'Delicatus'],
  },
  prasina: {
    name: 'Aelius Crescens', short: 'Crescens', epithet: 'the Rising',
    taunt: 'Watch me on the last lap. Everyone does.',
    mods: { reserve: 1.1, margin: -0.09 }, // careful through the turns, saving the horses for the end
    look: { skin: 2, face: 1, hair: 1, hairCol: 1, beard: 3, mouth: 1, helmet: false, scar: false },
    horses: ['Hilarus', 'Avilianus', 'Phoebus', 'Gaudens'],
  },
};

// Horse names the rivals use, kept out of the player's random team.
export const RIVAL_HORSES = Object.values(RIVALS).flatMap((r) => r.horses);

export function applyPersona(ai, faction) {
  const m = RIVALS[faction]?.mods ?? {};
  ai.aggression *= m.aggression ?? 1;
  ai.mistakeMul *= m.mistakes ?? 1;
  ai.marginAdd = m.margin ?? 0;
  ai.reserveMul = m.reserve ?? 1;
}
