# Firefly Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/irawananis3-pixel/mini-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/irawananis3-pixel/mini-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A night garden of bamboo hedges. You are the lantern keeper: carry your
lantern through a procedurally grown maze, gather fireflies and lamp oil to
keep the light alive, dodge the guardian bats, fetch the golden key on the
deeper levels, and reach the glowing **EXIT** gate before your oil runs out.

Every run is timed and counted — time, steps, fireflies and score — and your
garden map **fills in only where you have explored**, so wrong turns really
cost you: the clock keeps ticking, every step docks your score, and your
lantern's light (and your view) slowly shrinks until you refill it.

## How to play

1. Pick a garden on the title screen (or press `1`, `2`, `3`).
2. Walk the hedge maze toward the golden **EXIT** gate, marked with a star
   on your minimap. The route is up to you — the map only reveals corridors
   you have actually visited.
3. Collect **fireflies** (+150 score, +lantern oil) and **oil flasks**
   (+38 oil) to keep your light burning. If the lantern dies, the run ends.
4. From level 2 the gate is **locked**: find the **golden key** hidden in a
   far dead end first.
5. **Guardian bats** patrol the corridors. Getting caught costs +8 seconds
   and a chunk of lantern oil, and sends you back to your last safe corner.
6. Reach the gate for a time bonus, a lantern bonus and a 1–3 star rating.

### Levels

| Level | Garden | Size | Bats | Gate |
|-------|--------|------|------|------|
| 1 | Little Garden | 15×11 | 1 | open |
| 2 | Bamboo Grove | 21×15 | 2 | locked — find the key |
| 3 | The Grand Labyrinth | 27×19 | 3 | locked — find the key |

Each garden is grown fresh from a random seed with a recursive-backtracker
generator (plus a few knocked-through loops), so no two runs share a layout.
The exit is placed at the cell farthest from the entrance by walking
distance, and treasure hides preferentially in dead ends.

## Controls

- **WASD / arrow keys** — walk (smooth movement with wall sliding)
- **Shift** — run (faster, but burns lantern oil faster)
- **Mouse click** — click any path and the keeper walks there automatically
  along the shortest route; hover highlights the target cell
- **P / Esc** — pause · **M** — mute · **R** — restart level
- **Enter / Space** — start, next level, or retry, depending on the screen

Sound is fully synthesised with WebAudio (footsteps, firefly chimes, key
jingle, bat squeaks, win/lose stingers) — there are no audio files, and the
game makes no network requests at all.

## Run it

Static files, no build step. Either open `game/index.html` in a desktop
browser, or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

`node main.ts` is the make.fun hand-in program: it copies `game/` and
`screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes
`dossier.json` using the vendored `vendor/makefun-game.ts`.

Screenshot mode is built into the game: `?shot=cover|start|exit|win&seed=N`
plays a deterministic solver run (gathering fireflies, fetching the key,
reaching the gate) so screenshots are real renders of real gameplay.
`?test=1` solves all three levels headlessly and reports the results in the
DOM.

## Files

- `game/index.html`, `game/style.css` — page shell (one canvas)
- `game/src/config.js` — levels, tuning, palette
- `game/src/rng.js` — seeded RNG (mulberry32) and cell hashing
- `game/src/maze.js` — maze generation, BFS pathfinding, tile solidity
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sound bank
- `game/src/render.js` — garden, lantern glow, fog-of-war minimap, HUD, screens
- `game/src/shots.js` — deterministic screenshot solver mode
- `game/src/main.js` — game state, simulation, bats, pickups, scoring
- `main.ts` — hand-in program (copies game + screenshots, writes dossier)
- `serve.ts` — tiny static server for local play
- `shots.json` — screenshot list and the queries that produce them
- `screenshots/` — real renders of the game
- `vendor/makefun-game.ts` — make.fun kit library (unchanged)

## License

MIT — see [LICENSE](LICENSE).
