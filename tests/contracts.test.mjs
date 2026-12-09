import assert from 'node:assert/strict';
import test from 'node:test';
import { TRIALS, TRIAL_SITES } from '../src/content/contracts.ts';
import { startRoom, takeTurn } from '../src/core/engine.ts';
import { canDescend, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

test('each contract has a clean route that uses its intended mechanic and no unintended gadget', () => {
  const mechanics = ['blink', 'softstep', 'mirror'];
  for (const [index, site] of TRIAL_SITES.entries()) {
    const { room, gadget } = TRIALS[site];
    const start = startExpedition(14, site);
    assert.deepEqual(roomForFloor(345, 0, site), room);
    assert.deepEqual(Object.entries(start.state.kit.charges).filter(([, charge]) => charge).map(([item]) => item), gadget ? [gadget] : []);
    const route = cleanRoute(room, true, start.state);
    assert.ok(route.some(action => action.type === mechanics[index]), room.name);
    const state = route.reduce((prior, action) => takeTurn(room, prior, action).state, start.state);
    assert.equal(state.status, 'escaped');
    assert.equal(canDescend({ ...start, state }), false);
  }
  assert.equal(cleanRoute(TRIALS['quick-change'].room, true, undefined, 6), undefined);
  assert.equal(cleanRoute(TRIALS['silent-library'].room), undefined);
});

test('the countdown allows extraction on the final turn and expires after a legal non-exit action', () => {
  const room = { ...TRIALS['quick-change'].room, patrol: [{ tile: 2, facing: 'east' }] };
  const last = { ...startRoom(room), player: 21, turn: 17, carried: 7 };
  assert.equal(takeTurn(room, last, { type: 'move', direction: 'north' }).state, last);
  const escape = takeTurn(room, last, { type: 'move', direction: 'west' }).state;
  assert.equal(escape.turn, 18);
  assert.equal(escape.status, 'escaped');
  assert.equal(takeTurn(room, last, { type: 'wait' }).state.reason, 'time');
});

test('first clears award loot once, records prefer lower alarm then fewer turns', () => {
  const profile = { bank: 0, collection: {}, escapes: 0 };
  const run = startExpedition(5, 'quick-change');
  const room = TRIALS['quick-change'].room;
  const clear = (prior, turns, alarm) => secureExpedition(prior, { ...run,
    state: { ...run.state, turn: turns, alarm, status: 'escaped', player: room.exit, carried: 7 } }, room);
  const first = clear(profile, 17, 4);
  const cleaner = clear(first, 18, 2);
  const faster = clear(cleaner, 16, 2);
  const noisier = clear(faster, 15, 4);
  assert.ok(first.bank > 0);
  assert.deepEqual(cleaner.trialBests[run.site], { turns: 18, alarm: 2 });
  assert.deepEqual(faster.trialBests[run.site], { turns: 16, alarm: 2 });
  assert.deepEqual(noisier.trialBests, faster.trialBests);
  assert.deepEqual(noisier.collection, first.collection);
  assert.equal(noisier.bank, first.bank);
});
