import assert from 'node:assert/strict';
import test from 'node:test';
import { collected } from '../src/core/engine.ts';
import {
  canDescend, cleanEscapeExists, dailySeed, dayKey, descend, floorLabel, floorsFor,
  priorHaul, roomForFloor, secureExpedition, startDailyExpedition, startExpedition, validDay,
} from '../src/core/expedition.ts';

const empty = { bank: 0, escapes: 0, collection: {} };

function cleared(run, turn = 20) {
  const room = roomForFloor(run.seed, run.floor, run.site);
  return {
    ...run,
    state: { ...run.state, turn, player: room.exit, carried: 2 ** room.treasures.length - 1, status: 'escaped' },
  };
}

test('the daily heist rolls over at UTC midnight and is deterministic across clients', () => {
  const before = dayKey(new Date('2026-12-09T00:59:59+01:00'));
  const after = dayKey(new Date('2026-12-09T01:00:00+01:00'));
  assert.equal(before, '2026-12-08');
  assert.equal(after, '2026-12-09');
  assert.notEqual(dailySeed(before), dailySeed(after));
  assert.equal(validDay('2026-02-29'), false);
  assert.equal(validDay('2028-02-29'), true);
  assert.deepEqual(startDailyExpedition(before), startDailyExpedition(dayKey(new Date('2026-12-08T22:00:00Z'))));
  assert.equal(floorsFor('daily'), 1);
});

test('daily heists require a clean full-loot route without equipment or relays', () => {
  const variants = new Set();
  for (let day = 0; day < 45; day++) {
    const key = dayKey(new Date(Date.UTC(2026, 11, 1 + day)));
    const run = startDailyExpedition(key);
    const room = roomForFloor(run.seed, run.floor, run.site);
    assert.ok(cleanEscapeExists(room), key);
    assert.equal(room.allLoot, true);
    assert.equal(room.relay, undefined);
    assert.equal(room.alarmLimit, 2);
    assert.ok(Object.values(run.state.kit.charges).every(charge => charge === 0));
    variants.add(JSON.stringify([room.walls, room.treasures, room.patrol]));
  }
  assert.ok(variants.size >= 15);
});

test('a daily retry can improve the turn record, while only the first clear pays', () => {
  const run = startDailyExpedition('2026-12-08');
  const first = secureExpedition(empty, cleared(run, 19));
  const improved = secureExpedition(first, cleared(run, 16));
  const slower = secureExpedition(improved, cleared(run, 22));
  assert.ok(first.bank > 0);
  assert.equal(improved.bank, first.bank);
  assert.deepEqual(improved.collection, first.collection);
  assert.equal(improved.dailyBests[run.day], 16);
  assert.equal(slower.dailyBests[run.day], 16);
  assert.equal(canDescend(cleared(run)), false);
  const next = startDailyExpedition('2026-12-09');
  const following = secureExpedition(slower, cleared(next));
  assert.ok(following.bank > first.bank);
  assert.equal(following.dailyBests[run.day], 16);
  assert.equal(following.dailyBests[next.day], 20);
});

test('Night Shift alternates sites and carries alarm, kit and escrow past the first circuit', () => {
  let run = startExpedition(700, 'endless', 'switch');
  let value = 0;
  let pieces = 0;
  const halls = new Set();
  for (let floor = 0; floor < 9; floor++) {
    const room = roomForFloor(run.seed, floor, run.site);
    assert.equal(Boolean(room.security?.length), floor % 2 === 1);
    assert.ok(cleanEscapeExists(room));
    halls.add(room.name);
    const completed = cleared(run);
    completed.state.alarm = 4;
    completed.state.kit = { ...completed.state.kit, charges: { ...completed.state.kit.charges, blink: 0 } };
    assert.equal(canDescend(completed), true);
    const taken = collected(room, completed.state);
    value += taken.reduce((sum, item) => sum + item.value, 0);
    pieces += taken.length;
    run = descend(completed, room);
    assert.equal(run.floor, floor + 1);
    assert.equal(run.state.kit.charges.blink, 0);
    assert.equal(run.state.alarm, 4);
    assert.equal(run.state.turn, 0);
  }
  assert.equal(run.masks.length, 0);
  assert.equal(priorHaul(run).value, value);
  assert.equal(Object.values(priorHaul(run).relics).reduce((sum, count) => sum + count, 0), pieces);
  assert.ok(halls.size >= 5);
  assert.equal(floorLabel(run), 'Floor 10');
});

test('only secured Night Shift depth sets a record and higher loot breaks ties', () => {
  const run = startExpedition(20, 'endless');
  const short = secureExpedition(empty, cleared(run));
  const deep = descend(cleared(run));
  assert.equal(secureExpedition(short, { ...deep, state: { ...deep.state, status: 'captured' } }), short);
  const result = secureExpedition(short, cleared(deep));
  assert.ok(result.bank > short.bank);
  assert.equal(result.bestShift.floors, 2);
  assert.equal(result.bestShift.loot, result.bank - short.bank);
  assert.deepEqual(secureExpedition(result, cleared(run)).bestShift, result.bestShift);
});
