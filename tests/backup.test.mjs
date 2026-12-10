import assert from 'node:assert/strict';
import test from 'node:test';
import { rooms } from '../src/content/rooms.ts';
import { startRoom, takeTurn } from '../src/core/engine.ts';
import { roomForFloor, startExpedition } from '../src/core/expedition.ts';
import { exportBackup, importBackup, newSave } from '../src/persistence/save.ts';

function savedHeist() {
  const save = newSave();
  const [first, second] = rooms;
  const relic = first.treasures[0].name;
  save.roomId = second.id;
  save.state = takeTurn(second, startRoom(second), { type: 'wait' }).state;
  save.records[first.id] = { turns: 13, loot: 235, medals: 2 };
  save.profile = {
    bank: 235,
    escapes: 1,
    collection: { [relic]: 1 },
    featured: relic,
    dailyCircuitBests: { '2026-12-10': 17 },
  };
  save.settings = { sound: true, music: false, motion: false, musicVolume: 37, effectsVolume: 56 };
  const run = startExpedition(852, 'meridian', 'switch');
  run.state = takeTurn(roomForFloor(run.seed, run.floor, run.site), run.state, { type: 'wait' }).state;
  save.expedition = run;
  save.mode = 'expedition';
  return save;
}

test('a backup preserves campaign and suspended expedition state, records, relics, and settings', () => {
  const save = savedHeist();
  const backup = JSON.parse(exportBackup(save));
  const reordered = Object.fromEntries(Object.entries(backup.save).reverse());
  assert.deepEqual(importBackup(JSON.stringify({ ...backup, save: reordered })), save);
  assert.deepEqual(importBackup(exportBackup(newSave())), newSave());
});

test('imports reject foreign formats, incompatible versions, and snapshots that would lose data', () => {
  const save = savedHeist();
  const raw = exportBackup(save);
  const backup = JSON.parse(raw);
  assert.equal(importBackup('{'), undefined);
  assert.equal(importBackup(JSON.stringify(save)), undefined);
  assert.equal(importBackup(JSON.stringify({ ...backup, format: 'other-game' })), undefined);
  assert.equal(importBackup(JSON.stringify({ ...backup, version: 2 })), undefined);
  assert.equal(importBackup(JSON.stringify({ ...backup, save: { ...save, version: 999 } })), undefined);
  backup.save.profile.bank = -1;
  assert.equal(importBackup(JSON.stringify(backup)), undefined);
  backup.save.profile.bank = save.profile.bank;
  backup.save.expedition.state.player = 25;
  assert.equal(importBackup(JSON.stringify(backup)), undefined);
});

test('a fresh save clears progress and copies the current audio and motion settings', () => {
  const save = savedHeist();
  const reset = newSave(save.settings);
  assert.deepEqual(reset, { ...newSave(), settings: save.settings });
  assert.notEqual(reset.settings, save.settings);
});
