// Charioteers' faces and horses. A look is a set of part choices (indices and names), so the
// same look always draws the same face and a future designer only has to edit these fields.

export const PARTS = {
  skin: ['#f0c9a0', '#d9a77a', '#b07a50', '#7a4e30'],
  face: ['narrow', 'wide'],
  hair: ['cropped', 'curls', 'receding', 'bald'],
  hairCol: ['#1e1712', '#4a3322', '#8a3f1e', '#9c968c', '#c9a45a'],
  beard: ['none', 'stubble', 'short', 'full'],
  mouth: ['smile', 'set', 'scowl'],
  helmet: [false, true],
};

// No 'Marcus': that's the emperor in the box at Rome.
const PRAENOMINA = ['Gaius', 'Lucius', 'Publius', 'Quintus', 'Titus', 'Gnaeus', 'Sextus', 'Aulus', 'Decimus'];
const COGNOMINA = ['Felix', 'Rufus', 'Niger', 'Longus', 'Varus', 'Faustus', 'Macer', 'Agricola', 'Priscus', 'Fortis', 'Lupus', 'Vitalis'];

// Names like those on charioteers' dedications; the rivals' horses are taken out of the pool.
export const HORSE_NAMES = [
  'Aquilo', 'Hirpinus', 'Tuscus', 'Victor', 'Lucidus', 'Volucer', 'Sagitta', 'Passerinus', 'Callidromus',
  'Polydoxus', 'Gaudens', 'Rapax', 'Phoebus', 'Corax', 'Argutus', 'Ingenuus', 'Pompeianus', 'Delicatus',
  'Avilianus', 'Glaucus', 'Sidereus', 'Lampon', 'Orientalis', 'Hilarus',
];

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

export function makeLook(rng) {
  const look = {};
  for (const k of ['skin', 'face', 'hair', 'hairCol', 'beard', 'mouth']) look[k] = Math.floor(rng() * PARTS[k].length);
  look.mouth = rng() < 0.6 ? 0 : look.mouth; // a hero mostly looks pleased to be there
  look.helmet = rng() < 0.35;
  look.scar = false;
  return look;
}

export function makeCharioteer(rng, taken = []) {
  const pool = HORSE_NAMES.filter((h) => !taken.includes(h));
  const horses = [];
  while (horses.length < 4) {
    const h = pick(rng, pool);
    if (!horses.includes(h)) horses.push(h);
  }
  return { name: `${pick(rng, PRAENOMINA)} ${pick(rng, COGNOMINA)}`, look: makeLook(rng), horses };
}

// The crowd's cry to a horse: Latin vocative (Tuscus → TVSCE), in inscription capitals.
export function cheerName(name) {
  const voc = name.endsWith('us') ? name.slice(0, -2) + 'e' : name;
  return voc.toUpperCase().replace(/U/g, 'V');
}
