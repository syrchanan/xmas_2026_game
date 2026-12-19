# Circus Maximus — Design Doc

A short browser chariot-racing game built as a Christmas gift reveal. The player wins a three-race circuit and the victor's prize is revealed: a copy of *Meditations* by Marcus Aurelius (Gregory Hays translation), which is still in the mail.

- **Player:** my brother. He has read *Meditations* and loved it, and he's into Roman history, reading and coding.
- **Target playtime:** 10–15 minutes.
- **Hard deadline:** playable and deployed by **Dec 24, 2026** (gift is given Dec 25).
- **Hosting:** GitHub Pages, served from a custom subdomain (via `CNAME`).

---

## 1. Guiding principles

1. **Ship something complete early.** Get one fully playable race with the mosaic look working first, then expand. A finished small game beats a half-built big one.
2. **The gift must always be reachable.** Losing a race means retrying, never a dead end. After 3 losses on the same race, quietly lower the difficulty for that race.
3. **No build step, no dependencies.** Use vanilla JS (ES modules) and HTML5 canvas. The repo must be deployable as-is to GitHub Pages.
4. **Historical texture over historical simulation.** Get the details right (factions, spina, lap markers, counter-clockwise racing) but keep the handling arcade-fun.
5. **Personal content is isolated in one config file** so it can be edited without touching game code.

---

## 2. Player flow

```
Title screen
  → Faction select (Green / Blue / Red / White)
  → Race 1: Lugdunum (Lyon) — 3 laps, easy
  → [Interlude choice]        (optional layer, see §8)
  → Race 2: Carthage — 5 laps, medium
  → [Interlude choice]
  → Race 3: Circus Maximus, Rome — 7 laps, hard, Marcus Aurelius in the imperial box
  → Victory → Prize ceremony → Gift reveal
```

- Finishing **1st** advances you. Any other place shows a "Defeat" screen with **Race Again**.
- Laps per race and the AI difficulty for each race live in a `RACES` config array.
- A race should take roughly 1–3 minutes, so the whole run is about 10–15 minutes including retries and interludes.

---

## 3. Visual style: "Living Mosaic"

The whole game looks like a Roman floor mosaic that moves. Real Roman mosaics often showed chariot races (the Lyon circus mosaic is a direct reference), so the style is both distinctive and historically grounded.

### Rendering technique
- Render the game world into an **offscreen low-res buffer**. Suggested size is **192×108 logical tiles** (16:9), tweakable.
- Draw the screen with a **mosaic pass**: each buffer pixel becomes one tile, a square of size `T` px separated by a 1px (or `T/8`) **grout** gap. Use a dark warm grout (`#2a2118`).
- Give each tile a tiny, stable per-tile brightness jitter (±4%, seeded by tile position) so it looks hand-laid rather than flat. The jitter must be **deterministic per tile** so it doesn't flicker.
- Scale `T` to fit the window, using integer tile sizes and letterboxing on a cream marble background.
- The **entire track is visible on one screen**, so there's no camera scrolling. This keeps rendering and AI simple.

### Palette (limited, earthy)
| Role | Color |
|---|---|
| Sand / track | `#d9b77e`, `#c9a26a` |
| Terracotta | `#b5563a` |
| Ochre | `#c8902e` |
| Cream / marble | `#efe6d2` |
| Lapis | `#2f5d8a` |
| Olive | `#6b7a3a` |
| Outline / black | `#1d1a16` |

**Faction colors** (the four historical circus factions):
- *Prasina* (Green) `#3f8a3a`
- *Veneta* (Blue) `#2f5d8a`
- *Russata* (Red) `#a8382b`
- *Albata* (White) `#f2eee4`

### UI
- Menus, HUD and text use carved Roman capitals. Use **Cinzel** (Google Fonts), or a local copy in `/assets/fonts/`.
- Panels are cream marble with laurel or meander (Greek key) borders.
- HUD shows current lap, position (I, II, III, IV in Roman numerals), and the horse stamina bar.
- UI text renders at full resolution, *not* through the mosaic pass, so it stays readable.

---

## 4. The track

A top-down Roman circus, laid out horizontally:

- **Oval track** with straight sides and rounded ends.
- **Spina:** the long central barrier. It is decorated with an **obelisk** in the middle, and holds the lap counters:
  - **Seven eggs** at one end and **seven dolphins** at the other. One dolphin tips down each time the leader completes a lap, which is the authentic Roman lap counter. For races with fewer than 7 laps, show only that many markers.
- **Metae:** turning posts (three conical pillars) at each end of the spina. Hugging them is the fastest line. Hitting them causes a crash.
- **Carceres:** the starting gates at one end. The race starts with the gates opening and a white cloth drop (*mappa*) animation.
- **Direction:** races run **counter-clockwise**, so every turn is a left turn, as in Roman practice.
- **Crowd:** stands around the edge, made of animated colored tiles that ripple when something exciting happens, like a crash, an overtake, or the final lap.
- **Imperial box (*pulvinar*):** on one long side. In Race 3 it holds a mosaic Marcus Aurelius (see §7).

Each race location uses the same track geometry with a different palette or decoration (Lugdunum is greener, Carthage is sandier with palms, Rome is grander with more marble and a bigger crowd).

---

## 5. Racing mechanics

The handling is arcade-style, using simple physics in a top-down view.

### Chariot state
`x, y, heading, speed, stamina (0–1), lane intent, crashed (bool), crashTimer, lapsCompleted, nextCheckpoint`

### Controls
| Key | Action |
|---|---|
| ← / → (or A / D) | Steer |
| ↑ (or W) / Space | **Whip**: speed burst, drains stamina |
| ↓ (or S) | **Rein in**: brake, recovers stamina faster |
| Esc / P | Pause |

**Touch controls** are a stretch goal (§11): on-screen left/right/whip buttons for mobile.

### Rules
- **Cruising** at the base top speed slowly recovers stamina.
- **Whipping** raises the top speed by about 30% and drains stamina. At 0 stamina, whipping does nothing and the horses slow down (exhausted).
- **Cornering:** each chariot has a max safe turn rate that depends on speed. Turning harder than that at speed builds a **skid meter**. If it fills, the chariot crashes (*naufragium*, literally "shipwreck", which is what Romans called it).
- **Outer wall** contact slows the chariot and scrapes it, with no crash unless it's a high-speed head-on hit.
- **Spina / metae** contact at speed causes a **crash**.
- **Chariot-to-chariot** contact transfers momentum sideways. You can deliberately bump rivals toward the wall or the spina. Heavier impacts can crash the weaker party.
- **Crashes:** a crashed chariot stops, spins and leaves a **wreckage obstacle** on the track for the rest of the race. Wreckage slows anyone who drives through it, and hitting it fast can cause a crash.
  - **The player recovers** after about 2 seconds, back on track at reduced speed.
  - **AI chariots that crash are out** of the race. Their wreckage stays.
- **Lap counting** uses ordered checkpoints around the track, so shortcuts or reversing can't fake laps.

### AI rivals
- Three AI chariots, one in each faction the player didn't pick.
- They follow a **waypoint racing line** around the oval, with a per-chariot lane offset and noise.
- Per-race tuning parameters: `skill` (how tightly they take the metae, how well they manage stamina), `aggression` (likelihood of bumping the player), `topSpeedMul`.
- AI whips on straights and eases off before turns, with some deliberate mistakes at lower skill levels.
- Mild rubber-banding: AI far behind gets a small speed boost, and AI far ahead eases off slightly. Keep this subtle.
- AI avoids wreckage, though at lower skill it sometimes fails to.

---

## 6. Game screens

1. **Title:** "CIRCVS MAXIMVS" in Cinzel over the mosaic track with idle AI chariots racing in the background. Buttons: **Begin**.
2. **Faction select:** four banners. The player's choice sets their chariot color.
3. **Race intro card:** location name, number of laps, and a one-line flavor text.
4. **Race:** as described above. Countdown, then the mappa drops.
5. **Results:** finishing order. Shows **Continue** if the player won, or **Race Again** if not.
6. **Interlude** (optional layer): see §8.
7. **Final victory → Prize ceremony → Reveal:** see §9.

---

## 7. Marcus Aurelius easter egg

In Race 3 (Rome), Marcus sits in the imperial box looking unimpressed. Occasionally a speech bubble appears above him. Use the **George Long translation (1862, public domain)** for any quoted text. **Do not use text from the Hays translation** because it is under copyright. Paraphrased or original lines in his voice are fine too.

The anchor joke comes from Book I, where Marcus thanks his tutor for teaching him not to support either faction at the circus. Long's wording:

> "From my governor, to be neither of the green nor of the blue party at the games in the Circus…"

Suggested triggered bubbles (keep them short):
- Race start: *"I was taught to be neither Green nor Blue."*
- Player crashes: *"It is not the thing that disturbs you, but your judgement of it."* (paraphrase)
- Player overtakes: a mild, unimpressed line.
- Final lap: *"All of this will soon be forgotten."* (paraphrase of a recurring theme)

He should be subtle: just a wink for someone who has read the book.

---

## 8. Interludes (optional layer — build after the core is done)

Between races, show a single **choice card** in the same marble UI. These are short decisions with small mechanical effects that carry into the next race. Implement this as a separate module behind a flag (`ENABLE_INTERLUDES`) so it can be cut if time runs short.

Each card has a title, a short scenario and 2–3 choices, each with an effect.

Example cards:
- **A Rival's Offer.** A Blue stablemaster offers a purse of silver to lose the next race. *Refuse* (no effect) / *Accept and race anyway* (an AI rival gets more aggressive toward you).
- **Tired Horses.** *Rest them* (start the next race with full stamina and faster recovery) / *Train harder* (+5% top speed, slower stamina recovery).
- **The Haruspex.** A priest offers to read the omens. *Make an offering* (one free crash recovery that keeps your speed) / *Decline* (nothing).
- **New Wheels.** *Light wheels* (faster, more prone to skidding) / *Iron-rimmed wheels* (slower, sturdier in collisions).

Effects are simple multipliers or flags applied to the player's chariot stats for the next race.

---

## 9. Prize ceremony & gift reveal

This is the most important part of the game. Polish it.

1. After winning Race 3, the crowd tiles erupt and the screen holds on the cheering circus.
2. **Prize ceremony:** text reads something like *"The Emperor summons the victor."* The player's chariot drives to the imperial box. Traditional victor's prizes appear: a **palm branch** and a **laurel wreath**.
3. Marcus speaks one final line. For example: *"You have won. But the true prize is still on the road from the provinces…"* (it's in the mail).
4. **Mosaic reveal:** all screen tiles **scatter outward** and then **fly back in to form the book cover**. The cover image is sampled into the mosaic grid and each tile animates to its target position and color, eased over about 2–3 seconds.
5. Beneath the mosaic cover, in Cinzel:
   - **MEDITATIONS**
   - *Marcus Aurelius — translated by Gregory Hays*
   - The edition description (from config).
   - "Arriving soon" or a delivery date line (from config).
6. Then a **personal note** fades in. It is written in the style of *Meditations* Book I ("From my brother I learned…"). The text comes from config.
7. A **Play Again** button sits subtly in a corner.

### Assets for the reveal
- `assets/cover.jpg`: a photo or scan of the edition I bought. I'll supply this; use a placeholder until then.
- The cover is sampled at the logical buffer resolution for the mosaic version. Optionally, cross-fade to the full-resolution image at the end so it's crisp.

---

## 10. Config & content (personal stuff lives here)

`js/config.js`:

```js
export const GIFT = {
  // Encoded so the reveal isn't readable by casually viewing source.
  // Use simple base64 (btoa / atob) for all reveal strings.
  title: "TUVESVRBVElPTlM=",              // "MEDITATIONS"
  subtitle: "<base64 of 'Marcus Aurelius — translated by Gregory Hays'>",
  edition: "<base64 of edition description>",   // TODO: fill in
  arrival: "<base64 of 'Arriving soon'>",        // TODO: fill in
  note: "<base64 of personal note>",             // TODO: I'll write this
  coverImage: "assets/cover.jpg",
};

export const RACES = [
  { name: "LVGDVNVM", laps: 3, ai: { skill: 0.4, aggression: 0.2, topSpeedMul: 0.92 } },
  { name: "CARTHAGO", laps: 5, ai: { skill: 0.6, aggression: 0.4, topSpeedMul: 0.97 } },
  { name: "ROMA",     laps: 7, ai: { skill: 0.8, aggression: 0.6, topSpeedMul: 1.00 } },
];

export const ENABLE_INTERLUDES = true;
export const DEBUG = false; // shows checkpoints and the racing line, plus a skip-to-reveal key
```

- Add a tiny helper script (`tools/encode.html` or a note in the README) to base64-encode strings for config.
- **Spoiler safety:** the reveal strings and the cover filename should not appear in plain text anywhere in the shipped code. Base64 is enough, because the point is to stop accidental spoilers, not determined hackers. Hiding an easter egg in the dev-tools console for him to find is welcome, since he codes.
- A `?debug=1` URL flag enables `DEBUG`, including a key to jump straight to the reveal for testing.

---

## 11. Audio (stretch)

Synthesize all audio with the **Web Audio API**, with no audio files needed:
- Hoof rumble that scales with speed.
- Whip crack.
- Crash crunch.
- Crowd roar swells on overtakes, crashes and the final lap.
- A short fanfare on victory.

Include a mute toggle, and start audio only after the first user interaction.

---

## 12. Technical structure

```
/
├── index.html
├── CNAME                 # custom subdomain (I'll fill in)
├── README.md
├── DESIGN.md             # this file
├── css/
│   └── style.css
├── js/
│   ├── main.js           # boot, game loop, screen/state machine
│   ├── config.js         # personal content + race tuning
│   ├── render/
│   │   ├── mosaic.js     # low-res buffer → mosaic tile pass
│   │   ├── track.js      # draws circus, spina, metae, crowd, lap markers
│   │   └── ui.js         # HUD, menus, marble panels, text
│   ├── game/
│   │   ├── chariot.js    # physics, stamina, crash logic
│   │   ├── ai.js         # racing line + AI behaviour
│   │   ├── race.js       # race setup, checkpoints, laps, finishing
│   │   ├── track-geom.js # oval geometry, walls, spina, waypoints
│   │   └── collisions.js
│   ├── scenes/
│   │   ├── title.js
│   │   ├── faction.js
│   │   ├── interlude.js
│   │   ├── results.js
│   │   └── reveal.js     # prize ceremony + mosaic cover reveal
│   ├── audio.js
│   └── input.js          # keyboard (+ touch stretch)
└── assets/
    ├── cover.jpg         # placeholder until supplied
    └── fonts/
```

- **Game loop:** `requestAnimationFrame` with a **fixed-timestep** update (e.g. 60 Hz) and decoupled rendering.
- **Scenes:** a simple state machine (`title → faction → raceIntro → race → results → interlude → … → reveal`).
- **Local dev:** `python3 -m http.server` from the repo root (ES modules need a server).
- **Deploy:** GitHub Pages from the `main` branch root, with a `CNAME` file for the custom subdomain.
- **Target browsers:** current desktop Chrome, Firefox and Safari. Mobile is a stretch goal.

---

## 13. Milestones

| # | Goal | Done when |
|---|---|---|
| **M1** | **One playable race** | Mosaic render pass works. Track is drawn with spina, metae and lap markers. Player chariot drives with whip and stamina. 3 AI rivals race. Laps count, crashes work, there's a finish and results screen. |
| **M2** | **Full circuit + reveal** | Title and faction select. 3 races with rising difficulty. Retry on loss, with the auto-ease after 3 losses. Prize ceremony and mosaic cover reveal with config-driven text. |
| **M3** | **Interludes + Marcus** | Interlude cards between races (behind the flag). Marcus in the imperial box with speech bubbles in Race 3. Crowd reactions. |
| **M4** | **Polish** | Synthesized audio, screen shake on crashes, dust particles (as tiles), mute toggle, touch controls, dev-console easter egg. |

**Priority:** M1 and M2 are required. M3 is strongly wanted. M4 is nice to have. If time gets tight, cut from the bottom.

---

## 14. Feel & tuning notes

- Race 1 should be **winnable on a first try** by someone who has never played. It teaches steering, the whip and cornering.
- Race 3 should feel tense but winnable within 2–4 attempts.
- The metae corners are where the skill lives: taking them tight and fast is the whole game, and getting it wrong should be dramatic and funny, not frustrating.
- A single race should never last more than about 3 minutes.
- Keep text short everywhere. He should spend his time racing, not reading.

---

## 15. Open items (owner: me)

- [ ] Photo of the actual edition → `assets/cover.jpg`
- [ ] Edition description line
- [ ] Arrival line / expected delivery date
- [ ] Personal note, "From my brother I learned…" style
- [ ] Subdomain for `CNAME`

---

## 16. Backlog (later in the roadmap)

- **Differentiate the three races more.** Right now they share geometry and look, differing only in laps and AI tuning. Ideas: per-location palettes and decoration (§4), track-specific hazards or quirks, and a bigger crowd and grander marble for Rome.
- **More UX polish** beyond the M1 basics.
