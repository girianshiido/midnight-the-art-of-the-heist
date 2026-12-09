import assert from 'node:assert/strict';
import test from 'node:test';
import { palace } from '../src/content/palace.ts';
import { electronicSight, sight, startRoom, takeTurn } from '../src/core/engine.ts';
import { cleanEscapeExists, roomForFloor, startExpedition } from '../src/core/expedition.ts';
import { cleanRoute } from './routes.mjs';

const fixture = {
  ...palace[0], start: 13, walls: [], mirrors: [{ tile: 12, slash: false }],
  patrol: [{ tile: 10, facing: 'east' }], sightRange: 4,
  security: [
    { kind: 'laser', tile: 10, range: 4, facing: 'east', pulse: [true] },
    { kind: 'camera', tile: 10, range: 4, scan: ['east'] },
  ],
};

test('a ninety-degree reflection keeps the original range and respects walls', () => {
  const east = fixture.patrol[0];
  assert.deepEqual(sight(fixture, east), [11, 12, 17, 22]);
  assert.deepEqual(sight(fixture, east, 0, 1), [11, 12, 7, 2]);
  assert.deepEqual(sight({ ...fixture, walls: [7] }, east, 0, 1), [11, 12]);
  assert.deepEqual(electronicSight(fixture, 0, false).laser, [11, 12, 17, 22]);
  assert.deepEqual(electronicSight(fixture, 0, false, 1).camera, [11, 12, 7, 2]);
});

test('mirrors turn from a neighboring square without spending a gadget, before detection', () => {
  const { kit } = startExpedition(26, 'palace').state;
  const start = { ...startRoom(fixture), kit };
  const action = { type: 'mirror', index: 0 };
  const result = takeTurn(fixture, start, action);
  assert.equal(result.state.turn, 1);
  assert.equal(result.state.mirrorsTurned, 1);
  assert.equal(result.state.player, start.player);
  assert.deepEqual(result.state.kit.charges, kit.charges);
  assert.ok(result.events.some(event => event.type === 'mirror'));
  assert.equal(takeTurn(fixture, result.state, action).state.mirrorsTurned, 0);
  const remote = { ...start, player: 0 };
  assert.equal(takeTurn(fixture, remote, action).state, remote);
  const underMirror = { ...start, player: 7 };
  assert.equal(takeTurn(fixture, underMirror, action).state.alarm, 2);
});

test('all authored layouts and 240 variants are solvable without gear, with a reflected beam guarding the final exit', () => {
  for (const room of palace) assert.ok(cleanEscapeExists(room), room.name);
  for (let i = 0; i < 80; i++) {
    const seed = Math.imul(i, 0x9e3779b9) >>> 0;
    for (let floor = 0; floor < palace.length; floor++) {
      const room = roomForFloor(seed, floor, 'palace');
      assert.deepEqual(room, roomForFloor(seed, floor, 'palace'));
      assert.ok(cleanEscapeExists(room), room.name);
      assert.ok(room.mirrors.every(mirror => !room.walls.includes(mirror.tile)));
      if (floor === 2) {
        assert.ok(electronicSight(room, 1, false).laser.includes(room.exit));
        assert.ok(cleanRoute(room).some(action => action.type === 'mirror'));
      }
    }
  }
});
