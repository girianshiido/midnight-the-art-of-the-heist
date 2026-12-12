import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { chromium, devices, webkit } from 'playwright';
import { rooms } from '../src/content/rooms.ts';
import { TRIAL_SITES, TRIALS } from '../src/content/contracts.ts';
import { DIRECTIONS, plateArmed, takeTurn, tileAt } from '../src/core/engine.ts';
import { ATLAS, CURRENT_DAILY, CURRENT_SHIFT, FLOOR_COUNT, TOUR_KEYS, TOUR_ROUTE, descend, roomForFloor, startDailyExpedition, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

const root = resolve('dist');
const prefix = '/midnight/';
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
};
let workerRevision = 0;
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const path = resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!pathname.startsWith(prefix) || !path.startsWith(root + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    response.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
    const file = await readFile(path);
    if (workerRevision && pathname === prefix + 'sw.js') {
      response.end(file.toString().replace(/^const CACHE = "([^"]+)";/m, `const CACHE = "$1-test-${workerRevision}";`));
    } else response.end(file);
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
const iphone = devices['iPhone SE'];

async function openHideoutGroup(page, label) {
  const section = page.locator('.hideout-group').filter({ has: page.locator('summary', { hasText: label }) });
  if (await section.getAttribute('open') === null) await section.locator('summary').tap();
}

async function chooseVenue(page, site) {
  await page.getByRole('button', { name: /^Heist Atlas · / }).tap();
  await page.locator(`[data-atlas-site="${site}"]`).tap();
}

async function openHeist(page) {
  await page.goto(url);
  await page.getByRole('button', { name: /^(Start campaign|Continue campaign|Resume expedition)$/ }).click();
}

async function layout(browser, engine) {
  for (const [width, height] of dimensions) {
    const mobile = width < 500 || height < 500;
    const context = await browser.newContext({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
      userAgent: mobile ? iphone.userAgent : undefined,
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      await page.getByRole('heading', { name: 'Midnight', exact: true }).waitFor();
      const titleControls = await page.locator('.title-actions').boundingBox();
      assert.ok(titleControls.y + titleControls.height <= height, 'title controls fit at ' + width + '×' + height);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'title has no horizontal overflow');
      await page.getByRole('button', { name: 'Start campaign', exact: true }).click();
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
          headerControlsFit: document.querySelector('.brand').getBoundingClientRect().right
            <= document.querySelector('.masthead-tools').getBoundingClientRect().left,
          clippedControls: Array.from(document.querySelectorAll('.actions button')).flatMap(button => {
            const box = button.getBoundingClientRect();
            const content = document.createRange();
            content.selectNodeContents(button.lastElementChild);
            const label = content.getBoundingClientRect();
            const icon = button.firstElementChild.getBoundingClientRect();
            return [label, icon].some(part => part.left < box.left + 1 || part.right > box.right - 1
              || part.top < box.top || part.bottom > box.bottom) ? [button.textContent] : [];
          }),
          ink: document.querySelector('canvas').getContext('2d').getImageData(20, 20, 1, 1).data[3],
        };
      });
      const description = `${engine} ${width}×${height}`;
      assert.deepEqual(errors, [], description);
      assert.equal(measurements.scrollWidth, width, description + ' horizontal overflow');
      assert.ok(measurements.controlBottom <= height, description + ' controls overflow: ' + measurements.controlBottom);
      assert.ok(measurements.tileSize >= 44 && measurements.waitHeight >= 44, description + ' touch targets');
      assert.ok(measurements.headerControlsFit, description + ' header controls clear the wordmark');
      if (mobile) {
        const install = await page.getByRole('button', { name: 'Install', exact: true }).boundingBox();
        assert.ok(install?.height >= 44 && install.width >= 44, description + ' Install touch target');
      }
      assert.deepEqual(measurements.clippedControls, [], description + ' icon and label fit inside every play button');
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
    await openHeist(page);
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
      assert.equal(await page.locator('#room-title').textContent(), room.name);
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
      if (index === 0) {
        await page.getByRole('button', { name: 'Close', exact: true }).tap();
        await page.getByRole('button', { name: 'Next room', exact: true }).tap();
      } else if (index < rooms.length - 1) {
        await page.getByRole('button', { name: `Next room · ${rooms[index + 1].name}`, exact: true }).tap();
      }
    }
    await page.getByRole('button', { name: 'Room Records' }).tap();
    assert.equal(await page.locator('.room-list button:enabled').count(), 5);
    await page.getByRole('dialog').getByRole('button', { name: /Sapphire Gallery/ }).tap();
    assert.equal(await page.locator('#room-title').textContent(), rooms[0].name);
    await page.getByRole('button', { name: 'Sound', exact: true }).tap();
    await page.waitForFunction(() => !document.querySelector('#background-music').paused);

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
    await page.waitForFunction(() => {
      const defeat = document.querySelector('#defeat-music');
      return defeat.src.includes('lights-out') && !defeat.paused && document.querySelector('#background-music').paused;
    });
    await page.waitForFunction(() => document.querySelector('#defeat-music').ended && !document.querySelector('#background-music').paused);
    await page.getByRole('button', { name: 'Try again' }).tap();
    assert.equal(await turn.textContent(), 'Turn 00');

    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#tiles button').first().waitFor();
    await page.getByRole('button', { name: 'Wait a turn' }).tap();
    assert.equal(await turn.textContent(), 'Turn 01');
    await page.getByRole('button', { name: 'Hideout' }).tap();
    await openHideoutGroup(page, 'Collection & records');
    await page.getByRole('button', { name: 'Room Records' }).tap();
    assert.equal(await page.locator('.room-list button:enabled').count(), 5, 'secured records survive capture');
    console.log('Touch and keyboard, all five rooms, mastery, capture, retry, saved progress, and offline reload verified.');
  } finally { await context.close(); }
}

const keys = { north: 'ArrowUp', east: 'ArrowRight', south: 'ArrowDown', west: 'ArrowLeft' };

function captureRoute(room, state) {
  const queue = [{ state, route: [] }];
  const visits = new Set();
  const actions = [...DIRECTIONS.map(direction => ({ type: 'move', direction })), { type: 'wait' }];
  for (let i = 0; i < queue.length; i++) {
    for (const action of actions) {
      const after = takeTurn(room, queue[i].state, action).state;
      if (after === queue[i].state || after.status === 'escaped') continue;
      const route = [...queue[i].route, action];
      if (after.status === 'captured') return route;
      const key = [after.player, after.turn % room.patrol.length, after.alarm, after.carried, after.kit?.smoke].join(':');
      if (visits.has(key)) continue;
      visits.add(key);
      queue.push({ state: after, route });
    }
  }
}

async function playExpedition(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  async function turn(page, action) {
    if (action.type === 'wait') await button(page, 'Wait a turn').tap();
    else await page.keyboard.press(keys[action.direction]);
    await page.waitForTimeout(130);
  }
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'museum');
    await page.locator('#choose-museum-ghost').tap();
    assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
    assert.equal(await page.locator('#room-number').textContent(), 'Floor 1 of 3');
    let expectedBank = 0;
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      const stored = await save(page);
      const entry = roomForFloor(stored.expedition.seed, floor);
      assert.equal(await page.locator('#room-title').textContent(), entry.name);
      const route = cleanRoute(entry);
      assert.ok(route);
      for (const action of route) await turn(page, action);
      expectedBank += entry.treasures.reduce((sum, item) => sum + item.value, 0);
      await button(page, 'Extract').waitFor();
      assert.equal((await save(page)).profile.bank, 0, 'unsecured loot is never banked between floors');
      if (floor === 0) {
        await page.reload();
        await button(page, 'Extract').waitFor();
      }
      if (floor < FLOOR_COUNT - 1) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    assert.equal((await save(page)).profile.bank, expectedBank);
    assert.equal((await save(page)).expedition, undefined);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Collection').tap();
    assert.ok(await page.locator('.vault-list li.secured').count() >= 6);
    await button(page, 'Back to Hideout').tap();

    await chooseVenue(page, 'museum');
    await page.locator('#choose-museum-ghost').tap();
    await button(page, 'Gear').tap();
    await page.locator('[data-gadget="smoke"]').tap();
    assert.equal((await save(page)).expedition.state.kit.charges.smoke, 0);
    await button(page, 'Gear').tap();
    await page.locator('[data-gadget="blink"]').tap();
    const landings = page.getByRole('button', { name: /blink here/ });
    assert.ok(await landings.count() > 0);
    await landings.first().tap();
    const run = (await save(page)).expedition;
    assert.equal(run.state.kit.charges.blink, 0);
    if (run.state.status !== 'captured') {
      const route = captureRoute(roomForFloor(run.seed, run.floor), run.state);
      assert.ok(route, 'a fail state must be reachable for this test');
      await page.waitForTimeout(130);
      for (const action of route) await turn(page, action);
    }
    await button(page, 'Return to Hideout').tap();
    assert.equal((await save(page)).profile.bank, expectedBank, 'capture cannot remove banked loot');
    assert.equal((await save(page)).expedition, undefined);
    console.log('Three-floor expedition, save resumption, gadget targeting, extraction, collection, and capture verified.');
  } finally { await context.close(); }
}

async function playRoute(page, entry, touch = false, onChange = undefined, route = cleanRoute(entry)) {
  assert.ok(route, 'clean route: ' + entry.name);
  let player = entry.start;
  for (const action of route) {
    if (action.type === 'wait') await page.getByRole('button', { name: 'Wait a turn', exact: true }).tap();
    else if (['blink', 'softstep', 'decoy', 'smoke', 'replica'].includes(action.type)) {
      await page.getByRole('button', { name: 'Gear', exact: true }).tap();
      await page.locator(`[data-gadget="${action.type}"]`).tap();
      if (action.type === 'blink') {
        player = tileAt(player, action.direction, 2);
        await page.locator(`[data-tile="${player}"]`).tap();
      }
      if (action.type === 'replica') await onChange?.();
    } else if (action.type === 'mirror') {
      await page.getByRole('button', { name: 'Gear', exact: true }).tap();
      await page.locator(`[data-mirror="${action.index}"]`).tap();
      await onChange?.();
    } else if (action.type === 'relay' || action.type === 'passage') {
      await page.getByRole('button', { name: 'Gear', exact: true }).tap();
      await page.locator(`[data-gadget="${action.type}"]`).tap();
      if (action.type === 'passage') player = entry.passage.find(tile => tile !== player);
      if (action.type === 'relay' && entry.core) await onChange?.();
    } else if (touch) {
      player = tileAt(player, action.direction);
      await page.locator(`[data-tile="${player}"]`).tap();
    } else await page.keyboard.press(keys[action.direction]);
    await page.waitForTimeout(130);
  }
  await page.getByRole('button', { name: 'Extract', exact: true }).waitFor();
}

async function playHelix(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));

  try {
    await context.addInitScript(() => {
      if (localStorage.getItem('midnight:imperial-museum')) return;
      localStorage.setItem('midnight:imperial-museum', JSON.stringify({
        version: 2, roomId: 'sapphire', mode: 'campaign', records: {},
        settings: { sound: false, music: false, motion: false },
        profile: { bank: 1200, escapes: 1, collection: { 'Star of Orsay': 1 } },
      }));
    });
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'helix');
    await page.getByRole('button', { name: /^The Switch/ }).tap();
    assert.equal(await page.locator('body').getAttribute('data-site'), 'helix');
    assert.equal(await page.locator('#site-label').textContent(), 'Helix Bank');
    assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
    await button(page, 'Gear').tap();
    assert.ok(await page.locator('[data-gadget="jam"]').isEnabled());
    assert.equal(await page.locator('[data-gadget="decoy"]').count(), 0);
    await button(page, 'Close').tap();

    const starting = await save(page);
    assert.equal(starting.version, 12);
    assert.equal(starting.profile.bank, 1200);
    assert.equal(starting.profile.collection['Star of Orsay'], 1);
    assert.equal(starting.expedition.operative, 'switch');
    for (let floor = 0; floor < 3; floor++) {
      const current = (await save(page)).expedition;
      const room = roomForFloor(current.seed, floor, 'helix');
      assert.equal(await page.locator('#room-title').textContent(), room.name);
      if (floor === 1) {
        assert.ok(await page.getByRole('button', { name: /live laser next turn/ }).count() > 0);
        await page.reload();
        await page.getByRole('heading', { name: room.name, exact: true }).waitFor();
        assert.equal((await save(page)).expedition.operative, 'switch');
      }
      await playRoute(page, room);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    const profile = (await save(page)).profile;
    assert.equal(profile.helixClears, 1);
    assert.equal(profile.collection['ARGUS Heart'], 1);

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Clean Circuit').tap();
    await button(page, 'Start contract').tap();
    assert.equal(await page.locator('#alarm').getAttribute('aria-valuemax'), '2');
    await button(page, 'Gear').tap();
    assert.equal(await page.locator('[data-gadget]').count(), 0);
    await button(page, 'Close').tap();
    const contract = (await save(page)).expedition;
    await playRoute(page, roomForFloor(contract.seed, 0, 'contract'));
    assert.equal(await page.getByRole('button', { name: /^Continue to floor / }).count(), 0);
    await button(page, 'Extract').tap();
    const secured = (await save(page)).profile;
    assert.equal(secured.contractClears, 1);
    assert.equal(secured.collection['Helix Cipher'], 2);
    console.log('Legacy save, Helix security previews and loadout, ARGUS vault, and Clean Circuit extraction verified.');
  } finally { await context.close(); }
}

async function playReplay(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  const first = startExpedition(29, 'helix', 'switch');
  const firstRoom = roomForFloor(first.seed, 0, 'helix');
  const ongoing = descend({ ...first, state: { ...first.state, player: firstRoom.exit, carried: 3, status: 'escaped' } });
  delete ongoing.state.kit.charges.softstep;
  delete ongoing.state.kit.softstep;
  try {
    await context.addInitScript(run => {
      if (localStorage.getItem('midnight:imperial-museum')) return;
      localStorage.setItem('midnight:imperial-museum', JSON.stringify({
        version: 4, roomId: 'sapphire', mode: 'expedition', expedition: run, records: {},
        settings: { sound: false, music: false, motion: false },
        profile: { bank: 1200, escapes: 1, collection: { 'Star of Orsay': 1 } },
      }));
    }, ongoing);
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
    await openHeist(page);
    assert.equal(await page.locator('#room-number').textContent(), 'Floor 2 of 3');
    await button(page, 'Hideout').tap();
    assert.ok(await button(page, 'Resume expedition').isEnabled());
    await openHideoutGroup(page, 'Expedition options');
    await button(page, 'Abandon expedition').tap();
    await button(page, 'Abandon').tap();
    assert.equal((await save(page)).profile.bank, 1200);

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Daily Heist').tap();
    await button(page, 'Start daily heist').tap();
    const firstDaily = (await save(page)).expedition;
    assert.equal(firstDaily.site, CURRENT_DAILY);
    const dailyRoom = roomForFloor(firstDaily.seed, 0, firstDaily.site);
    assert.equal(await page.locator('#alarm').getAttribute('aria-valuemax'), '2');
    assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
    await playRoute(page, dailyRoom);
    await button(page, 'Extract').tap();
    const dailySave = await save(page);
    assert.ok(dailySave.profile.bank > 1200);
    assert.ok(dailySave.profile.dailyAtlasBests[firstDaily.day]);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Heist Records').tap();
    assert.equal(await page.locator('.daily-records time').first().textContent(), firstDaily.day);
    await button(page, 'Back to Hideout').tap();

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Daily Heist').tap();
    await button(page, 'Replay daily heist').tap();
    assert.equal((await save(page)).expedition.seed, firstDaily.seed);
    await playRoute(page, dailyRoom);
    await button(page, 'Extract').tap();
    assert.equal((await save(page)).profile.bank, dailySave.profile.bank);

    const featured = dailyRoom.treasures[0].name;
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Collection').tap();
    await button(page, 'Display ' + featured).tap();
    assert.equal(await button(page, 'Display ' + featured).getAttribute('aria-pressed'), 'true');
    await button(page, 'Back to Hideout').tap();
    await openHideoutGroup(page, 'Collection & records');
    assert.equal(await page.locator('.featured-relic strong').textContent(), featured);

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Night Shift').tap();
    await button(page, 'Play as the Switch').tap();
    const night = (await save(page)).expedition;
    assert.equal(night.site, CURRENT_SHIFT);
    assert.equal(await page.locator('#room-number').textContent(), 'Floor 1');
    await playRoute(page, roomForFloor(night.seed, 0, night.site));
    await page.getByRole('button', { name: /^Continue to floor / }).tap();
    const deeper = (await save(page)).expedition;
    assert.ok(deeper.escrow.value > 0);
    assert.equal(deeper.masks.length, 0);
    await page.reload();
    await page.getByText('Floor 2', { exact: true }).waitFor();
    assert.equal((await save(page)).expedition.escrow.value, deeper.escrow.value);
    await playRoute(page, roomForFloor(night.seed, 1, night.site));
    await button(page, 'Extract').tap();
    const profile = (await save(page)).profile;
    assert.equal(profile.bestAtlasShift.floors, 2);
    assert.equal(profile.featured, featured);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Heist Records').tap();
    assert.match(await page.locator('.replay-records').first().textContent(), /2 floors cleared/);
    console.log('Resumption of a version 4 heist, daily replay and rewards, gallery display, and Night Shift extraction verified.');
  } finally { await context.close(); }
}

async function playManor(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'manor');
    await page.locator('#choose-moth').tap();
    const run = (await save(page)).expedition;
    assert.equal(run.site, 'manor');
    assert.equal(run.operative, 'moth');
    assert.equal(await page.locator('body').getAttribute('data-site'), 'manor');
    assert.ok(await page.locator('#tiles button[aria-label*="shadow cover"]').count());
    assert.ok(await page.locator('#tiles button[aria-label*="creaking floor"]').count());
    assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
    await button(page, 'Gear').tap();
    assert.ok(await page.locator('[data-gadget="softstep"]').isEnabled());
    assert.equal(await page.locator('[data-gadget="decoy"]').count(), 0);
    await page.locator('#close').tap();

    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, 'manor');
      if (floor === 2) {
        await page.reload();
        await page.getByText('Floor 3 of 3', { exact: true }).waitFor();
        assert.equal(await page.locator('#tiles button[aria-label*="secret passage"]').count(), 2);
      }
      await playRoute(page, room);
      assert.equal((await save(page)).expedition.state.alarm, 0);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    const { expedition, profile } = await save(page);
    assert.equal(expedition, undefined);
    assert.equal(profile.escapes, 1);
    assert.equal(profile.collection['The Blackwood Testament'], 1);
    assert.equal(profile.collection['Moonstone Reliquary'], 1);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Collection').tap();
    assert.ok(await button(page, 'Display Moonstone Reliquary').isVisible());
    console.log('Blackwood Manor, save resumption, secret passage, and full-loot extraction verified.');
  } finally { await context.close(); }
}

async function playTour(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  const initial = {
    version: 5, roomId: 'sapphire', mode: 'campaign', records: {},
    settings: { sound: false, music: false, motion: false },
    profile: { bank: 8800, escapes: 2, collection: Object.fromEntries(TOUR_KEYS.slice(0, 2).map(({ relic }) => [relic.name, 1])) },
  };
  try {
    await context.addInitScript(snapshot => {
      if (!localStorage.getItem('midnight:imperial-museum')) localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot));
    }, initial);
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await openHideoutGroup(page, 'Other modes');
    await button(page, 'The Grand Tour').tap();
    assert.equal(await page.locator('.tour-keys .secured').count(), 2);
    assert.equal(await page.locator('[data-tour]').count(), 0);

    const earlierRun = startExpedition(9, 'manor', 'moth');
    const library = roomForFloor(earlierRun.seed, 2, 'manor');
    earlierRun.floor = 2;
    earlierRun.masks = [3, 3];
    earlierRun.state = { ...earlierRun.state, player: library.exit, carried: 3, turn: 20, status: 'escaped' };
    await page.evaluate(snapshot => localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot)),
      { ...initial, expedition: earlierRun, mode: 'expedition' });
    await page.reload();
    await button(page, 'Extract').tap();
    assert.match(await page.locator('.hideout-notice').textContent(), /Grand Tour is now open/);
    const startingBank = (await save(page)).profile.bank;

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'The Grand Tour').tap();
    assert.equal(await page.locator('.tour-route li').count(), TOUR_ROUTE.length);
    assert.equal(await page.locator('[data-tour]').count(), 3);
    await page.locator('[data-tour="switch"]').tap();
    const run = (await save(page)).expedition;
    assert.equal(run.site, 'tour');
    assert.equal(run.operative, 'switch');
    let turns = 0;
    let haul = 0;
    for (const [floor, stop] of TOUR_ROUTE.entries()) {
      if (floor === 4) {
        await page.reload();
        await page.getByText('Floor 5 of 6', { exact: true }).waitFor();
        assert.equal((await save(page)).expedition.tourTurns, turns);
      }
      const room = roomForFloor(run.seed, floor, 'tour');
      assert.equal(await page.locator('body').getAttribute('data-site'), stop.site);
      assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
      await playRoute(page, room);
      turns += (await save(page)).expedition.state.turn;
      haul += room.treasures.reduce((sum, item) => sum + item.value, 0);
      if (floor < TOUR_ROUTE.length - 1) {
        if (floor === 3) assert.match(await page.locator('#dialog-content').textContent(), /vault relay is sealed/);
        if (floor === 4) assert.match(await page.locator('#dialog-content').textContent(), /Both relics are required/);
        await page.getByRole('button', { name: /^Continue to floor / }).tap();
      }
    }
    await button(page, 'Extract').tap();
    const final = await save(page);
    assert.equal(final.expedition, undefined);
    assert.deepEqual(final.profile.bestTour, { loot: haul, alarm: 0, turns });
    assert.equal(final.profile.bank, startingBank + haul);
    assert.match(await page.locator('.hideout-notice').textContent(), /Grand Tour complete/);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Heist Records').tap();
    assert.match(await page.locator('.replay-records').filter({ hasText: 'The Grand Tour' }).textContent(), new RegExp(`0 alarm · ${turns} turns`));
    console.log('Version 5 save migration, relic-based unlock, all six Tour floors, and final record verified.');
  } finally { await context.close(); }
}

async function playCasino(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'casino');
    assert.equal(await button(page, 'Last Call').count(), 0);
    await page.locator('#choose-casino-switch').tap();
    const run = (await save(page)).expedition;
    assert.equal(run.site, 'casino');
    assert.equal(run.state.kit.charges.jam, 1);
    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, 'casino');
      if (floor === 2) {
        await page.reload();
        await page.getByText('Floor 3 of 3', { exact: true }).waitFor();
        assert.equal((await save(page)).expedition.masks.length, 2);
      }
      assert.equal(await page.locator('body').getAttribute('data-site'), 'casino');
      assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
      const [gate] = room.shutters;
      const before = await page.locator(`[data-tile="${gate.between[0]}"]`).getAttribute('aria-label');
      assert.match(before, /shutter to [A-E][1-5] (open|closed) next turn/);
      await playRoute(page, room, true);
      assert.equal((await save(page)).expedition.state.alarm, 0);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    assert.equal((await save(page)).profile.collection['The Night Dividend'], 1);
    assert.match(await page.locator('.hideout-notice').textContent(), /Last Call is now open/);
    await chooseVenue(page, 'casino');
    await button(page, 'Last Call').tap();
    await button(page, 'Start Last Call').tap();
    assert.equal(await page.locator('#alarm').getAttribute('aria-valuemax'), '2');
    assert.equal(await page.locator('#target').textContent(), 'All relics (0/2)');
    const contract = (await save(page)).expedition;
    assert.ok(Object.values(contract.state.kit.charges).every(charge => charge === 0));
    const room = roomForFloor(contract.seed, 0, 'last-call');
    await playRoute(page, room, true);
    await button(page, 'Extract').tap();
    const turns = cleanRoute(room).length;
    assert.equal((await save(page)).profile.bestLastCall, turns);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Heist Records').tap();
    assert.match(await page.locator('.replay-records').filter({ hasText: 'Last Call' }).textContent(), new RegExp(`${turns} turns`));
    console.log('Royal Casino touchscreen route, shutter announcements, resumption, and Last Call verified.');
  } finally { await context.close(); }
}

async function playPalace(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'palace');
    await page.locator('#choose-palace-ghost').tap();
    const run = (await save(page)).expedition;
    assert.equal(run.site, 'palace');
    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, 'palace');
      assert.equal(await page.locator('body').getAttribute('data-site'), 'palace');
      assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
      const exit = page.locator(`[data-tile="${room.exit}"]`);
      if (floor === 2) assert.match(await exit.getAttribute('aria-label'), /live laser next turn/);
      let verifiedReload = false;
      await playRoute(page, room, true, floor === 2 ? async () => {
        if (verifiedReload) return;
        verifiedReload = true;
        const after = await save(page);
        assert.ok(after.expedition.state.mirrorsTurned > 0);
        await page.reload();
        await page.getByText('Floor 3 of 3', { exact: true }).waitFor();
        assert.equal((await save(page)).expedition.state.mirrorsTurned, after.expedition.state.mirrorsTurned);
      } : undefined);
      if (floor === 2) assert.ok(verifiedReload);
      assert.equal((await save(page)).expedition.state.alarm, 0);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    assert.equal((await save(page)).profile.collection['The Midnight Masque'], 1);
    console.log('Palace of Masks touchscreen route, laser reflection, and mirror state on reload verified.');
  } finally { await context.close(); }
}

async function playMeridian(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'meridian');
    await page.locator('#choose-meridian-switch').tap();
    const run = (await save(page)).expedition;
    assert.equal(run.site, 'meridian');
    assert.equal(run.operative, 'switch');
    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, 'meridian');
      assert.equal(await page.locator('body').getAttribute('data-site'), 'meridian');
      const layout = await page.locator('.actions').evaluate(actions => ({
        bottom: actions.getBoundingClientRect().bottom, viewport: innerHeight,
        tile: document.querySelector('#tiles button').getBoundingClientRect().width,
      }));
      assert.ok(layout.bottom <= layout.viewport, `${room.name}: controls reach ${layout.bottom}px in ${layout.viewport}px`);
      assert.ok(layout.tile >= 44, `${room.name}: ${layout.tile}px touch targets`);
      const marker = '#tiles [aria-label*="searchlight stops here next turn"]';
      assert.equal(await page.locator(marker).count(), floor === 0 ? 1 : 2);
      if (floor === 2) {
        const checkpoint = (await save(page)).expedition;
        const forecast = await page.locator(marker).evaluateAll(tiles => tiles.map(tile => tile.dataset.tile));
        await page.reload();
        await page.getByText('Floor 3 of 3', { exact: true }).waitFor();
        assert.equal(await page.locator('#target').textContent(), 'All relics (0/2)');
        assert.deepEqual((await save(page)).expedition, checkpoint);
        assert.deepEqual(await page.locator(marker).evaluateAll(tiles => tiles.map(tile => tile.dataset.tile)), forecast);
      }
      await playRoute(page, room, true);
      assert.equal((await save(page)).expedition.state.alarm, 0);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button(page, 'Extract').tap();
    const { profile } = await save(page);
    assert.equal(profile.collection['The Midnight Chronometer'], 1);
    assert.equal(profile.collection['The Platinum Rail'], 1);
    await openHideoutGroup(page, 'Collection & records');
    await button(page, 'Collection').tap();
    await button(page, 'Display The Midnight Chronometer').waitFor();
    console.log('Meridian touchscreen route, moving searchlight forecast, reload, and vault relic collection verified.');
  } finally { await context.close(); }
}

async function playObservatory(browser) {
  const context = await browser.newContext({
    ...iphone, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const button = name => page.getByRole('button', { name, exact: true });
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
    const armed = () => page.locator('#tiles [aria-label*="pressure plate rings on entry next turn"]')
      .evaluateAll(tiles => tiles.map(tile => Number(tile.dataset.tile)));
    await page.goto(url);
    await button('Hideout').tap();
    await chooseVenue(page, 'observatory');
    await page.locator('#choose-observatory-moth').tap();
    const run = (await save()).expedition;
    assert.equal(run.site, 'observatory');
    assert.equal(run.operative, 'moth');
    await button('Gear').tap();
    assert.ok(await page.locator('[data-gadget="softstep"]').isEnabled());
    await button('Close').tap();

    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, run.site);
      assert.equal(await page.locator('body').getAttribute('data-site'), 'observatory');
      const layout = await page.locator('.actions').evaluate(actions => ({
        bottom: actions.getBoundingClientRect().bottom, viewport: innerHeight,
        tile: document.querySelector('#tiles button').getBoundingClientRect().width, width: document.documentElement.scrollWidth,
      }));
      assert.ok(layout.bottom <= layout.viewport, `${room.name}: controls reach ${layout.bottom}px in ${layout.viewport}px`);
      assert.ok(layout.tile >= 44, `${room.name}: ${layout.tile}px touch targets`);
      assert.equal(layout.width, 320, 'no horizontal overflow');
      const forecast = room.pressurePlates.filter(plate => plateArmed(plate, 1)).map(plate => plate.tile).sort((a, b) => a - b);
      assert.deepEqual(await armed(), forecast);
      if (floor === 2) {
        const checkpoint = (await save()).expedition;
        await page.reload();
        await page.getByText('Floor 3 of 3', { exact: true }).waitFor();
        assert.deepEqual((await save()).expedition, checkpoint);
        assert.deepEqual(await armed(), forecast);
        assert.equal(await page.locator('#target').textContent(), 'All relics (0/2)');
      }
      await playRoute(page, room, true);
      assert.equal((await save()).expedition.state.alarm, 0);
      if (floor < 2) await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }
    await button('Extract').tap();
    const { profile } = await save();
    assert.equal(profile.collection['The Aster Sphere'], 1);
    assert.equal(profile.collection['Crown of the Zenith'], 1);
    await openHideoutGroup(page, 'Collection & records');
    await button('Collection').tap();
    await button('Display The Aster Sphere').waitFor();
    console.log('Observatory touchscreen route, pressure forecast, reload, and vault relic collection verified.');
  } finally { await context.close(); }
}

async function playNocturne(browser) {
  const context = await browser.newContext({
    ...iphone, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const button = name => page.getByRole('button', { name, exact: true });
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
    const openCrossings = () => page.locator('#tiles button').evaluateAll(tiles =>
      tiles.flatMap(tile => (tile.getAttribute('aria-label').match(/gangway to [A-E][1-5] open/g) ?? [])
        .map(label => [Number(tile.dataset.tile), label])));
    await page.goto(url);
    await button('Hideout').tap();
    await chooseVenue(page, 'nocturne');
    await page.locator('#choose-nocturne-ghost').tap();
    const run = (await save()).expedition;
    assert.equal(run.site, 'nocturne');

    for (let floor = 0; floor < 3; floor++) {
      const room = roomForFloor(run.seed, floor, run.site);
      assert.equal(await page.locator('body').getAttribute('data-site'), 'nocturne');
      const layout = await page.locator('.actions').evaluate(actions => ({
        bottom: actions.getBoundingClientRect().bottom, viewport: innerHeight,
        tile: document.querySelector('#tiles button').getBoundingClientRect().width, width: document.documentElement.scrollWidth,
      }));
      assert.ok(layout.bottom <= layout.viewport, `${room.name}: controls reach ${layout.bottom}px in ${layout.viewport}px`);
      assert.ok(layout.tile >= 44, `${room.name}: ${layout.tile}px touch targets`);
      assert.equal(layout.width, 320, 'no horizontal overflow');
      const before = await openCrossings();
      assert.equal(before.length, 2 * room.gangways.filter(gangway => !gangway.opensOnTheft).length);
      await playRoute(page, room, true);
      assert.equal((await save()).expedition.state.alarm, 0);
      assert.equal(await page.locator('#wing').textContent(), 'Return route');
      const after = await openCrossings();
      assert.notDeepEqual(after, before);
      assert.equal(after.length, 2 * room.gangways.filter(gangway => gangway.opensOnTheft).length);
      if (floor === 2) {
        await page.reload();
        await button('Extract').waitFor();
        assert.deepEqual(await openCrossings(), after);
      } else await page.getByRole('button', { name: /^Continue to floor / }).tap();
    }

    await button('Extract').tap();
    const { profile } = await save();
    assert.equal(profile.collection['The Crown of Tides'], 1);
    assert.equal(profile.collection['The Silver Sextant'], 1);
    await openHideoutGroup(page, 'Collection & records');
    await button('Collection').tap();
    await button('Display The Crown of Tides').waitFor();
    console.log('Nocturne touchscreen route, reversed gangways, reload, and vault relic collection verified.');
  } finally { await context.close(); }
}

async function playAtlas(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const button = name => page.getByRole('button', { name, exact: true });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
    await page.addInitScript(collection => {
      if (localStorage.getItem('midnight:imperial-museum')) return;
      localStorage.setItem('midnight:imperial-museum', JSON.stringify({
        version: 12, mode: 'campaign', roomId: 'sapphire',
        profile: { bank: 0, escapes: 0, collection },
      }));
    }, Object.fromEntries(ATLAS.slice(1).map(({ relic }) => [relic.name, 1])));
    await page.goto(url);
    await button('Hideout').tap();
    assert.ok(await button('Continue campaign').evaluate(el => el.classList.contains('primary')));
    assert.equal(await button('Night Shift').count(), 0);
    assert.equal(await button('Room Records').count(), 0);
    await openHideoutGroup(page, 'Other modes');
    assert.ok(await button('Night Shift').isVisible());
    await button('Heist Atlas · 7/8').tap();
    await page.getByRole('heading', { name: 'Heist Atlas' }).waitFor();
    assert.equal(await page.locator('.atlas-stop').count(), 8);
    assert.equal(await page.locator('.atlas-stop .secured').count(), 7);
    assert.equal(await page.locator('[data-atlas-crew]').count(), 0);
    const lead = page.locator('[data-atlas-site="museum"]');
    assert.match(await lead.textContent(), /Next lead/);
    const bounds = await lead.boundingBox();
    assert.ok(bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= 320);
    await lead.tap();
    await page.locator('#choose-museum-ghost').tap();
    let run = (await saved()).expedition;
    const room = roomForFloor(run.seed, run.floor, run.site);
    await playRoute(page, room, true);
    const next = button('Continue to floor 2');
    assert.ok(await next.evaluate(element => element.classList.contains('primary') && element === document.activeElement));
    const action = await next.boundingBox();
    assert.ok(action.height >= 44 && action.y + action.height <= 568);
    await button('Extract').tap();
    await page.getByRole('status').filter({ hasText: 'The Midnight Circuit is now open' }).waitFor();
    await button('Heist Atlas · 8/8').tap();
    await page.locator('[data-atlas-crew="ghost"]').tap();
    run = (await saved()).expedition;
    assert.equal(run.site, 'atlas-tour');
    await page.getByText('Floor 1 of 8', { exact: true }).waitFor();
    await page.reload();
    await page.getByText('Floor 1 of 8', { exact: true }).waitFor();
    assert.deepEqual((await saved()).expedition, run);
    console.log('Heist Atlas tracks existing relics, unlocks the Circuit on extraction, and restores the run.');
  } finally { await context.close(); }
}

async function playCampaignHandoff(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const button = name => page.getByRole('button', { name, exact: true });
    const loadSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
    const final = rooms.at(-1);
    const records = Object.fromEntries(rooms.map(room => [room.id, { loot: 1000, medals: 3, turns: room.par }]));
    await page.addInitScript(snapshot => {
      if (!localStorage.getItem('midnight:imperial-museum')) localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot));
    }, {
      version: 12, mode: 'campaign', roomId: final.id, records,
      profile: { bank: 0, escapes: 0, collection: {} },
      state: { player: final.exit, turn: final.par, alarm: 0, carried: 2 ** final.treasures.length - 1, status: 'escaped', reason: null },
    });
    await openHeist(page);
    const result = page.getByRole('dialog');
    await result.getByText(/Campaign complete.*Star of Orsay.*Extract/).waitFor();
    assert.ok(await button('Start museum expedition').evaluate(element => element === document.activeElement));
    await button('Close').tap();
    const next = button('Next heist');
    const bounds = await next.boundingBox();
    assert.ok(bounds.height >= 44 && bounds.y + bounds.height <= 568);
    await next.tap();
    await page.locator('#choose-museum-ghost').tap();
    const run = (await loadSave()).expedition;
    assert.equal(run.site, 'museum');
    assert.deepEqual((await loadSave()).records, records);
    const first = roomForFloor(run.seed, 0, run.site);
    await playRoute(page, first, true);
    await button('Close').tap();
    await button('Review exit').tap();
    assert.ok(await button('Continue to floor 2').isVisible());
    await button('Extract').tap();
    await button('Heist Atlas · 1/8').waitFor();
    const saved = await loadSave();
    assert.deepEqual(saved.records, records);
    assert.equal(saved.profile.collection['Star of Orsay'], 1);
    await button('Continue campaign').tap();
    await button('Open Heist Atlas').tap();
    assert.ok(await page.locator('[data-atlas-site="museum"] .secured').isVisible());
    console.log('The campaign hands off to the first expedition, and closing either result keeps the next action available.');
  } finally { await context.close(); }
}

async function playShiftCheckpoint(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  const initial = {
    version: 8, roomId: 'sapphire', mode: 'expedition', records: {},
    settings: { sound: false, music: false, motion: false },
    profile: { bank: 10000, escapes: 1, collection: {}, bestShift: { floors: 3, loot: 10000 } },
  };
  const exit = run => {
    const room = roomForFloor(run.seed, run.floor, run.site);
    return { ...run, state: { ...run.state, turn: 20, player: room.exit,
      carried: 2 ** room.treasures.length - 1, status: 'escaped' } };
  };
  const legacy = startExpedition(7, 'endless', 'switch');

  try {
    await context.addInitScript(snapshot => {
      if (!localStorage.getItem('midnight:imperial-museum')) localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot));
    }, { ...initial, expedition: exit(legacy) });
    const page = await context.newPage();
    await openHeist(page);
    await page.getByRole('button', { name: /^Continue to floor / }).tap();
    const continued = (await save(page)).expedition;
    assert.equal(continued.site, 'endless');
    assert.equal(continued.floor, 1);
    assert.equal(await page.locator('#room-title').textContent(), roomForFloor(7, 1, 'endless').name);
    assert.deepEqual((await save(page)).profile.bestShift, initial.profile.bestShift);

    let run = startExpedition(11, 'night-shift', 'moth');
    for (let floor = 0; floor < 4; floor++) run = descend(exit(run));
    run = exit(run);
    run.state.alarm = 4;
    run.state.kit.charges.softstep = 0;
    const oldHaul = run.escrow.value;
    await page.evaluate(snapshot => localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot)),
      { ...initial, version: 9, expedition: run });
    await page.reload();
    await page.getByText('Resupply stop', { exact: true }).waitFor();
    assert.equal(await page.getByRole('radio').count(), 3);
    await page.getByRole('radio', { name: 'Refill Softstep' }).tap();
    await page.getByRole('button', { name: /^Continue to floor / }).tap();
    const resupplied = (await save(page)).expedition;
    assert.equal(resupplied.floor, 5);
    assert.equal(resupplied.state.alarm, 4);
    assert.equal(resupplied.state.kit.charges.softstep, 1);
    assert.ok(resupplied.escrow.value > oldHaul);
    await page.reload();
    assert.equal(await page.locator('#room-number').textContent(), 'Floor 6');
    assert.deepEqual((await save(page)).expedition, resupplied);
    await button(page, 'Gear').tap();
    assert.equal(await page.locator('[data-gadget="softstep"]').isEnabled(), false);
    assert.match(await page.locator('[data-gadget="softstep"]').textContent(), /No creaking boards/);
    console.log('Original Night Shift resumption, checkpoint choice, and persisted resupply verified.');
  } finally { await context.close(); }
}

async function playTrialContracts(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const save = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  try {
    const page = await context.newPage();
    await openHeist(page);
    await button(page, 'Hideout').tap();
    await chooseVenue(page, 'museum');
    assert.equal(await page.locator('#choose-forger').count(), 0);
    await button(page, 'Back to Heist Atlas').tap();
    await button(page, 'Back to Hideout').tap();
    for (const id of TRIAL_SITES) {
      await openHideoutGroup(page, 'Other modes');
      await button(page, 'Contract Board').tap();
      await page.locator(`[data-trial="${id}"]`).tap();
      const { room } = TRIALS[id];
      const active = (await save(page)).expedition;
      assert.equal(active.site, id);
      assert.deepEqual(active.state, startExpedition(active.seed, id).state);
      if (room.turnLimit) assert.match(await page.locator('#room-number').textContent(), new RegExp(`${room.turnLimit} turns left`));
      assert.ok(await page.locator('.actions').evaluate(actions => actions.getBoundingClientRect().bottom <= innerHeight));
      if (room.extraPatrols?.length) {
        assert.equal(await page.locator('#tiles [aria-label*="guard ends next turn here"]').count(), 2);
        assert.equal(await page.locator('#tiles [aria-label*="silver guard facing"]').count(), 1);
      }
      const route = cleanRoute(room, true, active.state);
      await playRoute(page, room, true, room.core || id === 'perfect-copy' ? async () => {
        const checkpoint = (await save(page)).expedition;
        await page.reload();
        await page.getByRole('button', { name: 'Gear', exact: true }).waitFor();
        assert.deepEqual((await save(page)).expedition, checkpoint);
        if (room.core) {
          assert.equal(await page.locator('#wing').textContent(), checkpoint.state.coreStage === 1 ? 'Lockdown' : 'Core offline');
        } else {
          assert.equal(checkpoint.state.replicaTile, 12);
          assert.match(await page.locator('[data-tile="12"]').getAttribute('aria-label'), /replica in the display/);
        }
      } : undefined, route);
      await button(page, 'Extract').tap();
      assert.deepEqual((await save(page)).profile.trialBests[id], { turns: route.length, alarm: 0 });
    }
    assert.equal((await save(page)).profile.collection['The ARGUS Core'], 1);
    assert.equal((await save(page)).profile.collection['The Ivory Mask'], 1);

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Contract Board').tap();
    assert.equal(await page.locator('.trial-record').count(), TRIAL_SITES.length);
    await page.reload();
    await button(page, 'Hideout').tap();
    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Contract Board').tap();
    assert.equal(await page.locator('.trial-record').count(), TRIAL_SITES.length);
    await button(page, 'Back to Hideout').tap();
    await chooseVenue(page, 'museum');
    await page.locator('#choose-forger').tap();
    assert.equal((await save(page)).expedition.operative, 'forger');
    await button(page, 'Gear').tap();
    assert.equal(await page.locator('[data-gadget="replica"]').isEnabled(), false);
    assert.match(await page.locator('[data-gadget="replica"]').textContent(), /Out of reach/);
    await page.reload();
    await button(page, 'Gear').waitFor();
    assert.equal((await save(page)).expedition.operative, 'forger');
    console.log('All Contract Board clears, gadget restrictions and persisted scores verified.');
  } finally { await context.close(); }
}

async function playDailyPassage(browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 550 }, deviceScaleFactor: 2, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce',
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
  const legacy = startDailyExpedition('2026-12-16', 'daily-circuit');
  const profile = { bank: 1000, escapes: 1, collection: {}, dailyBests: { '2026-12-15': 30 } };
  try {
    await context.addInitScript(snapshot => {
      if (!localStorage.getItem('midnight:imperial-museum')) localStorage.setItem('midnight:imperial-museum', JSON.stringify(snapshot));
    }, {
      version: 11, roomId: 'sapphire', mode: 'expedition', records: {}, profile, expedition: legacy,
      settings: { sound: false, music: false, motion: false },
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-23T00:01:00Z'));
    await openHeist(page);
    assert.equal(await page.locator('#room-title').textContent(), roomForFloor(legacy.seed, 0, legacy.site).name);
    await button(page, 'Hideout').tap();
    assert.match(await page.locator('#dialog-content').textContent(), /Daily Heist · 2026-12-16 saved/);
    await openHideoutGroup(page, 'Expedition options');
    await button(page, 'Abandon expedition').tap();
    await button(page, 'Abandon').tap();

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Daily Heist').tap();
    assert.match(await page.locator('.daily-briefing').textContent(), /Blackwood Manor/);
    await button(page, 'Start daily heist').tap();
    const run = (await saved(page)).expedition;
    const room = roomForFloor(run.seed, 0, run.site);
    assert.equal(room.id, 'manor-library');
    assert.ok(cleanRoute(room).some(action => action.type === 'passage'));
    await playRoute(page, room, true);
    await button(page, 'Extract').tap();
    const after = await saved(page);
    assert.ok(after.profile.bank > profile.bank);
    assert.deepEqual(after.profile.dailyBests, profile.dailyBests);
    assert.ok(after.profile.dailyAtlasBests['2026-12-23']);

    await openHideoutGroup(page, 'Other modes');
    await button(page, 'Daily Heist').tap();
    await page.clock.setFixedTime(new Date('2026-12-24T00:00:00Z'));
    await button(page, 'Replay daily heist').tap();
    assert.match(await page.locator('.daily-briefing').textContent(), /Royal Casino/);
    assert.equal((await saved(page)).expedition, undefined);
    console.log('Legacy daily save, sealed-kit passage, and midnight menu rollover verified.');
  } finally { await context.close(); }
}

async function playInstall(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 375, height: 667 } });
  try {
    await context.addInitScript(() => {
      // Chromium emulates the iPhone layout here but can still emit a Chromium-only event.
      window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        event.stopImmediatePropagation();
      });
    });
    const page = await context.newPage();
    await page.goto(url);
    await page.getByRole('button', { name: 'Install', exact: true }).tap();
    await page.getByRole('heading', { name: 'Install MIDNIGHT' }).waitFor();
    await page.getByText('Add to Home Screen', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); });
    await page.reload();
    await page.getByRole('button', { name: 'Field guide', exact: true }).waitFor();
    assert.ok(await page.locator('#install-app').isHidden(), 'Home Screen launch hides Install');
    console.log('iPhone installation guide and installed mode verified.');
  } finally { await context.close(); }
}

async function playNativeInstall(browser) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      window.addEventListener('beforeinstallprompt', event => {
        if (!event.isTrusted) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      });
    });
    const page = await context.newPage();
    await page.goto(url);
    await page.getByRole('button', { name: 'Field guide', exact: true }).waitFor();
    assert.ok(await page.locator('#install-app').isHidden());
    const prevented = await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      event.prompt = () => {
        document.body.dataset.installPrompt = 'opened';
        window.dispatchEvent(new Event('appinstalled'));
        return Promise.resolve({ outcome: 'accepted' });
      };
      return !window.dispatchEvent(event);
    });
    assert.ok(prevented, 'the browser prompt is deferred to the Install tap');
    await page.getByRole('button', { name: 'Install', exact: true }).click();
    assert.equal(await page.locator('body').getAttribute('data-install-prompt'), 'opened');
    assert.ok(await page.locator('#install-app').isHidden());
    console.log('Native install prompt and appinstalled event verified.');
  } finally { await context.close(); }
}

async function playTitleAndAudio(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 375, height: 667 } });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await page.getByRole('button', { name: 'Hideout', exact: true }).tap();
    await page.getByRole('heading', { name: 'The Hideout' }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.getByRole('button', { name: 'Sound', exact: true }).tap();
    await page.waitForFunction(() => /after-hours/.test(document.querySelector('audio').src));
    await page.getByRole('button', { name: 'Field guide', exact: true }).tap();
    await page.locator('#musicVolume').press('Home');
    await page.locator('#effectsVolume').press('End');
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    await page.getByRole('button', { name: 'Start campaign', exact: true }).tap();
    await page.getByRole('button', { name: 'Wait a turn', exact: true }).tap();
    await page.getByRole('button', { name: 'Title screen', exact: true }).tap();
    await page.getByRole('button', { name: 'Continue campaign', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Continue campaign', exact: true }).tap();
    await page.getByText('Turn 01', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Field guide', exact: true }).tap();
    assert.equal(await page.locator('#musicVolume').inputValue(), '0');
    assert.equal(await page.locator('#effectsVolume').inputValue(), '100');
    await page.locator('#musicVolume').press('End');
    await page.waitForFunction(() => /under-glass/.test(document.querySelector('audio').src));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    const sample = await page.evaluate(async () => {
      const response = await fetch('./audio/under-glass.m4a', { headers: { Range: 'bytes=0-63' } });
      return [response.status, (await response.arrayBuffer()).byteLength];
    });
    assert.deepEqual(sample, [206, 64], 'WebKit media range requests are served offline');
    console.log('Title, exact continuation, both tracks, saved audio levels, and offline media verified.');
  } finally { await context.close(); }
}

async function playBackups(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 320, height: 568 } });
  try {
    const page = await context.newPage();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('midnight:imperial-museum')));
    const panel = page.getByRole('dialog');
    const button = name => panel.getByRole('button', { name, exact: true });
    const openSaveData = async () => {
      await page.getByRole('button', { name: 'Field guide', exact: true }).tap();
      await button('Save data').tap();
    };
    const selectBackup = buffer => page.locator('#backup-file').setInputFiles({
      name: 'backup.json', mimeType: 'application/json', buffer,
    });

    await openHeist(page);
    await page.getByRole('button', { name: 'Wait a turn', exact: true }).tap();
    await openSaveData();
    const first = await saved();
    assert.equal(first.state.turn, 1);
    const downloading = page.waitForEvent('download');
    await button('Export backup').tap();
    const download = await downloading;
    assert.match(download.suggestedFilename(), /^MIDNIGHT-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = await readFile(await download.path());
    assert.deepEqual(JSON.parse(backup).save, first);

    await button('Back to field guide').tap();
    await page.locator('#musicVolume').fill('37');
    await button('Close').tap();
    await page.getByRole('button', { name: 'Wait a turn', exact: true }).tap();
    await openSaveData();
    const second = await saved();
    assert.equal(second.state.turn, 2);
    assert.equal(second.settings.musicVolume, 37);
    await selectBackup(Buffer.from('{'));
    await panel.getByText('This file is not a valid MIDNIGHT backup for this version.', { exact: true }).waitFor();
    assert.deepEqual(await saved(), second);
    await selectBackup(backup);
    await panel.getByRole('heading', { name: 'Replace this save?' }).waitFor();
    assert.ok(await button('Cancel').evaluate(element => element === document.activeElement));
    await button('Cancel').tap();
    assert.deepEqual(await saved(), second);
    await selectBackup(backup);
    const restored = page.waitForEvent('load');
    await button('Replace save').tap();
    await restored;
    await page.getByRole('button', { name: 'Continue campaign', exact: true }).tap();
    await page.getByText('Turn 01', { exact: true }).waitFor();
    assert.deepEqual(await saved(), first);

    await openSaveData();
    await button('Back to field guide').tap();
    await page.locator('#effectsVolume').fill('54');
    await button('Save data').tap();
    await button('Reset progress').tap();
    await panel.getByRole('heading', { name: 'Reset all progress?' }).waitFor();
    await button('Cancel').tap();
    assert.equal((await saved()).state.turn, 1);
    await button('Reset progress').tap();
    const reset = page.waitForEvent('load');
    await button('Reset progress').tap();
    await reset;
    await page.getByRole('button', { name: 'Start campaign', exact: true }).waitFor();
    const snapshot = await saved();
    assert.deepEqual(snapshot.profile, { bank: 0, escapes: 0, collection: {} });
    assert.deepEqual(snapshot.records, {});
    assert.equal(snapshot.state, undefined);
    assert.equal(snapshot.expedition, undefined);
    assert.equal(snapshot.settings.effectsVolume, 54);
    console.log('Save data exports a JSON file, checks imports before replacement, and preserves settings on reset.');
  } finally { await context.close(); }
}

async function playTutorial(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 375, height: 550 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const saved = () => page.evaluate(() => localStorage.getItem('midnight:imperial-museum'));
    await openHeist(page);
    await page.getByRole('button', { name: 'Wait a turn', exact: true }).tap();
    await page.getByText('Turn 01', { exact: true }).waitFor();
    const before = await saved();
    await page.getByRole('button', { name: 'Title screen' }).tap();
    await page.getByRole('button', { name: 'Tutorial', exact: true }).tap();
    const panel = page.getByRole('dialog');
    await panel.getByRole('heading', { name: 'Training Heist' }).waitFor();
    const tile = name => panel.getByRole('button', { name });
    await tile(/^B5, move here$/).tap();
    await tile(/^C5, spotted here next turn, move here$/).tap();
    await panel.getByText('Alarm 2 / 8', { exact: true }).waitFor();
    await tile('Rewind').tap();
    await panel.getByText('Alarm 0 / 8', { exact: true }).waitFor();
    await tile('Wait a turn').tap();
    for (const name of [/^C5, move here$/, /^D5, practice diamond, move here$/, /^E5, exit open, move here$/]) {
      await tile(name).tap();
    }
    await panel.getByText('Training complete', { exact: true }).waitFor();
    await tile('Done').tap();
    assert.equal(await saved(), before, 'practice must not modify the active heist');
    await page.getByRole('button', { name: 'Continue campaign', exact: true }).tap();
    await page.getByText('Turn 01', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Field guide', exact: true }).tap();
    await panel.getByRole('button', { name: 'Play tutorial', exact: true }).tap();
    await page.keyboard.press('ArrowRight');
    await panel.getByText('Step 2 of 5', { exact: true }).waitFor();
    console.log('Training Heist verifies sight, rewind, wait, loot, escape, keyboard and save isolation.');
  } finally { await context.close(); }
}

async function playUpdate(browser) {
  const context = await browser.newContext({ ...iphone, viewport: { width: 375, height: 550 } });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); });
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    assert.ok(await page.locator('#install-app').isHidden());
    const idleUpdate = page.getByRole('button', { name: 'Update', exact: true });
    await idleUpdate.tap();
    await page.getByText('MIDNIGHT is up to date.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Keep playing', exact: true }).tap();
    await page.getByRole('button', { name: 'Start campaign', exact: true }).tap();
    await page.getByRole('button', { name: 'Wait a turn', exact: true }).click();
    await page.getByText('Turn 01', { exact: true }).waitFor();
    const other = await context.newPage();
    await other.goto(url);
    await other.getByRole('button', { name: 'Field guide', exact: true }).click();
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    workerRevision = 1;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    const update = page.getByRole('button', { name: 'Update available', exact: true });
    await update.tap();
    await page.getByRole('heading', { name: 'Game update' }).waitFor();
    await page.getByRole('button', { name: 'Keep playing', exact: true }).tap();
    assert.equal(await page.locator('#turn').textContent(), 'Turn 01');
    assert.ok(await page.getByRole('button', { name: 'Field guide', exact: true }).isVisible());
    await update.tap();
    const load = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Update game', exact: true }).tap();
    await load;
    await page.getByText('Turn 01', { exact: true }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Field guide', exact: true }).isVisible());
    await idleUpdate.waitFor();
    assert.ok(await other.getByRole('heading', { name: 'Field guide' }).isVisible());
    await other.getByRole('button', { name: 'Close', exact: true }).tap();
    await other.getByRole('button', { name: 'Update available', exact: true }).waitFor();
    assert.ok(await other.locator('#install-app').isHidden(), 'Update takes precedence over Install');
    console.log('The installed app updates on request, preserves saved turns, and leaves other tabs open.');
  } finally {
    workerRevision = 0;
    await context.close();
  }
}

try {
  const engine = await chromium.launch({ executablePath: process.env.MIDNIGHT_CHROME });
  try {
    await layout(engine, 'Chromium');
    await play(engine);
    await playExpedition(engine);
    await playHelix(engine);
    await playReplay(engine);
    await playManor(engine);
    await playTour(engine);
    await playCasino(engine);
    await playPalace(engine);
    await playMeridian(engine);
    await playObservatory(engine);
    await playNocturne(engine);
    await playAtlas(engine);
    await playCampaignHandoff(engine);
    await playShiftCheckpoint(engine);
    await playTrialContracts(engine);
    await playDailyPassage(engine);
    await playInstall(engine);
    await playNativeInstall(engine);
    await playTitleAndAudio(engine);
    await playBackups(engine);
    await playTutorial(engine);
    await playUpdate(engine);
  } finally { await engine.close(); }

  if (process.env.MIDNIGHT_WEBKIT === '1') {
    const engine = await webkit.launch();
    try {
      await layout(engine, 'WebKit');
      await playManor(engine);
      await playTour(engine);
      await playCasino(engine);
      await playPalace(engine);
      await playMeridian(engine);
      await playObservatory(engine);
      await playNocturne(engine);
      await playAtlas(engine);
      await playCampaignHandoff(engine);
      await playShiftCheckpoint(engine);
      await playTrialContracts(engine);
      await playDailyPassage(engine);
      await playInstall(engine);
      await playBackups(engine);
      await playTutorial(engine);
    } finally { await engine.close(); }
  }
} finally { await new Promise(resolveClose => server.close(resolveClose)); }
