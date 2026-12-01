// Everything the player sees: sky and weather, the beds, the plants at every stage,
// the season calendar, the seed and harvest inventory, the tools, and the watering
// can in the player's hand. All art is drawn in code — no image files.

import { CROPS, FIELD, GARDEN, PALETTE, SEASONS, DAYS_PER_SEASON, FONT, SPRAY_COST } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Toolbar geometry, shared with main.js for click handling. */
export const TOOLBAR = {
  seedY: 566, seedH: 86, seedW: 118, seedGap: 8, seedX: 24,
  toolY: 660, toolH: 52, toolW: 150, toolGap: 8, toolX: 24,
  basketX: 786, basketW: 214, sellX: 1012, sellW: 112, endX: 1136, endW: 120,
  rowY: 566, rowH: 86,
};
export const BUTTONS = {
  start: { x: 490, y: 446, w: 300, h: 56 },
  night: { x: 490, y: 560, w: 300, h: 60 },
  again: { x: 490, y: 540, w: 300, h: 60 },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', weight = '') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function emoji(ctx, str, x, y, size) {
  ctx.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function seasonIndexOfDay(day) {
  return Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawSky(state, time) {
    const season = SEASONS[seasonIndexOfDay(state.day)];
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(0.55, '#e8f6d8');
    grad.addColorStop(1, season.grass);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);
    // Sun glow, top right.
    const sx = 1180;
    const sy = 52;
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(sx, sy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * 12 + i * 430) % 1400) - 60;
      const cy = 30 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 4, 38, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rain streaks on rainy days.
    if (state.weather === 'rainy') {
      ctx.strokeStyle = 'rgba(120,160,220,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 137 + time * 300) % 1300;
        const ry = (i * 89 + time * 520) % 760;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 18);
        ctx.stroke();
      }
    }
    // Rolling grass field behind the beds.
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 108, 1280, 612);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 24; i += 1) {
      const gx = (i * 173) % 1280;
      const gy = 120 + ((i * 97) % 420);
      ctx.beginPath();
      ctx.ellipse(gx, gy, 60, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTopBar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, 1280, 56);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 56, 1280, 3);
    text(ctx, '🌻 Sunpatch Garden', 20, 29, 26, PALETTE.text, 'left', 'bold');
    text(ctx, `🪙 ${state.coins}`, 300, 29, 24, '#8a6d00', 'left', 'bold');
    const score = state.totalEarned + state.totalHarvests * 10 + state.goalsDone * 100;
    text(ctx, `Score ${score}`, 415, 29, 20, PALETTE.muted);
    const shownDay = Math.min(state.day, 16);
    const goal = state.over === 'win'
      ? '🏆 Year complete!'
      : state.goalDone
        ? '✅ Season goal done!'
        : `🎯 ${SEASONS[seasonIndexOfDay(shownDay)].name} goal: ${goalText(state)}`;
    text(ctx, goal, 810, 29, 19, state.goalDone || state.over === 'win' ? '#2e7d32' : PALETTE.text, 'center');
    const weatherIcon = state.weather === 'rainy' ? '🌧️' : state.weather === 'cloudy' ? '⛅' : '☀️';
    const forecastIcon = state.forecast === 'rainy' ? '🌧️' : state.forecast === 'cloudy' ? '⛅' : '☀️';
    text(ctx, `Today ${weatherIcon} · Tomorrow ${forecastIcon}`, 1260, 29, 18, PALETTE.muted, 'right');
  }

  function goalText(state) {
    const season = seasonIndexOfDay(Math.min(state.day, 16));
    if (season === 0) return `Harvest 6 crops (${Math.min(state.seasonHarvests, 6)}/6)`;
    if (season === 1) return `Earn 120 coins (${Math.min(state.seasonEarned, 120)}/120)`;
    if (season === 2) return `Harvest 4 carrots (${Math.min(state.seasonCarrots, 4)}/4)`;
    return `Harvest 8 crops (${Math.min(state.seasonHarvests, 8)}/8)`;
  }

  function drawCalendar(state) {
    const season = seasonIndexOfDay(Math.min(state.day, 16));
    text(ctx, `${SEASONS[season].icon} ${SEASONS[season].name}`, 20, 86, 22, PALETTE.text, 'left', 'bold');
    text(ctx, `Day ${Math.min(state.day, 16)} of 16`, 20, 104, 14, PALETTE.muted);
    const cellW = 66;
    const cellX = 200;
    for (let d = 1; d <= 16; d += 1) {
      const s = seasonIndexOfDay(d);
      const x = cellX + (d - 1) * cellW;
      ctx.fillStyle = SEASONS[s].accent;
      ctx.globalAlpha = d === state.day ? 1 : 0.45;
      roundRect(ctx, x, 68, cellW - 4, 34, 6);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (d < state.day) {
        text(ctx, '✓', x + (cellW - 4) / 2, 86, 16, '#ffffff', 'center', 'bold');
      } else {
        text(ctx, String(d), x + (cellW - 4) / 2, 86, 15, '#ffffff', 'center', 'bold');
      }
      if (d === state.day) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        roundRect(ctx, x - 1, 67, cellW - 2, 36, 7);
        ctx.stroke();
        text(ctx, '▼', x + (cellW - 4) / 2, 112, 12, '#ffffff', 'center');
      }
    }
    // Season names under each group of four.
    for (let s = 0; s < 4; s += 1) {
      const x = cellX + s * 4 * cellW + 2 * cellW - 2;
      text(ctx, SEASONS[s].name, x, 104, 13, 'rgba(61,43,31,0.75)', 'center');
    }
  }

  function drawSeedCard(state, index) {
    const def = CROPS[index];
    const x = TOOLBAR.seedX + index * (TOOLBAR.seedW + TOOLBAR.seedGap);
    const y = TOOLBAR.seedY;
    const count = state.seeds[def.id] ?? 0;
    const selected = state.tool === 'seed' && state.seedIndex === index;
    ctx.fillStyle = selected ? '#fff3c4' : PALETTE.panel;
    roundRect(ctx, x, y, TOOLBAR.seedW, TOOLBAR.seedH, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e6a700' : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y, TOOLBAR.seedW, TOOLBAR.seedH, 10);
    ctx.stroke();
    emoji(ctx, def.emoji, x + TOOLBAR.seedW / 2, y + 22, 30);
    text(ctx, def.name, x + TOOLBAR.seedW / 2, y + 48, 14, PALETTE.text, 'center', 'bold');
    if (count > 0) {
      text(ctx, `Seeds ×${count}`, x + TOOLBAR.seedW / 2, y + 68, 13, '#2e7d32', 'center');
    } else {
      text(ctx, `Buy ${def.seedCost}🪙`, x + TOOLBAR.seedW / 2, y + 68, 13, '#b26a00', 'center', 'bold');
    }
  }

  function drawToolButton(state, label, toolId, x, icon) {
    const y = TOOLBAR.toolY;
    const selected = state.tool === toolId;
    ctx.fillStyle = selected ? '#cdeeb8' : PALETTE.panel;
    roundRect(ctx, x, y, TOOLBAR.toolW, TOOLBAR.toolH, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#4a7d33' : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, y, TOOLBAR.toolW, TOOLBAR.toolH, 10);
    ctx.stroke();
    emoji(ctx, icon, x + 26, y + TOOLBAR.toolH / 2, 26);
    text(ctx, label, x + 48, y + TOOLBAR.toolH / 2, 16, PALETTE.text, 'left', 'bold');
  }

  function drawToolbar(state) {
    ctx.fillStyle = 'rgba(61,43,31,0.35)';
    ctx.fillRect(0, 556, 1280, 164);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 560, 1280, 160);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 560, 1280, 3);
    for (let i = 0; i < CROPS.length; i += 1) drawSeedCard(state, i);
    drawToolButton(state, 'Water (W)', 'water', TOOLBAR.toolX, '🚰');
    drawToolButton(state, 'Harvest (H)', 'harvest', TOOLBAR.toolX + (TOOLBAR.toolW + TOOLBAR.toolGap), '🧺');
    drawToolButton(state, 'Shovel (X)', 'shovel', TOOLBAR.toolX + 2 * (TOOLBAR.toolW + TOOLBAR.toolGap), '⛏️');
    drawToolButton(state, `Spray ${SPRAY_COST}🪙 (S)`, 'spray', TOOLBAR.toolX + 3 * (TOOLBAR.toolW + TOOLBAR.toolGap), '💨');
    text(ctx, 'Keys: 1–6 seeds · W water · H harvest · X shovel · S spray · E end day · P pause · M mute', 660, 688, 13, PALETTE.muted, 'left');
    // Basket panel.
    const bx = TOOLBAR.basketX;
    const by = TOOLBAR.rowY;
    ctx.fillStyle = '#f3e2c7';
    roundRect(ctx, bx, by, TOOLBAR.basketW, TOOLBAR.rowH, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, TOOLBAR.basketW, TOOLBAR.rowH, 10);
    ctx.stroke();
    text(ctx, '🧺 Harvest basket', bx + 12, by + 16, 15, PALETTE.text, 'left', 'bold');
    let bxText = '';
    let total = 0;
    for (const [id, n] of Object.entries(state.basket)) {
      if (n <= 0) continue;
      const def = CROPS.find((c) => c.id === id);
      bxText += `${def.emoji}×${n}  `;
      total += def.sell * n;
    }
    text(ctx, bxText === '' ? 'empty — harvest ripe crops' : bxText, bx + 12, by + 42, 15, PALETTE.muted, 'left');
    text(ctx, total > 0 ? `Worth ${total}🪙` : 'Ripe crops glow gold', bx + 12, by + 66, 14, total > 0 ? '#2e7d32' : PALETTE.muted, 'left', total > 0 ? 'bold' : '');
    // Sell button.
    ctx.fillStyle = total > 0 ? '#e6a700' : '#cbb98f';
    roundRect(ctx, TOOLBAR.sellX, by, TOOLBAR.sellW, TOOLBAR.rowH, 10);
    ctx.fill();
    text(ctx, 'Sell', TOOLBAR.sellX + TOOLBAR.sellW / 2, by + 34, 20, '#ffffff', 'center', 'bold');
    text(ctx, total > 0 ? `+${total}🪙` : '—', TOOLBAR.sellX + TOOLBAR.sellW / 2, by + 60, 15, '#ffffff', 'center');
    // End Day button.
    ctx.fillStyle = '#6ab04c';
    roundRect(ctx, TOOLBAR.endX, by, TOOLBAR.endW, TOOLBAR.rowH, 10);
    ctx.fill();
    ctx.strokeStyle = '#4a7d33';
    ctx.lineWidth = 2;
    roundRect(ctx, TOOLBAR.endX, by, TOOLBAR.endW, TOOLBAR.rowH, 10);
    ctx.stroke();
    text(ctx, '🌙 End', TOOLBAR.endX + TOOLBAR.endW / 2, by + 32, 20, '#ffffff', 'center', 'bold');
    text(ctx, 'Day (E)', TOOLBAR.endX + TOOLBAR.endW / 2, by + 58, 16, '#ffffff', 'center', 'bold');
  }

  function plotRect(index) {
    const col = index % GARDEN.cols;
    const row = Math.floor(index / GARDEN.cols);
    return {
      x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gapX),
      y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gapY),
      w: GARDEN.plotW, h: GARDEN.plotH,
    };
  }

  function drawPlant(ctx2, def, growth, cx, baseY, wilted, time) {
    const ratio = Math.min(1, growth / def.growDays);
    const sway = Math.sin(time * 1.5 + cx * 0.05) * 2;
    ctx2.save();
    ctx2.translate(cx + sway, baseY);
    if (wilted) ctx2.globalAlpha = 0.75;
    if (ratio < 0.25) {
      // Sprout: two small leaves.
      ctx2.strokeStyle = wilted ? '#8a7a4a' : def.leaf;
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(0, 0);
      ctx2.quadraticCurveTo(-8, -12, -16, -14);
      ctx2.moveTo(0, 0);
      ctx2.quadraticCurveTo(8, -12, 16, -14);
      ctx2.stroke();
      ctx2.fillStyle = wilted ? '#8a7a4a' : def.leaf;
      ctx2.beginPath();
      ctx2.ellipse(-14, -14, 7, 4, -0.6, 0, Math.PI * 2);
      ctx2.ellipse(14, -14, 7, 4, 0.6, 0, Math.PI * 2);
      ctx2.fill();
    } else if (ratio < 0.6) {
      // Growing: three stems with leaf pairs, reaching up.
      const leaf = wilted ? '#8a7a4a' : def.leaf;
      const stem = wilted ? '#7a6a3a' : '#2e7d32';
      ctx2.strokeStyle = stem;
      ctx2.lineWidth = 4;
      for (const [dx, h] of [[-14, 30], [0, 38], [14, 30]]) {
        ctx2.beginPath();
        ctx2.moveTo(dx, 0);
        ctx2.quadraticCurveTo(dx + 3, -h / 2, dx, -h);
        ctx2.stroke();
      }
      ctx2.fillStyle = leaf;
      for (const [dx, hy] of [[-14, -30], [0, -38], [14, -30], [-14, -18], [0, -24], [14, -18]]) {
        ctx2.beginPath();
        ctx2.ellipse(dx, hy, 10, 5, dx === 0 ? 0 : (dx < 0 ? -0.5 : 0.5), 0, Math.PI * 2);
        ctx2.fill();
      }
    } else if (ratio < 1) {
      // Almost ripe: bush with buds.
      ctx2.fillStyle = wilted ? '#8a7a4a' : def.leaf;
      for (const [dx, dy, r] of [[-18, -6, 14], [16, -8, 14], [0, -22, 15], [-8, -26, 11], [10, -24, 11]]) {
        ctx2.beginPath();
        ctx2.ellipse(dx, dy, r, r * 0.75, 0, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.fillStyle = def.colour;
      ctx2.globalAlpha = wilted ? 0.5 : 0.75;
      for (const [dx, dy] of [[-10, -14], [12, -18], [0, -8]]) {
        ctx2.beginPath();
        ctx2.arc(dx, dy, 5, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.globalAlpha = wilted ? 0.75 : 1;
    } else {
      // Mature: full plant with ripe fruit, plus a golden glow.
      ctx2.save();
      ctx2.globalAlpha = 0.25 + 0.1 * Math.sin(time * 3);
      ctx2.fillStyle = '#ffd94d';
      ctx2.beginPath();
      ctx2.arc(0, -20, 42, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.restore();
      if (def.id === 'sunflower') {
        ctx2.strokeStyle = wilted ? '#7a6a3a' : '#2e7d32';
        ctx2.lineWidth = 5;
        ctx2.beginPath();
        ctx2.moveTo(0, 0);
        ctx2.lineTo(0, -52);
        ctx2.stroke();
        ctx2.fillStyle = '#ffc300';
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * Math.PI * 2;
          ctx2.beginPath();
          ctx2.ellipse(Math.cos(a) * 18, -58 + Math.sin(a) * 18, 9, 5, a, 0, Math.PI * 2);
          ctx2.fill();
        }
        ctx2.fillStyle = '#7a4a21';
        ctx2.beginPath();
        ctx2.arc(0, -58, 12, 0, Math.PI * 2);
        ctx2.fill();
      } else if (def.id === 'pumpkin') {
        ctx2.fillStyle = wilted ? '#8a7a4a' : def.leaf;
        for (const [dx, dy, r] of [[-20, -8, 14], [18, -10, 14], [0, -16, 13]]) {
          ctx2.beginPath();
          ctx2.ellipse(dx, dy, r, r * 0.7, 0, 0, Math.PI * 2);
          ctx2.fill();
        }
        ctx2.fillStyle = def.colour;
        ctx2.beginPath();
        ctx2.ellipse(0, -6, 22, 16, 0, 0, Math.PI * 2);
        ctx2.fill();
        ctx2.strokeStyle = '#d35400';
        ctx2.lineWidth = 2;
        ctx2.beginPath();
        ctx2.moveTo(-8, -20);
        ctx2.quadraticCurveTo(-6, -8, -8, 8);
        ctx2.moveTo(8, -20);
        ctx2.quadraticCurveTo(6, -8, 8, 8);
        ctx2.stroke();
      } else {
        ctx2.fillStyle = wilted ? '#8a7a4a' : def.leaf;
        for (const [dx, dy, r] of [[-18, -8, 14], [16, -10, 14], [0, -24, 15]]) {
          ctx2.beginPath();
          ctx2.ellipse(dx, dy, r, r * 0.75, 0, 0, Math.PI * 2);
          ctx2.fill();
        }
        ctx2.fillStyle = def.colour;
        const fruits = def.id === 'tomato' ? [[-12, -16, 8], [10, -20, 8], [0, -10, 7], [-2, -28, 6]]
          : def.id === 'radish' ? [[-10, -4, 9], [10, -4, 9], [0, -2, 10]]
          : [[-12, -14, 7], [12, -16, 7], [0, -8, 7]];
        for (const [dx, dy, r] of fruits) {
          ctx2.beginPath();
          ctx2.arc(dx, dy, r, 0, Math.PI * 2);
          ctx2.fill();
        }
        ctx2.fillStyle = 'rgba(255,255,255,0.5)';
        ctx2.beginPath();
        ctx2.arc(-14, -19, 2.5, 0, Math.PI * 2);
        ctx2.arc(8, -23, 2.5, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
    ctx2.restore();
  }

  function drawGarden(state, hoverPlot, time) {
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const r = plotRect(i);
      // Soil: dark when wet, light when dry.
      const wet = plot.moisture / 100;
      ctx.fillStyle = wet > 0.5 ? PALETTE.soilWet : PALETTE.soil;
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fill();
      ctx.strokeStyle = i === hoverPlot ? '#ffd94d' : PALETTE.soilEdge;
      ctx.lineWidth = i === hoverPlot ? 3 : 2;
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.stroke();
      // Soil furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let f = 1; f <= 3; f += 1) {
        const fy = r.y + (r.h / 4) * f;
        ctx.beginPath();
        ctx.moveTo(r.x + 10, fy);
        ctx.lineTo(r.x + r.w - 10, fy);
        ctx.stroke();
      }
      const cx = r.x + r.w / 2;
      const baseY = r.y + r.h - 18;
      if (plot.weed) {
        ctx.strokeStyle = '#3f7d2c';
        ctx.lineWidth = 3;
        for (const [dx, h] of [[-40, 26], [-20, 34], [0, 28], [22, 32], [42, 24]]) {
          ctx.beginPath();
          ctx.moveTo(cx + dx, baseY);
          ctx.quadraticCurveTo(cx + dx - 6, baseY - h, cx + dx - 12, baseY - h - 6);
          ctx.moveTo(cx + dx, baseY);
          ctx.quadraticCurveTo(cx + dx + 6, baseY - h, cx + dx + 12, baseY - h - 6);
          ctx.stroke();
        }
        text(ctx, 'Weeds! Shovel them.', cx, r.y + 16, 13, '#e8f5d8', 'center', 'bold');
      } else if (plot.crop !== null) {
        const def = CROPS.find((c) => c.id === plot.crop);
        drawPlant(ctx, def, plot.growth, cx, baseY, plot.wilted, time);
        if (plot.growth >= def.growDays) {
          text(ctx, 'RIPE!', cx, r.y + 16, 14, '#ffd94d', 'center', 'bold');
        } else {
          text(ctx, `${def.name} ${Math.ceil(def.growDays - plot.growth)}d`, cx, r.y + 16, 12, '#f5e6c8', 'center');
        }
        if (plot.wilted) text(ctx, '💧 wilted — water me!', cx, r.y + 32, 12, '#ffb3a7', 'center', 'bold');
      } else {
        text(ctx, 'empty bed', cx, r.y + r.h / 2 - 6, 14, 'rgba(245,230,200,0.55)', 'center');
        text(ctx, 'click to plant', cx, r.y + r.h / 2 + 12, 12, 'rgba(245,230,200,0.4)', 'center');
      }
      // Pest: a grumpy aphid on the plant.
      if (plot.pest) {
        const px = cx + 44;
        const py = r.y + 40 + Math.sin(time * 4 + i) * 3;
        ctx.fillStyle = '#5b3a29';
        ctx.beginPath();
        ctx.ellipse(px, py, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d1a12';
        ctx.beginPath();
        ctx.arc(px - 9, py - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2d1a12';
        ctx.lineWidth = 1.5;
        for (let leg = 0; leg < 3; leg += 1) {
          ctx.beginPath();
          ctx.moveTo(px - 4 + leg * 4, py + 6);
          ctx.lineTo(px - 8 + leg * 5, py + 12);
          ctx.stroke();
        }
        ctx.fillStyle = '#d64545';
        ctx.beginPath();
        ctx.arc(px + 14, py - 16, 10, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, '!', px + 14, py - 16, 14, '#ffffff', 'center', 'bold');
      }
      // Moisture bar.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      roundRect(ctx, r.x + 10, r.y + r.h - 10, r.w - 20, 5, 2);
      ctx.fill();
      ctx.fillStyle = plot.moisture < 25 ? '#ff9d5c' : '#5cb8e6';
      roundRect(ctx, r.x + 10, r.y + r.h - 10, (r.w - 20) * (plot.moisture / 100), 5, 2);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const a = 1 - p.age / p.life;
      if (p.kind === 'drop') ctx.fillStyle = `rgba(92,184,230,${a})`;
      else if (p.kind === 'spark') ctx.fillStyle = `rgba(255,217,77,${a})`;
      else if (p.kind === 'leaf') ctx.fillStyle = `rgba(106,176,76,${a})`;
      else ctx.fillStyle = `rgba(91,58,41,${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.kind === 'spark' ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBees(state, time) {
    for (const b of state.bees) {
      const bx = b.x + Math.sin(time * 2 + b.t) * 8;
      const by = b.y + Math.cos(time * 2.4 + b.t) * 6;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.ellipse(bx, by, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3d2b1f';
      ctx.fillRect(bx - 1, by - 4.5, 2, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(bx - 2, by - 7, 5, 3, -0.5, 0, Math.PI * 2);
      ctx.ellipse(bx + 3, by - 7, 5, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawToolCursor(state, mouse) {
    if (mouse.x < 0) return;
    const { x, y } = mouse;
    ctx.save();
    if (state.tool === 'water') {
      // The watering can in hand.
      ctx.translate(x, y);
      ctx.rotate(-0.15);
      ctx.fillStyle = '#4a90d9';
      roundRect(ctx, -16, -12, 34, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#2f6db3';
      ctx.lineWidth = 2;
      roundRect(ctx, -16, -12, 34, 26, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, -4);
      ctx.lineTo(38, -22);
      ctx.lineTo(44, -16);
      ctx.lineTo(20, 4);
      ctx.closePath();
      ctx.fillStyle = '#4a90d9';
      ctx.fill();
      ctx.fillStyle = '#2f6db3';
      ctx.beginPath();
      ctx.arc(42, -20, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2f6db3';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-20, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
    } else if (state.tool === 'seed') {
      const def = CROPS[state.seedIndex];
      ctx.fillStyle = '#fff8e7';
      roundRect(ctx, x - 14, y - 18, 28, 36, 4);
      ctx.fill();
      ctx.strokeStyle = '#d9b380';
      ctx.lineWidth = 2;
      roundRect(ctx, x - 14, y - 18, 28, 36, 4);
      ctx.stroke();
      emoji(ctx, def.emoji, x, y + 2, 22);
    } else if (state.tool === 'harvest') {
      ctx.fillStyle = '#b08954';
      roundRect(ctx, x - 16, y - 6, 32, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#7a5a2e';
      ctx.lineWidth = 2;
      roundRect(ctx, x - 16, y - 6, 32, 20, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 6, 10, Math.PI, 0);
      ctx.stroke();
      emoji(ctx, '🍅', x, y + 4, 14);
    } else {
      // Shovel.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.6);
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(-2, -22, 4, 30);
      ctx.fillStyle = '#b8c4cc';
      ctx.beginPath();
      ctx.moveTo(-7, 8);
      ctx.lineTo(7, 8);
      ctx.lineTo(0, 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawToast(state) {
    if (!state.toast) return;
    ctx.font = `16px ${FONT}`;
    const w = ctx.measureText(state.toast).width + 32;
    const x = (1280 - w) / 2;
    ctx.fillStyle = 'rgba(61,43,31,0.88)';
    roundRect(ctx, x, 520, w, 34, 17);
    ctx.fill();
    text(ctx, state.toast, 640, 538, 16, '#fff8e7', 'center');
  }

  function drawOverlayPanel(x, y, w, h, title) {
    ctx.fillStyle = 'rgba(30,20,10,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
    text(ctx, title, 640, y + 40, 30, PALETTE.text, 'center', 'bold');
  }

  function drawButton(rect, label, sub, colour, edge) {
    ctx.fillStyle = colour;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.stroke();
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 10 : 0), 22, '#ffffff', 'center', 'bold');
    if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 16, 14, '#ffffff', 'center');
  }

  function drawTitle(state, best) {
    drawSky(state, 0);
    drawGarden(state, -1, 0);
    drawTopBar(state);
    drawCalendar(state);
    drawToolbar(state);
    drawOverlayPanel(240, 80, 800, 460, '🌻 Sunpatch Garden');
    text(ctx, 'A whole year in the garden — four seasons, six crops,', 640, 164, 20, PALETTE.text, 'center');
    text(ctx, 'aphids, weeds, rain and bees. Grow well, sell well,', 640, 190, 20, PALETTE.text, 'center');
    text(ctx, 'and finish every season’s goal before winter ends.', 640, 216, 20, PALETTE.text, 'center');
    const lines = [
      ['🌱', 'Click a seed card, then a bed, to plant.'],
      ['🚰', 'Water beds so crops grow overnight. Dry soil wilts them.'],
      ['🧺', 'Harvest ripe crops, sell the basket, buy more seeds.'],
      ['🐞', 'Aphids block a bed — click once to squash, or spray them all.'],
      ['⛏️', 'Shovel clears weeds from empty beds. Sunflowers bring bees.'],
      ['🌧️', 'Rain waters every bed for free. Out-of-season crops grow slowly.'],
    ];
    lines.forEach(([icon, line], i) => {
      emoji(ctx, icon, 330, 248 + i * 29, 22);
      text(ctx, line, 360, 248 + i * 29, 18, PALETTE.text, 'left');
    });
    text(ctx, `Best score: ${best}`, 640, 420, 16, PALETTE.muted, 'center');
    drawButton(BUTTONS.start, '▶  Start Gardening', 'click or press Space', '#6ab04c', '#4a7d33');
  }

  function drawNight(state) {
    const day = Math.min(state.day, 16);
    drawOverlayPanel(290, 110, 700, 520, `🌙 Night of Day ${day - 1}`);
    const lines = state.nightReport.length > 0 ? state.nightReport : ['A quiet night in the garden.'];
    lines.slice(0, 8).forEach((line, i) => {
      text(ctx, `•  ${line}`, 330, 200 + i * 34, 18, PALETTE.text, 'left');
    });
    text(ctx, `Tomorrow: ${state.weather === 'rainy' ? '🌧️ Rain — free watering!' : state.weather === 'cloudy' ? '⛅ Cloudy' : '☀️ Sunny'}`, 640, 200 + Math.min(lines.length, 8) * 34 + 16, 18, PALETTE.muted, 'center');
    drawButton(BUTTONS.night, `☀️  Start Day ${day}`, 'click or press Space', '#6ab04c', '#4a7d33');
  }

  function drawOver(state, best) {
    const win = state.over === 'win';
    const score = state.totalEarned + state.totalHarvests * 10 + state.goalsDone * 100;
    drawOverlayPanel(290, 100, 700, 500, win ? '🏆 A Year Well Grown!' : '🥀 The Garden Faded');
    if (win) {
      text(ctx, 'You tended Sunpatch Garden through all four seasons.', 640, 190, 20, PALETTE.text, 'center');
    } else {
      text(ctx, 'Out of coins, seeds and crops — the garden has gone quiet.', 640, 190, 20, PALETTE.text, 'center');
      text(ctx, 'Tip: keep a few coins in reserve for seeds.', 640, 218, 18, PALETTE.muted, 'center');
    }
    const rows = [
      ['Coins earned', `${state.totalEarned} 🪙`],
      ['Crops harvested', `${state.totalHarvests}`],
      ['Season goals finished', `${state.goalsDone} / 4`],
      ['Final score', `${score}`],
      ['Best score', `${Math.max(best, score)}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, 380, 280 + i * 40, 20, PALETTE.text, 'left');
      text(ctx, value, 900, 280 + i * 40, 20, PALETTE.text, 'right', 'bold');
    });
    drawButton(BUTTONS.again, '🌱  Play Again', 'click or press Space', '#6ab04c', '#4a7d33');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(30,20,10,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    text(ctx, '⏸ Paused', 640, 340, 44, '#ffffff', 'center', 'bold');
    text(ctx, 'Press P or click to keep gardening', 640, 392, 20, '#ffffff', 'center');
  }

  return {
    draw(state, screen, best, mouse, time) {
      if (screen === SCREEN_TITLE) { drawTitle(state, best); return; }
      drawSky(state, time);
      const hover = screen === SCREEN_PLAY && mouse.x >= 0
        ? (function findHover() {
            for (let i = 0; i < state.plots.length; i += 1) {
              const r = plotRect(i);
              if (mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h) return i;
            }
            return -1;
          }()) : -1;
      drawGarden(state, hover, time);
      drawBees(state, time);
      drawParticles(state);
      drawTopBar(state);
      drawCalendar(state);
      drawToolbar(state);
      drawToast(state);
      if (state.night) drawNight(state);
      else if (screen === SCREEN_PLAY) drawToolCursor(state, mouse);
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}

/** Which named UI element, if any, is at (x, y) on the play screen. */
export function hitTest(x, y) {
  for (let i = 0; i < CROPS.length; i += 1) {
    const rx = TOOLBAR.seedX + i * (TOOLBAR.seedW + TOOLBAR.seedGap);
    if (x >= rx && x <= rx + TOOLBAR.seedW && y >= TOOLBAR.seedY && y <= TOOLBAR.seedY + TOOLBAR.seedH) {
      return { kind: 'seed', index: i };
    }
  }
  const tools = [
    { tool: 'water', x: TOOLBAR.toolX },
    { tool: 'harvest', x: TOOLBAR.toolX + (TOOLBAR.toolW + TOOLBAR.toolGap) },
    { tool: 'shovel', x: TOOLBAR.toolX + 2 * (TOOLBAR.toolW + TOOLBAR.toolGap) },
    { tool: 'spray', x: TOOLBAR.toolX + 3 * (TOOLBAR.toolW + TOOLBAR.toolGap) },
  ];
  for (const t of tools) {
    if (x >= t.x && x <= t.x + TOOLBAR.toolW && y >= TOOLBAR.toolY && y <= TOOLBAR.toolY + TOOLBAR.toolH) {
      return { kind: 'tool', tool: t.tool };
    }
  }
  if (x >= TOOLBAR.sellX && x <= TOOLBAR.sellX + TOOLBAR.sellW && y >= TOOLBAR.rowY && y <= TOOLBAR.rowY + TOOLBAR.rowH) {
    return { kind: 'sell' };
  }
  if (x >= TOOLBAR.endX && x <= TOOLBAR.endX + TOOLBAR.endW && y >= TOOLBAR.rowY && y <= TOOLBAR.rowY + TOOLBAR.rowH) {
    return { kind: 'endDay' };
  }
  return null;
}

export function hitButton(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
