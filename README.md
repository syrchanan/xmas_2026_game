# Circus Maximus

A browser chariot-racing game in a "living mosaic" style. See `DESIGN.md` for the full design.

## Run locally

ES modules need a server:

```sh
python3 -m http.server
```

Then open <http://localhost:8000>.

## Controls

| Key | Action |
|---|---|
| ← / → (A / D) | Steer |
| ↑ (W) / Space | Whip: faster, drains stamina |
| ↓ (S) | Rein in: brake, recovers stamina faster |
| P / Esc | Pause |

## Debug

Add `?debug=1` to the URL (or set `DEBUG` in `js/config.js`):

- Checkpoints and the AI racing lines are drawn on the track.
- **F** during a race hands the player the win (jumps to the results screen).
- `?debug=1&race=3` starts at a given race (1–3).

## Tuning

Race laps and AI difficulty live in `RACES` in `js/config.js`. Handling constants are in `PHYS` in `js/game/chariot.js`.

Mosaic fineness is `SCALE` in `js/game/track-geom.js`: the grid is 192×108 × `SCALE` tiles. The track and speeds scale with it, but chariot sprites stay the same number of tiles, so a higher `SCALE` means relatively smaller chariots. `SPEED_MUL` in `chariot.js` sets overall pace relative to the track.
