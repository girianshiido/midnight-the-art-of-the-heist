import assert from 'node:assert/strict';
import test from 'node:test';
import { currentGuard, nextGuard, startRoom, takeTurn } from '../src/core/engine.ts';
import { FLOOR_COUNT, canDescend, cleanEscapeExists, descend, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';

const watch = {
  id: 'watch', name: 'Training', wing: '', briefing: '', par: 5,
  start: 7, exit: 24, walls: [8],
  patrol: [{ tile: 2, facing: 'south' }, { tile: 2, facing: 'south' }],
  treasures: [{ tile: 9, name: 'Jewel', kind: 'diamond', target: true, value: 100 }],
};
const stateWithKit = () => ({ ...startRoom(watch), kit: { charges: { smoke: 1, decoy: 1, blink: 1 }, smoke: 0, delay: 0, turned: false } });

test('smoke covers two resolutions, including a blink, then expires', () => {
  const veiled = takeTurn(watch, stateWithKit(), { type: 'smoke' }).state;
  assert.equal(veiled.alarm, 0);
  assert.equal(veiled.kit.smoke, 2);
  assert.equal(veiled.kit.charges.smoke, 0);
  assert.equal(takeTurn(watch, veiled, { type: 'smoke' }).state, veiled);
  const lingering = takeTurn(watch, veiled, { type: 'wait' }).state;
  assert.equal(lingering.alarm, 0);
  const visible = takeTurn(watch, lingering, { type: 'wait' }).state;
  assert.equal(visible.alarm, 2);

  const crossing = { ...watch, patrol: [{ tile: 4, facing: 'south' }] };
  const blank = stateWithKit();
  assert.equal(takeTurn(crossing, blank, { type: 'blink', direction: 'east' }).state.alarm, 2);
  const smoke = takeTurn(crossing, blank, { type: 'smoke' }).state;
  const blink = takeTurn(crossing, smoke, { type: 'blink', direction: 'east' }).state;
  assert.equal(blink.player, 9);
  assert.equal(blink.alarm, 0);
  assert.equal(blink.carried, 1);
  assert.equal(blink.kit.charges.blink, 0);
});

test('smoke never protects against a guard occupying the landing tile', () => {
  const approaching = { ...watch, patrol: [{ tile: 2, facing: 'south' }, { tile: 7, facing: 'south' }] };
  const result = takeTurn(approaching, stateWithKit(), { type: 'smoke' }).state;
  assert.equal(result.status, 'captured');
  assert.equal(result.reason, 'collision');
});

test('decoy holds and reverses the guard, then the ordinary patrol resumes', () => {
  const room = { ...watch, patrol: [{ tile: 2, facing: 'south' }, { tile: 3, facing: 'west' }] };
  const start = stateWithKit();
  const forecast = nextGuard(room, start, 'decoy');
  const diverted = takeTurn(room, start, { type: 'decoy' }).state;
  assert.deepEqual(forecast, { tile: 2, facing: 'north' });
  assert.deepEqual(currentGuard(room, diverted), forecast);
  assert.equal(diverted.kit.charges.decoy, 0);
  const next = takeTurn(room, diverted, { type: 'wait' }).state;
  assert.deepEqual(currentGuard(room, next), { tile: 3, facing: 'west' });
});

test('blink cannot land outside the room or in a pillar', () => {
  const start = stateWithKit();
  const sealed = { ...watch, walls: [8, 9] };
  assert.equal(takeTurn(sealed, start, { type: 'blink', direction: 'east' }).state, start);
  assert.equal(takeTurn(sealed, start, { type: 'blink', direction: 'north' }).state, start);
});

test('generated floors are repeatable and have a clean full-loot route without gadgets', () => {
  const layouts = new Set();
  for (let seed = 0; seed < 40; seed++) {
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      const room = roomForFloor(seed, floor);
      assert.deepEqual(room, roomForFloor(seed, floor));
      assert.ok(cleanEscapeExists(room), `seed ${seed}, floor ${floor + 1}`);
      assert.equal(new Set(room.treasures.map(item => item.tile)).size, room.treasures.length);
      layouts.add(JSON.stringify([room.start, room.exit, room.patrol, room.treasures]));
    }
  }
  assert.ok(layouts.size > 20);
});

test('continuing keeps unsecured relics, alarm and charges; only extraction banks them', () => {
  const profile = { bank: 123, escapes: 1, collection: { 'The Winter Star': 1 } };
  const run = startExpedition(14);
  assert.equal(descend(run), run);
  assert.equal(secureExpedition(profile, run), profile);
  const room = roomForFloor(run.seed, run.floor);
  const cleared = { ...run, state: { ...run.state, carried: 3, alarm: 2, status: 'escaped', player: room.exit } };
  cleared.state.kit.charges.smoke = 0;
  assert.equal(canDescend(cleared), true);
  const deeper = descend(cleared);
  assert.deepEqual(deeper.masks, [3]);
  assert.equal(deeper.state.alarm, 2);
  assert.equal(deeper.state.kit.charges.smoke, 0);
  const captured = { ...deeper, state: { ...deeper.state, status: 'captured' } };
  assert.equal(secureExpedition(profile, captured), profile);
  const secured = secureExpedition(profile, cleared);
  assert.equal(secured.bank, 123 + room.treasures.reduce((sum, item) => sum + item.value, 0));
  assert.equal(secured.escapes, 2);
  assert.equal(secured.collection['The Winter Star'], 1);
  assert.equal(secured.collection['Star of Orsay'], 1);
  assert.equal(profile.bank, 123);
});
