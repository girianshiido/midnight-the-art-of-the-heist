import assert from 'node:assert/strict';
import test from 'node:test';
import { ATLAS, atlasCount, atlasUnlocked, canDescend, descend, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';
import { takeTurn } from '../src/core/engine.ts';
import { exportBackup, importBackup, newSave } from '../src/persistence/save.ts';
import { cleanRoute } from './routes.mjs';

test('the atlas counts secured signature relics once, including existing collections', () => {
  const { profile } = newSave();
  assert.equal(atlasCount(profile), 0);
  assert.equal(new Set(ATLAS.map(stop => stop.site)).size, 8);
  for (const [index, { relic }] of ATLAS.entries()) {
    profile.collection[relic.name] = 2;
    assert.equal(atlasCount(profile), index + 1);
    assert.equal(atlasUnlocked(profile), index === 7);
  }
  assert.equal(atlasUnlocked(importBackup(exportBackup({ ...newSave(), profile })).profile), true);
});

test('the Circuit visits all eight stops and preserves haul, turn count, and records in a save', () => {
  const snapshot = newSave();
  const totals = new Set();
  for (const seed of [0, 26, 48, 1253, 0xffffffff]) {
    let run = startExpedition(seed, 'atlas-tour', 'ghost');
    let turns = 0;
    let loot = 0;
    for (const [floor, stop] of ATLAS.entries()) {
      const room = roomForFloor(run.seed, floor, run.site);
      assert.equal(room.name, stop.room.name);
      const route = cleanRoute(room);
      assert.ok(route, room.name);
      for (const action of route) run.state = takeTurn(room, run.state, action).state;
      turns += route.length;
      loot += room.treasures.reduce((sum, item) => sum + item.value, 0);
      assert.equal(run.state.status, 'escaped');
      if (floor === 7) {
        assert.equal(canDescend(run), false);
        const secured = secureExpedition(snapshot.profile, run, room);
        assert.deepEqual(secured.bestAtlasTour, { loot, alarm: 0, turns });
        assert.equal(secured.bestTour, undefined);
        assert.equal(atlasUnlocked(secured), true);
        assert.deepEqual(importBackup(exportBackup({ ...snapshot, profile: secured })).profile, secured);
      } else {
        const early = secureExpedition(snapshot.profile, run, room);
        assert.ok(early.bank > 0);
        assert.equal(early.bestAtlasTour, undefined);
        run = descend(run, room);
        assert.equal(run.tourTurns, turns);
        const checkpoint = { ...snapshot, expedition: run, mode: 'expedition' };
        assert.deepEqual(importBackup(exportBackup(checkpoint)), checkpoint);
      }
    }
    totals.add(loot);
  }
  assert.equal(totals.size, 1, 'all seeds offer the same maximum haul');
});
