// Mouse and keyboard input, translated into the game's field coordinates.
// The canvas is scaled to the window, so every pointer position is mapped back
// to the 1280x720 logical field before anything asks what was clicked.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_HELP = 'help';
export const ACTION_RESTART = 'restart';
export const ACTION_END_DAY = 'end-day';
export const ACTION_MUTE = 'mute';
export const ACTION_TOOL_1 = 'tool-1';
export const ACTION_TOOL_2 = 'tool-2';
export const ACTION_TOOL_3 = 'tool-3';
export const ACTION_TOOL_4 = 'tool-4';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_END_DAY,
  Escape: ACTION_PAUSE,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  h: ACTION_HELP,
  H: ACTION_HELP,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  1: ACTION_TOOL_1,
  2: ACTION_TOOL_2,
  3: ACTION_TOOL_3,
  4: ACTION_TOOL_4,
};

/**
 * Attach listeners to `canvas`. `handlers` gets onPointer(x, y, kind) for clicks
 * and moves, and onAction(action) for keys. Returns the live pointer position
 * in field coordinates (or null before the mouse arrives).
 */
export function createInput(canvas, handlers) {
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = toField(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    handlers.onPointer(point.x, point.y, 'move');
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    handlers.onPointer(point.x, point.y, 'down');
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.key];
    if (!action) return;
    if (action === ACTION_END_DAY) event.preventDefault();
    handlers.onAction(action);
  });
  return pointer;
}
