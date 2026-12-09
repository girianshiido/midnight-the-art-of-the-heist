import assert from 'node:assert/strict';
import test from 'node:test';
import { hasTarget, takeTurn } from '../src/core/engine.ts';
import { TOUR_KEYS, TOUR_ROUTE, canDescend, cleanEscapeExists, descend, floorsFor, priorHaul,
  roomForFloor, secureExpedition, startExpedition, tourUnlocked } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

const empty = { bank: 0, escapes: 0, collection: {} };

test('the Grand Tour opens when the collection contains all three secured relics', () => {
  const collection = {};
  for (const { relic } of TOUR_KEYS) {
    assert.equal(tourUnlocked({ ...empty, collection }), false);
    collection[relic.name] = 1;
  }
  assert.equal(tourUnlocked({ ...empty, collection }), true);
});

test('156 generated Tour floors remain solvable, including the sealed ARGUS relay and required cache', () => {
  assert.equal(floorsFor('tour'), 6);
  assert.deepEqual(TOUR_ROUTE.map(stop => stop.site), ['museum', 'helix', 'manor', 'museum', 'helix', 'manor']);
  const totals = new Set();
  for (let i = 0; i < 26; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    let loot = 0;
    for (let floor = 0; floor < TOUR_ROUTE.length; floor++) {
      const room = roomForFloor(seed, floor, 'tour');
      assert.deepEqual(room, roomForFloor(seed, floor, 'tour'));
      assert.ok(cleanEscapeExists(room), room.name);
      loot += room.treasures.reduce((sum, item) => sum + item.value, 0);
      if (floor === 3) assert.equal(room.id, 'crown');
      if (floor === 4) {
        assert.equal(room.id, 'helix-argus');
        assert.equal(room.relay, undefined);
      }
      if (floor === 5) {
        assert.equal(room.id, 'manor-library');
        assert.equal(hasTarget(room, { carried: 1 }), false);
        assert.equal(cleanRoute(room, false).filter(action => action.type === 'passage').length, 2);
      }
    }
    totals.add(loot);
  }
  assert.equal(totals.size, 1, 'every seed offers the same maximum haul');
});

test('descent carries the elapsed turns, alarm, unbanked loot and spent kit between sites', () => {
  const start = startExpedition(26, 'tour', 'switch');
  assert.equal(start.tourTurns, 0);
  const room = roomForFloor(start.seed, 0, start.site);
  const exit = { ...start, state: { ...start.state, status: 'escaped', carried: 1, player: room.exit, turn: 19, alarm: 2,
    kit: { ...start.state.kit, charges: { ...start.state.kit.charges, smoke: 0 } } } };
  const lower = descend(exit, room);
  assert.equal(lower.tourTurns, 19);
  assert.equal(lower.state.turn, 0);
  assert.equal(lower.state.alarm, 2);
  assert.equal(lower.state.kit.charges.smoke, 0);
  assert.equal(lower.state.kit.charges.jam, 1);
  assert.equal(priorHaul(lower).value, room.treasures[0].value);
  const banked = secureExpedition(empty, exit);
  assert.equal(banked.bank, room.treasures[0].value);
  assert.equal(banked.bestTour, undefined);
  assert.equal(secureExpedition(banked, { ...lower, state: { ...lower.state, status: 'captured' } }), banked);
});

test('only extracting on the sixth floor sets the record, ranked by loot, then alarm, then turns', () => {
  let run = startExpedition(48, 'tour', 'moth');
  let turns = 0;
  let loot = 0;
  while (true) {
    const room = roomForFloor(run.seed, run.floor, run.site);
    const route = cleanRoute(room);
    run.state = route.reduce((state, action) => takeTurn(room, state, action).state, run.state);
    turns += route.length;
    loot += room.treasures.reduce((sum, item) => sum + item.value, 0);
    if (!canDescend(run)) break;
    run = descend(run, room);
  }
  const score = { loot, alarm: 0, turns };
  const banked = secureExpedition(empty, run);
  assert.deepEqual(banked.bestTour, score);
  assert.equal(banked.bank, loot);
  assert.equal(banked.collection['Moonstone Reliquary'], 1);
  for (const bestTour of [
    { loot: loot - 1, alarm: 0, turns: turns - 1 },
    { loot, alarm: 2, turns: turns - 1 },
    { loot, alarm: 0, turns: turns + 1 },
  ]) assert.deepEqual(secureExpedition({ ...banked, bestTour }, run).bestTour, score);
  const faster = { ...score, turns: turns - 1 };
  assert.deepEqual(secureExpedition({ ...banked, bestTour: faster }, run).bestTour, faster);
});
