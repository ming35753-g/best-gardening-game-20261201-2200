// Screenshot driver for Sunpatch Garden. Serves rebuild/game on a local port,
// loads each ?shot= scene, waits for window.__shotReady, screenshots at 1280x720
// as JPEG, and reports console errors and failed requests.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] ?? '/home/hatch/workspace/makefun/best-gardening-game-20261201-2200/rebuild/game');
const OUT = process.argv[3] ?? '/home/hatch/workspace/makefun/best-gardening-game-20261201-2200/rebuild/screenshots';
const SHOTS = JSON.parse(process.argv[4] ?? JSON.stringify([
  { name: '1-start.jpg', query: '?shot=start&seed=7' },
  { name: '2-play.jpg', query: '?shot=play&seed=7' },
  { name: '3-harvest.jpg', query: '?shot=harvest&seed=7' },
  { name: '4-end.jpg', query: '?shot=end&seed=7' },
]));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };

const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

for (const shot of SHOTS) {
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
  } catch {
    errors.push(`${shot.name}: __shotReady never set`);
  }
  await page.screenshot({ path: join(OUT, shot.name), type: 'jpeg', quality: 85 });
  const size = (await stat(join(OUT, shot.name))).size;
  console.log(`${shot.name}: ${size} bytes${size > 262144 ? ' OVER 256KiB!' : ''}`);
}
console.log(errors.length === 0 ? 'NO PAGE ERRORS' : `ERRORS:\n${errors.join('\n')}`);
await browser.close();
server.close();
