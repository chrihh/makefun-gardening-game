// The garden's state and rules, with no drawing and no DOM: the renderer paints
// a state, the input hands it actions, and the screenshot scenes drive it
// headlessly through the same functions a player uses.
import {
  CROPS, CROP_ORDER, DAY_SECONDS, GARDEN, GOAL_COINS, OVERIPE_NIGHTS,
  PEST_CHANCE, PEST_NIGHTS, SEASONS, SEASON_DAYS, START_COINS, START_SEEDS,
  TOTAL_DAYS, WEATHER,
} from './config.js';
import { pickWeighted } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DAY = 1 << 0;
export const EVENT_WIN = 1 << 1;
export const EVENT_OVER = 1 << 2;
export const EVENT_ERROR = 1 << 3;

/** One bed: either empty soil or a crop growing in it. */
function emptyPlot() {
  return { crop: null, growth: 0, watered: false, ripeNights: 0, pest: 0, wiggle: 0 };
}

/** A fresh garden on the morning of day 1. */
export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) plots.push(emptyPlot());
  return {
    random,
    day: 1,
    dayTime: 0,
    weather: 'sunny',
    tomorrow: 'cloudy',
    coins: START_COINS,
    earned: 0,
    seeds: { ...START_SEEDS },
    selectedCrop: 'carrot',
    harvests: 0,
    harvested: {},
    planted: 0,
    wateredCount: 0,
    pestsSquashed: 0,
    plots,
    floats: [],
    message: '',
    messageTime: 0,
  };
}

/** The season a day belongs to: 0 Spring, 1 Summer, 2 Autumn. */
export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / SEASON_DAYS));
}

export function seasonName(day) {
  return SEASONS[seasonOf(day)];
}

/** Growth stage of a plot: 0 seed, 1 sprout, 2 growing, 3 ripe. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = CROPS[plot.crop];
  if (plot.growth >= crop.grow) return 3;
  if (plot.growth <= 0) return 0;
  return plot.growth < crop.grow / 2 ? 1 : 2;
}

export function isRipe(plot) {
  return plot.crop !== null && plot.growth >= CROPS[plot.crop].grow;
}

export function isWithered(plot) {
  return plot.crop !== null && plot.ripeNights > OVERIPE_NIGHTS;
}

/** Crops whose seeds are on sale: unlocked by lifetime coins earned. */
export function unlockedCrops(state) {
  return CROP_ORDER.filter((id) => state.earned >= CROPS[id].unlock);
}

/** The best crop the gardener can plant right now, by sell price. */
export function bestPlantable(state) {
  const owned = unlockedCrops(state).filter((id) => state.seeds[id] > 0);
  if (owned.length === 0) return null;
  return owned.sort((a, b) => CROPS[b].price - CROPS[a].price)[0];
}

function note(state, text) {
  state.message = text;
  state.messageTime = 3;
}

function float(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.4 });
}

/** Plot rectangle in field coordinates, for hit-testing and drawing. */
export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  return {
    x: GARDEN.x + col * (GARDEN.plot + GARDEN.gap),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gap),
    w: GARDEN.plot,
    h: GARDEN.plotH,
  };
}

export function plotAt(state, x, y) {
  for (let index = 0; index < state.plots.length; index += 1) {
    const rect = plotRect(index);
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return index;
  }
  return -1;
}

/** Plant the selected crop in an empty bed. Returns true when it took. */
export function plantAt(state, index) {
  const plot = state.plots[index];
  if (!plot || plot.crop) return false;
  const crop = state.selectedCrop;
  if (!unlockedCrops(state).includes(crop)) {
    note(state, `${CROPS[crop].name} unlocks at ${CROPS[crop].unlock} coins earned`);
    return false;
  }
  if ((state.seeds[crop] ?? 0) <= 0) {
    note(state, `No ${CROPS[crop].name} seeds — buy more below`);
    return false;
  }
  state.seeds[crop] -= 1;
  plot.crop = crop;
  plot.growth = 0;
  plot.watered = false;
  plot.ripeNights = 0;
  plot.pest = 0;
  state.planted += 1;
  const rect = plotRect(index);
  float(state, rect.x + rect.w / 2, rect.y + 12, 'planted', '#3f7d3a');
  return true;
}

/** Water a bed that has a crop and is dry. Returns true when it took. */
export function waterAt(state, index) {
  const plot = state.plots[index];
  if (!plot || !plot.crop || plot.watered || isWithered(plot)) return false;
  plot.watered = true;
  state.wateredCount += 1;
  return true;
}

/** Harvest a ripe bed: coins in, tally up. Returns the price, or 0. */
export function harvestAt(state, index) {
  const plot = state.plots[index];
  if (!plot || !isRipe(plot) || isWithered(plot)) return 0;
  const crop = CROPS[plot.crop];
  state.coins += crop.price;
  state.earned += crop.price;
  state.harvests += 1;
  state.harvested[plot.crop] = (state.harvested[plot.crop] ?? 0) + 1;
  const rect = plotRect(index);
  float(state, rect.x + rect.w / 2, rect.y + 12, `+${crop.price}`, '#b8860b');
  state.plots[index] = emptyPlot();
  return crop.price;
}

/** Dig a withered crop out, leaving clean soil. */
export function digAt(state, index) {
  const plot = state.plots[index];
  if (!plot || !isWithered(plot)) return false;
  state.plots[index] = emptyPlot();
  return true;
}

/** Squash the aphid on a bed. Returns true when one was there. */
export function squashAt(state, index) {
  const plot = state.plots[index];
  if (!plot || plot.pest === 0) return false;
  plot.pest = 0;
  state.pestsSquashed += 1;
  const rect = plotRect(index);
  float(state, rect.x + rect.w / 2, rect.y + 12, 'squashed!', '#c0392b');
  return true;
}

/** Buy one seed of a crop from the shop row. Returns true when it took. */
export function buySeed(state, crop) {
  if (!unlockedCrops(state).includes(crop)) return false;
  if (state.coins < CROPS[crop].cost) {
    note(state, `Not enough coins for ${CROPS[crop].name} seeds`);
    return false;
  }
  state.coins -= CROPS[crop].cost;
  state.seeds[crop] = (state.seeds[crop] ?? 0) + 1;
  return true;
}

/** Roll tomorrow's weather: rain is kinder in spring, drought stalks summer. */
function rollWeather(state) {
  const season = seasonOf(state.day + 1);
  const table =
    season === 0
      ? [['sunny', 4], ['cloudy', 2], ['rain', 3], ['drought', 1]]
      : season === 1
        ? [['sunny', 5], ['cloudy', 2], ['rain', 2], ['drought', 3]]
        : [['sunny', 4], ['cloudy', 3], ['rain', 2], ['drought', 2]];
  return pickWeighted(state.random, table);
}

/**
 * Close the day: crops drink and grow, rain waters everything, aphids arrive,
 * ripe crops age toward withering, and the next morning's weather is drawn.
 * Returns EVENT_DAY, plus EVENT_WIN when the fund is met or EVENT_OVER when
 * winter arrives with the goal unmet.
 */
export function endDay(state) {
  let events = EVENT_DAY;
  const weather = WEATHER[state.weather];
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    if (isWithered(plot)) continue;
    if (plot.pest > 0) {
      plot.pest += 1;
      if (plot.pest > PEST_NIGHTS) {
        // The aphids ate the crop: the bed is bare again.
        const rect = plotRect(state.plots.indexOf(plot));
        float(state, rect.x + rect.w / 2, rect.y + 12, 'eaten by aphids', '#c0392b');
        Object.assign(plot, emptyPlot());
        continue;
      }
    } else if (plot.watered || weather.rain) {
      plot.growth += 1;
    }
    if (isRipe(plot)) {
      plot.ripeNights += 1;
    } else if (!isWithered(plot) && state.random() < PEST_CHANCE * weather.pest) {
      plot.pest = 1;
    }
    plot.watered = false;
  }
  state.day += 1;
  state.dayTime = 0;
  state.weather = state.tomorrow;
  state.tomorrow = rollWeather(state);
  if (state.weather === 'rain') {
    for (const plot of state.plots) if (plot.crop) plot.watered = true;
  }
  if (state.earned >= GOAL_COINS) events |= EVENT_WIN;
  else if (state.day > TOTAL_DAYS) events |= EVENT_OVER;
  return events;
}

/** Advance the clock by dt seconds; returns events (a day may turn over). */
export function step(state, dt) {
  let events = EVENT_NONE;
  state.dayTime += dt;
  if (state.messageTime > 0) state.messageTime -= dt;
  for (const item of state.floats) item.life -= dt;
  state.floats = state.floats.filter((item) => item.life > 0);
  for (const plot of state.plots) if (plot.wiggle > 0) plot.wiggle -= dt;
  if (state.dayTime >= DAY_SECONDS) {
    events |= endDay(state);
  }
  return events;
}

/** Fresh state with the same seed: used by the title screen's demo garden. */
export function reset(state) {
  const fresh = createWorld(state.random);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}
