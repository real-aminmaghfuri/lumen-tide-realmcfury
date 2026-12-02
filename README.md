# Lumen Tide — Best Arcade Game (make.fun)

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/real-aminmaghfuri/lumen-tide-realmcfury/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/real-aminmaghfuri/lumen-tide-realmcfury/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Lumen Tide** is an original arcade game built for the make.fun bounty
`best-arcade-game-20261201-2000` (account @real-mcfury). You are a little
lantern drifting over a bioluminescent tide at night: gather the glow, dodge
the ink, and keep the light alive.

## How to play

- **Move:** WASD / arrow keys, or move the mouse (the lantern follows it).
- **Dash:** SPACE or click. Dashing through an ink hazard **shatters** it for
  bonus points — the risk move pays.
- **Collect:** glowing motes (+10 × combo). Collect quickly to raise the combo
  up to **x8**; getting hit resets it.
- **Surge motes:** golden, worth 150 × combo, but they spawn beside danger.
- **Waves:** every 40 seconds the wave rises; ink gets faster and denser.
- **Lives:** 3 lanterns (top-left corner). Score is at the top centre, the
  wave number top-right. Game over shows the final score.
- **Pause:** P / Esc. **Mute:** M. **Restart:** R / SPACE.

## The idea

One rule learned in ten seconds — *collect light, dodge dark* — spent a
hundred rounds mastering: combo timing, dash-shatter risk, and surge motes
that pay for danger. Everything (art, sounds, music of the waves) is original
and made for this game; sounds are synthesised with WebAudio, no audio files.

## Run the game

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome and play. No network requests:
every file the page loads lives under `game/`.

## Hand in (what main.ts does)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's
copy, unchanged). Run it twice: both runs must write identical bytes.

## Screenshots

`?shot=title|play|wave|over` (with `&seed=N`) stages a scene with the game's
own autopilot and the real rules, then paints it twice and sets
`window.__shotReady`. The four screenshots in `screenshots/` are real renders
of this code, taken in headless Chromium at 1280×720:

| file | scene |
| --- | --- |
| `1-play.jpg` (cover) | gameplay, wave 2 — dense, mid surge grab |
| `2-wave.jpg` | gameplay, wave 4 — thick with ink |
| `3-over.jpg` | game over with the final score |
| `4-title.jpg` | title screen over live gameplay |

Taken with `scripts/shots.mjs` (development tool, not part of the entry):
`node scripts/shots.mjs` serves `game/` and screenshots each `?shot=` scene.
v3 staging picks the liveliest real frame each scene produces (most on
screen, best spread, a fresh `SURGE +N` popup when one happened) — the
cover, wave and game-over shots use seed 4242, the title shot seed 20261202.

## Layout

```
main.ts                  the hand-in program (Node 22, stdlib only)
serve.ts                 local static server (dev convenience)
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/
  index.html             the page
  style.css              page chrome around the canvas
  src/config.js          tuning numbers and colours
  src/random.js          seeded RNG (mulberry32)
  src/audio.js           WebAudio synth SFX
  src/input.js           keyboard + mouse
  src/world.js           the simulation (lantern, motes, ink, waves, combo)
  src/render.js          the canvas painter + HUD + screens
  src/shots.js           screenshot scenes + autopilot
  src/main.js            boot, fixed-step loop, screens
screenshots/            4 real renders of the game
LICENSE                  MIT
README.md                this file
TRANSCRIPT.md            the build session's transcript
```

## Verify

- `node --check` each `src/*.js` (they are ES modules; `node --check` works
  for syntax) — or simply load the page and watch for console errors.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` twice into two directories and
  `diff -r` them: the outputs must be byte-identical.
