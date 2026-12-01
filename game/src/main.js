// Sunpatch Garden — the loop and the screen state machine. Title → play →
// night report → … → victory or bankruptcy. Clicks are drained from the
// input queue once per frame; the world rules live in world.js, the drawing
// in render.js, and this file only wires them together.
//
// ?seed=N picks the year's seed (default 7). ?shot=1..4 stages a frozen
// screenshot frame (see shots.js) and sets window.__shotReady when drawn.
// window.__sunpatch is the test hook the headless play-test drives.

import { CROPS } from "./config.js";
import { seedFromString } from "./random.js";
import {
  createWorld, plant, water, harvest, sellBasket, buySeed, spray, shovel,
  squash, endDay, autopilotDay, autopilotYear, computeScore, isRipe,
  basketCount, basketValue, cropById,
} from "./world.js";
import { draw, LAYOUT } from "./render.js";
import { createInput } from "./input.js";
import { sfx, ensureAudio, startPad, setMuted } from "./audio.js";
import { buildShot } from "./shots.js";

const params = new URLSearchParams(location.search);
const seedParam = params.get("seed") || "7";
const seed = /^\d+$/.test(seedParam) ? parseInt(seedParam, 10) : seedFromString(seedParam);
const shotParam = params.get("shot");
const shotMode = shotParam !== null;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);

let world = createWorld(seed);
let screen = "title"; // title | play | night | victory | bankrupt
let tool = "hand"; // hand | plant | water | spray | shovel
let selectedCrop = "radish";
let nightReport = null;
let particles = [];
let toasts = [];
let paused = false;
let muted = false;
let taught = { plant: false, water: false, harvest: false };
let stagedMouse = { x: 640, y: 400, inside: false };

function toast(text) {
  toasts.push({ text, life: 3.2 });
  if (toasts.length > 3) toasts.shift();
}

function burst(x, y, color, n, kind) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 120,
      vy: kind === "drop" ? 120 + Math.random() * 80 : -40 - Math.random() * 60,
      life: 0.7 + Math.random() * 0.4,
      maxLife: 1.1,
      size: kind === "spark" ? 5 + Math.random() * 4 : 3 + Math.random() * 3,
      color, kind,
    });
  }
}

function bedCenter(i) {
  const r = LAYOUT.beds[i];
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function hit(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// ---- Click handling: one function per screen, same code the player uses. ----

function startGame() {
  ensureAudio();
  startPad();
  screen = "play";
  toast("Pick a seed card, then click a bed to plant. Water every day!");
}

function doEndDay() {
  const report = endDay(world);
  if (!report) return;
  if (world.phase === "won") {
    screen = "victory";
    sfx.win();
    return;
  }
  if (world.phase === "bankrupt") {
    screen = "bankrupt";
    sfx.lose();
    return;
  }
  nightReport = report;
  screen = "night";
  sfx.day();
  if (report.rained) sfx.rain();
}

function restart() {
  world = createWorld(seed);
  screen = "play";
  tool = "hand";
  selectedCrop = "radish";
  nightReport = null;
  particles = [];
  toasts = [];
  taught = { plant: false, water: false, harvest: false };
  paused = false;
  toast("A new year begins — plant with the calendar!");
}

function handlePlayClick(x, y) {
  // Seed cards: owned → select for planting; empty → buy one if affordable.
  for (const card of LAYOUT.seedCards) {
    if (hit(card, x, y)) {
      const owned = world.seeds[card.crop] || 0;
      if (owned > 0) {
        tool = "plant";
        selectedCrop = card.crop;
        sfx.click();
      } else {
        const res = buySeed(world, card.crop);
        if (res.ok) {
          tool = "plant";
          selectedCrop = card.crop;
          sfx.buy();
          toast(`Bought a ${cropById(card.crop).name} seed for ${res.cost} coins.`);
        } else {
          sfx.error();
          toast("Not enough coins for that seed — sell your basket first.");
        }
      }
      return;
    }
  }
  // Tool buttons.
  for (const [name, rect] of Object.entries(LAYOUT.tools)) {
    if (hit(rect, x, y)) {
      tool = name;
      sfx.click();
      return;
    }
  }
  // Market stall.
  if (hit(LAYOUT.sellButton, x, y)) {
    const res = sellBasket(world);
    if (res.ok) {
      sfx.coin();
      burst(1080, 670, "#ffd23e", 14, "spark");
      toast(`Sold the basket for ${res.total} coins!`);
    } else {
      sfx.error();
      toast("The basket is empty — harvest a ripe crop first.");
    }
    return;
  }
  // End the day.
  if (hit(LAYOUT.endDayButton, x, y)) {
    doEndDay();
    return;
  }
  // Beds: apply the current tool.
  for (let i = 0; i < LAYOUT.beds.length; i++) {
    if (!hit(LAYOUT.beds[i], x, y)) continue;
    const bed = world.beds[i];
    const c = bedCenter(i);
    if (tool === "plant") {
      const res = plant(world, i, selectedCrop);
      if (res.ok) {
        sfx.plant();
        burst(c.x, c.y, "#7bc950", 10, "spark");
        if (!taught.plant) {
          taught.plant = true;
          toast(`Planted ${cropById(selectedCrop).name}! Water it so it grows tonight.`);
        }
      } else if (res.reason === "occupied") {
        sfx.error();
        toast("That bed is already planted.");
      } else if (res.reason === "weed") {
        sfx.error();
        toast("A weed is in the way — shovel it first.");
      } else if (res.reason === "no-seed") {
        sfx.error();
        toast("Out of that seed — click its card to buy more.");
      }
    } else if (tool === "water") {
      const res = water(world, i);
      if (res.ok) {
        sfx.water();
        burst(c.x, c.y - 20, "#4aa3df", 16, "drop");
        if (res.saved) toast("Saved a wilted crop with water!");
        else if (!taught.water) {
          taught.water = true;
          toast("Watered! Moist beds grow overnight.");
        }
      }
    } else if (tool === "spray") {
      const res = spray(world, i);
      if (res.ok) {
        sfx.spray();
        toast("Sprayed the aphids away.");
      } else {
        sfx.error();
        toast(res.reason === "no-pests" ? "No aphids on this bed." : "Out of spray!");
      }
    } else if (tool === "shovel") {
      const res = shovel(world, i);
      if (res.ok) {
        sfx.shovel();
        burst(c.x, c.y, "#3e7d2e", 10, "spark");
        toast("Weed cleared — the bed is ready to plant.");
      } else {
        sfx.error();
        toast("No weed on this bed.");
      }
    } else {
      // Hand: squash aphids, harvest ripe crops, or explain what to do.
      if (bed.aphids) {
        squash(world, i);
        sfx.squash();
        burst(c.x, c.y - 10, "#222", 8, "spark");
        toast("Squashed! Aphids no longer block this bed.");
      } else if (bed.crop && isRipe(bed)) {
        const res = harvest(world, i);
        sfx.harvest();
        burst(c.x, c.y - 10, "#ffd23e", 16, "spark");
        if (!taught.harvest) {
          taught.harvest = true;
          toast(`Harvested a ${cropById(res.crop).name}! Sell it at the market stall.`);
        }
      } else if (bed.weed) {
        sfx.error();
        toast("A weed is in the way — pick the shovel.");
      } else if (bed.crop) {
        sfx.error();
        toast("Not ripe yet — water it and sleep a night or two.");
      } else {
        toast("Empty bed — pick a seed card, then click here to plant.");
      }
    }
    return;
  }
}

function handleClick(x, y) {
  if (screen === "title") {
    startGame();
    return;
  }
  if (screen === "night") {
    screen = "play";
    sfx.click();
    return;
  }
  if (screen === "victory" || screen === "bankrupt") {
    if (hit(LAYOUT.playAgain, x, y)) restart();
    return;
  }
  if (screen === "play" && !paused) handlePlayClick(x, y);
}

// ---- Loop, keys, test hook, shot mode ----

let last = performance.now();
let firstFrame = true;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!shotMode) {
    for (const key of input.drainKeys()) {
      if (key === "m") {
        muted = !muted;
        setMuted(muted);
        toast(muted ? "Muted." : "Sound on.");
      } else if (key === "p" && screen === "play") {
        paused = !paused;
      }
    }
    if (!paused) {
      for (const click of input.drainClicks()) handleClick(click.x, click.y);
    } else {
      input.drainClicks();
    }
  }

  toasts.forEach((t) => {
    t.life -= dt;
  });
  toasts = toasts.filter((t) => t.life > 0);
  particles.forEach((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === "drop" ? 320 : -30) * dt;
  });
  particles = particles.filter((p) => p.life > 0);

  // In shot mode the animation time is frozen, so captures are deterministic.
  // 393ms is picked so the title screen's blinking "click to start" line is
  // at full brightness (sin(393 * 0.004) is ~1).
  const t = shotMode ? 393 : now;
  draw(ctx, {
    world, screen, tool, selectedCrop,
    mouse: shotMode ? stagedMouse : input.mouse(),
    particles, toasts, nightReport, paused, muted,
  }, t);

  if (firstFrame) {
    firstFrame = false;
    window.__sunpatchReady = true;
    if (shotMode) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// Shot mode: stage the frame from the real rules and freeze it.
if (shotMode) {
  const n = parseInt(shotParam, 10) || 1;
  const staged = buildShot(n);
  world = staged.world;
  screen = staged.screen;
  tool = staged.tool;
  selectedCrop = staged.selectedCrop;
  stagedMouse = staged.mouse;
  particles = [];
  toasts = [];
}

// Test hook: the headless play-test drives the same functions the UI calls.
window.__sunpatch = {
  get world() { return world; },
  get screen() { return screen; },
  get tool() { return tool; },
  get paused() { return paused; },
  get muted() { return muted; },
  layout: LAYOUT,
  crops: CROPS,
  start: startGame,
  restart,
  doEndDay,
  clickAt(x, y) { handleClick(x, y); },
  actions: {
    plant, water, harvest, sellBasket, buySeed, spray, shovel, squash,
    endDay, autopilotDay, autopilotYear, computeScore, isRipe,
    basketCount, basketValue, cropById,
  },
  newGame(s) {
    world = createWorld(s === undefined ? seed : s);
    screen = "play";
    tool = "hand";
    selectedCrop = "radish";
    nightReport = null;
    particles = [];
    toasts = [];
    taught = { plant: false, water: false, harvest: false };
    paused = false;
    return world;
  },
};

requestAnimationFrame(frame);
