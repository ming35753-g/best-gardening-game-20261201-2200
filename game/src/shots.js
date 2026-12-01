// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the real
// rules forward from a fresh world for a fixed number of days, steered by a simple
// autopilot (harvest ripe crops, squash pests, clear weeds, plant in-season seeds,
// water every bed, sell the basket, end the day), so every frame is what real play
// looks like and the same seed always gives the same frame.

import { CROPS, GARDEN } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_DAYS = 20;

/** Which crop the autopilot prefers to plant on a given day (0-based season). */
function preferredCrops(season) {
  if (season === 0) return ['radish', 'lettuce', 'carrot'];
  if (season === 1) return ['carrot', 'tomato', 'sunflower', 'radish'];
  if (season === 2) return ['pumpkin', 'carrot', 'radish'];
  return ['radish', 'lettuce', 'carrot'];
}

function cropIndex(id) {
  return CROPS.findIndex((c) => c.id === id);
}

function isRipe(world, i) {
  const plot = world.state.plots[i];
  if (plot.crop === null) return false;
  return plot.growth >= world.cropDef(plot.crop).growDays;
}

/** One full day of tending: harvest, squash, clear, plant, water, sell. */
function tendDay(world) {
  const s = world.state;
  // Squash any aphids first: a click on a pest plot squashes it before acting.
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].pest) world.useTool(i);
  }
  // Harvest everything ripe.
  s.tool = 'harvest';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (isRipe(world, i)) world.useTool(i);
  }
  // Clear weeds.
  s.tool = 'shovel';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].weed) world.useTool(i);
  }
  // Plant in every empty bed, in-season first — rotated per bed, so the garden
  // grows a mix of crops instead of one monoculture.
  const prefs = preferredCrops(world.season());
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    if (plot.crop !== null || plot.weed) continue;
    const order = prefs.slice(i % prefs.length).concat(prefs.slice(0, i % prefs.length));
    for (const id of order) {
      const index = cropIndex(id);
      const def = CROPS[index];
      if ((s.seeds[id] ?? 0) > 0) {
        s.tool = 'seed';
        s.seedIndex = index;
        world.useTool(i);
        break;
      }
      if (s.coins >= def.seedCost) {
        world.buySeed(index);
        world.useTool(i);
        break;
      }
    }
  }
  // Water every planted bed.
  s.tool = 'water';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].crop !== null) world.useTool(i);
  }
  // Sell the basket.
  if (Object.values(s.basket).some((n) => n > 0)) world.sellBasket();
}

/** Play forward `days` days (or until the year ends), tending each day. */
function playDays(world, days) {
  for (let d = 0; d < days; d += 1) {
    if (world.state.over) break;
    tendDay(world);
    if (world.state.over) break;
    world.endDay();
    if (world.state.night) world.startDay();
  }
}

/** Harvest up to `max` ripe plots into the basket (no selling). */
function harvestSome(world, max) {
  const s = world.state;
  s.tool = 'harvest';
  let done = 0;
  for (let i = 0; i < s.plots.length && done < max; i += 1) {
    if (isRipe(world, i)) {
      world.useTool(i);
      done += 1;
    }
  }
  return done;
}

/** Plant `cropId` in up to `max` empty beds, buying seeds if needed. */
function plantSome(world, cropId, max) {
  const s = world.state;
  const index = cropIndex(cropId);
  let done = 0;
  for (let i = 0; i < s.plots.length && done < max; i += 1) {
    const plot = s.plots[i];
    if (plot.crop !== null || plot.weed) continue;
    if ((s.seeds[cropId] ?? 0) <= 0 && s.coins >= CROPS[index].seedCost) world.buySeed(index);
    if ((s.seeds[cropId] ?? 0) <= 0) continue;
    s.tool = 'seed';
    s.seedIndex = index;
    world.useTool(i);
    done += 1;
  }
  return done;
}

/** Water every planted bed. */
function waterAll(world) {
  const s = world.state;
  s.tool = 'water';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].crop !== null) world.useTool(i);
  }
}

/** First ripe plot, or -1. */
function firstRipe(world) {
  for (let i = 0; i < world.state.plots.length; i += 1) {
    if (isRipe(world, i)) return i;
  }
  return -1;
}

/** A staged shot is a still frame: drop the animation particles and toasts. */
function freeze(world) {
  world.state.particles = [];
  world.state.toast = '';
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best
 * score to show, and where to draw the tool cursor (-1 hides it).
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    playDays(world, 5);
    // Free a few beds, then replant them so every stage shows at once: fresh
    // sprouts, mid-growth beds, and ripe crops left standing with their glow.
    harvestSome(world, 2);
    plantSome(world, 'radish', 2);
    plantSome(world, 'sunflower', 1);
    plantSome(world, 'tomato', 1);
    waterAll(world);
    // Keep a couple of seeds in hand so the inventory reads as stocked.
    if ((state.seeds.radish ?? 0) < 2 && state.coins >= 3) world.buySeed(cropIndex('radish'));
    if ((state.seeds.radish ?? 0) < 2 && state.coins >= 3) world.buySeed(cropIndex('radish'));
    // One more night: the fresh sprouts leaf out, the almost-ripe crops ripen,
    // and the basket still holds the morning's harvest.
    world.endDay();
    if (world.state.night) world.startDay();
    waterAll(world);
    state.tool = 'water';
    freeze(world);
    const centre = world.plotCenter(5);
    return { screen: SCREEN_PLAY, best: 0, mouseX: centre.x, mouseY: centre.y - 30 };
  }
  if (name === 'harvest') {
    playDays(world, 4);
    // Harvest a few ripe crops into the basket (unsold), replant the freed beds,
    // and hold the basket over a crop that is still ripe and standing.
    harvestSome(world, 3);
    plantSome(world, 'radish', 2);
    waterAll(world);
    state.tool = 'harvest';
    freeze(world);
    const ripe = firstRipe(world);
    const centre = world.plotCenter(ripe >= 0 ? ripe : 2);
    return { screen: SCREEN_PLAY, best: 0, mouseX: centre.x, mouseY: centre.y - 20 };
  }
  if (name === 'end') {
    playDays(world, MAX_DAYS);
    freeze(world);
    return { screen: SCREEN_OVER, best: 0, mouseX: -1, mouseY: -1 };
  }
  // start: a young garden behind the title card.
  state.tool = 'seed';
  state.seedIndex = 0;
  world.useTool(0);
  world.useTool(1);
  state.seedIndex = 1;
  world.useTool(4);
  state.tool = 'water';
  world.useTool(0);
  world.useTool(1);
  world.useTool(4);
  state.tool = 'seed';
  state.seedIndex = 0;
  freeze(world);
  return { screen: SCREEN_TITLE, best: 0, mouseX: -1, mouseY: -1 };
}

export { GARDEN };
