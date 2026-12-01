# Sunpatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/ming35753-g/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/ming35753-g/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A whole year in the garden — four seasons, six crops, aphids, weeds, rain and bees. Plant seeds, water the beds, harvest ripe crops, sell your basket at the market stall, and finish every season's goal before winter ends. Sunflowers bring bees that help every crop grow faster; rain waters every bed for free; out-of-season crops grow slowly, so plant with the calendar in mind.

## How to play

- **Plant:** click a seed card, then click an empty bed. Each crop has its own schedule (2–5 days) and season.
- **Water:** pick the watering can and click a bed. Crops only grow overnight on moist soil; dry soil wilts a crop after 2 dry days, and watering saves it.
- **Harvest:** click a ripe crop (glowing gold) with the hand to put it in your basket.
- **Sell:** sell the basket at the market stall for coins, then buy more seeds.
- **Pests & weeds:** squash aphids with the hand (or spray them), shovel weeds off empty beds before planting.
- **Win:** survive all 16 days and finish every season's harvest goal. Go bankrupt if you run out of coins, seeds and crops with nothing to sell.
- **Keys:** `M` mute, `P` pause. `?seed=N` picks the year's seed.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, just static files under `game/`.

## Files

- `game/index.html`, `game/src/` — the whole game (vanilla JS + Canvas 2D, synthesized WebAudio, no libraries)
  - `config.js` — all tuning: crops, seasons, prices, goals
  - `random.js` — deterministic seeded RNG
  - `audio.js` — WebAudio sound effects + ambient pad
  - `input.js` — queued pointer/keyboard input
  - `world.js` — the pure rules: planting, watering, growth, weather, pests, weeds, market, win/bankrupt
  - `render.js` — all drawing: beds, crops at every stage, bees, rain, HUD, screens
  - `shots.js` — screenshot staging (plays the real rules forward, then freezes)
  - `main.js` — loop, screen state machine, `?shot=` mode, test hook
- `main.ts` — hand-in: copies `game/` and `screenshots/` to `/output`, writes `dossier.json`
- `screenshots/` — 4 staged shots (title / mixed garden / harvest / victory), seed 7
- `shots.json` — the four shot URLs

## Measured play-test (headless Chromium, live game)

22/22 checks pass, 0 page errors: boot, planting (seed consumed, occupied bed refused), watering (moisture 95), unripe harvest refused, End Day → night report → day 2, growth overnight, ripe after 2 watered nights, harvest into basket, sell (+coins), buying from an empty seed card, spray with no pests refused, wilting after 2 dry days, watering saves a wilted crop, bankrupt with nothing left, Play Again restarts, M mutes, P pauses, and a full 16-day year ends in a win.

- **Tending autopilot (seed 11):** wins the year in 16 days — 60 crops harvested, 768 coins earned (607 in hand), all 4 season goals, final score 1,968.
- **Screenshot autopilot (seed 7):** wins too — 60 crops, 768 coins earned, all 4 season goals, score 1,968.
- **Careless player (never waters):** crops wilt after 2 dry days, exactly as the rules say.

---

<sub>Entered on [make.fun](https://make.fun/?ref=z4yv0914&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
