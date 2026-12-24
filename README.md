# Embervale — The Sunken Crown

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nunfixx/open-world-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nunfixx/open-world-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world adventure on one golden-hour island. Cross Embervale
on foot or by sail-driven **wind-cart** through five zones — Ember Village,
Whisperwood forest, Mirror Lake, the eastern dunes and snow-capped
Frostpeak — visiting nine named landmarks: Gullspire Light, Crownspire
Keep, Old Mill Hill, the Sunshrine, Tideharbor and more.

Five chained quests carry you across the whole map: take Elder Maren's
request, gather five sun shards in the forest, relight the lighthouse,
cross the desert to light the Sunshrine beacon, and return the crown gem
to the Keep. A quest tracker, objective beacon, edge arrow, minimap with
route line, and a full parchment map (M) always show the way. Wander
freely between quests: swim the shallows, collect coins along the roads,
and meet the islanders and their sheep.

Everything is procedural — terrain, biomes, roads, buildings, characters
and sound are generated in code. No assets, no network, no build step.

## How to play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts        # then open http://localhost:8080
```

Press **Enter** on the title screen, then follow the quest tracker.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move (drive/steer in the wind-cart) |
| Shift | Sprint (stamina) |
| E | Ride / step off the wind-cart |
| M or Tab | Full map with quest route |
| P / Esc | Pause |
| 0 | Mute |
| R | New journey (on the completion screen) |

## Entry layout

- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/` — the playable game (plain JS modules, canvas, WebAudio)
  - `src/world.js` — island, biomes, landmarks, roads, quest chain
  - `src/sim.js` — pure simulation (movement, cart, quests, NPCs)
  - `src/render.js` — renderer, HUD, minimap, map screen
  - `src/main.js`, `src/input.js`, `src/audio.js`, `src/shots.js`, `src/rng.js`
- `screenshots/` — four genuine renders of the shipped code
- `tools/` — headless play-test and screenshot capture scripts

Local check: `MAKEFUN_OUTPUT_DIR=out node main.ts`
