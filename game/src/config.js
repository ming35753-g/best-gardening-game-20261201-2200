// Sunpatch Garden — every tuning number lives here, so balance is one edit.
// Six crops, four seasons of four days, twelve beds, one year of sixteen days.

export const GAME = {
  width: 1280,
  height: 800,
  beds: 12,
  bedCols: 4,
  daysPerSeason: 4,
  seasons: 4,
  totalDays: 16,
  startCoins: 40,
  startSprays: 3,
  // Watering sets a bed to this moisture (0-100).
  waterAmount: 95,
  // A crop only grows overnight when the bed starts the night this moist.
  moistNeed: 25,
  // A bed starting the night below this moisture counts as a dry day.
  dryLimit: 30,
  // Moisture lost by every bed each night.
  moistureDecay: 45,
  // Rain chance per season; rain sets every bed to 100 moisture.
  rainChance: { spring: 0.35, summer: 0.2, autumn: 0.3, winter: 0.25 },
  // Each morning, per planted bed / per empty bed.
  aphidChance: 0.06,
  weedChance: 0.1,
  // Out-of-season crops grow at half speed; a blooming sunflower boosts all.
  outOfSeasonRate: 0.5,
  beeBoost: 1.25,
};

export const SEASONS = [
  {
    id: "spring", name: "Spring", goal: 10,
    skyTop: "#a8dcff", skyBottom: "#eaf7d8",
    grass: "#79c94f", soil: "#8a5a33", accent: "#ff8fb3",
  },
  {
    id: "summer", name: "Summer", goal: 14,
    skyTop: "#7ec8ff", skyBottom: "#fff3b0",
    grass: "#4faf3c", soil: "#7a4a26", accent: "#ffd23e",
  },
  {
    id: "autumn", name: "Autumn", goal: 12,
    skyTop: "#ffc98a", skyBottom: "#ffeec2",
    grass: "#c98f2e", soil: "#6e4423", accent: "#ff7b2e",
  },
  {
    id: "winter", name: "Winter", goal: 6,
    skyTop: "#d7e4f2", skyBottom: "#f4f7fb",
    grass: "#a9b8a0", soil: "#5d4a38", accent: "#7fb3ff",
  },
];

// days: nights of watered growth to ripen. seed: coins per seed. sell: coins
// per harvested crop. seasons: where the crop grows at full speed; anywhere
// else it grows at half speed. Sunflowers bloom bees that help every crop.
export const CROPS = [
  { id: "radish", name: "Radish", days: 2, seed: 2, sell: 8, seasons: ["spring"], color: "#e5484d", leaf: "#3f9e4d" },
  { id: "lettuce", name: "Lettuce", days: 2, seed: 3, sell: 10, seasons: ["spring", "winter"], color: "#7bc950", leaf: "#4c9a3f" },
  { id: "carrot", name: "Carrot", days: 3, seed: 4, sell: 14, seasons: ["summer", "autumn"], color: "#ff8c2e", leaf: "#3f9e4d" },
  { id: "sunflower", name: "Sunflower", days: 3, seed: 5, sell: 16, seasons: ["summer"], color: "#ffd23e", leaf: "#4c9a3f", bees: true },
  { id: "tomato", name: "Tomato", days: 4, seed: 6, sell: 22, seasons: ["summer"], color: "#e5383b", leaf: "#2f7d32" },
  { id: "pumpkin", name: "Pumpkin", days: 5, seed: 8, sell: 30, seasons: ["autumn"], color: "#ff7b2e", leaf: "#2f7d32" },
];

export const START_SEEDS = {
  radish: 4, lettuce: 3, carrot: 2, sunflower: 2, tomato: 2, pumpkin: 1,
};

// Score: every coin ever earned, plus 10 per crop harvested, plus 150 per
// season goal finished.
export const SCORE = { perCrop: 10, perGoal: 150 };
