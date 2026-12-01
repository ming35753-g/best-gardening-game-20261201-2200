// End-to-end play-test of the LIVE game (no ?shot staging): drives the real UI
// with mouse clicks and keys, and asserts on the live world state after each step.
// Prints PASS/FAIL per check and exits non-zero on any failure.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve('/home/hatch/workspace/makefun/best-gardening-game-20261201-2200/rebuild/game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  try {
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures += 1;
}
const state = () => page.evaluate(() => {
  const s = window.__sunpatch.state;
  return {
    day: s.day, coins: s.coins, seeds: { ...s.seeds }, basket: { ...s.basket },
    plots: s.plots.map((p) => ({ crop: p.crop, growth: p.growth, moisture: p.moisture, weed: p.weed, pest: p.pest, wilted: p.wilted })),
    tool: s.tool, night: s.night, over: s.over, totalHarvests: s.totalHarvests,
    totalEarned: s.totalEarned, goalsDone: s.goalsDone, goalDone: s.goalDone,
  };
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto(`http://127.0.0.1:${port}/?seed=11`, { waitUntil: 'load' });
await sleep(500);
let s = await state();
check('boots on day 1 with 40 coins', s.day === 1 && s.coins === 40, `day=${s.day} coins=${s.coins}`);
check('starts with 3 radish + 2 lettuce seeds', s.seeds.radish === 3 && s.seeds.lettuce === 2);

// Start the game.
await page.mouse.click(640, 474);
await sleep(200);

// Plant radish in plot 0 (centre ~137,182) and lettuce in plot 1 (~331,182).
await page.mouse.click(83, 609); // radish card
await page.mouse.click(137, 182);
await sleep(150);
s = await state();
check('planting radish consumes a seed', s.seeds.radish === 2 && s.plots[0].crop === 'radish', `plot0=${s.plots[0].crop} seeds=${s.seeds.radish}`);
await page.mouse.click(209, 609); // lettuce card
await page.mouse.click(331, 182);
await sleep(150);
s = await state();
check('planting lettuce in plot 1', s.seeds.lettuce === 1 && s.plots[1].crop === 'lettuce');

// Planting on an occupied bed is refused.
await page.mouse.click(83, 609);
await page.mouse.click(137, 182);
await sleep(150);
s = await state();
check('occupied bed refuses a second planting', s.seeds.radish === 2 && s.plots[0].crop === 'radish');

// Water both beds (W key, then clicks).
await page.keyboard.press('w');
await page.mouse.click(137, 182);
await page.mouse.click(331, 182);
await sleep(150);
s = await state();
check('watering raises moisture', s.plots[0].moisture > 80 && s.plots[1].moisture > 80, `m0=${s.plots[0].moisture} m1=${s.plots[1].moisture}`);

// Harvesting an unripe crop is refused.
await page.keyboard.press('h');
await page.mouse.click(137, 182);
s = await state();
check('unripe harvest refused, crop still there', s.plots[0].crop === 'radish' && s.totalHarvests === 0);

// End day 1 -> night report -> start day 2.
await page.keyboard.press('e');
await sleep(200);
s = await state();
check('End Day shows the night report on day 2', s.night === true && s.day === 2, `day=${s.day} night=${s.night}`);
await page.mouse.click(640, 590); // Start Day 2 button
await sleep(200);
s = await state();
check('night report dismisses into day 2', s.night === false && s.day === 2);
check('crops grew overnight when watered', s.plots[0].growth >= 1 && s.plots[1].growth >= 1, `g0=${s.plots[0].growth} g1=${s.plots[1].growth}`);

// End day 2 -> radish (2-day) is ripe on day 3.
await page.keyboard.press('e');
await sleep(200);
await page.mouse.click(640, 590);
await sleep(200);
s = await state();
check('radish ripe after 2 watered nights', s.day === 3 && s.plots[0].growth >= 2, `day=${s.day} g0=${s.plots[0].growth}`);

// Harvest the ripe radish, then sell the basket. (If an aphid moved onto the
// bed overnight, the first click squashes it and the second harvests.)
await page.keyboard.press('h');
await page.mouse.click(137, 182);
await sleep(150);
s = await state();
if (s.plots[0].crop === 'radish' && (s.basket.radish ?? 0) === 0) {
  await page.mouse.click(137, 182);
  await sleep(150);
  s = await state();
}
check('harvest puts 2 radish in the basket', (s.basket.radish ?? 0) === 2 && s.plots[0].crop === null && s.totalHarvests === 2, JSON.stringify(s.basket));
const coinsBeforeSell = s.coins;
await page.mouse.click(1068, 609); // Sell button
await sleep(150);
s = await state();
check('selling pays 2 x 7 coins', s.coins === coinsBeforeSell + 14 && Object.keys(s.basket).length === 0, `coins ${coinsBeforeSell} -> ${s.coins}`);

// Buying a seed from an empty card: carrot card (335,609) has 0 seeds.
const coinsBeforeBuy = s.coins;
await page.mouse.click(335, 609);
await sleep(150);
s = await state();
check('empty seed card buys one carrot seed', s.seeds.carrot === 1 && s.coins === coinsBeforeBuy - 5, `carrot seeds=${s.seeds.carrot} coins=${s.coins}`);

// Pause and resume.
await page.keyboard.press('p');
await sleep(150);
await page.screenshot({ path: '/tmp/pause-check.png' });
await page.keyboard.press('p');
await sleep(150);

// Spray with no pests is refused (no crash, coins unchanged).
const coinsBeforeSpray = (await state()).coins;
await page.mouse.click(714, 686); // Spray button
s = await state();
check('spray with no pests does nothing', s.coins === coinsBeforeSpray, `coins=${s.coins}`);

// --- Rule checks via direct state (same rules the UI drives) ---
// Wilting: a dry crop wilts after 2 dry days.
await page.evaluate(() => {
  const w = window.__sunpatch;
  w.state.plots[2].crop = 'carrot';
  w.state.plots[2].growth = 1;
  w.state.plots[2].moisture = 0;
  w.state.plots[2].dryDays = 1;
});
await page.keyboard.press('e');
await sleep(200);
await page.mouse.click(640, 590);
s = await state();
check('dry crop wilts after 2 dry days', s.plots[2].wilted === true, `wilted=${s.plots[2].wilted}`);
// Watering saves a wilted crop. (If an aphid moved onto the bed, the first
// click squashes it and the second waters.)
await page.keyboard.press('w');
await page.mouse.click(525, 182);
await sleep(150);
s = await state();
if (s.plots[2].wilted === true) {
  await page.mouse.click(525, 182);
  await sleep(150);
  s = await state();
}
check('watering unwilts a crop', s.plots[2].wilted === false);

// Bankrupt: no coins, no seeds, no crops, empty basket -> next End Day ends the game.
await page.evaluate(() => {
  const w = window.__sunpatch;
  w.state.coins = 0;
  w.state.seeds = { radish: 0, lettuce: 0, carrot: 0, sunflower: 0, tomato: 0, pumpkin: 0 };
  w.state.basket = {};
  for (const p of w.state.plots) { p.crop = null; p.weed = false; p.pest = false; }
});
await page.keyboard.press('e');
await sleep(200);
s = await state();
check('bankrupt when broke with nothing growing', s.over === 'bankrupt', `over=${s.over}`);
// Restart from the game-over screen.
await page.mouse.click(640, 570); // Play Again button
await sleep(300);
s = await state();
check('Play Again restarts on day 1 with 40 coins', s.day === 1 && s.coins === 40 && s.over === null, `day=${s.day} coins=${s.coins} over=${s.over}`);

// Full-year win through the real rules (autopilot logic, same calls the UI makes).
const win = await page.evaluate(() => {
  const w = window.__sunpatch;
  const CROPS = ['radish', 'lettuce', 'carrot', 'sunflower', 'tomato', 'pumpkin'];
  const prefs = (season) => (season === 0 ? ['radish', 'lettuce', 'carrot'] : season === 1 ? ['carrot', 'tomato', 'sunflower', 'radish'] : season === 2 ? ['pumpkin', 'carrot', 'radish'] : ['radish', 'lettuce', 'carrot']);
  const defs = { radish: 2, lettuce: 2, carrot: 3, sunflower: 3, tomato: 4, pumpkin: 5 };
  const costs = { radish: 3, lettuce: 4, carrot: 5, sunflower: 6, tomato: 8, pumpkin: 10 };
  let days = 0;
  while (!w.state.over && days < 20) {
    const st = w.state;
    for (let i = 0; i < st.plots.length; i += 1) if (st.plots[i].pest) w.useTool(i);
    st.tool = 'harvest';
    for (let i = 0; i < st.plots.length; i += 1) {
      const p = st.plots[i];
      if (p.crop && p.growth >= defs[p.crop]) w.useTool(i);
    }
    st.tool = 'shovel';
    for (let i = 0; i < st.plots.length; i += 1) if (st.plots[i].weed) w.useTool(i);
    const pr = prefs(w.season());
    for (let i = 0; i < st.plots.length; i += 1) {
      const p = st.plots[i];
      if (p.crop || p.weed) continue;
      for (const id of pr) {
        if ((st.seeds[id] ?? 0) > 0) { st.tool = 'seed'; st.seedIndex = CROPS.indexOf(id); w.useTool(i); break; }
        if (st.coins >= costs[id]) { w.buySeed(CROPS.indexOf(id)); w.useTool(i); break; }
      }
    }
    st.tool = 'water';
    for (let i = 0; i < st.plots.length; i += 1) if (st.plots[i].crop) w.useTool(i);
    if (Object.values(st.basket).some((n) => n > 0)) w.sellBasket();
    w.endDay();
    if (w.state.night) w.startDay();
    days += 1;
  }
  const st = w.state;
  return { over: st.over, days, day: st.day, coins: st.coins, score: st.totalEarned + st.totalHarvests * 10 + st.goalsDone * 100, harvests: st.totalHarvests, goals: st.goalsDone, earned: st.totalEarned };
});
check('a full year played through the real rules is winnable', win.over === 'win', JSON.stringify(win));

console.log(errors.length === 0 ? 'NO PAGE ERRORS' : `PAGE ERRORS:\n${errors.join('\n')}`);
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
await browser.close();
server.close();
process.exit(failures === 0 && errors.length === 0 ? 0 : 1);
