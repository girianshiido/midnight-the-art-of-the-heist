import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { chromium, webkit } from 'playwright';
import { rooms } from '../src/content/rooms.ts';
import { cleanRoute } from './routes.mjs';

const root = resolve('dist');
const prefix = '/midnight/';
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const path = resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!pathname.startsWith(prefix) || !path.startsWith(root + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    response.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolveListen, reject) => {
  server.once('error', reject).listen(0, '127.0.0.1', resolveListen);
});
const url = `http://127.0.0.1:${server.address().port}${prefix}`;

const dimensions = [
  [320, 568], [375, 667], [390, 844], [768, 1024], [1440, 900], [667, 375], [375, 550],
];

async function layout(browser, engine) {
  for (const [width, height] of dimensions) {
    const mobile = width < 500 || height < 500;
    const context = await browser.newContext({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      await page.locator('#tiles button').first().waitFor();
      const measurements = await page.evaluate(() => {
        const board = document.querySelector('#tiles button').getBoundingClientRect();
        const actions = document.querySelector('.actions').getBoundingClientRect();
        const wait = document.querySelector('#wait').getBoundingClientRect();
        return {
          scrollWidth: document.documentElement.scrollWidth,
          controlBottom: Math.ceil(actions.bottom),
          tileSize: Math.floor(board.width),
          waitHeight: Math.floor(wait.height),
          ink: document.querySelector('canvas').getContext('2d').getImageData(20, 20, 1, 1).data[3],
        };
      });
      const description = `${engine} ${width}×${height}`;
      assert.deepEqual(errors, [], description);
      assert.equal(measurements.scrollWidth, width, description + ' horizontal overflow');
      assert.ok(measurements.controlBottom <= height, description + ' controls overflow: ' + measurements.controlBottom);
      assert.ok(measurements.tileSize >= 44 && measurements.waitHeight >= 44, description + ' touch targets');
      assert.equal(measurements.ink, 255, description + ' canvas rendered');
      if (process.env.MIDNIGHT_SCREENSHOTS && ([320, 375, 1440].includes(width) && height !== 550)) {
        await page.screenshot({ path: `${process.env.MIDNIGHT_SCREENSHOTS}/${engine}-${width}.png` });
      }
      console.log(description + ' — all controls visible, tile width ' + measurements.tileSize + ' px');
    } finally { await context.close(); }
  }
}

async function play(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const wheel = { north: 'ArrowUp', east: 'ArrowRight', south: 'ArrowDown', west: 'ArrowLeft' };
  try {
    const page = await context.newPage();
    await page.goto(url);
    const turn = page.locator('#turn');
    await turn.waitFor();
    assert.equal(await turn.textContent(), 'Turn 00');

    await page.getByRole('button', { name: 'Field guide' }).click();
    assert.equal(await page.getByRole('dialog').getByRole('heading').textContent(), 'Field guide');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(), 0);

    const north = page.getByRole('button', { name: /^A4, move here$/ });
    await north.tap();
    assert.equal(await turn.textContent(), 'Turn 01');
    await page.reload();
    await turn.waitFor();
    assert.equal(await turn.textContent(), 'Turn 01', 'turn saved across refresh');
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.getByRole('button', { name: 'Retry room' }).click();
    assert.equal(await turn.textContent(), 'Turn 00');

    for (const [index, room] of rooms.entries()) {
      assert.equal(await page.locator('h1').textContent(), room.name);
      const route = cleanRoute(room);
      assert.ok(route);
      for (const [step, action] of route.entries()) {
        if (action.type === 'wait') await page.getByRole('button', { name: 'Wait a turn' }).tap();
        else await page.keyboard.press(wheel[action.direction]);
        assert.equal(await turn.textContent(), 'Turn ' + String(step + 1).padStart(2, '0'));
        await page.waitForTimeout(130);
      }
      await page.getByRole('dialog').waitFor();
      assert.equal(await page.locator('.result-marks .earned').count(), 3);
      if (index < rooms.length - 1) await page.getByRole('button', { name: 'Next room' }).tap();
    }
    await page.getByRole('button', { name: 'Museum dossier' }).tap();
    assert.equal(await page.locator('.room-list button:enabled').count(), 5);
    await page.getByRole('dialog').getByRole('button', { name: /Sapphire Gallery/ }).tap();
    assert.equal(await page.locator('h1').textContent(), rooms[0].name);

    // The guard returns to C3 on turn four.
    await page.locator('[data-tile="21"]').tap();
    await page.waitForTimeout(130);
    await page.locator('[data-tile="22"]').tap();
    await page.waitForTimeout(130);
    await page.locator('[data-tile="17"]').tap();
    await page.waitForTimeout(130);
    await page.locator('[data-tile="12"]').tap();
    await page.getByRole('dialog').waitFor();
    assert.match(await page.getByRole('dialog').textContent(), /Caught after midnight/);
    await page.getByRole('button', { name: 'Try again' }).tap();
    assert.equal(await turn.textContent(), 'Turn 00');

    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#tiles button').first().waitFor();
    await page.getByRole('button', { name: 'Wait a turn' }).tap();
    assert.equal(await turn.textContent(), 'Turn 01');
    await page.getByRole('button', { name: 'Rooms' }).tap();
    assert.equal(await page.locator('.room-list button:enabled').count(), 5, 'secured records survive capture');
    console.log('Touch and keyboard, all five rooms, mastery, capture, retry, saved progress, and offline reload verified.');
  } finally { await context.close(); }
}

try {
  const engine = await chromium.launch({ executablePath: process.env.MIDNIGHT_CHROME });
  try {
    await layout(engine, 'Chromium');
    await play(engine);
  } finally { await engine.close(); }

  if (process.env.MIDNIGHT_WEBKIT === '1') {
    const engine = await webkit.launch();
    try { await layout(engine, 'WebKit'); } finally { await engine.close(); }
  }
} finally { await new Promise(resolveClose => server.close(resolveClose)); }
