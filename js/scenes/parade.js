// The pompa before each race: the chariots wheel round the turn onto the start one at a time, each
// introduced on a slanted panel in its colour, the player last. Purely a show: the race simulation
// isn't running yet, and every chariot ends exactly on its grid spot.
import { project, pointAt, tangentAt, UI_W, W } from '../game/track-geom.js';
import { VS } from '../game/chariot.js';
import { FACTIONS } from '../game/factions.js';
import { RIVALS } from '../game/rivals.js';
import { drawBust, drawSlantPanel, BUST_W } from '../render/portrait.js';
import { text, bannerText, setFont, wrapLines, COL } from '../render/ui.js';
import { input } from '../input.js';
import * as sfx from '../audio.js';

const PW = 62, PH = 48, SLANT = 8, PGAP = 6, PY = 3, TEXT_TOP = 29;
const PX0 = (W - (4 * PW + 3 * PGAP + SLANT)) / 2;
const DRIVE = 1.3;       // seconds for a chariot to come round the turn to its spot
const DROP = 0.35;       // seconds for its panel to drop in
const BACK = 1.05;       // how far back round the track (in track units) each chariot starts
const OUT = 0.4;         // panels lift away at the end
const k2u = UI_W / W;    // tile → UI units

const ease = (f) => 1 - (1 - f) * (1 - f);

export class Parade {
  // quick: a restart after a loss: the chariots are already on the grid; just the panels.
  constructor(scene, { quick = false } = {}) {
    this.scene = scene;
    this.quick = quick;
    const race = scene.race;
    const rivals = race.chariots.filter((c) => !c.isPlayer).sort(() => Math.random() - 0.5);
    const me = scene.game.me;
    this.entries = [...rivals, race.player].map((c, slot) => {
      const r = RIVALS[c.faction];
      const info = c.isPlayer
        ? { name: me.name, sub: `YOU · ${FACTIONS[c.faction].name}`, look: me.look, horses: me.horses }
        : { name: r.name, sub: `${r.epithet} · ${FACTIONS[c.faction].name}`, look: r.look, horses: r.horses };
      const pr = project(c.x, c.y);
      return { c, slot, info, home: { x: c.x, y: c.y, heading: c.heading }, t: pr.t, d: pr.d, shown: false };
    });
    this.stagger = quick ? 0.4 : 1.35;
    this.introEnd = 0.3 + 3 * this.stagger + (quick ? DROP : DRIVE);
    this.time = 0;
    this.taunter = this.entries.find((e) => RIVALS[e.c.faction] === scene.taunt) ?? null;
    if (!quick) for (const e of this.entries) e.c.x = -999; // off stage until their turn
  }

  start(e) { return 0.3 + e.slot * this.stagger; }

  // Returns true when the parade is over. The line-up waits for the player, so there's time to
  // read the cards: a first press skips to it, the next one goes to the start.
  update(dt) {
    if (input.wasPressed('Enter', 'Space') || input.click) {
      if (this.time < this.introEnd) this.time = this.introEnd;
      else if (this.leaveAt === undefined) this.leaveAt = this.time;
    }
    this.time += dt;
    for (const e of this.entries) this.place(e);
    return this.leaveAt !== undefined && this.time >= this.leaveAt + OUT;
  }

  place(e) {
    const c = e.c;
    const s = this.start(e);
    const arrive = s + (this.quick ? 0 : DRIVE);
    if (!this.quick && this.time >= s && this.time < arrive) {
      const f = (this.time - s) / DRIVE;
      const t = e.t - BACK * (1 - ease(f));
      const p = pointAt(t, e.d);
      c.x = p.x; c.y = p.y; c.heading = tangentAt(t);
      c.speed = (1 - f) * 7 * VS;
    } else if (this.time >= arrive || this.quick) {
      c.x = e.home.x; c.y = e.home.y; c.heading = e.home.heading; c.speed = 0;
    }
    // The panel drops as the chariot pulls up; the crowd greets each colour.
    if (!e.shown && this.time >= arrive - DROP * 0.5) {
      e.shown = true;
      this.scene.fans[c.faction].cheer = 2.5;
      this.scene.cheer = Math.max(this.scene.cheer, c.isPlayer ? 0.8 : 0.4);
      sfx.roar(c.isPlayer ? 0.6 : 0.3);
    }
  }

  // Panel offset: drops in from above, lifts away at the end.
  panelY(e) {
    const s = this.start(e) + (this.quick ? 0 : DRIVE) - DROP;
    const din = Math.min(1, Math.max(0, (this.time - s) / DROP));
    const dout = this.leaveAt === undefined ? 0 : Math.min(1, (this.time - this.leaveAt) / OUT);
    if (din <= 0) return null;
    return PY - (1 - ease(din)) * (PH + 8) - ease(dout) * (PH + 8);
  }

  panelX(e) { return PX0 + e.slot * (PW + PGAP); }

  render(buf) {
    for (const e of this.entries) {
      const y = this.panelY(e);
      if (y === null) continue;
      const x = this.panelX(e), color = e.c.color;
      drawSlantPanel(buf, Math.round(x), Math.round(y), PW, PH, SLANT, color, TEXT_TOP);
      drawBust(buf, Math.round(x + SLANT / 2 + (PW - BUST_W) / 2), Math.round(y) + 2, e.info.look, color);
    }
  }

  drawUI(ctx) {
    for (const e of this.entries) {
      const y = this.panelY(e);
      if (y === null) continue;
      const cx = (this.panelX(e) + SLANT * 0.25 + PW / 2) * k2u, top = y * k2u;
      const h = e.info.horses;
      text(ctx, e.info.name, cx, top + 21.8, 3, COL.cream);
      text(ctx, e.info.sub.toUpperCase(), cx, top + 25.1, 1.9, COL.marble, 'center', 400);
      text(ctx, `${h[0]} · ${h[1]}`, cx, top + 27.9, 1.8, COL.cream, 'center', 400);
      text(ctx, `${h[2]} · ${h[3]}`, cx, top + 30.2, 1.8, COL.cream, 'center', 400);
      if (e.c.isPlayer && e.shown) bannerText(ctx, 'YOU', cx + 13, top + 3.5, 3);
    }
    // One rival has a word for you once everyone is out.
    const held = this.time - this.introEnd;
    if (this.taunter && held > 0.3 && this.leaveAt === undefined) {
      const e = this.taunter;
      const cx = (this.panelX(e) + SLANT * 0.25 + PW / 2) * k2u;
      const line = `\u201c${RIVALS[e.c.faction].taunt}\u201d`;
      setFont(ctx, 2.5, { italic: true, book: true });
      const lines = wrapLines(ctx, line, 44);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 6;
      const bx = Math.min(190 - w, Math.max(2, cx - w / 2)), by = (PY + PH) * k2u + 2;
      ctx.globalAlpha = Math.min(1, (held - 0.3) * 4);
      ctx.fillStyle = COL.cream;
      ctx.strokeStyle = COL.black;
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(cx - 2, by); ctx.lineTo(cx, by - 2); ctx.lineTo(cx + 2, by);
      ctx.fill(); ctx.stroke();
      ctx.fillRect(bx, by, w, 3 + lines.length * 3.1);
      ctx.strokeRect(bx, by, w, 3 + lines.length * 3.1);
      ctx.fillRect(cx - 1.6, by - 0.3, 3.2, 0.8);
      setFont(ctx, 2.5, { italic: true, book: true });
      ctx.fillStyle = COL.black;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, bx + 3, by + 3 + i * 3.1));
      ctx.globalAlpha = 1;
    }
    if (this.leaveAt === undefined) {
      ctx.fillStyle = 'rgba(29,26,22,0.7)';
      ctx.fillRect(70, 100, 52, 5);
      text(ctx, this.time < this.introEnd ? 'Enter to skip the parade' : 'Enter to take your place', 96, 102.6, 2.2, COL.cream, 'center', 400);
    }
  }
}
