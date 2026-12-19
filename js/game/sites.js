// The three race venues share the track geometry; each has its own look and one light quirk.
import { hex, hash2 } from '../util.js';
import { project, pointAt, R_OUT } from './track-geom.js';

const TURF_D = R_OUT - 5; // Lugdunum's grassy verge: the outer edge of the track

// Carthago's drifts sit where chariots swing wide out of the turns (clear of the start grid).
// Tile-based with a little noise so the drawn edge and the physics edge are the same tiles.
const DRIFTS = [
  { ...pointAt(2.08, 22), rx: 10, ry: 5 },
  { ...pointAt(2.3, 40), rx: 12, ry: 5 },
  { ...pointAt(0.05, 26), rx: 10, ry: 5 },
  { ...pointAt(0.55, 42), rx: 12, ry: 4.5 },
];
export function inDrift(x, y) {
  x = Math.floor(x); y = Math.floor(y);
  return DRIFTS.some((dr) => ((x + 0.5 - dr.x) / dr.rx) ** 2 + ((y + 0.5 - dr.y) / dr.ry) ** 2 + 0.3 * hash2(x, y, 11) < 1);
}

const NORMAL = { speed: 1, grip: 1 };
const TURF = { speed: 0.92, grip: 1 };
const DRIFT = { speed: 1, grip: 0.85 };
const PACKED = { speed: 1.03, grip: 1 };

export const SITES = {
  lugdunum: {
    hint: 'Soft turf at the outer edge slows you.',
    crowdDensity: 0.5,
    pal: {
      sand1: hex('#cdb185'), sand2: hex('#bea073'), sand3: hex('#b09366'),
      seat: hex('#b89a70'), step: hex('#8f7350'), rim: hex('#7a4f2c'),
      turf: hex('#7d8a45'), turf2: hex('#6b7a3a'),
      dust: hex('#e0d0ae'), dust2: hex('#bba47a'),
    },
    deco: 'trees',
    surface: (x, y) => (project(x, y).d > TURF_D ? TURF : NORMAL),
    isTurf: (x, y) => project(x, y).d > TURF_D,
  },
  carthago: {
    hint: 'Drifted sand: less grip where it lies.',
    crowdDensity: 0.68,
    pal: {
      sand1: hex('#e4bc78'), sand2: hex('#d6a964'), sand3: hex('#caa05a'),
      seat: hex('#dcbf90'), step: hex('#bc9862'), rim: hex('#b5563a'),
      drift: hex('#b9813f'), drift2: hex('#d29a52'),
      dust: hex('#f2dcae'), dust2: hex('#dcb87c'),
    },
    deco: 'palms',
    surface: (x, y) => (inDrift(x, y) ? DRIFT : NORMAL),
  },
  roma: {
    hint: 'Hard-packed and fast. The metae bite harder.',
    crowdDensity: 0.86,
    pal: {
      seat: hex('#e6dcc6'), step: hex('#c4b698'), rim: hex('#b5563a'),
      dust: hex('#efe0bc'), dust2: hex('#d6bf90'),
    },
    deco: 'banners',
    surface: () => PACKED,
  },
};
