import assert from 'node:assert/strict';
import test from 'node:test';
import { casino, lastCall } from '../src/content/casino.ts';
import { DIRECTIONS, electronicSight, sight, startRoom, takeTurn, tileAt, turnPhase } from '../src/core/engine.ts';
import { cleanEscapeExists, floorsFor, lastCallUnlocked, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

const east = { type: 'move', direction: 'east' };
const wait = { type: 'wait' };
const fixture = {
  ...casino[0], start: 11, exit: 24, walls: [], sightRange: 3,
  shutters: [{ between: [11, 12], open: [true, false] }],
  patrol: [{ tile: 13, facing: 'west' }],
};

test('a shutter uses the next turn for movement while allowing approach along the same side', () => {
  const prior = startRoom(fixture);
  assert.equal(takeTurn(fixture, prior, east).state, prior);
  const approach = takeTurn(fixture, { ...prior, player: 10 }, east).state;
  assert.equal(approach.player, 11);
  assert.equal(approach.turn, 1);
  assert.equal(takeTurn(fixture, approach, east).state.player, 12);
  assert.notEqual(turnPhase(fixture, 0), turnPhase(fixture, 1));
  assert.equal(turnPhase(fixture, 0), turnPhase(fixture, 2));
});

test('a closed shutter cuts guard and camera sight along the same ray', () => {
  const guard = fixture.patrol[0];
  const camera = { ...fixture, security: [{ kind: 'camera', tile: 13, range: 3, scan: ['west'] }] };
  assert.deepEqual(sight(fixture, guard, 1), [12]);
  assert.deepEqual(sight(fixture, guard, 2), [12, 11, 10]);
  assert.deepEqual(electronicSight(camera, 1, false).camera, [12]);
  assert.deepEqual(electronicSight(camera, 2, false).camera, [12, 11, 10]);
  const covered = takeTurn(fixture, startRoom(fixture), wait).state;
  assert.equal(covered.alarm, 0);
  assert.equal(takeTurn(fixture, covered, wait).state.alarm, 2);
});

test('Blink needs both edges open and keeps its charge when a shutter blocks the path', () => {
  const start = startExpedition(14, 'casino').state;
  const prior = { ...start, player: 10 };
  const blink = { type: 'blink', direction: 'east' };
  const firstEdgeBlocked = { ...fixture, shutters: [{ between: [10, 11], open: [true, false] }] };
  assert.equal(takeTurn(firstEdgeBlocked, prior, blink).state, prior);
  assert.equal(takeTurn(fixture, prior, blink).state, prior);
  const result = takeTurn(fixture, { ...prior, turn: 1 }, blink).state;
  assert.equal(result.player, 12);
  assert.equal(result.kit.charges.blink, 0);
});

test('authored casino layouts and 240 seeded variants have full-loot clean routes', () => {
  for (const room of [...casino, lastCall]) assert.ok(cleanEscapeExists(room), room.name);
  for (let i = 0; i < 80; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    for (let floor = 0; floor < casino.length; floor++) {
      const room = roomForFloor(seed, floor, 'casino');
      assert.deepEqual(room, roomForFloor(seed, floor, 'casino'));
      assert.ok(cleanEscapeExists(room), room.name);
      for (const { between: [a, b], open } of room.shutters) {
        assert.ok(DIRECTIONS.some(direction => tileAt(a, direction) === b));
        assert.ok(!room.walls.includes(a) && !room.walls.includes(b));
        assert.ok(open.includes(true) && open.includes(false));
        // The guard never steps through a shutter, including after a decoy delays the patrol.
        for (const [index, guard] of room.patrol.entries()) {
          const next = room.patrol[(index + 1) % room.patrol.length];
          assert.ok(!((guard.tile === a && next.tile === b) || (guard.tile === b && next.tile === a)));
        }
      }
    }
  }
});

test('The Night Dividend unlocks Last Call and only a successful extraction updates its best time', () => {
  const empty = { bank: 0, escapes: 0, collection: {} };
  const run = startExpedition(26, 'last-call');
  assert.equal(floorsFor(run.site), 1);
  assert.ok(Object.values(run.state.kit.charges).every(charge => charge === 0));
  assert.equal(lastCallUnlocked(empty), false);
  assert.equal(lastCallUnlocked({ ...empty, collection: { 'The Night Dividend': 1 } }), true);
  assert.equal(secureExpedition(empty, run), empty);
  const route = cleanRoute(lastCall);
  const state = route.reduce((current, action) => takeTurn(lastCall, current, action).state, run.state);
  assert.equal(state.status, 'escaped');
  assert.equal(secureExpedition(empty, { ...run, state }).bestLastCall, route.length);
  assert.equal(secureExpedition({ ...empty, bestLastCall: 1 }, { ...run, state }).bestLastCall, 1);
});
