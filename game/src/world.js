// Sunpatch Garden — the pure rules. No DOM, no canvas, no sound in here:
// a world is plain data, every action returns a small result object, and the
// whole year is deterministic for a given seed. The UI in main.js and the
// headless play-test both drive the game through these functions.

import { CROPS, SEASONS, GAME, START_SEEDS, SCORE } from "./config.js";
import { makeRng, rngChance } from "./random.js";

export function seasonIndex(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / GAME.daysPerSeason));
}

export function seasonOf(day) {
  return SEASONS[seasonIndex(day)];
}

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

export function isInSeason(crop, day) {
  return crop.seasons.includes(seasonOf(day).id);
}

// Bees arrive once a sunflower is blooming (half grown or more).
export function beesActive(world) {
  return world.beds.some((b) => b.crop === "sunflower" && b.growth >= 1.5);
}

export function isRipe(bed) {
  if (!bed.crop) return false;
  return bed.growth >= cropById(bed.crop).days;
}

export function basketCount(world) {
  return Object.values(world.basket).reduce((a, n) => a + n, 0);
}

export function basketValue(world) {
  return Object.entries(world.basket).reduce(
    (sum, [id, n]) => sum + n * cropById(id).sell,
    0,
  );
}

export function seedCount(world) {
  return Object.values(world.seeds).reduce((a, n) => a + n, 0);
}

export function growingCount(world) {
  return world.beds.filter((b) => b.crop).length;
}

function rollWeather(rng, day) {
  const season = seasonOf(day);
  return rngChance(rng, GAME.rainChance[season.id]) ? "rain" : "sun";
}

function emptyBed() {
  return {
    crop: null,
    growth: 0,
    moisture: 40,
    dryDays: 0,
    wilted: false,
    weed: false,
    aphids: false,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    day: 1,
    coins: GAME.startCoins,
    seeds: { ...START_SEEDS },
    basket: {},
    sprays: GAME.startSprays,
    beds: Array.from({ length: GAME.beds }, () => emptyBed()),
    harvested: 0,
    coinsEarned: 0,
    seasonHarvested: 0,
    goals: [false, false, false, false],
    phase: "play", // play | won | bankrupt
    weather: "sun",
    rainedToday: false,
    score: 0,
    _rng: rng,
  };
  world.weather = rollWeather(rng, 1);
  if (world.weather === "rain") {
    world.rainedToday = true;
    world.beds.forEach((b) => {
      b.moisture = 100;
    });
  }
  return world;
}

// ---- Player actions. Each returns { ok, reason?, ... } and mutates nothing
// else. The UI turns a failed action into a toast and an error buzz.

export function plant(world, bedIndex, cropId) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  const crop = cropById(cropId);
  if (!crop) return { ok: false, reason: "no-crop" };
  if (bed.crop) return { ok: false, reason: "occupied" };
  if (bed.weed) return { ok: false, reason: "weed" };
  if ((world.seeds[cropId] || 0) <= 0) return { ok: false, reason: "no-seed" };
  world.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0;
  bed.dryDays = 0;
  bed.wilted = false;
  bed.aphids = false;
  return { ok: true, crop: cropId };
}

export function water(world, bedIndex) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  const saved = bed.wilted;
  bed.moisture = GAME.waterAmount;
  if (bed.wilted) {
    bed.wilted = false;
    bed.dryDays = 0;
  }
  return { ok: true, saved };
}

export function harvest(world, bedIndex) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  if (!bed.crop) return { ok: false, reason: "empty" };
  if (!isRipe(bed)) return { ok: false, reason: "unripe" };
  const cropId = bed.crop;
  world.basket[cropId] = (world.basket[cropId] || 0) + 1;
  world.harvested += 1;
  world.seasonHarvested += 1;
  bed.crop = null;
  bed.growth = 0;
  bed.dryDays = 0;
  bed.wilted = false;
  bed.aphids = false;
  return { ok: true, crop: cropId };
}

export function sellBasket(world) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const total = basketValue(world);
  if (total <= 0) return { ok: false, reason: "empty" };
  world.coins += total;
  world.coinsEarned += total;
  world.basket = {};
  return { ok: true, total };
}

export function buySeed(world, cropId) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const crop = cropById(cropId);
  if (!crop) return { ok: false, reason: "no-crop" };
  if (world.coins < crop.seed) return { ok: false, reason: "poor" };
  world.coins -= crop.seed;
  world.seeds[cropId] = (world.seeds[cropId] || 0) + 1;
  return { ok: true, crop: cropId, cost: crop.seed };
}

export function spray(world, bedIndex) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  if (!bed.aphids) return { ok: false, reason: "no-pests" };
  if (world.sprays <= 0) return { ok: false, reason: "no-spray" };
  bed.aphids = false;
  world.sprays -= 1;
  return { ok: true };
}

export function shovel(world, bedIndex) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  if (!bed.weed) return { ok: false, reason: "no-weed" };
  bed.weed = false;
  return { ok: true };
}

export function squash(world, bedIndex) {
  if (world.phase !== "play") return { ok: false, reason: "not-playing" };
  const bed = world.beds[bedIndex];
  if (!bed) return { ok: false, reason: "no-bed" };
  if (!bed.aphids) return { ok: false, reason: "no-pests" };
  bed.aphids = false;
  return { ok: true };
}

// ---- Night: growth, drying, wilting, then a new morning with weather,
// aphids and weeds. Returns a report the night screen shows the player.

export function computeScore(world) {
  const goalsDone = world.goals.filter(Boolean).length;
  return world.coinsEarned + world.harvested * SCORE.perCrop + goalsDone * SCORE.perGoal;
}

function checkBankrupt(world) {
  if (world.phase !== "play") return;
  if (
    world.coins <= 0 &&
    seedCount(world) === 0 &&
    growingCount(world) === 0 &&
    basketCount(world) === 0
  ) {
    world.phase = "bankrupt";
    world.score = computeScore(world);
  }
}

export function endDay(world) {
  if (world.phase !== "play") return null;
  const report = {
    day: world.day,
    season: seasonOf(world.day).name,
    weather: world.weather,
    grown: 0,
    wilted: [],
    newAphids: [],
    newWeeds: [],
    rained: world.weather === "rain",
    seasonEnded: false,
    goalMet: false,
    goalNeed: 0,
    goalGot: 0,
  };

  const bees = beesActive(world);
  world.beds.forEach((bed, i) => {
    if (!bed.crop) return;
    const crop = cropById(bed.crop);
    // A bed that starts the night dry counts toward wilting.
    if (bed.moisture < GAME.dryLimit) {
      bed.dryDays += 1;
    } else {
      bed.dryDays = 0;
    }
    // Aphids block growth; a wilted crop cannot grow either.
    if (!bed.aphids && !bed.wilted && bed.moisture >= GAME.moistNeed) {
      let rate = isInSeason(crop, world.day) ? 1 : GAME.outOfSeasonRate;
      if (bees) rate *= GAME.beeBoost;
      bed.growth = Math.min(crop.days, bed.growth + rate);
      report.grown += 1;
    }
    bed.moisture = Math.max(0, bed.moisture - GAME.moistureDecay);
    if (bed.dryDays >= 2 && !bed.wilted) {
      bed.wilted = true;
      report.wilted.push(i);
    }
  });

  // Did a season just end? Judge its goal, then start the next count.
  const endingSeason = seasonIndex(world.day);
  const seasonEnds = world.day % GAME.daysPerSeason === 0;
  if (seasonEnds) {
    report.seasonEnded = true;
    report.goalNeed = SEASONS[endingSeason].goal;
    report.goalGot = world.seasonHarvested;
    if (world.seasonHarvested >= SEASONS[endingSeason].goal) {
      world.goals[endingSeason] = true;
      report.goalMet = true;
    }
    world.seasonHarvested = 0;
  }

  world.day += 1;

  if (world.day > GAME.totalDays) {
    world.phase = "won";
    world.score = computeScore(world);
    return report;
  }

  // A new morning: weather first (rain waters every bed for free), then
  // aphids on planted beds and weeds on empty ones.
  world.weather = rollWeather(world._rng, world.day);
  world.rainedToday = world.weather === "rain";
  if (world.weather === "rain") {
    world.beds.forEach((b) => {
      b.moisture = 100;
    });
  }
  world.beds.forEach((bed, i) => {
    if (bed.crop && !bed.aphids && rngChance(world._rng, GAME.aphidChance)) {
      bed.aphids = true;
      report.newAphids.push(i);
    }
    if (!bed.crop && !bed.weed && rngChance(world._rng, GAME.weedChance)) {
      bed.weed = true;
      report.newWeeds.push(i);
    }
  });

  checkBankrupt(world);
  return report;
}

// ---- Autopilot: a sensible tending player, used by the screenshot staging
// and the headless play-test. It plays the real rules: squash, shovel,
// harvest, plant in-season crops, water, sell, end the day.

export function autopilotDay(world, opts) {
  const o = { sellAt: 6, doHarvest: true, ...(opts || {}) };
  if (world.phase !== "play") return null;
  // Pests and weeds first, so nothing blocks the day.
  world.beds.forEach((bed, i) => {
    if (bed.aphids) squash(world, i);
    if (bed.weed) shovel(world, i);
  });
  // Harvest what's ripe, then sell a full basket.
  if (o.doHarvest) {
    world.beds.forEach((bed, i) => {
      if (isRipe(bed)) harvest(world, i);
    });
  }
  if (basketCount(world) >= o.sellAt) sellBasket(world);
  // Plant every empty bed. Rank crops: in-season first; among those, the
  // ones that ripen before this season ends first (a slow crop planted late
  // in a season counts toward the next season's goal instead); then the
  // best profit per day. Never plant a crop that cannot ripen before the
  // year ends — those seeds would be wasted.
  //
  // Ripening time is counted honestly night by night, because a crop planted
  // on a season's last day grows most of its nights in the next season, at
  // that season's rate (a summer-only sunflower planted on day 8 needs five
  // nights, a carrot three — the carrot is the right plant that day).
  const seasonEndDay =
    (Math.floor((world.day - 1) / GAME.daysPerSeason) + 1) * GAME.daysPerSeason;
  const boost = beesActive(world) ? GAME.beeBoost : 1;
  function nightsToRipe(crop, fromDay) {
    let need = crop.days;
    let nights = 0;
    let d = fromDay;
    while (need > 0 && nights < 20) {
      need -= (isInSeason(crop, d) ? 1 : GAME.outOfSeasonRate) * boost;
      nights += 1;
      d += 1;
    }
    return nights;
  }
  const ranked = CROPS.slice().sort((a, b) => {
    const aIn = isInSeason(a, world.day) ? 0 : 1;
    const bIn = isInSeason(b, world.day) ? 0 : 1;
    if (aIn !== bIn) return aIn - bIn;
    const aFit = world.day + nightsToRipe(a, world.day) <= seasonEndDay ? 0 : 1;
    const bFit = world.day + nightsToRipe(b, world.day) <= seasonEndDay ? 0 : 1;
    if (aFit !== bFit) return aFit - bFit;
    // A crop that cannot ripen this season is planted for the next one, so
    // among those the fastest ripener wins over the most profitable.
    if (aFit === 1) {
      const n = nightsToRipe(a, world.day) - nightsToRipe(b, world.day);
      if (n !== 0) return n;
    }
    return (b.sell - b.seed) / b.days - (a.sell - a.seed) / a.days;
  });
  world.beds.forEach((bed, i) => {
    if (bed.crop || bed.weed) return;
    for (const crop of ranked) {
      if (world.day + nightsToRipe(crop, world.day) > GAME.totalDays) continue;
      if ((world.seeds[crop.id] || 0) > 0) {
        plant(world, i, crop.id);
        return;
      }
      if (world.coins - crop.seed >= 6) {
        if (buySeed(world, crop.id).ok) {
          plant(world, i, crop.id);
          return;
        }
      }
    }
  });
  // Water every thirsty or wilted bed.
  world.beds.forEach((bed, i) => {
    if (bed.crop && (bed.wilted || bed.moisture < 70)) water(world, i);
  });
  if (basketCount(world) >= o.sellAt) sellBasket(world);
  return endDay(world);
}

// Play a whole year with the autopilot and report what happened.
export function autopilotYear(seed) {
  const world = createWorld(seed);
  let days = 0;
  while (world.phase === "play" && days < GAME.totalDays + 2) {
    autopilotDay(world);
    days += 1;
  }
  return { world, days, score: computeScore(world) };
}
