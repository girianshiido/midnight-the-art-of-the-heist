import assert from 'node:assert/strict';
import test from 'node:test';
import { collected } from '../src/core/engine.ts';
import {
  CURRENT_DAILY, CURRENT_SHIFT, SHIFT_ROUTE, canDescend, cleanEscapeExists, dailySeed, dailyVenue, dayKey, descend, floorLabel, floorsFor,
  priorHaul, roomForFloor, secureExpedition, shiftServices, startDailyExpedition, startExpedition, validDay,
} from '../src/core/expedition.ts';

import { exportBackup, importBackup, newSave } from '../src/persistence/save.ts';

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
  assert.equal(floorsFor('daily-circuit'), 1);
});

test('original daily heists require a clean full-loot route without equipment or relays', () => {
  const variants = new Set();
  for (let day = 0; day < 45; day++) {
    const key = dayKey(new Date(Date.UTC(2026, 11, 1 + day)));
    const run = startDailyExpedition(key, 'daily');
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
  assert.equal(improved.dailyAtlasBests[run.day], 16);
  assert.equal(slower.dailyAtlasBests[run.day], 16);
  assert.equal(canDescend(cleared(run)), false);
  const next = startDailyExpedition('2026-12-09');
  const following = secureExpedition(slower, cleared(next));
  assert.ok(following.bank > first.bank);
  assert.equal(following.dailyAtlasBests[run.day], 16);
  assert.equal(following.dailyAtlasBests[next.day], 20);
});

test('the original Night Shift alternates sites and carries alarm, kit and escrow past the first circuit', () => {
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

test('only secured depth sets an original Night Shift record', () => {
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


test('Night Shift spans all five sites at three difficulty tiers, with clean routes for each', () => {
  for (let i = 0; i < 16; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    for (let floor = 0; floor < 20; floor++) {
      const room = roomForFloor(seed, floor, 'night-shift');
      assert.deepEqual(room, roomForFloor(seed, floor, 'night-shift'));
      assert.ok(cleanEscapeExists(room));
      const slot = floor % 5;
      assert.equal(Boolean(room.security?.length) && !room.casino && !room.mirrors, slot === 1);
      assert.equal(Boolean(room.manor), slot === 2);
      assert.equal(Boolean(room.casino), slot === 3);
      assert.equal(Boolean(room.mirrors?.length), slot === 4);
      assert.equal(Boolean(room.allLoot), floor >= 10 && slot === 4);
      if (floor === 14) assert.equal(room.id, 'palace-ballroom');
    }
  }
});

test('one checkpoint service affects the next floor and leaves the unsecured haul intact', () => {
  let run = startExpedition(26, 'night-shift', 'moth');
  assert.equal(floorsFor(run.site), Infinity);
  run.state.alarm = 4;
  run.state.kit.charges.blink = 0;
  run.state.kit.charges.softstep = 0;
  for (let floor = 0; floor < 4; floor++) {
    const result = cleared(run);
    assert.deepEqual(shiftServices(result), []);
    assert.equal(descend(result, undefined, 'alarm'), result);
    run = descend(result);
  }
  assert.deepEqual(shiftServices(run), [], 'only an escaped run can resupply');
  const stop = cleared(run);
  assert.deepEqual(shiftServices(stop), ['alarm', 'blink', 'softstep']);
  assert.equal(descend(stop, undefined, 'jam'), stop);
  const untouched = descend(stop);
  const cooled = descend(stop, undefined, 'alarm');
  assert.equal(cooled.state.alarm, 2);
  assert.equal(cooled.state.kit.charges.softstep, 0);
  assert.equal(untouched.state.alarm, 4);
  const refilled = descend(stop, undefined, 'softstep');
  assert.equal(refilled.state.kit.charges.softstep, 1);
  assert.equal(refilled.state.kit.charges.blink, 0);
  assert.equal(refilled.state.alarm, 4);
  assert.equal(refilled.floor, 5);
  assert.deepEqual(refilled.escrow, untouched.escrow);
  assert.deepEqual(refilled.escrow, cooled.escrow);
  assert.equal(stop.state.kit.charges.softstep, 0);
  assert.deepEqual(shiftServices(cleared(refilled)), []);
});

test('the expanded route keeps its own extracted-depth record, with loot breaking ties', () => {
  const bestShift = { floors: 12, loot: 52000 };
  const run = startExpedition(32, 'night-shift');
  const base = { ...empty, bestShift };
  const first = secureExpedition(base, cleared(run));
  assert.deepEqual(first.bestNightShift, { floors: 1, loot: first.bank });
  assert.deepEqual(first.bestShift, bestShift);
  const worseTie = cleared(run);
  worseTie.state.carried = 1;
  assert.deepEqual(secureExpedition(first, worseTie).bestNightShift, first.bestNightShift);
  const deep = descend(worseTie);
  const captured = { ...deep, state: { ...deep.state, status: 'captured' } };
  assert.equal(secureExpedition(first, captured), first);
  assert.equal(secureExpedition(first, cleared(deep)).bestNightShift.floors, 2);
});


test('the expanded daily calendar alternates tiers without repeating a site in a five-day rotation', () => {
  const block = new Set();
  for (let offset = 0; offset < 100; offset++) {
    const day = dayKey(new Date(Date.UTC(2026, 11, 9 + offset)));
    const run = startDailyExpedition(day, 'daily-circuit');
    assert.equal(run.site, 'daily-circuit');
    assert.equal(run.seed, dailySeed(day, run.site));
    block.add(dailyVenue(run.seed, run.site));
    assert.equal(block.size, offset % 5 + 1);
    if (offset % 5 === 4) block.clear();
    const room = roomForFloor(run.seed, 0, run.site);
    assert.deepEqual(room, roomForFloor(run.seed, 0, run.site));
    assert.equal(room.allLoot, true);
    assert.equal(room.alarmLimit, 2);
    assert.equal(room.relay, undefined);
    assert.ok(cleanEscapeExists(room), `A clean full-loot route on ${day}`);
    assert.ok(Object.values(run.state.kit.charges).every(charge => charge === 0));
    if (offset === 0) assert.equal(room.id, 'palace-ballroom');
    if (offset === 8) assert.equal(room.id, 'manor-library');
  }
});

test('a date pays once across all three daily calendars in either direction', () => {
  const day = '2026-12-09';
  const calendars = ['daily', 'daily-circuit', CURRENT_DAILY];
  const keys = ['dailyBests', 'dailyCircuitBests', 'dailyAtlasBests'];
  for (const [first, calendar] of calendars.entries()) {
    const initial = secureExpedition(empty, cleared(startDailyExpedition(day, calendar), 30));
    const profile = calendars.reduce((previous, site, i) =>
      secureExpedition(previous, cleared(startDailyExpedition(day, site), 20 + i)), initial);
    assert.ok(initial.bank > 0);
    assert.equal(profile.bank, initial.bank, keys[first]);
    assert.deepEqual(profile.collection, initial.collection);
    for (const [i, key] of keys.entries()) assert.deepEqual(profile[key], { [day]: 20 + i });
    assert.deepEqual(importBackup(exportBackup({ ...newSave(), profile })).profile, profile);
  }
});

test('the new daily rotation visits all eight venues and alternates their advanced floors', () => {
  const seen = new Set();
  for (let offset = 0; offset < 112; offset++) {
    const day = dayKey(new Date(Date.UTC(2026, 11, 1 + offset)));
    const run = startDailyExpedition(day);
    assert.equal(run.site, CURRENT_DAILY);
    assert.equal(run.seed, dailySeed(day, run.site));
    seen.add(dailyVenue(run.seed));
    assert.equal(seen.size, offset % 8 + 1);
    if (offset % 8 === 7) seen.clear();
    const room = roomForFloor(run.seed, 0, run.site);
    assert.equal(room.allLoot, true);
    assert.equal(room.relay, undefined);
    assert.equal(room.alarmLimit, 2);
    assert.ok(cleanEscapeExists(room), day + ' ' + room.name);
    assert.ok(Object.values(run.state.kit.charges).every(charge => charge === 0));
  }
  for (const [day, middle, vault] of [
    ['2026-12-02', 'meridian-platform', 'meridian-vault'],
    ['2026-12-03', 'aster-sidereal', 'aster-orrery'],
    ['2026-12-04', 'nocturne-ballroom', 'nocturne-vault'],
  ]) {
    const seed = dailySeed(day, CURRENT_DAILY);
    assert.equal(roomForFloor(seed, 0, CURRENT_DAILY).id, middle);
    assert.equal(roomForFloor(seed + 8, 0, CURRENT_DAILY).id, vault);
  }
});

test('the current Shift visits every venue and requires full loot from the third circuit', () => {
  for (let i = 0; i < 16; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    for (let floor = 0; floor < 40; floor++) {
      const room = roomForFloor(seed, floor, CURRENT_SHIFT);
      const slot = floor % SHIFT_ROUTE.length;
      const lap = Math.floor(floor / SHIFT_ROUTE.length);
      const expected = roomForFloor((seed ^ Math.imul(floor + 1, 0x7feb352d)) >>> 0,
        Math.min(2, lap), SHIFT_ROUTE[slot]);
      assert.equal(room.id, expected.id);
      assert.equal(Boolean(room.allLoot), Boolean(expected.allLoot || lap >= 2));
      assert.ok(cleanEscapeExists(room), room.name);
    }
  }
});

test('the four-floor resupply and eight-venue record coexist with older saves', () => {
  const old = startExpedition(26, 'night-shift', 'moth');
  const oldDay = startDailyExpedition('2026-12-09', 'daily-circuit');
  let run = startExpedition(26, CURRENT_SHIFT, 'moth');
  run.state.alarm = 4;
  run.state.kit.charges.softstep = 0;
  for (let floor = 0; floor < 4; floor++) {
    const result = cleared(run);
    assert.deepEqual(shiftServices(result), floor === 3 ? ['alarm', 'softstep'] : []);
    if (floor === 3) break;
    run = descend(result);
  }
  const exit = cleared(run);
  const refilled = descend(exit, undefined, 'softstep');
  assert.equal(refilled.floor, 4);
  assert.equal(refilled.state.kit.charges.softstep, 1);
  assert.equal(refilled.state.alarm, 4);
  const oldRecord = { floors: 12, loot: 55000 };
  const profile = secureExpedition({ ...empty, bestNightShift: oldRecord }, exit);
  assert.deepEqual(profile.bestNightShift, oldRecord);
  assert.deepEqual(profile.bestAtlasShift, { floors: 4, loot: profile.bank });
  for (const expedition of [old, oldDay, refilled]) {
    const snapshot = { ...newSave(), profile, expedition, mode: 'expedition' };
    assert.deepEqual(importBackup(exportBackup(snapshot)), snapshot);
  }
});
