// Every tuning number, crop and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds of real play in one garden day; Space (or the End Day button) skips ahead. */
export const DAY_SECONDS = 40;

/** Coins the show-garden fund needs before winter, and the season's length. */
export const GOAL_COINS = 600;
export const TOTAL_DAYS = 30;
export const SEASON_DAYS = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn'];

/** The garden: 6 beds across, 3 down. */
export const GARDEN = {
  cols: 6,
  rows: 3,
  x: 96,
  y: 168,
  plot: 158,
  gap: 16,
  plotH: 118,
};

/**
 * The five crops. cost is the price of one seed, grow the watered days to
 * maturity, price the coins a harvest sells for, unlock the lifetime coins
 * earned before its seeds go on sale.
 */
export const CROPS = {
  carrot: { name: 'Carrot', cost: 3, grow: 2, price: 8, unlock: 0, sprout: '#7ec850', ripe: '#e8734a' },
  sunflower: { name: 'Sunflower', cost: 5, grow: 3, price: 14, unlock: 0, sprout: '#6db33f', ripe: '#f2c94c' },
  tomato: { name: 'Tomato', cost: 8, grow: 3, price: 20, unlock: 60, sprout: '#4d9e4d', ripe: '#e5534b' },
  strawberry: { name: 'Strawberry', cost: 10, grow: 4, price: 28, unlock: 120, sprout: '#3f9e57', ripe: '#e8436b' },
  pumpkin: { name: 'Pumpkin', cost: 15, grow: 5, price: 45, unlock: 200, sprout: '#5da24a', ripe: '#ef8f2e' },
};
export const CROP_ORDER = ['carrot', 'sunflower', 'tomato', 'strawberry', 'pumpkin'];

/** Tools on the belt, in order, with their number keys. */
export const TOOLS = [
  { id: 'seeds', name: 'Seeds', key: '1', hint: 'Plant in an empty bed' },
  { id: 'water', name: 'Watering can', key: '2', hint: 'Water a thirsty bed' },
  { id: 'harvest', name: 'Trowel', key: '3', hint: 'Harvest a ripe crop' },
  { id: 'spray', name: 'Pest spray', key: '4', hint: 'Squash aphids' },
];

/** A day's weather: rain waters every bed for free; drought doubles the pests. */
export const WEATHER = {
  sunny: { name: 'Sunny', pest: 1, rain: false },
  cloudy: { name: 'Cloudy', pest: 1, rain: false },
  rain: { name: 'Rain', pest: 1, rain: true },
  drought: { name: 'Drought', pest: 2, rain: false },
};

/** Chance a growing bed gains an aphid overnight, before the weather multiplier. */
export const PEST_CHANCE = 0.12;
/** Nights a ripe crop can wait before it withers. */
export const OVERIPE_NIGHTS = 2;
/** Nights an aphid left alone takes to destroy its crop. */
export const PEST_NIGHTS = 2;

export const START_COINS = 40;
export const START_SEEDS = { carrot: 4, sunflower: 2 };

export const PALETTE = {
  skySpring: '#bfe3f0',
  skySummer: '#a8d8f0',
  skyAutumn: '#f0c9a0',
  grass: '#79b264',
  grassDark: '#5d9a4e',
  soil: '#6b4a2f',
  soilWet: '#4e3018',
  soilDry: '#8a6a44',
  bedEdge: '#4a2f1c',
  panel: '#fff8e7',
  panelEdge: '#d8c49a',
  text: '#2e2118',
  muted: '#7a6a55',
  coin: '#f2c94c',
  accent: '#3f7d3a',
  danger: '#c0392b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best fund total is kept between visits (this browser only). */
export const BEST_KEY = 'bloomfield.best';
