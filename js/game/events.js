// Interlude events: a short story with 2–3 choices, whose effects last for the next race.
import { FACTIONS, FACTION_IDS } from './factions.js';

// Effects, all optional. Multipliers unless noted.
//   you:    speed, grip, recover, sturdy, crack (whip cost), blessed (bool), stamina (start, absolute)
//   rivals: speed, grip, recover, sturdy, mistakes, aggression, delay (seconds late off the gate)
//   rival:  same as rivals, for the one stable named in the story as {rival}
// Every event has a stronger option with a cost; most have a modest safe one; some aim at rivals.
export const EVENTS = [
  {
    id: 'tired', title: 'Tired Horses', art: 'horses',
    story: 'The road was long and your team stands heavy-headed in the stalls. The trainer shrugs: rest them, or work them hard and trust their hearts.',
    choices: [
      { label: 'Rest them', you: { recover: 1.12 }, outcome: 'They sleep like senators.' },
      { label: 'Train harder', you: { speed: 1.03, recover: 0.75 }, outcome: 'They come back lean, fast and short of breath.' },
    ],
  },
  {
    id: 'wheels', title: 'New Wheels', art: 'wheels',
    story: 'A wheelwright from Ostia has set up beside the stables. He taps your old wheels and tuts, then shows you his own: some light as wicker, some rimmed in iron.',
    choices: [
      { label: 'Keep your own', you: { grip: 1.05 }, outcome: 'You know every creak of them.' },
      { label: 'Light wheels', you: { speed: 1.03, grip: 0.9 }, outcome: 'Fast, and they skitter on the turns.' },
      { label: 'Iron-rimmed wheels', you: { sturdy: 1.5, speed: 0.985 }, outcome: 'Heavy. Let them try to ram you now.' },
    ],
  },
  {
    id: 'haruspex', title: 'The Haruspex', art: 'haruspex',
    story: 'A priest with ink-stained fingers offers to read the omens before the race. A dove for a small blessing. A white bull, he says, and the gods themselves will catch you.',
    choices: [
      { label: 'Offer a dove', you: { grip: 1.05 }, outcome: 'The omens are fair.' },
      { label: 'Sacrifice a white bull', you: { blessed: true, stamina: 0.5 }, outcome: 'The gods are watching. Your horses saw it all and are rattled.' },
      { label: 'Decline', outcome: 'You trust your own hands.' },
    ],
  },
  {
    id: 'offer', title: "A Rival's Offer", art: 'offer',
    story: "Outside the stables a {rival} groom catches your sleeve. His master, he whispers, would pay handsomely to see you finish second. The purse is already in his hand.",
    choices: [
      { label: 'Refuse him', you: { recover: 1.1 }, outcome: 'You sleep well.' },
      { label: 'Take the silver, race anyway', you: { speed: 1.015 }, rival: { aggression: 3 }, outcome: 'The finest oats in the province. The {rival} stable will not forget.' },
    ],
  },
  {
    id: 'linchpin', title: 'The Stable Boy', art: 'boy',
    story: "A barefoot boy who mucks out the {rival} stalls says he could loosen a linchpin tonight. Nobody would know. He holds out a grubby hand.",
    choices: [
      { label: 'Pay him', rival: { sturdy: 0.6, mistakes: 2 }, outcome: 'Something rattles in the {rival} chariot.' },
      { label: 'Send him away', you: { recover: 1.1 }, outcome: 'Your conscience is lighter than your purse.' },
    ],
  },
  {
    id: 'curse', title: 'The Curse-Tablet Seller', art: 'curse',
    story: 'A hooded woman sells lead tablets scratched with curses, to be nailed up where your rivals will race. "One for luck," she says. "Three, for certainty."',
    choices: [
      { label: 'Buy one', rivals: { mistakes: 1.5 }, outcome: 'You nail it up by the starting gates.' },
      { label: 'Buy three', rivals: { mistakes: 2.5 }, you: { grip: 0.94 }, outcome: 'The gods notice greed.' },
      { label: 'Walk on', outcome: 'Curses have a way of coming home.' },
    ],
  },
  {
    id: 'auriga', title: 'A Famous Auriga', art: 'auriga',
    story: 'An old champion with a thousand wins and a limp watches you exercise the team. He could spare you an hour of advice, or a whole hard day.',
    choices: [
      { label: "An hour's advice", you: { grip: 1.06 }, outcome: '"Look where you want to go."' },
      { label: "A day's hard drilling", you: { grip: 1.08, speed: 1.01, recover: 0.75 }, outcome: 'Sharp hands, sore horses.' },
    ],
  },
  {
    id: 'grain', title: 'The Grain Merchant', art: 'grain',
    story: 'A grain ship has docked with the best barley in the empire. The merchant will sell you a few sacks, or the whole cargo, if you want to leave the other stables with nothing.',
    choices: [
      { label: 'Buy a few sacks', you: { recover: 1.12 }, outcome: 'Good barley.' },
      { label: 'Corner the market', you: { recover: 1.12 }, rivals: { recover: 0.94, aggression: 1.6 }, outcome: 'The other stables go hungry, and they know who to blame.' },
    ],
  },
  {
    id: 'starter', title: "The Starter's Palm", art: 'starter',
    story: 'The official who drops the mappa is a man of modest means and flexible principles. A coin might make him slow to open the other gates. A purse, slower still.',
    choices: [
      { label: 'A coin', rivals: { delay: 0.1 }, outcome: 'He winks.' },
      { label: 'A purse', rivals: { delay: 0.15, aggression: 3 }, outcome: 'The others see the gates stick. They are furious.' },
      { label: 'Refuse', outcome: 'You will win it fairly.' },
    ],
  },
  {
    id: 'night', title: 'The Night Before', art: 'feast',
    story: 'Your stablemates are roasting a pig and opening the good wine. They insist you join them. The horses, at least, will be well rested.',
    choices: [
      { label: 'Sleep early', you: { crack: 0.95 }, outcome: 'A clear head and a steady whip hand.' },
      { label: 'Feast with the stable', you: { crack: 0.75, speed: 0.975 }, outcome: 'The stable would ride through fire for you. You feel heavy.' },
    ],
  },
  {
    id: 'water', title: 'Watering the Track', art: 'water',
    story: 'The magistrate asks the charioteers whether the sand should be watered before the race. Wet sand grips; dry sand slides. Everyone else wants it watered.',
    choices: [
      { label: 'Water it', you: { grip: 1.1 }, rivals: { grip: 1.05 }, outcome: 'Firm sand for everyone.' },
      { label: 'Argue for dry sand', you: { grip: 0.97 }, rivals: { grip: 0.94 }, outcome: 'It will be slippery. You have practised.' },
    ],
  },
  {
    id: 'wager', title: 'A Wager', art: 'wager',
    story: 'In the tavern a merchant laughs at your chances and slaps down a heavy bet against you. The whole room turns to see what you will do.',
    choices: [
      { label: 'Bet on yourself', you: { speed: 1.03, grip: 0.9 }, outcome: 'You will drive like a madman.' },
      { label: 'Bet nothing', you: { grip: 1.04 }, outcome: 'You let the merchant laugh.' },
    ],
  },
];

export const eventById = (id) => EVENTS.find((e) => e.id === id);

// Picks an event not yet seen this run, and the rival stable it names.
export function drawEvent(rng, used, playerFaction) {
  const pool = EVENTS.filter((e) => !used.includes(e.id));
  const ev = (pool.length ? pool : EVENTS)[Math.floor(rng() * (pool.length || EVENTS.length))];
  const rivals = FACTION_IDS.filter((f) => f !== playerFaction);
  return { event: ev, rival: rivals[Math.floor(rng() * rivals.length)] };
}

export const fillRival = (str, rival) => str.replaceAll('{rival}', FACTIONS[rival].label);

const pct = (m) => `${m > 1 ? '+' : '−'}${Math.round(Math.abs(m - 1) * 100)}%`;

// Effect lines for a choice: { text, good } where good is from the player's point of view.
export function effectLines(choice, rival) {
  const out = [];
  const y = choice.you || {};
  if (y.speed) out.push({ text: `${pct(y.speed)} top speed`, good: y.speed > 1 });
  if (y.grip) out.push({ text: `${pct(y.grip)} grip in turns`, good: y.grip > 1 });
  if (y.recover) out.push({ text: `${pct(y.recover)} stamina recovery`, good: y.recover > 1 });
  if (y.sturdy) out.push({ text: `${pct(y.sturdy)} sturdiness in collisions`, good: y.sturdy > 1 });
  if (y.crack) out.push({ text: `whip cracks cost ${Math.round((1 - y.crack) * 100)}% less`, good: true });
  if (y.blessed) out.push({ text: 'one crash forgiven', good: true });
  if (y.stamina) out.push({ text: 'start with half stamina', good: false });
  const them = (who, r) => {
    if (r.speed) out.push({ text: `${who}: ${pct(r.speed)} top speed`, good: r.speed < 1, rival: true });
    if (r.grip) out.push({ text: `${who}: ${pct(r.grip)} grip`, good: r.grip < 1, rival: true });
    if (r.recover) out.push({ text: `${who}: ${pct(r.recover)} stamina recovery`, good: r.recover < 1, rival: true });
    if (r.sturdy) out.push({ text: `${who}: ${pct(r.sturdy)} sturdiness`, good: r.sturdy < 1, rival: true });
    if (r.mistakes) out.push({ text: `${who}: ${r.mistakes}× the mistakes`, good: true, rival: true });
    if (r.delay) out.push({ text: `${who}: leave the gate ${r.delay}s late`, good: true, rival: true });
    if (r.aggression) out.push({ text: `${who}: ram you ${r.aggression >= 2 ? 'far ' : ''}more often`, good: false, rival: true });
  };
  if (choice.rivals) them('Rivals', choice.rivals);
  if (choice.rival) them(FACTIONS[rival].label, choice.rival);
  if (!out.length) out.push({ text: 'no effect', good: null });
  return out;
}

// boon: { id, choice, rival } as stored on the game for one race.
export function boonChoice(boon) {
  return eventById(boon.id).choices[boon.choice];
}

export function applyChoice(boon, race) {
  const ch = boonChoice(boon);
  const y = ch.you || {};
  const p = race.player;
  p.topSpeedMul *= y.speed ?? 1;
  p.grip *= y.grip ?? 1;
  p.recoverMul *= y.recover ?? 1;
  p.sturdiness *= y.sturdy ?? 1;
  p.crackCostMul *= y.crack ?? 1;
  if (y.blessed) p.blessed = true;
  if (y.stamina) p.stamina = y.stamina;
  for (const ai of race.ais) {
    if (ch.rivals) applyRival(ai, ch.rivals);
    if (ch.rival && ai.c.faction === boon.rival) applyRival(ai, ch.rival);
  }
}

function applyRival(ai, r) {
  const c = ai.c;
  c.topSpeedMul *= r.speed ?? 1;
  c.grip *= r.grip ?? 1;
  c.recoverMul *= r.recover ?? 1;
  c.sturdiness *= r.sturdy ?? 1;
  ai.mistakeMul *= r.mistakes ?? 1;
  // A floor so 'rams you more' still means something once losses have eased the rivals.
  if (r.aggression) ai.aggression = Math.min(2, Math.max(ai.aggression, 0.25) * r.aggression);
  ai.startDelay += r.delay ?? 0;
  ai.holdUntil += r.delay ?? 0;
}
