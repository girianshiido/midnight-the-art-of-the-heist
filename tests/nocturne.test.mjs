import assert from 'node:assert/strict';
import test from 'node:test';
import { nocturne } from '../src/content/nocturne.ts';
import { destination, gangwayOpen, hasTarget, primeTaken, sight, startRoom, takeTurn } from '../src/core/engine.ts';
import { roomForFloor, startExpedition } from '../src/core/expedition.ts';
import { exportBackup, importBackup, newSave } from '../src/persistence/save.ts';
import { cleanRoute } from './routes.mjs';

const lane = {
  ...nocturne[0], allLoot: true, patrol: [{ tile: 4, facing: 'north' }],
  gangways: [{ between: [20, 21], opensOnTheft: false }, { between: [21, 22], opensOnTheft: true }],
  treasures: nocturne[0].treasures.map((item, index) => ({ ...item, tile: index === 0 ? 21 : 23 })),
};
const east = { type: 'move', direction: 'east' };
const west = { type: 'move', direction: 'west' };

test('gangways reverse on the prime pickup, independently of the exit requirement', () => {
  const start = startRoom(lane);
  assert.deepEqual(lane.gangways.map(gangway => gangwayOpen(gangway, false)), [true, false]);
  const theft = takeTurn(lane, start, east);
  assert.equal(theft.state.player, 21);
  assert.deepEqual(theft.events.map(event => event.type), ['loot', 'gangway']);
  assert.equal(hasTarget(lane, theft.state), false);
  assert.equal(primeTaken(lane, theft.state), true);
  assert.equal(takeTurn(lane, theft.state, west).state, theft.state);
  assert.equal(destination(lane, theft.state, east), 22);
  assert.deepEqual(sight(lane, { tile: 20, facing: 'east' }), [21, 22], 'raised gangways leave sightlines open');
});

test('Replica reverses the gangways and both Blink steps require open crossings', () => {
  const kit = startExpedition(26, 'nocturne', 'forger').state.kit;
  const start = { ...startRoom(lane), kit };
  assert.equal(destination(lane, start, { ...east, type: 'blink' }), undefined);
  const swapped = takeTurn(lane, start, { type: 'replica' });
  assert.equal(swapped.state.player, start.player);
  assert.equal(swapped.state.replicaTile, 21);
  assert.equal(destination(lane, swapped.state, east), undefined);
  assert.ok(swapped.events.some(event => event.type === 'gangway'));
  const crossed = takeTurn(lane, start, east).state;
  assert.equal(destination(lane, crossed, { ...east, type: 'blink' }), 23);
  assert.equal(destination(lane, { ...crossed, player: 22 }, { ...west, type: 'blink' }), undefined);
});

test('the three fallback maps and 144 seeded decks have clean routes for every relic', () => {
  for (const [floor, template] of nocturne.entries()) {
    assert.ok(cleanRoute({ ...template, sightRange: floor === 2 ? 3 : 2 }), template.name);
    const variants = new Set();
    for (let i = 1; i <= 48; i++) {
      const seed = Math.imul(i, 0x7feb352d) >>> 0;
      const room = roomForFloor(seed, floor, 'nocturne');
      assert.deepEqual(room, roomForFloor(seed, floor, 'nocturne'));
      assert.ok(cleanRoute(room), `${template.name}, seed ${seed}`);
      assert.ok(room.gangways.every(({ between: [a, b] }) =>
        !room.walls.includes(a) && !room.walls.includes(b)
        && Math.abs(a % 5 - b % 5) + Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) === 1));
      variants.add(JSON.stringify([room.walls, room.patrol, room.gangways]));
    }
    assert.ok(variants.size >= 20, `${template.name} varies by seed`);
  }
});

test('a saved theft restores the reversed crossings', () => {
  const save = newSave();
  const run = startExpedition(928, 'nocturne');
  const room = roomForFloor(run.seed, run.floor, run.site);
  for (const action of cleanRoute(room)) {
    run.state = takeTurn(room, run.state, action).state;
    if (primeTaken(room, run.state)) break;
  }
  assert.equal(run.state.status, 'playing');
  save.mode = 'expedition';
  save.expedition = run;
  assert.deepEqual(importBackup(exportBackup(save)), save);
});
