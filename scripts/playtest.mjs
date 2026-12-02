// Live playtest (dev tool, not part of the entry): starts the real game,
// plays it with keyboard input, and reports console errors, network requests
// and the screen-reader status line.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/node_modules/playwright-core');
const server = spawn(process.execPath, ['serve.ts', '--port', '8124'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => requests.push(r.url()));
  page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
  await page.goto('http://localhost:8124/?seed=777', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const status0 = await page.textContent('#status');
  await page.keyboard.press('Space'); // start
  await page.waitForTimeout(500);
  const status1 = await page.textContent('#status');
  // Play: move around, dash a few times, 12 seconds of real play.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowUp');
  await page.keyboard.press('Space'); // dash
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(2000);
  await page.keyboard.up('ArrowLeft');
  await page.mouse.move(640, 300);
  await page.waitForTimeout(3000);
  await page.keyboard.press('Space'); // dash
  await page.waitForTimeout(3000);
  const status2 = await page.textContent('#status');
  await page.screenshot({ path: 'screenshots/0-live-playtest.jpg', type: 'jpeg', quality: 80 });
  console.log('status before start:', JSON.stringify(status0));
  console.log('status after start: ', JSON.stringify(status1));
  console.log('status after play:  ', JSON.stringify(status2));
  console.log('console errors:', errors.length, errors.join(' | ') || '(none)');
  console.log('requests:', requests.length, [...new Set(requests.map((u) => u.replace(/:\d+/, ':PORT')))].join(', '));
  console.log('external requests:', requests.filter((u) => !u.startsWith('http://localhost:')).length);
} finally {
  await browser.close();
  server.kill();
}
