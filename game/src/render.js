// Every pixel the game shows, drawn on one canvas: the sky and seasons, the
// garden beds with crops at each stage of growth, the watering can in hand,
// the seed and harvest inventory, the season calendar, and every screen.
import {
  CROP_ORDER, CROPS, DAY_SECONDS, FIELD, GARDEN, GOAL_COINS, PALETTE,
  SEASONS, SEASON_DAYS, TOTAL_DAYS, TOOLS,
} from './config.js';
import { isRipe, isWithered, plotRect, seasonName, stageOf, unlockedCrops } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const SKY = { Spring: ['#bfe3f0', '#dcefe8'], Summer: ['#9fd4f2', '#d8f0e2'], Autumn: ['#f0c9a0', '#f7e3c2'] };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** A small coin: gold disc with a darker rim. */
function coin(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.coin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8860b';
  ctx.font = `700 ${Math.round(r)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¢', x, y + 1);
}

/** A leaf: a small ellipse rotated to point up-out. */
function leaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The watering can, drawn at (x, y) pointing down-left, for the cursor and belt. */
export function drawCan(ctx, x, y, scale, tilt = -0.35) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#5b8dd9';
  roundRect(ctx, -16, -12, 34, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#4a7ac2';
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-30, -16);
  ctx.lineTo(-30, -4);
  ctx.lineTo(-16, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fb3e8';
  ctx.fillRect(-34, -20, 8, 10);
  ctx.strokeStyle = '#3d6aa8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(20, -4, 10, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.restore();
}

function drawSeedPouch(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.quadraticCurveTo(0, -18, 14, -10);
  ctx.lineTo(11, 12);
  ctx.quadraticCurveTo(0, 16, -11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7ec850';
  ctx.beginPath();
  ctx.arc(-4, 2, 3, 0, Math.PI * 2);
  ctx.arc(5, 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrowel(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8a6a44';
  roundRect(ctx, -3, 2, 6, 16, 3);
  ctx.fill();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.quadraticCurveTo(0, -16, 8, 4);
  ctx.quadraticCurveTo(0, 10, -8, 4);
  ctx.fill();
  ctx.restore();
}

function drawSpray(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#e5534b';
  roundRect(ctx, -7, -4, 14, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-4, -12, 8, 8);
  ctx.fillStyle = '#fff';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✕', 0, 10);
  ctx.restore();
}

function toolIcon(ctx, tool, x, y, scale) {
  if (tool === 'seeds') drawSeedPouch(ctx, x, y, scale);
  else if (tool === 'water') drawCan(ctx, x, y, scale);
  else if (tool === 'harvest') drawTrowel(ctx, x, y, scale);
  else drawSpray(ctx, x, y, scale);
}

/** One crop, drawn in its bed at its stage of growth. */
function drawCrop(ctx, plot, rect) {
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 18;
  const crop = CROPS[plot.crop];
  const stage = stageOf(plot);
  const sway = plot.wiggle > 0 ? Math.sin(performance.now() / 90) * 3 : 0;
  if (isWithered(plot)) {
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx - 8, base - 18, cx - 16, base - 10);
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx + 8, base - 22, cx + 18, base - 12);
    ctx.stroke();
    text(ctx, 'withered — dig it out', cx, rect.y + 16, 12, '#6b4a2f', 600, 'center');
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#3d2812';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(cx + dx, base - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.save();
  ctx.translate(sway, 0);
  if (stage === 1) {
    leaf(ctx, cx - 6, base - 6, 16, -0.5, crop.sprout);
    leaf(ctx, cx + 6, base - 6, 16, 0.5, crop.sprout);
    ctx.strokeStyle = crop.sprout;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - 12);
    ctx.stroke();
  } else if (stage === 2) {
    ctx.strokeStyle = crop.sprout;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - 26);
    ctx.stroke();
    leaf(ctx, cx - 10, base - 14, 22, -0.7, crop.sprout);
    leaf(ctx, cx + 10, base - 16, 22, 0.7, crop.sprout);
    leaf(ctx, cx, base - 26, 20, 0, crop.sprout);
  } else {
    if (plot.crop === 'carrot') {
      leaf(ctx, cx - 12, base - 26, 30, -0.6, crop.sprout);
      leaf(ctx, cx + 12, base - 26, 30, 0.6, crop.sprout);
      leaf(ctx, cx, base - 32, 30, 0, crop.sprout);
      ctx.fillStyle = crop.ripe;
      ctx.beginPath();
      ctx.moveTo(cx - 13, base - 8);
      ctx.lineTo(cx + 13, base - 8);
      ctx.lineTo(cx, base + 8);
      ctx.closePath();
      ctx.fill();
    } else if (plot.crop === 'sunflower') {
      ctx.strokeStyle = '#5da24a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, base - 52);
      ctx.stroke();
      leaf(ctx, cx - 12, base - 20, 22, -0.8, '#5da24a');
      ctx.fillStyle = crop.ripe;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 20, base - 58 + Math.sin(a) * 20, 9, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.arc(cx, base - 58, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (plot.crop === 'tomato') {
      ctx.strokeStyle = crop.sprout;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.quadraticCurveTo(cx - 10, base - 26, cx + 4, base - 44);
      ctx.stroke();
      leaf(ctx, cx - 12, base - 22, 22, -0.7, crop.sprout);
      leaf(ctx, cx + 12, base - 30, 22, 0.7, crop.sprout);
      ctx.fillStyle = crop.ripe;
      for (const [dx, dy] of [[-10, -14], [10, -22], [0, -34]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, base + dy, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (plot.crop === 'strawberry') {
      ctx.fillStyle = crop.sprout;
      ctx.beginPath();
      ctx.ellipse(cx, base - 14, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.ripe;
      for (const [dx, dy] of [[-14, -8], [8, -12], [0, -4], [16, -4]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, base + dy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Pumpkin: one big fruit on the vine.
      ctx.strokeStyle = crop.sprout;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 20, base);
      ctx.quadraticCurveTo(cx, base - 14, cx + 20, base - 2);
      ctx.stroke();
      leaf(ctx, cx - 16, base - 12, 20, -0.6, crop.sprout);
      ctx.fillStyle = crop.ripe;
      ctx.beginPath();
      ctx.ellipse(cx + 8, base - 12, 22, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c96a1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx + 8, base - 12, 13, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (isRipe(plot)) {
    ctx.save();
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(performance.now() / 300);
    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6, 10);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'RIPE — harvest!', cx, rect.y + 16, 12, '#7a5b00', 700, 'center');
  }
}

/** An aphid: a dark speck with legs, marching on the crop. */
function drawPest(ctx, plot, rect) {
  const cx = rect.x + rect.w / 2 + Math.sin(performance.now() / 240 + rect.x) * 6;
  const cy = rect.y + 26;
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 2;
  for (const dx of [-5, 0, 5]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy + 4);
    ctx.lineTo(cx + dx * 1.6, cy + 11);
    ctx.stroke();
  }
  text(ctx, 'aphids! spray them', cx, rect.y + rect.h - 6, 11, '#c0392b', 700, 'center');
}

function drawPlot(ctx, plot, index) {
  const rect = plotRect(index);
  ctx.fillStyle = plot.watered ? PALETTE.soilWet : PALETTE.soilDry;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bedEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 2;
  for (let row = 1; row <= 2; row += 1) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 10, rect.y + (rect.h / 3) * row);
    ctx.lineTo(rect.x + rect.w - 10, rect.y + (rect.h / 3) * row);
    ctx.stroke();
  }
  if (plot.crop) drawCrop(ctx, plot, rect);
  else text(ctx, 'empty bed', rect.x + rect.w / 2, rect.y + rect.h / 2, 13, 'rgba(255,255,255,0.55)', 600, 'center');
  if (plot.pest > 0) drawPest(ctx, plot, rect);
  if (plot.crop && !plot.watered && !isRipe(plot) && !isWithered(plot)) {
    text(ctx, 'thirsty', rect.x + rect.w / 2, rect.y + 16, 11, '#3d6aa8', 700, 'center');
  }
}

function drawSky(ctx, state, time) {
  const season = seasonName(state.day);
  const [top, bottom] = SKY[season];
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun, drifting with the day.
  const sunX = 1080 + Math.sin(time / 9000) * 20;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(sunX, 62, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath();
  ctx.arc(sunX, 62, 44, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift across; rain streaks when it rains.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((time / 60 + i * 430) % 1500) - 120;
    const cy = 44 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 4, 38, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(90,140,200,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 67 + (time / 8) % 70) % FIELD.width;
      const y = (i * 131 + (time / 3) % 720) % 720;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
      ctx.stroke();
    }
  }
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 130, FIELD.width, FIELD.height - 130);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 24; i += 1) {
    const x = (i * 53 + 11) % FIELD.width;
    ctx.beginPath();
    ctx.ellipse(x, 640 + (i % 3) * 22, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Top bar: coins, day and season, weather and forecast, fund progress. */
function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 12, FIELD.width - 32, 64, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  coin(ctx, 52, 44, 15);
  text(ctx, `${state.coins}`, 74, 52, 26, PALETTE.text, 700);
  text(ctx, 'coins', 74 + ctx.measureText(`${state.coins}`).width + 34, 50, 14, PALETTE.muted, 600);
  text(ctx, `Day ${Math.min(state.day, TOTAL_DAYS)} / ${TOTAL_DAYS}`, 300, 42, 20, PALETTE.text, 700);
  text(ctx, `${seasonName(state.day)}  ·  ${state.weather[0].toUpperCase()}${state.weather.slice(1)}`, 300, 64, 14, PALETTE.muted, 600);
  text(ctx, `tomorrow: ${state.tomorrow}`, 560, 52, 14, PALETTE.muted, 600);
  const goalX = 760;
  text(ctx, 'Show-garden fund', goalX, 36, 13, PALETTE.muted, 600);
  ctx.fillStyle = '#e8dcc0';
  roundRect(ctx, goalX, 42, 300, 16, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.accent;
  const filled = Math.min(1, state.earned / GOAL_COINS);
  roundRect(ctx, goalX, 42, Math.max(16, 300 * filled), 16, 8);
  ctx.fill();
  text(ctx, `${state.earned} / ${GOAL_COINS}`, goalX + 310, 56, 15, PALETTE.text, 700);
}

/** The season calendar: 30 day cells in three season rows, today lit up. */
function drawCalendar(ctx, state) {
  const x0 = 16;
  const y0 = 92;
  text(ctx, 'Season calendar', x0, y0 - 8, 13, '#fff', 700);
  const seasonColors = ['#7ec850', '#f2c94c', '#ef8f2e'];
  for (let day = 1; day <= TOTAL_DAYS; day += 1) {
    const season = Math.floor((day - 1) / SEASON_DAYS);
    const col = (day - 1) % SEASON_DAYS;
    const x = x0 + 102 + col * 22;
    const y = y0 + season * 20;
    ctx.fillStyle = seasonColors[season];
    ctx.globalAlpha = day < state.day ? 0.45 : 1;
    roundRect(ctx, x, y, 18, 16, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (day === state.day) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (day < state.day) {
      ctx.strokeStyle = '#2e2118';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 8);
      ctx.lineTo(x + 8, y + 12);
      ctx.lineTo(x + 14, y + 4);
      ctx.stroke();
    }
    if (col === 0) text(ctx, SEASONS[season], x0, y + 13, 12, '#fff', 700);
  }
  const dayLeft = Math.max(0, DAY_SECONDS - state.dayTime);
  text(ctx, `Day ends in ${Math.ceil(dayLeft)}s — Space ends the day`, 620, y0 + 66, 13, '#fff', 600);
}

/** Bottom bar: toolbelt, seed shop, harvest tally and the End Day button. */
function drawBottomBar(ctx, state, ui) {
  const y = 588;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, y, FIELD.width - 32, 116, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Tools', 36, y + 24, 13, PALETTE.muted, 700);
  TOOLS.forEach((tool, index) => {
    const x = 36 + index * 92;
    const selected = ui.tool === tool.id;
    ctx.fillStyle = selected ? '#dcead2' : '#f3ead2';
    roundRect(ctx, x, y + 32, 82, 62, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.stroke();
    toolIcon(ctx, tool.id, x + 41, y + 56, 1);
    text(ctx, `${tool.key} ${tool.name}`, x + 41, y + 88, 11, PALETTE.text, 600, 'center');
  });
  // Seed shop: one card per crop, with price, owned count and lock state.
  text(ctx, 'Seed shop — click to buy', 430, y + 24, 13, PALETTE.muted, 700);
  const unlocked = unlockedCrops(state);
  CROP_ORDER.forEach((id, index) => {
    const crop = CROPS[id];
    const x = 430 + index * 104;
    const locked = !unlocked.includes(id);
    ctx.fillStyle = locked ? '#e8e0d0' : '#f3ead2';
    roundRect(ctx, x, y + 32, 96, 62, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (locked) {
      text(ctx, 'LOCKED', x + 48, y + 58, 13, PALETTE.muted, 700, 'center');
      text(ctx, `${crop.name} · ${crop.unlock}¢`, x + 48, y + 88, 10, PALETTE.muted, 600, 'center');
    } else {
      ctx.fillStyle = crop.ripe;
      ctx.beginPath();
      ctx.arc(x + 20, y + 52, 9, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, crop.name, x + 34, y + 48, 12, PALETTE.text, 700);
      text(ctx, `${crop.cost}¢ · own ${state.seeds[id] ?? 0}`, x + 48, y + 70, 11, PALETTE.muted, 600, 'center');
      if (state.selectedCrop === id) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 3;
        roundRect(ctx, x, y + 32, 96, 62, 10);
        ctx.stroke();
      }
    }
  });
  // Harvest tally and the End Day button.
  text(ctx, 'Harvested', 990, y + 24, 13, PALETTE.muted, 700);
  const kinds = CROP_ORDER.filter((id) => (state.harvested[id] ?? 0) > 0)
    .sort((a, b) => state.harvested[b] - state.harvested[a]);
  text(ctx, `${state.harvests} harvests`, 990, y + 48, 12, PALETTE.text, 600);
  let tally = kinds.map((id) => `${CROPS[id].name} ×${state.harvested[id]}`).join('  ');
  if (tally.length > 22) tally = `${tally.slice(0, 20)}…`;
  text(ctx, tally, 990, y + 68, 12, PALETTE.muted, 600);
  const btnX = 1120;
  const progress = Math.min(1, state.dayTime / DAY_SECONDS);
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, btnX, y + 32, 128, 46, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, btnX, y + 32, 128 * progress, 46, 10);
  ctx.fill();
  text(ctx, 'End Day ▶', btnX + 64, y + 62, 16, '#fff', 700, 'center');
  text(ctx, 'Space', btnX + 64, y + 94, 11, PALETTE.muted, 600, 'center');
  if (state.message && state.messageTime > 0) {
    text(ctx, state.message, FIELD.width / 2, y - 8, 15, '#fff', 700, 'center');
  }
}

/** Floating "+8" and "planted" labels that rise and fade. */
function drawFloats(ctx, state) {
  for (const item of state.floats) {
    ctx.globalAlpha = Math.min(1, item.life);
    text(ctx, item.text, item.x, item.y - (1.4 - item.life) * 30, 15, item.color, 700, 'center');
  }
  ctx.globalAlpha = 1;
}

/** The tool in hand, drawn at the mouse (or the staged spot in screenshots). */
function drawCursorTool(ctx, ui) {
  if (!ui.mouse) return;
  const { x, y } = ui.mouse;
  ctx.save();
  ctx.globalAlpha = 0.9;
  if (ui.tool === 'water') {
    drawCan(ctx, x + 6, y - 6, 1.1, -0.5);
    ctx.fillStyle = 'rgba(91,141,217,0.7)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 26 + i * 7, y + 16 + ((performance.now() / 90 + i * 5) % 10), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    toolIcon(ctx, ui.tool, x, y - 4, 1.1);
  }
  ctx.restore();
}

function drawGarden(ctx, state, ui, time) {
  drawSky(ctx, state, time);
  drawCalendar(ctx, state);
  for (let index = 0; index < state.plots.length; index += 1) drawPlot(ctx, state.plots[index], index);
  drawTopBar(ctx, state);
  drawBottomBar(ctx, state, ui);
  drawFloats(ctx, state);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(20,26,18,${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,248,231,0.97)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state, ui) {
  drawGarden(ctx, state, ui, 0);
  overlay(ctx, 0.45);
  panel(ctx, 290, 130, 700, 460);
  text(ctx, 'BLOOMFIELD', 640, 220, 64, PALETTE.accent, 800, 'center');
  text(ctx, 'A show garden in thirty days', 640, 258, 20, PALETTE.muted, 600, 'center');
  const lines = [
    'Plant seeds, water them, squash aphids and harvest ripe crops.',
    'Sell the harvest to fill the show-garden fund: 600 coins before winter.',
    'Rain waters for free. Ripe crops wither if left two nights.',
    '',
    'Click a bed to use the selected tool  ·  1-4 switch tools',
    'Click a seed card to buy it  ·  Space ends the day  ·  H help  ·  P pause',
  ];
  lines.forEach((line, index) => text(ctx, line, 640, 310 + index * 28, 16, PALETTE.text, 500, 'center'));
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, 490, 510, 300, 52, 12);
  ctx.fill();
  text(ctx, 'Start gardening ▶', 640, 544, 20, '#fff', 700, 'center');
  if (ui.best > 0) text(ctx, `Best fund so far: ${ui.best} coins`, 640, 586, 14, PALETTE.muted, 600, 'center');
}

function drawPaused(ctx, state, ui) {
  drawGarden(ctx, state, ui, 0);
  overlay(ctx, 0.5);
  panel(ctx, 440, 250, 400, 200);
  text(ctx, 'Paused', 640, 320, 40, PALETTE.text, 800, 'center');
  text(ctx, 'P to resume  ·  R to restart', 640, 370, 16, PALETTE.muted, 600, 'center');
  text(ctx, 'H for help', 640, 400, 16, PALETTE.muted, 600, 'center');
}

function drawHelp(ctx, state, ui) {
  drawGarden(ctx, state, ui, 0);
  overlay(ctx, 0.55);
  panel(ctx, 340, 110, 600, 500);
  text(ctx, 'How to play', 640, 170, 36, PALETTE.accent, 800, 'center');
  const lines = [
    '1  Seeds — plant the chosen crop in an empty bed.',
    '2  Watering can — water a bed so its crop grows overnight.',
    '3  Trowel — harvest a ripe crop and sell it at once.',
    '4  Pest spray — squash the aphids before they eat a crop.',
    '',
    'Buy seeds in the shop below; new crops unlock as you earn.',
    'Rain waters every bed for free. Drought brings more aphids.',
    'A ripe crop withers after two nights — harvest in time!',
    'Reach 600 coins earned before the end of day 30 to win.',
    '',
    'Keys: 1-4 tools · Space end day · P pause · M sound · R restart',
  ];
  lines.forEach((line, index) => text(ctx, line, 370, 215 + index * 30, 16, PALETTE.text, 500));
  text(ctx, 'H or Esc to close', 640, 580, 15, PALETTE.muted, 600, 'center');
}

function drawEnd(ctx, state, ui, won) {
  drawGarden(ctx, state, ui, 0);
  overlay(ctx, 0.5);
  panel(ctx, 340, 150, 600, 420);
  if (won) {
    text(ctx, 'Show Garden Complete!', 640, 240, 34, PALETTE.accent, 800, 'center');
    text(ctx, `You raised ${state.earned} coins in ${state.day - 1} days —`, 640, 290, 18, PALETTE.text, 600, 'center');
    text(ctx, 'the judges will love this garden.', 640, 318, 18, PALETTE.text, 600, 'center');
  } else {
    text(ctx, 'Winter has come…', 640, 240, 36, PALETTE.text, 800, 'center');
    text(ctx, `The fund reached ${state.earned} of ${GOAL_COINS} coins.`, 640, 290, 18, PALETTE.text, 600, 'center');
    text(ctx, 'The show garden will have to wait for spring.', 640, 318, 18, PALETTE.text, 600, 'center');
  }
  text(ctx, `Harvests: ${state.harvests}   ·   Seeds planted: ${state.planted}   ·   Aphids squashed: ${state.pestsSquashed}`, 640, 380, 15, PALETTE.muted, 600, 'center');
  if (ui.best > 0) text(ctx, `Best fund: ${ui.best} coins`, 640, 412, 15, PALETTE.muted, 600, 'center');
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, 490, 460, 300, 52, 12);
  ctx.fill();
  text(ctx, 'Play again  (R)', 640, 494, 20, '#fff', 700, 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Paint one frame: `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, ui) {
    const scale = canvas.width / FIELD.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const time = performance.now();
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, ui);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx, state, ui);
    else if (screen === SCREEN_HELP) drawHelp(ctx, state, ui);
    else if (screen === SCREEN_WIN) drawEnd(ctx, state, ui, true);
    else if (screen === SCREEN_OVER) drawEnd(ctx, state, ui, false);
    else drawGarden(ctx, state, ui, time);
    if (screen === SCREEN_PLAY) drawCursorTool(ctx, ui);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  return { draw, resize };
}
