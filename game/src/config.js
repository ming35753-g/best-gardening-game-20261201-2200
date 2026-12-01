// Every tuning number and colour in one place. The garden is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A year is 4 seasons of 4 days each. */
export const DAYS_PER_SEASON = 4;
export const SEASONS = [
  { name: 'Spring', icon: '🌸', sky: '#aee3f5', grass: '#7ec850', accent: '#ff8fb3' },
  { name: 'Summer', icon: '☀️', sky: '#8fd4ff', grass: '#5cb531', accent: '#ffb703' },
  { name: 'Autumn', icon: '🍂', sky: '#f7c98b', grass: '#c98a3d', accent: '#e76f51' },
  { name: 'Winter', icon: '❄️', sky: '#cdd8ea', grass: '#8fa98f', accent: '#7fb3d5' },
];

/** Crops: seed price, days to mature, sale price, favourite seasons, water need, yield. */
export const CROPS = [
  {
    id: 'radish', name: 'Radish', emoji: '🥕', seedCost: 3, growDays: 2, sell: 7,
    seasons: [0, 1], waterNeed: 30, yield: 2, colour: '#e63946', leaf: '#2a9d3a',
    blurb: 'Fast and forgiving. Loves spring.',
  },
  {
    id: 'lettuce', name: 'Lettuce', emoji: '🥬', seedCost: 4, growDays: 2, sell: 9,
    seasons: [0, 1], waterNeed: 35, yield: 2, colour: '#7dc383', leaf: '#4c9a4c',
    blurb: 'Crisp and quick. Best in spring.',
  },
  {
    id: 'carrot', name: 'Carrot', emoji: '🥕', seedCost: 5, growDays: 3, sell: 13,
    seasons: [1, 2], waterNeed: 30, yield: 2, colour: '#f4842c', leaf: '#2f8f3a',
    blurb: 'Sweet roots. Summer and autumn.',
  },
  {
    id: 'sunflower', name: 'Sunflower', emoji: '🌻', seedCost: 6, growDays: 3, sell: 15,
    seasons: [1], waterNeed: 40, yield: 1, colour: '#ffc300', leaf: '#3d8b37',
    blurb: 'Bees visit it and boost nearby crops.',
  },
  {
    id: 'tomato', name: 'Tomato', emoji: '🍅', seedCost: 8, growDays: 4, sell: 22,
    seasons: [1], waterNeed: 45, yield: 3, colour: '#d62828', leaf: '#2e7d32',
    blurb: 'Slow, thirsty, worth every coin.',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', emoji: '🎃', seedCost: 10, growDays: 5, sell: 38,
    seasons: [2], waterNeed: 40, yield: 1, colour: '#f48c06', leaf: '#2e7d32',
    blurb: 'The autumn prize. Plant early.',
  },
];

/** Garden geometry: 4 columns by 3 rows of beds. */
export const GARDEN = {
  x: 52, y: 118, cols: 4, rows: 3, plotW: 168, plotH: 128, gapX: 26, gapY: 22,
};

/** Tools the player can hold. */
export const TOOLS = {
  SEED: 'seed', WATER: 'water', HARVEST: 'harvest', SHOVEL: 'shovel', SPRAY: 'spray',
};

/** Each season's goal: what to do before the season ends, and its reward. */
export const SEASON_GOALS = [
  { text: 'Harvest 6 crops', check: (s) => s.seasonHarvests >= 6, reward: 25 },
  { text: 'Earn 120 coins', check: (s) => s.seasonEarned >= 120, reward: 40 },
  { text: 'Harvest 4 carrots', check: (s) => s.seasonCarrots >= 4, reward: 50 },
  { text: 'Harvest 8 crops', check: (s) => s.seasonHarvests >= 8, reward: 40 },
];

/** Starting money, and the cheapest seed: below it with nothing growing, the garden is lost. */
export const START_COINS = 40;
export const SPRAY_COST = 4;
export const WEED_CHANCE = 0.16;
export const PEST_CHANCE = 0.22;

/** How much one watering adds, and how much a day dries a plot. */
export const WATER_ADD = 55;
export const DRY_PER_DAY = 38;

/** A crop left dry for this many days wilts; a wilted crop can still be saved by watering. */
export const DRY_DAYS_TO_WILT = 2;
/** A pest left alone this many days eats a growth stage, then kills the crop. */
export const PEST_DAYS_TO_EAT = 2;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';

export const PALETTE = {
  sky: '#aee3f5',
  panel: '#fff8e7',
  panelEdge: '#d9b380',
  text: '#3d2b1f',
  muted: '#8a6d4b',
  coin: '#f2c94c',
  button: '#6ab04c',
  buttonEdge: '#4a7d33',
  danger: '#d64545',
  soil: '#6b4a2f',
  soilWet: '#4e3421',
  soilEdge: '#8a6a44',
  grass: '#7ec850',
  path: '#e8d5a3',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
