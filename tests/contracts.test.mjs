import assert from 'node:assert/strict';
import test from 'node:test';
import { TRIALS, TRIAL_SITES } from '../src/content/contracts.ts';
import { electronicSight, guardsAt, startRoom, takeTurn, turnPhase } from '../src/core/engine.ts';
import { canDescend, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

test('each contract has a clean route that uses its intended mechanic and no unintended gadget', () => {
  const mechanics = ['blink', 'softstep', 'mirror', 'decoy', 'smoke', 'relay'];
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
  assert.equal(cleanRoute(TRIALS['double-reflection'].room), undefined);
});

test('ARGUS relays must be cut in order and the lockdown uses its own security cycle', () => {
  const { room } = TRIALS['argus-core'];
  const initial = startRoom(room);
  const cut = { type: 'relay' };
  const early = { ...initial, player: room.core.terminals[1] };
  assert.equal(takeTurn(room, early, cut).state, early);
  const sealed = takeTurn(room, { ...initial, player: room.treasures[0].tile }, { type: 'wait' }).state;
  assert.equal(sealed.carried, 0);
  const lockdown = takeTurn(room, { ...initial, player: room.core.terminals[0] }, cut).state;
  assert.equal(lockdown.coreStage, 1);
  assert.notDeepEqual(electronicSight(room, 1, false), electronicSight(room, 1, false, 0, 1));
  assert.equal(takeTurn(room, lockdown, cut).state, lockdown);
  const offline = takeTurn(room, { ...lockdown, player: room.core.terminals[1] }, cut).state;
  assert.equal(offline.coreStage, 2);
  assert.deepEqual(electronicSight(room, offline.turn, false, 0, 2), { laser: [], camera: [] });
  assert.equal(takeTurn(room, { ...offline, player: room.treasures[0].tile }, { type: 'wait' }).state.carried, 1);
  const route = cleanRoute(room);
  assert.equal(route.filter(action => action.type === 'relay').length, 2);
  assert.ok(route.length < room.turnLimit);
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


test('a Decoy changes the copper patrol alone and advances the silver patrol', () => {
  const { room } = TRIALS['crossed-watches'];
  const run = startExpedition(14, 'crossed-watches');
  const before = guardsAt(room, run.state);
  const forecast = guardsAt(room, run.state, 1);
  const after = guardsAt(room, takeTurn(room, run.state, { type: 'decoy' }).state);
  assert.equal(after[0].tile, before[0].tile);
  assert.notEqual(after[0].facing, before[0].facing);
  assert.deepEqual(after[1], forecast[1]);
  assert.notEqual(after[1].tile, before[1].tile);
  assert.notEqual(turnPhase(room, 0), turnPhase(room, room.patrol.length));
});

test('the silver guard can capture independently and overlapping sight adds two alarm total', () => {
  const fixture = { ...TRIALS['crossed-watches'].room, walls: [], alarmLimit: 8,
    start: 20, patrol: [{ tile: 2, facing: 'north' }],
    extraPatrols: [[{ tile: 21, facing: 'east' }, { tile: 22, facing: 'east' }]] };
  const entry = startRoom(fixture);
  const move = { type: 'move', direction: 'east' };
  const vacated = takeTurn(fixture, entry, move).state;
  assert.equal(vacated.status, 'playing');
  assert.equal(vacated.alarm, 0);
  assert.equal(takeTurn(fixture, { ...entry, player: 21 }, move).state.reason, 'collision');
  const overlap = { ...fixture, start: 12, patrol: [{ tile: 10, facing: 'east' }],
    extraPatrols: [[{ tile: 14, facing: 'west' }]] };
  assert.equal(takeTurn(overlap, startRoom(overlap), { type: 'wait' }).state.alarm, 2);
});
