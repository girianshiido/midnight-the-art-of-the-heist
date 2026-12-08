import assert from 'node:assert/strict';
import test from 'node:test';
import { manor } from '../src/content/manor.ts';
import { sight, startRoom, takeTurn } from '../src/core/engine.ts';
import { cleanEscapeExists, roomForFloor, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

const east = { type: 'move', direction: 'east' };
const wait = { type: 'wait' };
const passage = { type: 'passage' };
const room = {
  ...manor[0],
  start: 5, walls: [], shadows: [6], creaks: [6, 7, 8],
  patrol: [{ tile: 11, facing: 'south' }],
};

test('shadows conceal the tile from guards without blocking the rest of the sightline', () => {
  const withGuard = { ...room, patrol: [{ tile: 5, facing: 'east' }], creaks: [] };
  assert.deepEqual(sight(withGuard, withGuard.patrol[0]), [7]);
  const start = startRoom(withGuard);
  const shaded = takeTurn(withGuard, start, east).state;
  assert.equal(shaded.alarm, 0);
  assert.equal(takeTurn(withGuard, shaded, east).state.alarm, 2);
  const contact = { ...withGuard, patrol: [{ tile: 6, facing: 'east' }] };
  assert.equal(takeTurn(contact, start, east).state.reason, 'collision');
  const laser = { ...withGuard, security: [{ kind: 'laser', tile: 1, facing: 'south', range: 2, pulse: [true] }] };
  assert.ok(takeTurn(laser, start, east).events.some(event => event.type === 'laser'));
});

test('creaking boards raise alarm on entry, even under cover, but not while waiting', () => {
  const entered = takeTurn(room, startRoom(room), east);
  assert.equal(entered.state.alarm, 2);
  assert.ok(entered.events.some(event => event.type === 'creak'));
  assert.equal(takeTurn(room, entered.state, wait).state.alarm, 2);
  const watched = { ...room, shadows: [], patrol: [{ tile: 5, facing: 'east' }] };
  assert.equal(takeTurn(watched, startRoom(watched), east).state.alarm, 2);
});

test('Softstep spends one turn and silences two moves, with waiting leaving the effect intact', () => {
  const { kit } = startExpedition(14, 'manor', 'moth').state;
  assert.equal(kit.charges.softstep, 1);
  assert.equal(kit.charges.decoy, 0);
  assert.equal(startExpedition(14, 'manor').state.kit.charges.softstep, 0);
  const applied = takeTurn(room, { ...startRoom(room), kit }, { type: 'softstep' }).state;
  assert.equal(applied.turn, 1);
  assert.equal(applied.kit.charges.softstep, 0);
  assert.equal(applied.kit.softstep, 2);
  const first = takeTurn(room, applied, east).state;
  const waited = takeTurn(room, first, wait).state;
  assert.equal(waited.kit.softstep, 1);
  const second = takeTurn(room, waited, east).state;
  assert.equal(second.alarm, 0);
  assert.equal(second.kit.softstep, 0);
  assert.equal(takeTurn(room, second, east).state.alarm, 2);
});

test('the passage works at either endpoint and resolves the patrol at the landing tile', () => {
  const library = manor[2];
  const start = startRoom(library);
  assert.equal(takeTurn(library, start, passage).state, start);
  const [entry, cache] = library.passage;
  const entered = takeTurn(library, { ...start, player: entry }, passage);
  assert.ok(entered.events.some(event => event.type === 'passage'));
  assert.ok(entered.events.some(event => event.type === 'loot' && event.treasure.name === 'Moonstone Reliquary'));
  assert.equal(entered.state.player, cache);
  assert.equal(entered.state.turn, 1);
  const returned = takeTurn(library, entered.state, passage).state;
  assert.equal(returned.player, entry);
  assert.equal(returned.turn, 2);

  const patrolled = { ...library, patrol: [{ tile: 2, facing: 'east' }, { tile: cache, facing: 'west' }] };
  assert.equal(takeTurn(patrolled, { ...start, player: entry }, passage).state.reason, 'collision');
});

test('all Manor templates and 180 seeded floors admit full-loot clean routes', () => {
  assert.ok(manor.every(cleanEscapeExists));
  for (let i = 0; i < 60; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    for (let floor = 0; floor < 3; floor++) {
      const entry = roomForFloor(seed, floor, 'manor');
      assert.deepEqual(entry, roomForFloor(seed, floor, 'manor'));
      assert.ok(entry.manor && entry.shadows.length && entry.creaks.length);
      assert.ok(cleanEscapeExists(entry), entry.id);
      if (floor === 2) {
        assert.equal(entry.treasures[1].tile, entry.passage[1]);
        assert.equal(cleanRoute(entry).filter(action => action.type === 'passage').length, 2);
      }
    }
  }
});
