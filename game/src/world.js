// The garden's rules: beds, crops, water, seasons, pests, weeds, money and goals.
// The game is turn-based by day: you plant, water and harvest freely during the
// day, then End Day grows everything overnight. No timers, no pressure.

import {
  CROPS, DAYS_PER_SEASON, DRY_DAYS_TO_WILT, DRY_PER_DAY, GARDEN,
  PEST_CHANCE, PEST_DAYS_TO_EAT, SEASON_GOALS, SEASONS, SPRAY_COST,
  START_COINS, WATER_ADD, WEED_CHANCE,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_SQUASH = 16;
export const EVENT_SHOVEL = 32;
export const EVENT_ERROR = 64;
export const EVENT_GOAL = 128;
export const EVENT_DAY = 256;
export const EVENT_WIN = 512;
export const EVENT_OVER = 1024;
export const EVENT_SPROUT = 2048;
export const EVENT_RAIN = 4096;
export const EVENT_BEE = 8192;

const PLOT_COUNT = GARDEN.cols * GARDEN.rows;

function emptyPlot() {
  return {
    crop: null, growth: 0, moisture: 40, weed: false,
    pest: false, pestDays: 0, dryDays: 0, wilted: false,
  };
}

function pickWeather(random) {
  const roll = random();
  if (roll < 0.2) return 'rainy';
  if (roll < 0.45) return 'cloudy';
  return 'sunny';
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START_COINS,
    score: 0,
    totalEarned: 0,
    totalHarvests: 0,
    seeds: { radish: 3, lettuce: 2, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 },
    basket: {},
    plots: [],
    weather: 'sunny',
    forecast: 'sunny',
    tool: 'seed',
    seedIndex: 0,
    seasonHarvests: 0,
    seasonEarned: 0,
    seasonCarrots: 0,
    goalDone: false,
    goalsDone: 0,
    over: null,
    night: false,
    nightReport: [],
    particles: [],
    bees: [],
    toast: '',
    toastUntil: 0,
    time: 0,
    hints: { plant: false, water: false, harvest: false, endDay: false },
  };

  function seasonOf(day) { return Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length; }
  function season() { return seasonOf(state.day); }
  function dayInSeason() { return ((state.day - 1) % DAYS_PER_SEASON) + 1; }
  function cropDef(id) { return CROPS.find((c) => c.id === id); }
  function cheapestSeed() { return Math.min(...CROPS.map((c) => c.seedCost)); }
  function goal() { return SEASON_GOALS[season()]; }

  function toast(text, seconds = 3) {
    state.toast = text;
    state.toastUntil = state.time + seconds;
  }

  function addParticles(x, y, kind, n) {
    for (let i = 0; i < n; i += 1) {
      state.particles.push({
        x: x + (random() - 0.5) * 60, y: y + (random() - 0.5) * 30,
        vx: (random() - 0.5) * 40, vy: -30 - random() * 50,
        life: 0.7 + random() * 0.4, age: 0, kind,
      });
    }
  }

  function plotCenter(index) {
    const col = index % GARDEN.cols;
    const row = Math.floor(index / GARDEN.cols);
    return {
      x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX) + GARDEN.plotW / 2,
      y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY) + GARDEN.plotH / 2,
    };
  }

  function checkGoal() {
    if (state.goalDone || state.over) return EVENT_NONE;
    if (goal().check(state)) {
      state.goalDone = true;
      state.goalsDone += 1;
      state.coins += goal().reward;
      state.totalEarned += goal().reward;
      toast(`Season goal done! +${goal().reward} coins`, 4);
      return EVENT_GOAL;
    }
    return EVENT_NONE;
  }

  function checkBankrupt() {
    if (state.over) return EVENT_NONE;
    const hasSeeds = Object.values(state.seeds).some((n) => n > 0);
    const hasCrops = state.plots.some((p) => p.crop !== null);
    const hasBasket = Object.values(state.basket).some((n) => n > 0);
    if (!hasSeeds && !hasCrops && !hasBasket && state.coins < cheapestSeed()) {
      state.over = 'bankrupt';
      return EVENT_OVER;
    }
    return EVENT_NONE;
  }

  function reset() {
    state.day = 1;
    state.coins = START_COINS;
    state.score = 0;
    state.totalEarned = 0;
    state.totalHarvests = 0;
    state.seeds = { radish: 3, lettuce: 2, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 };
    state.basket = {};
    state.plots = Array.from({ length: PLOT_COUNT }, () => emptyPlot());
    state.weather = 'sunny';
    state.forecast = pickWeather(random);
    state.tool = 'seed';
    state.seedIndex = 0;
    state.seasonHarvests = 0;
    state.seasonEarned = 0;
    state.seasonCarrots = 0;
    state.goalDone = false;
    state.goalsDone = 0;
    state.over = null;
    state.night = false;
    state.nightReport = [];
    state.particles = [];
    state.bees = [];
    state.toast = '';
    state.toastUntil = 0;
    state.time = 0;
    state.hints = { plant: false, water: false, harvest: false, endDay: false };
    // A few starter bees drift over the garden.
    for (let i = 0; i < 2; i += 1) {
      state.bees.push({ x: 200 + random() * 800, y: 150 + random() * 300, t: random() * 10, speed: 0.6 + random() * 0.5 });
    }
    toast('Welcome to Sunpatch Garden! Plant a seed to begin.', 4);
  }

  function plotAt(x, y) {
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const col = i % GARDEN.cols;
      const row = Math.floor(i / GARDEN.cols);
      const px = GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX);
      const py = GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY);
      if (x >= px && x <= px + GARDEN.plotW && y >= py && y <= py + GARDEN.plotH) return i;
    }
    return -1;
  }

  /** Plant the selected seed in a plot. */
  function plant(index) {
    const plot = state.plots[index];
    const def = CROPS[state.seedIndex];
    if (plot.crop !== null) { toast('Something already grows here.'); return EVENT_ERROR; }
    if (plot.weed) { toast('Clear the weeds with the shovel first.'); return EVENT_ERROR; }
    if ((state.seeds[def.id] ?? 0) <= 0) { toast(`No ${def.name} seeds — click its card to buy one.`); return EVENT_ERROR; }
    state.seeds[def.id] -= 1;
    plot.crop = def.id;
    plot.growth = 0;
    plot.moisture = Math.max(plot.moisture, 35);
    plot.dryDays = 0;
    plot.wilted = false;
    const c = plotCenter(index);
    addParticles(c.x, c.y, 'leaf', 6);
    if (!state.hints.plant) {
      state.hints.plant = true;
      toast('Planted! Now water it with the watering can (W).', 3.5);
    }
    return EVENT_PLANT;
  }

  /** Water a plot. */
  function water(index) {
    const plot = state.plots[index];
    plot.moisture = Math.min(100, plot.moisture + WATER_ADD);
    if (plot.wilted) {
      plot.wilted = false;
      plot.dryDays = 0;
      toast('Saved from wilting!');
    }
    const c = plotCenter(index);
    addParticles(c.x, c.y - 10, 'drop', 10);
    if (!state.hints.water) {
      state.hints.water = true;
      toast('Watered! Crops grow overnight when their soil is moist.', 3.5);
    }
    return EVENT_WATER;
  }

  /** Harvest a mature crop into the basket. */
  function harvest(index) {
    const plot = state.plots[index];
    if (plot.crop === null) { toast('Nothing to harvest here.'); return EVENT_ERROR; }
    const def = cropDef(plot.crop);
    if (plot.growth < def.growDays) {
      toast(`${def.name} is not ripe yet — ${Math.ceil(def.growDays - plot.growth)} day(s) to go.`);
      return EVENT_ERROR;
    }
    state.basket[def.id] = (state.basket[def.id] ?? 0) + def.yield;
    state.totalHarvests += def.yield;
    state.seasonHarvests += def.yield;
    if (def.id === 'carrot') state.seasonCarrots += def.yield;
    const c = plotCenter(index);
    addParticles(c.x, c.y - 10, 'spark', 10);
    addParticles(c.x, c.y, 'leaf', 4);
    plot.crop = null;
    plot.growth = 0;
    plot.pest = false;
    plot.pestDays = 0;
    if (!state.hints.harvest) {
      state.hints.harvest = true;
      toast('Harvested! Sell your basket at the market stall (bottom right).', 4);
    }
    return EVENT_HARVEST | checkGoal();
  }

  /** Clear weeds (or a dead crop) with the shovel. */
  function clear(index) {
    const plot = state.plots[index];
    if (plot.weed) {
      plot.weed = false;
      const c = plotCenter(index);
      addParticles(c.x, c.y, 'leaf', 6);
      return EVENT_SHOVEL;
    }
    if (plot.crop !== null && plot.wilted) {
      plot.crop = null;
      plot.growth = 0;
      plot.wilted = false;
      toast('Cleared the wilted crop.');
      return EVENT_SHOVEL;
    }
    if (plot.crop !== null) { toast('That crop is still growing — the shovel is for weeds.'); return EVENT_ERROR; }
    toast('Nothing to clear here.');
    return EVENT_ERROR;
  }

  /** Spray every pest in the garden at once. */
  function sprayAll() {
    const pests = state.plots.filter((p) => p.pest).length;
    if (pests === 0) { toast('No pests in the garden right now.'); return EVENT_ERROR; }
    if (state.coins < SPRAY_COST) { toast(`Spray costs ${SPRAY_COST} coins.`); return EVENT_ERROR; }
    state.coins -= SPRAY_COST;
    for (const p of state.plots) { p.pest = false; p.pestDays = 0; }
    toast(`Sprayed away ${pests} pest${pests > 1 ? 's' : ''}.`);
    return EVENT_SQUASH;
  }

  /** Sell everything in the basket. */
  function sellBasket() {
    let total = 0;
    let count = 0;
    for (const [id, n] of Object.entries(state.basket)) {
      if (n <= 0) continue;
      total += cropDef(id).sell * n;
      count += n;
    }
    if (count === 0) { toast('Your basket is empty — harvest something first.'); return EVENT_ERROR; }
    state.basket = {};
    state.coins += total;
    state.totalEarned += total;
    state.seasonEarned += total;
    return EVENT_COIN | checkGoal();
  }

  /** Buy one seed of the selected crop (or the named one). */
  function buySeed(index) {
    const def = CROPS[index];
    if (state.coins < def.seedCost) { toast(`Not enough coins for ${def.name} seeds.`); return EVENT_ERROR; }
    state.coins -= def.seedCost;
    state.seeds[def.id] = (state.seeds[def.id] ?? 0) + 1;
    state.seedIndex = index;
    state.tool = 'seed';
    return EVENT_COIN;
  }

  /** Use the tool in hand on a plot. Pests block the action: the first click squashes them. */
  function useTool(index) {
    if (index < 0 || state.night || state.over) return EVENT_NONE;
    const plot = state.plots[index];
    if (plot.pest && state.tool !== 'spray') {
      plot.pest = false;
      plot.pestDays = 0;
      const c = plotCenter(index);
      addParticles(c.x, c.y - 20, 'squash', 6);
      toast('Squashed the aphid!');
      return EVENT_SQUASH;
    }
    if (state.tool === 'seed') return plant(index);
    if (state.tool === 'water') return water(index);
    if (state.tool === 'harvest') return harvest(index);
    if (state.tool === 'shovel') return clear(index);
    return EVENT_NONE;
  }

  /** End the day: grow crops overnight, roll weather, pests and weeds, then show the night report. */
  function endDay() {
    if (state.night || state.over) return EVENT_NONE;
    const report = [];
    const hasSunflower = state.plots.some((p) => p.crop === 'sunflower' && cropDef('sunflower').growDays <= p.growth);
    const rainy = state.forecast === 'rainy';
    let grew = 0;
    let wilted = 0;
    let died = 0;
    let newPests = 0;
    let newWeeds = 0;

    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = state.plots[i];
      if (rainy) plot.moisture = 100;
      if (plot.crop !== null) {
        const def = cropDef(plot.crop);
        const inSeason = def.seasons.includes(season());
        const watered = plot.moisture >= 25;
        if (watered) {
          let gain = inSeason ? 1 : 0.5;
          if (hasSunflower) gain += 0.5;
          const before = plot.growth;
          plot.growth = Math.min(def.growDays, plot.growth + gain);
          if (plot.growth >= def.growDays && before < def.growDays) {
            report.push(`${def.name} is ripe and ready to pick!`);
          }
          if (plot.growth > before) grew += 1;
          plot.dryDays = 0;
        } else {
          plot.dryDays += 1;
          if (plot.dryDays >= DRY_DAYS_TO_WILT && !plot.wilted) {
            plot.wilted = true;
            wilted += 1;
            report.push(`A ${def.name} wilted — water it to save it.`);
          }
        }
        plot.moisture = Math.max(0, plot.moisture - DRY_PER_DAY);
        if (plot.pest) {
          plot.pestDays += 1;
          if (plot.pestDays >= PEST_DAYS_TO_EAT) {
            plot.growth = Math.max(0, plot.growth - 1);
            plot.pestDays = 0;
            if (plot.growth <= 0) {
              report.push(`Aphids ate a ${def.name} down to nothing.`);
              plot.crop = null;
              plot.pest = false;
              died += 1;
            } else {
              report.push(`Aphids nibbled a ${def.name} back a stage.`);
            }
          }
        } else if (random() < PEST_CHANCE) {
          plot.pest = true;
          plot.pestDays = 0;
          newPests += 1;
        }
      } else if (!plot.weed && random() < WEED_CHANCE) {
        plot.weed = true;
        newWeeds += 1;
      }
    }

    if (grew > 0) report.unshift(`${grew} crop${grew > 1 ? 's' : ''} grew overnight.`);
    if (newPests > 0) report.push(`${newPests} aphid${newPests > 1 ? 's' : ''} moved in — click them to squash.`);
    if (newWeeds > 0) report.push(`${newWeeds} weed${newWeeds > 1 ? 's' : ''} sprouted on empty beds.`);
    if (hasSunflower) report.push('Bees from your sunflowers helped every crop grow.');
    if (rainy) report.push('Rain soaked every bed — no watering needed today.');

    state.day += 1;
    state.weather = state.forecast;
    state.forecast = pickWeather(random);
    if (state.weather === 'rainy') {
      for (const p of state.plots) p.moisture = 100;
    }
    // Season rollover: fresh goal counters.
    if (dayInSeason() === 1) {
      state.seasonHarvests = 0;
      state.seasonEarned = 0;
      state.seasonCarrots = 0;
      state.goalDone = false;
    }
    state.nightReport = report;
    state.night = true;
    state.score = state.totalEarned + state.totalHarvests * 10 + state.goalsDone * 100;
    if (state.day > SEASONS.length * DAYS_PER_SEASON) {
      state.over = 'win';
      state.night = false;
      return EVENT_WIN;
    }
    if (!state.hints.endDay) {
      state.hints.endDay = true;
    }
    return EVENT_DAY | checkBankrupt();
  }

  /** Leave the night report and start the new day. */
  function startDay() {
    if (!state.night) return EVENT_NONE;
    state.night = false;
    if (state.weather === 'rainy') return EVENT_RAIN;
    return EVENT_NONE;
  }

  /** Real-time animation: particles, bees, toast expiry. */
  function tick(dt) {
    state.time += dt;
    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
    for (const b of state.bees) {
      b.t += dt * b.speed;
      b.x += Math.sin(b.t * 1.7) * 26 * dt;
      b.y += Math.cos(b.t * 2.3) * 18 * dt;
      if (b.x < 60) b.x = 60;
      if (b.x > 1220) b.x = 1220;
      if (b.y < 130) b.y = 130;
      if (b.y > 560) b.y = 560;
    }
    if (state.toast && state.time > state.toastUntil) state.toast = '';
  }

  reset();

  return {
    state,
    reset,
    plotAt,
    plotCenter,
    useTool,
    sprayAll,
    sellBasket,
    buySeed,
    endDay,
    startDay,
    tick,
    season,
    seasonOf,
    dayInSeason,
    cropDef,
    goal,
    toast,
    checkBankrupt,
  };
}
