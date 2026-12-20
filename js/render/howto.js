// The "How to race" card: shown before the first race, from the pause menu, and in practice.
import { panel, text, setFont, wrapLines, COL } from './ui.js';

const ROWS = [
  ['START', 'watch the box', 'The race starts when the white cloth below the box drops. Whip as it falls for a flying start; whip too early and your horses rear.'],
  ['STEER', '← →  or  A D', 'Steer around the turning posts at each end. The faster you go, the wider you turn.'],
  ['WHIP', 'tap or hold ↑ / Space', 'Each crack gives a short surge of speed and costs a chunk of stamina. Hold to keep cracking.'],
  ['REIN IN', 'hold ↓ or S', 'Slows you down and restores stamina fastest. Rein in before a turn and come out of it fresh.'],
  ['STAMINA', 'the bar, top left', 'Recovers whenever you aren\'t whipping. Below the line your horses tire: slower, and they slip in turns.'],
  ['DRAFT', 'follow close', 'Tuck in right behind a rival to recover stamina faster and gain a little speed.'],
  ['SKID', 'dust and red bar', 'Turning too hard at speed kicks up dust and fills the skid bar. Fill it and you crash: ease off or rein in.'],
  ['WALLS', 'spina, posts, wrecks', 'Hitting the central wall, a turning post or a wreck at speed smashes your chariot. The outer wall only slows you, unless you hit it head-on.'],
];

export function drawHowTo(ctx, footer) {
  ctx.fillStyle = 'rgba(29,26,22,0.6)';
  ctx.fillRect(0, 0, 192, 108);
  const x = 20, y = 6, w = 152, h = 96;
  panel(ctx, x, y, w, h);
  text(ctx, 'HOW TO RACE', 96, y + 7.5, 5, COL.black, 'center', 900);

  const descX = x + 52, descW = x + w - 6 - descX;
  let ry = y + 15;
  for (const [label, keys, desc] of ROWS) {
    text(ctx, label, x + 6, ry + 1.4, 2.8, COL.terra, 'left', 700);
    text(ctx, keys, x + 6, ry + 4.8, 2.3, COL.black, 'left', 400);
    setFont(ctx, 2.9, { book: true });
    ctx.fillStyle = COL.black;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    wrapLines(ctx, desc, descW).forEach((l, i) => ctx.fillText(l, descX, ry + 1.4 + i * 3.4));
    ry += 9.4;
  }
  text(ctx, footer, 96, y + h - 5, 2.4, COL.terra, 'center', 700);
}
