# Circus Maximus

A browser chariot-racing game in a "living mosaic" style: three races across the Roman world, ending in a prize ceremony that reveals a gift.

## Run locally

ES modules need a server. This one turns off browser caching so edits show up on a normal reload:

```sh
python3 tools/serve.py
```

Then open <http://localhost:8000>.

## Controls

| Key | Action |
|---|---|
| ← / → (A / D) | Steer |
| ↑ (W) / Space | Crack the whip: a short surge for a chunk of stamina. Tap for single cracks, hold to keep cracking |
| ↓ (S) | Rein in: brake, recovers stamina faster |
| ↑ / Space at the start | The race starts when the white cloth (the mappa) drops below the box of honour. Whip as it falls for a flying start; too early and your horses rear |
| Enter | Skip the parade before a race, then take your place on the start |
| P / Esc | Pause (H from the pause menu shows how to race) |
| T (title screen) | Practice: a training ground with lessons |
| M | Mute / unmute (also the speaker icon, bottom right; remembered between visits) |

## Debug

Add `?debug=1` to the URL (or set `DEBUG` in `js/config.js`):

- Checkpoints and the AI racing lines are drawn on the track.
- **F** during a race hands the player the win (jumps to the results screen).
- **R** on the title screen or during a race jumps to the prize ceremony and reveal.
- `?debug=1&race=3` starts at a given race (1–3), with its parade; add `&noparade=1` to skip the parade; `?debug=1&reveal=1` starts at the ceremony; `?debug=1&practice=1` opens the practice ground.
- Enter or a click skips ahead through the ceremony.
- `?debug=1&interlude=2` opens the interlude before race 2 (or 3); add `&event=haruspex` for a specific event. **N** cycles through every event.
- **V** during a race starts the crowd wave.
- **T** during a race makes the crowd throw flowers, coins, a palm and a cabbage.

## Reveal content

The reveal strings in `GIFT` in `js/config.js` are base64 (UTF-8) so they aren't readable in the source. Open `tools/encode.html` (through the local server) to encode new text. `coverImage` is the encoded path to the cover photo; until that file exists a generated placeholder cover is used. Ceremony lines (`CEREMONY`), Marcus's lines in the last race (`MARCUS`) and what the governors say at the other venues, plus every dignitary's verdict on your race (`BOX`), are plain text.

## Balance

`node tools/sweep.mjs` races a skilled bot (skill 0.8) for every faction on every race, and with every interlude choice, then checks the win rates against the allowed bounds (they're at the top of the script). It takes a few minutes and exits non-zero if anything is out of bounds. Rerun it after changing AI settings, faction traits, rival habits, interlude effects or handling.

## Tuning

Race laps and AI difficulty live in `RACES` in `js/config.js`. Handling constants are in `PHYS` in `js/game/chariot.js`.

Interlude events, their stories and their effects are in `EVENTS` in `js/game/events.js`; the effect lines shown to the player are generated from the numbers. Their illustrations are in `js/render/vignettes.js`. Set `ENABLE_INTERLUDES` to `false` to skip them.

Faction traits (small bonuses and drawbacks, for the player and rival chariots alike) are in `FACTIONS` in `js/game/factions.js`; the lines on the faction-select banners are generated from them.

Each race's venue (`site` in `RACES`) sets its palette, decoration and track quirk in `SITES` in `js/game/sites.js`: soft turf at Lugdunum's outer edge, sand drifts at Carthago, a fast hard-packed track at Roma.

The rival charioteers, their faces, horses, pre-race taunts and driving habits are in `RIVALS` in `js/game/rivals.js`. The player gets a random name, face and team of horses each new game (`js/game/charioteers.js`); faces are built from the parts listed in `PARTS` and drawn by `js/render/portrait.js`. The habits are balanced: rerun the balance sweep after changing them.

All sound is synthesized in `js/audio.js` (no audio files); it starts on the first key press or click.

Mosaic fineness is `SCALE` in `js/game/track-geom.js`: the grid is 192×108 × `SCALE` tiles. The track and speeds scale with it, but chariot sprites stay the same number of tiles, so a higher `SCALE` means relatively smaller chariots. `SPEED_MUL` in `chariot.js` sets overall pace relative to the track.
