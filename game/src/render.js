// Sunpatch Garden — everything drawn is drawn in code: one original palette
// per season, beds, crops at every growth stage, bees, rain, the market
// stall, the HUD and every screen. No images, no borrowed art.

import { CROPS, SEASONS, GAME } from "./config.js";
import { seasonOf, seasonIndex, cropById, isRipe, basketCount, basketValue, beesActive } from "./world.js";

// Fixed 1280x800 layout. The play-test clicks beds and buttons through
// these exact rectangles, so keep them in sync with the drawing below.
export const LAYOUT = {
  beds: [],
  seedCards: [],
  tools: {},
  sellButton: { x: 920, y: 648, w: 320, h: 44 },
  endDayButton: { x: 920, y: 700, w: 320, h: 56 },
  playAgain: { x: 490, y: 560, w: 300, h: 56 },
  calendar: { x: 40, y: 524, cell: 42, gap: 6, h: 30 },
};

for (let i = 0; i < GAME.beds; i++) {
  const col = i % GAME.bedCols;
  const row = Math.floor(i / GAME.bedCols);
  LAYOUT.beds.push({ x: 40 + col * 216, y: 92 + row * 144, w: 200, h: 128 });
}
CROPS.forEach((crop, i) => {
  LAYOUT.seedCards.push({ x: 920, y: 92 + i * 66, w: 320, h: 58, crop: crop.id });
});
["hand", "water", "spray", "shovel"].forEach((tool, i) => {
  LAYOUT.tools[tool] = { x: 920 + i * 82, y: 500, w: 74, h: 40 };
});

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, angle, len, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One crop plant at growth fraction f (0..1), rooted at (x, y) on the bed.
function drawCrop(ctx, crop, f, cx, baseY, t, ripe) {
  const h = 14 + f * 44;
  ctx.save();
  // Stem.
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + 4, baseY - h * 0.6, cx, baseY - h);
  ctx.stroke();
  leaf(ctx, cx, baseY - h * 0.35, -0.7, 18 + f * 10, crop.leaf);
  leaf(ctx, cx, baseY - h * 0.55, 0.7, 18 + f * 10, crop.leaf);
  if (crop.id === "sunflower") {
    const topY = baseY - h - 8;
    ctx.fillStyle = crop.color;
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2 + t * 0.0002;
      circle(ctx, cx + Math.cos(a) * 13, topY + Math.sin(a) * 13, 7);
    }
    ctx.fillStyle = "#6b4226";
    circle(ctx, cx, topY, 10);
  } else if (crop.id === "pumpkin") {
    if (f > 0.6) {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 8, 16 + f * 8, 12 + f * 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d95f16";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 8, 8 + f * 4, 12 + f * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (crop.id === "tomato") {
    if (f > 0.55) {
      ctx.fillStyle = crop.color;
      circle(ctx, cx - 10, baseY - h * 0.7, 6 + f * 2);
      circle(ctx, cx + 11, baseY - h * 0.55, 6 + f * 2);
      circle(ctx, cx + 2, baseY - h - 4, 6 + f * 2);
    }
  } else if (crop.id === "radish") {
    if (f > 0.45) {
      ctx.fillStyle = crop.color;
      circle(ctx, cx, baseY - 6, 7 + f * 5);
    }
  } else if (crop.id === "carrot") {
    leaf(ctx, cx, baseY - h * 0.8, -0.4, 22, "#5aa843");
    leaf(ctx, cx, baseY - h * 0.8, 0.4, 22, "#5aa843");
    if (f > 0.6) {
      ctx.fillStyle = crop.color;
      ctx.beginPath();
      ctx.moveTo(cx - 7, baseY - 2);
      ctx.lineTo(cx + 7, baseY - 2);
      ctx.lineTo(cx, baseY - 16 - f * 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (crop.id === "lettuce") {
    ctx.fillStyle = crop.color;
    for (let l = 0; l < 3; l++) {
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 6 - l * 7, 14 + f * 8 - l * 3, 7 + f * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ripe crops glow gold so the harvest moment reads at a glance.
  if (ripe) {
    const pulse = 0.55 + 0.25 * Math.sin(t * 0.006);
    ctx.strokeStyle = `rgba(255, 210, 62, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, baseY - h * 0.5, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 210, 62, ${0.85 * pulse})`;
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RIPE", cx, baseY - h - 16);
  }
  ctx.restore();
}

function drawBed(ctx, bed, rect, t, world) {
  const season = seasonOf(world.day);
  ctx.save();
  // Soil: darker and wetter when moist, pale when dry.
  const wet = bed.moisture / 100;
  ctx.fillStyle = bed.moisture > 60 ? "#5d3a1e" : bed.moisture > 25 ? season.soil : "#a98a68";
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Furrows.
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 3;
  for (let f = 1; f <= 2; f++) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 12, rect.y + (rect.h / 3) * f);
    ctx.lineTo(rect.x + rect.w - 12, rect.y + (rect.h / 3) * f);
    ctx.stroke();
  }
  const cx = rect.x + rect.w / 2;
  const baseY = rect.y + rect.h - 22;
  if (bed.weed) {
    ctx.fillStyle = "#3e7d2e";
    for (let w = 0; w < 5; w++) {
      const wx = rect.x + 30 + w * 32;
      ctx.beginPath();
      ctx.moveTo(wx, baseY);
      ctx.quadraticCurveTo(wx + 4, baseY - 34, wx + 10 + ((w * 7) % 9), baseY - 40);
      ctx.quadraticCurveTo(wx + 14, baseY - 20, wx + 18, baseY);
      ctx.fill();
    }
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WEED — shovel it", cx, rect.y + 20);
  } else if (bed.crop) {
    const crop = cropById(bed.crop);
    const f = Math.min(1, bed.growth / crop.days);
    if (bed.wilted) {
      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = "#8a7a5a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, baseY);
      ctx.quadraticCurveTo(cx - 14, baseY - 18, cx - 20, baseY - 8);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("WILTED — water it!", cx, rect.y + 20);
    } else {
      drawCrop(ctx, crop, f, cx, baseY, t, isRipe(bed));
    }
    if (bed.aphids) {
      // Dots cluster on the plant's crown; a small badge marks the bed.
      // (The full "squash them" hint lives in the night report + toasts.)
      const crop = cropById(bed.crop);
      const f = Math.min(1, bed.growth / crop.days);
      const crownY = baseY - (14 + f * 44) * 0.6;
      ctx.fillStyle = "#222";
      for (let a = 0; a < 6; a++) {
        circle(ctx, cx - 18 + a * 7 + Math.sin(t * 0.004 + a) * 2, crownY - 6 + (a % 2) * 9, 3);
      }
      ctx.fillStyle = "rgba(30,20,10,0.85)";
      circle(ctx, rect.x + 18, rect.y + 16, 13);
      ctx.fillStyle = "#fff";
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🐛", rect.x + 18, rect.y + 21);
    }
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = "italic 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("empty bed", cx, rect.y + rect.h / 2);
  }
  // Moisture meter along the bed's bottom edge.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  rr(ctx, rect.x + 12, rect.y + rect.h - 12, rect.w - 24, 6, 3);
  ctx.fill();
  ctx.fillStyle = wet > 0.6 ? "#4aa3df" : wet > 0.25 ? "#7ec8ef" : "#d8b25e";
  if (wet > 0.02) {
    rr(ctx, rect.x + 12, rect.y + rect.h - 12, (rect.w - 24) * wet, 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

// ---- HUD, sidebar, calendar ----

function drawHud(ctx, world, state) {
  const season = seasonOf(world.day);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  rr(ctx, 0, 0, GAME.width, 64, 0);
  ctx.fill();
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("☀ Sunpatch Garden", 24, 42);
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "center";
  // After the final night the world day is 17; the HUD never shows past 16.
  const dispDay = Math.min(world.day, GAME.totalDays);
  const dayInSeason = ((dispDay - 1) % GAME.daysPerSeason) + 1;
  ctx.fillText(
    `${season.name} · Day ${dayInSeason}/${GAME.daysPerSeason} · Year day ${dispDay}/${GAME.totalDays}`,
    640, 28,
  );
  const goalsDone = world.goals.filter(Boolean).length;
  ctx.font = "15px sans-serif";
  ctx.fillText(
    `Season goal: ${world.seasonHarvested}/${season.goal} · Goals: ${goalsDone}/4 · ${world.weather === "rain" ? "🌧 Rain" : "☀ Sunny"}`,
    640, 50,
  );
  ctx.textAlign = "right";
  ctx.font = "bold 20px sans-serif";
  ctx.fillStyle = "#8a6d00";
  ctx.fillText(`◉ ${world.coins} coins`, 1256, 30);
  ctx.font = "15px sans-serif";
  ctx.fillStyle = "#2c3a22";
  ctx.fillText(
    `Basket ${basketCount(world)} · ${basketValue(world)}c · Spray ×${world.sprays}${state.muted ? " · 🔇 muted (M)" : ""}`,
    1256, 52,
  );
  ctx.restore();
}

function drawCalendar(ctx, world) {
  const cal = LAYOUT.calendar;
  ctx.save();
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#2c3a22";
  ctx.fillText("YEAR", cal.x, cal.y + 20);
  for (let d = 1; d <= GAME.totalDays; d++) {
    const x = cal.x + 46 + (d - 1) * (cal.cell + cal.gap);
    const s = SEASONS[seasonIndex(d)];
    ctx.fillStyle = d === world.day ? "#2c3a22" : s.accent;
    rr(ctx, x, cal.y, cal.cell, cal.h, 6);
    ctx.fill();
    ctx.fillStyle = d === world.day ? "#fff" : "#2c3a22";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(d), x + cal.cell / 2, cal.y + 20);
  }
  ctx.fillStyle = "#2c3a22";
  ctx.font = "13px sans-serif";
  ctx.textAlign = "left";
  const labels = ["Spring", "Summer", "Autumn", "Winter"];
  labels.forEach((name, i) => {
    const x = cal.x + 46 + i * 4 * (cal.cell + cal.gap);
    ctx.fillText(name, x, cal.y + cal.h + 16);
  });
  ctx.restore();
}

function drawSidebar(ctx, world, state) {
  ctx.save();
  // Seed shop.
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SEED SHOP — click a card to plant", 920, 84);
  CROPS.forEach((crop, i) => {
    const r = LAYOUT.seedCards[i];
    const owned = world.seeds[crop.id] || 0;
    const selected = state.tool === "plant" && state.selectedCrop === crop.id;
    ctx.fillStyle = selected ? "#fff7d6" : "rgba(255,255,255,0.92)";
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? "#e8a800" : "rgba(0,0,0,0.2)";
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = crop.color;
    circle(ctx, r.x + 24, r.y + 29, 13);
    ctx.fillStyle = "#2c3a22";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(crop.name, r.x + 46, r.y + 22);
    ctx.font = "13px sans-serif";
    ctx.fillStyle = "#5a6b4a";
    ctx.fillText(
      `${crop.days}d · seed $${crop.seed} · sells $${crop.sell} · ${crop.seasons.map((s) => s[0].toUpperCase() + s.slice(1)).join("/")}`,
      r.x + 46, r.y + 42,
    );
    ctx.textAlign = "right";
    ctx.font = "bold 15px sans-serif";
    ctx.fillStyle = owned > 0 ? "#2c3a22" : "#b3541e";
    ctx.fillText(owned > 0 ? `×${owned}` : `BUY $${crop.seed}`, r.x + r.w - 14, r.y + 30);
  });
  // Tools.
  const toolNames = { hand: "✋ Hand", water: "💧 Water", spray: "🧴 Spray", shovel: "⛏ Shovel" };
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("TOOLS", 920, 492);
  Object.entries(LAYOUT.tools).forEach(([tool, r]) => {
    const selected = state.tool === tool;
    ctx.fillStyle = selected ? "#ffd23e" : "rgba(255,255,255,0.92)";
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? "#8a6d00" : "rgba(0,0,0,0.2)";
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = "#2c3a22";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(toolNames[tool], r.x + r.w / 2, r.y + 25);
  });
  // Market stall: what's in the basket, and the sell button.
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  rr(ctx, 920, 556, 320, 80, 10);
  ctx.fill();
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🧺 MARKET STALL — basket", 934, 578);
  ctx.font = "14px sans-serif";
  const entries = Object.entries(world.basket);
  if (entries.length === 0) {
    ctx.fillStyle = "#5a6b4a";
    ctx.fillText("Empty — harvest ripe crops first.", 934, 604);
  } else {
    const line = entries.map(([id, n]) => `${cropById(id).name} ×${n}`).join("  ");
    ctx.fillStyle = "#2c3a22";
    ctx.fillText(line, 934, 604);
    ctx.fillStyle = "#5a6b4a";
    ctx.fillText(`Worth ${basketValue(world)} coins when sold.`, 934, 624);
  }
  const sell = LAYOUT.sellButton;
  ctx.fillStyle = basketCount(world) > 0 ? "#2f9e44" : "#9aa5b1";
  rr(ctx, sell.x, sell.y, sell.w, sell.h, 10);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    basketCount(world) > 0 ? `Sell basket (+${basketValue(world)} coins)` : "Sell basket (empty)",
    sell.x + sell.w / 2, sell.y + 28,
  );
  const end = LAYOUT.endDayButton;
  ctx.fillStyle = "#2c3a22";
  rr(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fill();
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("🌙 End Day — sleep & grow", end.x + end.w / 2, end.y + 35);
  ctx.restore();
}

function drawToasts(ctx, toasts) {
  ctx.save();
  ctx.textAlign = "center";
  toasts.forEach((toast, i) => {
    const alpha = Math.min(1, toast.life / 0.6);
    ctx.globalAlpha = alpha;
    ctx.font = "bold 15px sans-serif";
    const w = ctx.measureText(toast.text).width + 32;
    const x = GAME.width / 2 - w / 2;
    const y = GAME.height - 24 - (toasts.length - 1 - i) * 30;
    ctx.fillStyle = "rgba(44,58,34,0.92)";
    rr(ctx, x, y - 20, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(toast.text, GAME.width / 2, y - 2);
  });
  ctx.restore();
}

function drawParticles(ctx, particles) {
  ctx.save();
  particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    if (p.kind === "spark") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 0.02);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    } else {
      circle(ctx, p.x, p.y, p.size);
    }
  });
  ctx.restore();
}

// ---- Atmosphere: bees, rain, watering-can cursor ----

function drawBees(ctx, world, t) {
  if (!beesActive(world)) return;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const bx = 200 + ((t * 0.03 + i * 260) % 700);
    const by = 150 + Math.sin(t * 0.002 + i * 2.1) * 40 + i * 60;
    ctx.fillStyle = "#3a2c00";
    ctx.beginPath();
    ctx.ellipse(bx, by, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.fillRect(bx - 2, by - 5, 4, 10);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(bx - 3, by - 8, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#2c3a22";
  ctx.font = "italic 13px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🐝 Bees from your sunflowers are helping every crop grow!", 40, 592);
  ctx.restore();
}

function drawRain(ctx, t) {
  ctx.save();
  ctx.strokeStyle = "rgba(120,170,255,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    const x = (i * 97 + t * 0.35) % GAME.width;
    const y = (i * 173 + t * 0.9) % GAME.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWateringCan(ctx, mouse) {
  if (!mouse.inside) return;
  ctx.save();
  ctx.translate(mouse.x, mouse.y);
  ctx.fillStyle = "#5b8dd9";
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a6db0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, -4);
  ctx.lineTo(-30, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(16, -2, 8, -1.2, 1.2);
  ctx.stroke();
  ctx.fillStyle = "#7ec8ef";
  for (let d = 0; d < 3; d++) {
    circle(ctx, -34 - d * 4, -6 + d * 8, 2.5);
  }
  ctx.restore();
}

// ---- Screens ----

const RULES = [
  "Plant seeds, water the beds, harvest ripe crops, sell at the market stall.",
  "Crops grow overnight when the bed is moist — water every day you can.",
  "Rain waters every bed for free. Out-of-season crops grow at half speed.",
  "Sunflowers bring bees that boost every crop. Aphids block a bed until squashed.",
  "Weeds sprout on empty beds — shovel them before planting.",
  "Dry soil wilts a crop after 2 dry days; watering saves it.",
  "Finish each season's harvest goal before winter ends — survive all 16 days!",
  "Go bankrupt if you run out of coins, seeds and crops with nothing to sell.",
];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.2)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, world, t) {
  const season = seasonOf(1);
  const grad = ctx.createLinearGradient(0, 0, 0, GAME.height);
  grad.addColorStop(0, season.skyTop);
  grad.addColorStop(1, season.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  drawBees(ctx, { beds: [{ crop: "sunflower", growth: 2 }] }, t);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText("☀ Sunpatch Garden", GAME.width / 2, 120);
  ctx.font = "20px sans-serif";
  ctx.fillText("A whole year in the garden — 4 seasons, 12 beds, 6 crops", GAME.width / 2, 158);
  panel(ctx, 290, 190, 700, 380);
  ctx.fillStyle = "#2c3a22";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("How to play", GAME.width / 2, 224);
  ctx.font = "15.5px sans-serif";
  ctx.textAlign = "left";
  RULES.forEach((rule, i) => {
    ctx.fillText(`•  ${rule}`, 320, 256 + i * 30);
  });
  ctx.textAlign = "center";
  ctx.font = "bold 20px sans-serif";
  const blink = 0.6 + 0.4 * Math.sin(t * 0.004);
  ctx.globalAlpha = blink;
  ctx.fillText("Click anywhere to start  ·  M mute  ·  P pause", GAME.width / 2, 610);
  ctx.globalAlpha = 1;
  ctx.font = "14px sans-serif";
  ctx.fillStyle = "#5a6b4a";
  ctx.fillText("Tip: plant with the calendar — in-season crops grow twice as fast.", GAME.width / 2, 640);
  ctx.restore();
}

function drawNight(ctx, world, report) {
  ctx.save();
  ctx.fillStyle = "rgba(20,26,40,0.55)";
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  panel(ctx, 390, 150, 500, 420);
  ctx.fillStyle = "#2c3a22";
  ctx.textAlign = "center";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(`🌙 Night falls — Day ${report.day} done`, 640, 200);
  ctx.font = "16px sans-serif";
  ctx.textAlign = "left";
  const lines = [
    `Weather today: ${report.weather === "rain" ? "rain — every bed watered free" : "sunny"}`,
    `${report.grown} crop${report.grown === 1 ? "" : "s"} grew overnight.`,
  ];
  if (report.wilted.length) lines.push(`⚠ ${report.wilted.length} crop${report.wilted.length === 1 ? "" : "s"} wilted from dry soil — water them!`);
  if (report.newAphids.length) lines.push(`🐛 Aphids appeared on ${report.newAphids.length} bed${report.newAphids.length === 1 ? "" : "s"} — squash them.`);
  if (report.newWeeds.length) lines.push(`🌿 Weeds sprouted on ${report.newWeeds.length} empty bed${report.newWeeds.length === 1 ? "" : "s"}.`);
  if (report.seasonEnded) {
    lines.push(
      report.goalMet
        ? `🎉 ${report.season} goal met: ${report.goalGot}/${report.goalNeed} harvested!`
        : `😟 ${report.season} goal missed: ${report.goalGot}/${report.goalNeed} harvested.`,
    );
  }
  lines.push(`Tomorrow: ${seasonOf(world.day).name}, Day ${world.day}.`);
  lines.forEach((line, i) => ctx.fillText(line, 430, 248 + i * 32));
  ctx.textAlign = "center";
  ctx.font = "bold 19px sans-serif";
  const blink = 0.6 + 0.4 * Math.sin(Date.now() * 0.004);
  ctx.globalAlpha = blink;
  ctx.fillText("Click to start the new day", 640, 520);
  ctx.restore();
}

function drawEnd(ctx, world, won) {
  ctx.save();
  ctx.fillStyle = won ? "rgba(255,244,180,0.92)" : "rgba(40,30,20,0.75)";
  ctx.fillRect(0, 0, GAME.width, GAME.height);
  panel(ctx, 390, 130, 500, 460);
  ctx.fillStyle = "#2c3a22";
  ctx.textAlign = "center";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText(won ? "🎉 The year is done — you win!" : "💸 Bankrupt!", 640, 190);
  ctx.font = "17px sans-serif";
  ctx.textAlign = "left";
  const goalsDone = world.goals.filter(Boolean).length;
  const lines = [
    `Coins earned: ${world.coinsEarned}`,
    `Crops harvested: ${world.harvested}`,
    `Season goals finished: ${goalsDone} / 4`,
    `Coins in hand: ${world.coins}`,
    ``,
    `FINAL SCORE: ${world.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 450, 250 + i * 34));
  ctx.textAlign = "center";
  const btn = LAYOUT.playAgain;
  ctx.fillStyle = "#2f9e44";
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("↻ Play Again", btn.x + btn.w / 2, btn.y + 35);
  ctx.restore();
}

// ---- Main draw ----

export function draw(ctx, state, t) {
  const world = state.world;
  const season = seasonOf(Math.min(world.day, GAME.totalDays));
  const grad = ctx.createLinearGradient(0, 0, 0, GAME.height);
  grad.addColorStop(0, season.skyTop);
  grad.addColorStop(1, season.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, GAME.width, GAME.height);

  if (state.screen === "title") {
    drawTitle(ctx, world, t);
    return;
  }

  // Garden lawn.
  ctx.fillStyle = season.grass;
  rr(ctx, 24, 76, 880, 440, 16);
  ctx.fill();
  world.beds.forEach((bed, i) => drawBed(ctx, bed, LAYOUT.beds[i], t, world));
  drawCalendar(ctx, world);
  drawBees(ctx, world, t);
  drawSidebar(ctx, world, state);
  drawHud(ctx, world, state);
  if (world.weather === "rain" && state.screen === "play") drawRain(ctx, t);
  drawParticles(ctx, state.particles);
  if (state.tool === "water" && state.screen === "play") drawWateringCan(ctx, state.mouse);
  drawToasts(ctx, state.toasts);

  if (state.screen === "night" && state.nightReport) drawNight(ctx, world, state.nightReport);
  if (state.screen === "victory") drawEnd(ctx, world, true);
  if (state.screen === "bankrupt") drawEnd(ctx, world, false);
  if (state.paused && state.screen === "play") {
    ctx.save();
    ctx.fillStyle = "rgba(20,26,40,0.5)";
    ctx.fillRect(0, 0, GAME.width, GAME.height);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Paused — press P to continue", GAME.width / 2, GAME.height / 2);
    ctx.restore();
  }
}
