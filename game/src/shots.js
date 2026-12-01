// Sunpatch Garden — screenshot staging for ?shot=N (seed 7). Every stage
// plays the real rules forward with the same autopilot the play-test uses,
// then freezes the frame: no particles, no toasts, a fixed animation time,
// so the capture is a clean still of a real game state.
//
//   1 — title card with the rules
//   2 — a mixed garden at every growth stage, watering can in hand
//   3 — harvest moment: ripe crops glowing gold, basket full
//   4 — victory screen with the full score breakdown

import { createWorld, autopilotDay, autopilotYear, isRipe, basketCount, plant, water, endDay, shovel, squash } from "./world.js";

function freshMouse(x, y, inside) {
  return { x, y, inside };
}

export function buildShot(n) {
  if (n === 1) {
    const world = createWorld(7);
    return {
      world, screen: "title", tool: "hand", selectedCrop: "radish",
      mouse: freshMouse(640, 400, false),
    };
  }

  if (n === 2) {
    // Plant a third of the garden each morning for three mornings, playing
    // the real rules forward (shovel, squash, water, end the day). On the
    // fourth morning the first batch is ripe, the second is mid-growth and
    // the third are fresh sprouts — every growth stage in one frame.
    const world = createWorld(7);
    const plan = [
      ["radish", "lettuce", "carrot", "sunflower"],
      ["radish", "lettuce", "tomato", "pumpkin"],
      ["carrot", "sunflower", "tomato", "radish"],
    ];
    for (let d = 0; d < 3; d++) {
      world.beds.forEach((bed, i) => {
        if (bed.weed) shovel(world, i);
        if (bed.aphids) squash(world, i);
      });
      plan[d].forEach((crop, k) => {
        plant(world, d * 4 + k, crop);
      });
      world.beds.forEach((bed, i) => {
        if (bed.crop) water(world, i);
      });
      endDay(world);
    }
    return {
      world, screen: "play", tool: "water", selectedCrop: "radish",
      mouse: freshMouse(356, 156, true),
    };
  }

  if (n === 3) {
    const world = createWorld(7);
    // Never sell, so the basket fills up; then stop harvesting for a day so
    // ripe crops stand glowing beside the full basket.
    let guard = 0;
    while (basketCount(world) < 8 && world.phase === "play" && guard++ < 20) {
      autopilotDay(world, { sellAt: 999, doHarvest: true });
    }
    let ripe = world.beds.filter(isRipe).length;
    let g2 = 0;
    while (ripe < 4 && world.phase === "play" && g2++ < 6) {
      autopilotDay(world, { sellAt: 999, doHarvest: false });
      ripe = world.beds.filter(isRipe).length;
    }
    return {
      world, screen: "play", tool: "hand", selectedCrop: "radish",
      mouse: freshMouse(640, 300, false),
    };
  }

  // Shot 4: the whole year, played through and won.
  const { world } = autopilotYear(7);
  return {
    world, screen: "victory", tool: "hand", selectedCrop: "radish",
    mouse: freshMouse(640, 400, false),
  };
}
