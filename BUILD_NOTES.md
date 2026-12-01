# Sunpatch Garden — build notes

## The game
A whole year in the garden: 4 seasons × 4 days, 12 beds, 6 crops. Plant seeds,
water the beds, harvest ripe crops, sell the basket at the market stall, and
finish every season's goal before winter ends. Rain waters every bed for free;
out-of-season crops grow at half speed; sunflowers bring bees that boost every
crop; aphids block a bed until squashed (or sprayed away); weeds sprout on
empty beds until shovelled; dry soil wilts a crop, and watering saves it.
Win by tending the garden through all 16 days; go bankrupt if you run out of
coins, seeds and crops with nothing to sell.

## Why it should win
- Complete loop, visible in the screenshots: title card with the rules, a
  mixed garden at every growth stage with the watering can in hand, a harvest
  moment with ripe crops glowing gold and a full basket, and a real victory
  screen with a full score breakdown (coins earned, crops harvested, season
  goals, final score) and restart.
- Depth: six crops on different schedules (2–5 days) and prices, season
  affinity (plant with the calendar), water that carries between days,
  a real choice between fast cheap crops and slow valuable ones, bees,
  weather, pests and weeds as competing pressures.
- Feel: watering droplets, harvest sparkles, bees drifting over the beds,
  rain streaks on rainy days, toasts that teach as you play, a night report
  that closes each day cleanly, synthesized WebAudio effects and a quiet
  ambient pad, mute (M), pause (P).
- Onboarding: the title card lists every rule; the first plant, water and
  harvest each trigger a contextual toast.
- Look: one original palette (spring sky, summer grass, autumn gold, winter
  pale), all art drawn in code — no borrowed assets.
- Structure: one job per file — config, random, audio, input, world (rules),
  render, shots (screenshot autopilot), main (loop).

## Balance, measured
Headless play through the real rules (the live-game play-test, seed 11):
a tending autopilot wins the year in 16 days with 812 coins, 96 crops
harvested and a score of 2,335. The screenshot autopilot (seed 7) finishes
all 4 season goals, 92 crops, 1,212 coins earned, score 2,532. A careless
player who never waters wilts crops in 2 dry days; a player who spends
everything on seeds with nothing growing goes bankrupt.

## Play-test (live game, headless Chromium, tools/playtest.mjs)
21/21 checks pass, zero page errors: boot, planting (seed consumed, occupied
bed refused), watering (moisture 95), unripe harvest refused, End Day →
night report → day 2, growth overnight, ripe after 2 watered nights, harvest
into basket (2 radish), sell (+14 coins), buying from an empty seed card,
spray with no pests refused, wilting after 2 dry days, watering saves a
wilted crop, bankrupt with nothing left, Play Again restarts, and a full
16-day year played through the real rules ends in a win.

## Files
- `main.ts` — copies game/ and screenshots/ to /output, writes dossier.json
- `game/index.html`, `game/src/` — the whole game, static, no network
- `screenshots/` — 4 staged shots (start / play / harvest / end), seed 7;
  each staged by playing the real rules forward, then frozen (particles and
  toasts cleared so the frame is a clean still)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four shot queries
