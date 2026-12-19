// All sound is synthesized with Web Audio: no files. The context starts on the first key or
// click (browsers block audio before a user gesture). Continuous sounds (hooves, crowd) must be
// asked for every frame; tick() lets them fall silent when no scene asks, e.g. after a race.
const KEY = 'circus-muted';
let ctx = null, master = null, noise = null, snap = null;
let crowdGain = null, crowdFilter = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked: default on */ }

let crowdWant = 0, roarLevel = 0, jeerLevel = 0;
let hoofSpeed = 0, hoofAsked = false, nextBeat = 0, beat = 0;

const VOLUME = 0.55;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    // A limiter, so sharp transients (whip cracks) and pile-ups of sounds never clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.knee.value = 6; limiter.ratio.value = 12;
    limiter.attack.value = 0.002; limiter.release.value = 0.15;
    master.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A whip crack is a tiny sonic boom: an N-shaped pressure wave about 1.5ms long.
    snap = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.003), ctx.sampleRate);
    const sd = snap.getChannelData(0), n1 = ctx.sampleRate * 0.0002, n2 = ctx.sampleRate * 0.0016;
    for (let i = 0; i < sd.length; i++) sd[i] = i < n1 ? i / n1 : i < n2 ? 1 - (2 * (i - n1)) / (n2 - n1) : Math.max(0, -1 + (i - n2) / n1);
    // The crowd: a bed of band-passed noise whose level follows the action.
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'lowpass'; crowdFilter.frequency.value = 900; crowdFilter.Q.value = 0.3;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0;
    src.connect(crowdFilter).connect(crowdGain).connect(master);
    src.start();
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export const audioState = () => ctx?.state ?? 'none';
export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* not persisted */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
}

const live = () => ctx && ctx.state === 'running' && !muted;

// A burst of noise through a filter, with a fast attack and exponential decay.
function burst({ at = 0, dur, type, freq, q = 1, gain, sweepTo }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 1.5, dur + 0.05);
}

function tone({ at = 0, dur, type = 'sine', freq, freqTo, gain, attack = 0.005 }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (freqTo) o.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}

export function crack(vol = 1) {
  if (!live() || vol < 0.03) return;
  // The swish of the lash, the boom as the tip breaks the sound barrier, then the echo off the stands.
  burst({ dur: 0.1, type: 'bandpass', freq: 700, sweepTo: 3500, q: 1.5, gain: 0.08 * vol });
  const t = ctx.currentTime + 0.09;
  const src = ctx.createBufferSource();
  src.buffer = snap;
  // High-passed: the spike's low end is what makes speaker cones pop.
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
  const g = ctx.createGain(); g.gain.value = 0.35 * vol;
  src.connect(hp).connect(g).connect(master);
  src.start(t);
  burst({ at: 0.09, dur: 0.018, type: 'highpass', freq: 4000, gain: 0.3 * vol });
  burst({ at: 0.1, dur: 0.22, type: 'lowpass', freq: 2500, gain: 0.06 * vol });
}

export function crash(vol = 1) {
  if (!live()) return;
  tone({ dur: 0.35, freq: 90, freqTo: 40, gain: 0.8 * vol });
  burst({ dur: 0.7, type: 'lowpass', freq: 1600, sweepTo: 180, gain: 0.7 * vol });
  // Splintering wood: a scatter of short, mid-pitched cracks.
  for (let k = 0; k < 6; k++) burst({ at: 0.04 + Math.random() * 0.35, dur: 0.05, type: 'bandpass', freq: 900 + Math.random() * 1500, q: 3, gain: 0.35 * vol });
}

export function bump(vol = 1) {
  if (!live()) return;
  tone({ dur: 0.12, freq: 120, freqTo: 70, gain: 0.35 * vol });
  burst({ dur: 0.08, type: 'bandpass', freq: 700, q: 2, gain: 0.25 * vol });
}

// A swell from the crowd; level 0..1. Decays back to the murmur in tick().
export function roar(level) { roarLevel = Math.max(roarLevel, level); }

// Boos and whistles, for things going badly for the player; level 0..1.
export function jeer(level) { jeerLevel = Math.max(jeerLevel, level); }

// The crowd's background murmur; call every frame while it should be heard.
export function crowd(level) { crowdWant = Math.max(crowdWant, level); }

// Gallop for the player's team; speed01 0..1. Call every frame while racing.
export function hooves(speed01) { hoofSpeed = speed01; hoofAsked = true; }

export function fanfare() {
  if (!live()) return;
  // A rising major arpeggio on two slightly detuned saws, through a lowpass: a rough brass.
  const notes = [[392, 0, 0.18], [523.3, 0.16, 0.18], [659.3, 0.32, 0.18], [784, 0.5, 0.9]];
  for (const [f, at, dur] of notes) {
    for (const det of [-4, 4]) {
      const t = ctx.currentTime + at;
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      g.gain.setValueAtTime(0.12, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp).connect(g).connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }
}

// One spectator: a voiced shout ("ahh", "hey") through two vowel formants, pitch sliding a little.
const VOWELS = [[750, 1200], [600, 1000], [400, 2000], [500, 1500], [700, 1700]];
function voice(level) {
  const t = ctx.currentTime + Math.random() * 0.05;
  const dur = 0.15 + Math.random() * (0.25 + level * 0.4);
  const f0 = 140 + Math.random() * 220 * (1 + level * 0.3);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.35), t + dur);
  const g = ctx.createGain();
  const peak = (0.006 + 0.02 * level) * (0.4 + Math.random());
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const [f1, f2] = VOWELS[(Math.random() * VOWELS.length) | 0];
  for (const f of [f1, f2]) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
    o.connect(bp).connect(g);
  }
  g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

// A booing spectator: a low 'ooo' that sags in pitch, slower to start and longer than a cheer.
const BOO_VOWELS = [[300, 870], [350, 700], [400, 800]];
function boo(level) {
  const t = ctx.currentTime + Math.random() * 0.08;
  const dur = 0.5 + Math.random() * 0.7;
  const f0 = 95 + Math.random() * 110;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 0.72, t + dur);
  const g = ctx.createGain();
  const peak = (0.01 + 0.025 * level) * (0.5 + Math.random());
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const [f1, f2] = BOO_VOWELS[(Math.random() * BOO_VOWELS.length) | 0];
  for (const f of [f1, f2]) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 5;
    o.connect(bp).connect(g);
  }
  g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

// A derisive two-finger whistle, falling.
function whistle(level) {
  const f = 1800 + Math.random() * 900;
  tone({ at: Math.random() * 0.1, dur: 0.35 + Math.random() * 0.3, freq: f, freqTo: f * 0.7, gain: 0.015 + 0.02 * level, attack: 0.03 });
}

function clap(level) {
  burst({ at: Math.random() * 0.05, dur: 0.02, type: 'bandpass', freq: 1200 + Math.random() * 1200, q: 1.2, gain: 0.03 + 0.05 * level * Math.random() });
}

// Once per frame from the main loop.
export function tick(dt) {
  if (!ctx || ctx.state !== 'running') { crowdWant = 0; hoofAsked = false; return; }
  roarLevel = Math.max(0, roarLevel - dt * 0.35);
  jeerLevel = Math.max(0, jeerLevel - dt * 0.3);
  const level = Math.min(1, crowdWant + roarLevel + jeerLevel);
  const booShare = jeerLevel / (crowdWant + roarLevel + jeerLevel + 1e-6);
  // A soft bed of hubbub, with the character carried by individual voices and claps on top.
  crowdGain.gain.setTargetAtTime(level * 0.1, ctx.currentTime, 0.3);
  crowdWant = 0;
  if (level > 0.02 && !muted) {
    let n = (4 + level * 45) * dt;
    while (n > 0) {
      if (n >= 1 || Math.random() < n) {
        if (Math.random() >= booShare) voice(level);
        else if (Math.random() < 0.12) whistle(level);
        else boo(level);
      }
      n -= 1;
    }
    let k = Math.max(0, roarLevel - 0.4) * 60 * dt; // claps for cheers only
    while (k > 0) { if (k >= 1 || Math.random() < k) clap(level); k -= 1; }
  }

  if (!hoofAsked || hoofSpeed < 0.05 || muted) { hoofAsked = false; nextBeat = 0; return; }
  hoofAsked = false;
  // Four hooves per stride, bunched (da-da-da-dum); strides quicken with speed.
  const stride = 0.9 - 0.5 * hoofSpeed;
  const now = ctx.currentTime;
  if (nextBeat < now) nextBeat = now + 0.02;
  while (nextBeat < now + 0.1) {
    const at = nextBeat - now, vol = 0.25 + 0.45 * hoofSpeed;
    burst({ at, dur: 0.07, type: 'lowpass', freq: 260, gain: vol * (beat === 3 ? 1 : 0.7) });
    tone({ at, dur: 0.06, freq: 85, freqTo: 55, gain: vol * 0.5 });
    nextBeat += beat === 3 ? stride * 0.55 : stride * 0.15;
    beat = (beat + 1) % 4;
  }
}
