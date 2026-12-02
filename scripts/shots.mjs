// Development tool (not part of the entry): serves game/ and takes the four
// screenshots with headless Chromium, one per ?shot= scene, at 1280x720.
// Usage: node scripts/shots.mjs [seed]   (default seed 20261202)
// Requires playwright-core + a chromium install (see /tmp setup) and serve.ts.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/node_modules/playwright-core');

const seed = process.argv[2] ?? '20261202';
const shots = [
  { name: '1-play.jpg', shot: 'play' },
  { name: '2-wave.jpg', shot: 'wave' },
  { name: '3-over.jpg', shot: 'over' },
  { name: '4-title.jpg', shot: 'title' },
];

const server = spawn(process.execPath, ['serve.ts', '--port', '8123'], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: 'pipe',
});
await new Promise((resolve) => setTimeout(resolve, 1500));

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let failed = 0;
try {
  for (const s of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
    const url = `http://localhost:8123/?shot=${s.shot}&seed=${seed}`;
    await page.goto(url, { waitUntil: 'load' });
    try {
      await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
    } catch {
      errors.push('__shotReady never became true (scene timed out)');
    }
    // One extra beat so any fade-in finishes before the capture.
    await new Promise((resolve) => setTimeout(resolve, 400));
    await page.screenshot({ path: `screenshots/${s.name}`, type: 'jpeg', quality: 85 });
    console.log(`${s.name}: ${s.shot} — console errors: ${errors.length}${errors.length ? ' :: ' + errors.join(' | ') : ''}`);
    if (errors.length > 0) failed += 1;
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed > 0 ? 1 : 0);
