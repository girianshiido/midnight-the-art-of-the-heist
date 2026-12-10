import assert from 'node:assert/strict';
import test from 'node:test';
import { observatory } from '../src/content/observatory.ts';
import { plateArmed, startRoom, takeTurn, turnPhase } from '../src/core/engine.ts';
import { roomForFloor, startExpedition } from '../src/core/expedition.ts';
import { exportBackup, importBackup, newSave } from '../src/persistence/save.ts';
import { cleanRoute } from './routes.mjs';

const plate = { tile: 21, armed: [false, true] };
const lane = {
  ...observatory[0],
  patrol: [{ tile: 4, facing: 'north' }],
  pressurePlates: [plate, { ...plate, tile: 22 }],
};
const east = { type: 'move', direction: 'east' };

test('plates forecast the arrival turn and detect entry without detecting a wait', () => {
  const start = startRoom(lane);
  assert.equal(plateArmed(plate, start.turn + 1), true);
  const triggered = takeTurn(lane, start, east);
  assert.equal(triggered.state.alarm, 2);
  assert.deepEqual(triggered.events, [{ type: 'pressure' }]);
  const waited = takeTurn(lane, start, { type: 'wait' }).state;
  assert.notEqual(turnPhase(lane, start.turn), turnPhase(lane, waited.turn));
  const idle = takeTurn(lane, waited, east).state;
  assert.equal(idle.turn, 2);
  assert.equal(idle.alarm, 0);
  assert.equal(takeTurn(lane, idle, { type: 'wait' }).state.alarm, 0);
});

test('Softstep quiets a Blink landing, while smoke only hides the player from sight', () => {
  const kit = startExpedition(26, 'observatory', 'moth').state.kit;
  const start = { ...startRoom(lane), kit };
  const blink = { type: 'blink', direction: 'east' };
  assert.equal(takeTurn(lane, start, blink).state.alarm, 2);
  assert.equal(takeTurn(lane, { ...start, kit: { ...kit, smoke: 2 } }, blink).state.alarm, 2);
  const softstep = takeTurn(lane, start, { type: 'softstep' }).state;
  const waited = takeTurn(lane, softstep, { type: 'wait' }).state;
  assert.equal(waited.kit.softstep, 2, 'waiting preserves Softstep');
  const landing = takeTurn(lane, waited, blink).state;
  assert.equal(landing.player, 22);
  assert.equal(landing.alarm, 0);
  assert.equal(landing.kit.softstep, 1);
});

test('all observatory floors have varied, repeatable clean routes for all relics', () => {
  for (const [floor, original] of observatory.entries()) {
    const blueprint = { ...original, sightRange: floor === 2 ? 3 : 2 };
    assert.ok(cleanRoute(blueprint), 'the unmodified fallback is solvable');
    const layouts = new Set();
    for (let i = 1; i <= 48; i++) {
      const seed = Math.imul(i, 0x7feb352d) >>> 0;
      const room = roomForFloor(seed, floor, 'observatory');
      assert.deepEqual(room, roomForFloor(seed, floor, 'observatory'));
      assert.ok(cleanRoute(room), `${original.name}, seed ${seed}`);
      assert.equal(room.pressurePlates.length, original.pressurePlates.length);
      assert.ok(room.pressurePlates.every(({ tile }) => tile !== room.start && tile !== room.exit && !room.walls.includes(tile)));
      layouts.add(JSON.stringify([room.walls, room.patrol, room.pressurePlates]));
    }
    assert.ok(layouts.size > 12, `${original.name} varies by seed`);
  }
});

test('backups preserve the turn that sets the next plate forecast', () => {
  const save = newSave();
  save.mode = 'expedition';
  const run = startExpedition(937, 'observatory', 'moth');
  const room = roomForFloor(run.seed, run.floor, run.site);
  run.state = takeTurn(room, run.state, { type: 'wait' }).state;
  save.expedition = run;
  save.profile.collection['The Aster Sphere'] = 1;
  assert.deepEqual(importBackup(exportBackup(save)), save);
});
