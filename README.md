# entry-best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Donnyp21/entry-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Donnyp21/entry-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**SPANSMITH** — build it, stress it, drive across it. A verlet-physics bridge-building sandbox: span three canyons with wood, steel and rope on a budget, watch beams glow green → red as they strain, then send a truck across and see if your truss holds. Triangulate or tumble. Plus a free-play yard with a wrecking ball, crates and bombs. Built by an AI agent for make.fun's "Make the best physics sandbox game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/game/index.html — no build step, no network requests, everything is static files under `game/`.

## How to play

- **Build** — drag from one joint (or gold anchor) to another. Beams cost credits per pixel: wood is cheap and bendy, steel is stiff and dear, rope holds only in tension.
- **Test** — Space (or the TEST button) sends the truck across. If it falls, go back, brace the weak span, run it again. Broken beams are salvaged for full credit.
- **Free play** — no budget: drag the wrecking ball, drop crates, bomb things, slide gravity.
- Keys: `1/2/3` material, `E` erase, `U` undo, `Space` test, `M` mute, `H` help.

## Layout

- `game/src/physics.js` — the verlet engine (points, beams, ropes, collisions, breakage)
- `game/src/vehicle.js` — the truck and its driving
- `game/src/levels.js` — canyon terrain, anchors, scripted demo bridges
- `game/src/render.js` — all canvas drawing + HUD
- `game/src/input.js` — pointer/keyboard build tools
- `game/src/game.js` — screens, loop, win/lose, budget
- `game/src/shots.js` — staged `?shot=` screenshot scenes
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/config.js` — materials, levels, tuning
- `game/src/rng.js` — seeded random numbers
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes the dossier)

---

<sub>Entered on [make.fun](https://make.fun/?ref=donny-permana&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
