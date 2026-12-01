// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the
// real rules forward from a fresh garden for a fixed number of days, steered by
// a scripted gardener (plant the best seed it owns, water every thirsty bed,
// harvest every ripe crop, squash every aphid), so each frame is what a real
// game looks like and the same seed always gives the same frame.
import { CROP_ORDER, CROPS } from './config.js';
import {
  buySeed, digAt, endDay, harvestAt, isRipe, isWithered,
  plantAt, squashAt, unlockedCrops, waterAt,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** One full day of scripted gardening: tend every bed, then sleep. */
function autoDay(state) {
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.pest > 0) squashAt(state, index);
    if (isWithered(plot)) digAt(state, index);
    if (isRipe(plot)) harvestAt(state, index);
  }
  // Keep a spread of seeds on hand: one of each unlocked crop it can afford.
  for (const id of unlockedCrops(state)) {
    if ((state.seeds[id] ?? 0) === 0 && state.coins >= CROPS[id].cost) buySeed(state, id);
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (!plot.crop) {
      // Plant in rotation across the beds, so the garden shows every crop.
      const owned = unlockedCrops(state).filter((id) => state.seeds[id] > 0);
      if (owned.length === 0) continue;
      const crop = owned[index % owned.length];
      state.selectedCrop = crop;
      plantAt(state, index);
    }
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    if (plot.crop && !plot.watered) waterAt(state, index);
  }
}

/** Play `days` of scripted gardening from the current state. */
function playDays(state, days) {
  for (let day = 0; day < days; day += 1) {
    autoDay(state);
    const events = endDay(state);
    if (events & 0b110) break; // won or winter: stop the script there
  }
}

/**
 * Let the garden ripen for `days` without planting or harvesting: water every
 * bed, squash the aphids, and sleep. Ripe crops stay ripe (two nights is safe),
 * so the frame shows beds at several stages of growth at once.
 */
function ripenDays(state, days) {
  for (let day = 0; day < days; day += 1) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      if (plot.pest > 0) squashAt(state, index);
      if (plot.crop && !plot.watered) waterAt(state, index);
    }
    endDay(state);
  }
}

const SHOT_DAYS = { start: 0, play: 11, action: 17, end: 26 };

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * tool in hand, and a staged cursor position for the frame.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    // Day 1: a few seeds in the soil, the title card over the garden.
    state.selectedCrop = 'carrot';
    plantAt(state, 0);
    plantAt(state, 1);
    state.selectedCrop = 'sunflower';
    plantAt(state, 2);
    waterAt(state, 0);
    waterAt(state, 1);
    state.floats = [];
    state.message = '';
    return { screen: SCREEN_TITLE, tool: 'seeds', mouse: { x: 640, y: 536 } };
  }
  playDays(state, SHOT_DAYS[name] ?? 11);
  ripenDays(state, 2);
  state.floats = [];
  state.message = '';
  if (name === 'end') {
    const won = state.earned >= 600;
    return {
      screen: won ? SCREEN_WIN : SCREEN_OVER,
      tool: 'harvest',
      mouse: { x: 640, y: 486 },
    };
  }
  // Mid-game: mixed growth stages, the can in hand over a thirsty bed.
  const thirsty = state.plots.findIndex((plot) => plot.crop && !plot.watered && !isRipe(plot));
  const rect = { x: 96 + (thirsty % 6) * 174 + 79, y: 168 + Math.floor(thirsty / 6) * 134 + 59 };
  if (name === 'action') {
    // A harvest moment: ripe crops glow, the trowel is out.
    const ripe = state.plots.findIndex((plot) => isRipe(plot));
    if (ripe >= 0) {
      const r = { x: 96 + (ripe % 6) * 174 + 79, y: 168 + Math.floor(ripe / 6) * 134 + 59 };
      return { screen: SCREEN_PLAY, tool: 'harvest', mouse: r };
    }
  }
  return { screen: SCREEN_PLAY, tool: 'water', mouse: thirsty >= 0 ? rect : { x: 640, y: 360 } };
}
