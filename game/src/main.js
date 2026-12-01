// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between six screens: title,
// play, paused, help, win and game over.
//
// ?seed=N fixes the weather and pests. ?shot=start|play|action|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CROP_ORDER, CROPS, DAY_SECONDS, FIELD, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import {
  buySeed, createWorld, digAt, endDay, harvestAt, isRipe, isWithered, plantAt,
  plotAt, squashAt, step, waterAt, EVENT_DAY, EVENT_ERROR, EVENT_OVER, EVENT_WIN,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE,
  ACTION_RESTART, ACTION_TOOL_1, ACTION_TOOL_2, ACTION_TOOL_3, ACTION_TOOL_4,
  createInput,
} from './input.js';
import {
  createRenderer, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';
import {
  isMuted, setMuted, soundDay, soundError, soundHarvest, soundPlant,
  soundWater, soundWin,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = { state: createWorld(createRandom(seed)) };
const renderer = createRenderer(canvas);

const ui = {
  tool: 'seeds',
  mouse: { x: FIELD.width / 2, y: FIELD.height / 2 },
  best: readBest(),
  muted: isMuted(),
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function announce(text) {
  status.textContent = text;
}

/** The seed-shop card a click at (x, y) falls on, or null. */
function shopCropAt(x, y) {
  if (y < 620 || y > 682) return null;
  const index = Math.floor((x - 430) / 104);
  if (index < 0 || index >= CROP_ORDER.length) return null;
  if (x < 430 + index * 104 || x > 430 + index * 104 + 96) return null;
  return CROP_ORDER[index];
}

/** The tool-belt button a click at (x, y) falls on, or null. */
function toolAt(x, y) {
  if (y < 620 || y > 682) return null;
  const index = Math.floor((x - 36) / 92);
  if (index < 0 || index >= TOOLS.length) return null;
  if (x < 36 + index * 92 || x > 36 + index * 92 + 82) return null;
  return TOOLS[index].id;
}

/** Is the click on the End Day button? */
function endDayAt(x, y) {
  return x >= 1136 && x <= 1264 && y >= 620 && y <= 666;
}

function useToolAt(x, y) {
  const state = world.state;
  const plot = plotAt(state, x, y);
  if (plot < 0) return;
  const bed = state.plots[plot];
  if (bed.pest > 0) {
    squashAt(state, plot);
    return;
  }
  if (isWithered(bed)) {
    if (digAt(state, plot)) soundPlant();
    return;
  }
  if (ui.tool === 'seeds') {
    if (plantAt(state, plot)) {
      soundPlant();
      bed.wiggle = 0.4;
    } else soundError();
  } else if (ui.tool === 'water') {
    if (waterAt(state, plot)) {
      soundWater();
      bed.wiggle = 0.4;
    } else soundError();
  } else if (ui.tool === 'harvest') {
    if (harvestAt(state, plot) > 0) {
      soundHarvest();
    } else soundError();
  } else if (squashAt(state, plot)) {
    soundPlant();
  } else {
    soundError();
  }
}

function handleEvents(events) {
  const state = world.state;
  if (events & EVENT_DAY) soundDay();
  if (events & EVENT_WIN) {
    screen = SCREEN_WIN;
    soundWin();
    if (state.earned > ui.best) {
      ui.best = state.earned;
      saveBest(ui.best);
    }
    announce(`Show garden complete! You raised ${state.earned} coins.`);
  } else if (events & EVENT_OVER) {
    screen = SCREEN_OVER;
    if (state.earned > ui.best) {
      ui.best = state.earned;
      saveBest(ui.best);
    }
    announce(`Winter has come. The fund reached ${state.earned} of 600 coins.`);
  }
}

let screen = SCREEN_TITLE;

function restart() {
  const random = createRandom(seed);
  world.state = createWorld(random);
  screen = SCREEN_TITLE;
  ui.tool = 'seeds';
  announce('Bloomfield. A show garden in thirty days. Press Enter to start.');
}

function onPointer(x, y, kind) {
  ui.mouse = { x, y };
  if (kind !== 'down') return;
  if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    announce('Day 1 of Spring. Plant seeds, water them, harvest ripe crops.');
    return;
  }
  if (screen === SCREEN_WIN || screen === SCREEN_OVER) {
    restart();
    screen = SCREEN_PLAY;
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  const tool = toolAt(x, y);
  if (tool) {
    ui.tool = tool;
    return;
  }
  const crop = shopCropAt(x, y);
  if (crop) {
    if (buySeed(world.state, crop)) {
      ui.tool = 'seeds';
      world.state.selectedCrop = crop;
      soundPlant();
    } else soundError();
    return;
  }
  if (endDayAt(x, y)) {
    handleEvents(endDay(world.state));
    return;
  }
  useToolAt(x, y);
}

function onAction(action) {
  if (action === ACTION_MUTE) {
    setMuted(!isMuted());
    ui.muted = isMuted();
    return;
  }
  if (action === ACTION_RESTART) {
    restart();
    screen = SCREEN_PLAY;
    return;
  }
  if (screen === SCREEN_TITLE && action === ACTION_CONFIRM) {
    screen = SCREEN_PLAY;
    return;
  }
  if (screen === SCREEN_WIN || screen === SCREEN_OVER) {
    if (action === ACTION_CONFIRM) {
      restart();
      screen = SCREEN_PLAY;
    }
    return;
  }
  if (action === ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    else if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
    return;
  }
  if (action === ACTION_HELP) {
    if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
    else if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  if (action === ACTION_END_DAY) {
    handleEvents(endDay(world.state));
    return;
  }
  const toolIndex = [ACTION_TOOL_1, ACTION_TOOL_2, ACTION_TOOL_3, ACTION_TOOL_4].indexOf(action);
  if (toolIndex >= 0) ui.tool = TOOLS[toolIndex].id;
}

createInput(canvas, { onPointer, onAction });

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  ui.tool = scene.tool;
  ui.mouse = scene.mouse;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        handleEvents(step(world.state, STEP));
        if (screen !== SCREEN_PLAY) break;
      }
    }
    renderer.draw(world.state, screen, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

announce('Bloomfield. A show garden in thirty days. Press Enter to start.');
// A handle for automated smoke tests; the game never reads it itself.
window.__bloomfield = { world, ui, get screen() { return screen; } };
if (shot) runShot(shot);
else runGame();
