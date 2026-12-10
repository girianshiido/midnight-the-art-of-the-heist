import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanCircuit, helix } from '../src/content/helix.ts';
import { meridian } from '../src/content/meridian.ts';
import { DIRECTIONS, electronicSight, hasTarget, securityOrigin, startRoom, takeTurn, tileAt, turnPhase } from '../src/core/engine.ts';
import { canDescend, cleanEscapeExists, floorsFor, roomForFloor, secureExpedition, startExpedition } from '../src/core/expedition.ts';

const room = {
  id: 'beam-test', name: 'Training', wing: '', briefing: '', par: 5,
  start: 6, exit: 24, walls: [7],
  patrol: [{ tile: 20, facing: 'east' }],
  relay: 6,
  security: [
    { kind: 'camera', tile: 1, range: 3, scan: [null, 'south', 'south'] },
    { kind: 'laser', tile: 5, range: 4, facing: 'east', pulse: [false, true] },
  ],
  treasures: [{ tile: 23, name: 'Jewel', kind: 'diamond', target: true, value: 100 }],
};
const state = () => ({ ...startRoom(room), kit: { charges: { smoke: 1, decoy: 0, blink: 1, jam: 1 }, smoke: 0, jam: 0, delay: 0, turned: false } });

test('a moving searchlight resolves and forecasts from its next stop', () => {
  const searchlight = { kind: 'camera', tile: 0, range: 3, track: [0, 1, 2, 1], scan: ['south'] };
  const moving = { ...room, walls: [], relay: undefined, security: [searchlight] };
  assert.notEqual(turnPhase(moving, 0), turnPhase(moving, 1));
  assert.equal(securityOrigin(searchlight, 1), 1);
  assert.deepEqual(electronicSight(moving, 0, false).camera, [5, 10, 15]);
  assert.deepEqual(electronicSight(moving, 1, false).camera, [6, 11, 16]);
  assert.equal(takeTurn(moving, { ...state(), player: 6 }, { type: 'wait' }).state.alarm, 2);
  assert.equal(takeTurn(moving, { ...state(), player: 6 }, { type: 'jam' }).state.alarm, 0);
});

test('Meridian originals and 96 seeded floors preserve connected rails and clean routes', () => {
  for (const [floor, original] of meridian.entries()) {
    assert.ok(cleanEscapeExists(original), original.name);
    for (let seed = 0; seed < 32; seed++) {
      const generated = roomForFloor(seed, floor, 'meridian');
      assert.equal(generated.id, original.id);
      assert.equal(generated.allLoot, original.allLoot);
      assert.ok(cleanEscapeExists(generated), `${original.name} · ${seed}`);
      for (const device of generated.security.filter(device => device.kind === 'camera')) {
        assert.ok(device.track.every((tile, index) => !generated.walls.includes(tile)
          && DIRECTIONS.some(direction => tileAt(tile, direction) === device.track[(index + 1) % device.track.length])));
      }
    }
  }
});

test('the next security cycle stops at pillars and overlapping detections add two alarm', () => {
  assert.deepEqual(electronicSight(room, 1, false), { camera: [6, 11, 16], laser: [6] });
  assert.deepEqual(electronicSight(room, 2, false), { camera: [6, 11, 16], laser: [] });
  const result = takeTurn(room, state(), { type: 'wait' });
  assert.equal(result.state.alarm, 2);
  assert.ok(result.events.some(event => event.type === 'laser'));
  const smoke = takeTurn(room, state(), { type: 'smoke' });
  assert.ok(smoke.events.some(event => event.type === 'laser'));
  assert.equal(smoke.state.alarm, 2);
  const veiled = takeTurn(room, smoke.state, { type: 'wait' });
  assert.equal(veiled.state.alarm, 2);
});

test('the Pulse Key silences electronics through the following action, while the guard can still catch you', () => {
  const cut = takeTurn(room, state(), { type: 'jam' }).state;
  assert.equal(cut.alarm, 0);
  assert.equal(cut.kit.charges.jam, 0);
  const next = takeTurn(room, cut, { type: 'wait' }).state;
  assert.equal(next.alarm, 0);
  assert.equal(takeTurn(room, next, { type: 'wait' }).state.alarm, 2);
  const collision = { ...room, patrol: [{ tile: 6, facing: 'east' }] };
  assert.equal(takeTurn(collision, state(), { type: 'jam' }).state.reason, 'collision');
});

test('the relay is usable only on its tile and stays off after use', () => {
  const remote = { ...state(), player: 11 };
  assert.equal(takeTurn(room, remote, { type: 'relay' }).state, remote);
  const relay = takeTurn(room, state(), { type: 'relay' }).state;
  assert.equal(relay.relayOff, true);
  assert.equal(relay.turn, 1);
  assert.equal(relay.alarm, 0);
  assert.equal(takeTurn(room, relay, { type: 'jam' }).state, relay);
  assert.equal(takeTurn(room, relay, { type: 'wait' }).state.alarm, 0);
});

test('the special contract requires both relics and ends on the first detection', () => {
  const run = startExpedition(14, 'contract');
  assert.equal(floorsFor(run.site), 1);
  assert.equal(cleanCircuit.relay, undefined);
  assert.ok(Object.values(run.state.kit.charges).every(charge => charge === 0));
  assert.equal(hasTarget(cleanCircuit, { ...run.state, carried: 1 }), false);
  assert.equal(hasTarget(cleanCircuit, { ...run.state, carried: 3 }), true);
  const armed = { ...room, alarmLimit: cleanCircuit.alarmLimit };
  assert.equal(takeTurn(armed, state(), { type: 'wait' }).state.status, 'captured');
});

test('authored fallbacks, the contract, and 90 generated bank floors admit clean full-loot routes', () => {
  for (const entry of [...helix, cleanCircuit]) assert.ok(cleanEscapeExists(entry), entry.name);
  for (let seed = 0; seed < 30; seed++) {
    for (let floor = 0; floor < 3; floor++) {
      const entry = roomForFloor(seed, floor, 'helix');
      assert.deepEqual(entry, roomForFloor(seed, floor, 'helix'));
      assert.ok(cleanEscapeExists(entry), `${entry.name} seed ${seed}`);
      assert.ok(entry.security.length > 0);
      assert.ok(entry.security.every(device => !entry.walls.includes(device.tile)));
    }
  }
});

test('the Switch swaps the decoy for a key and portfolio marks require a successful extraction', () => {
  const run = startExpedition(14, 'helix', 'switch');
  assert.equal(run.state.kit.charges.decoy, 0);
  assert.equal(run.state.kit.charges.jam, 1);
  assert.equal(startExpedition(14, 'helix').state.kit.charges.decoy, 1);
  const profile = { bank: 0, escapes: 0, collection: {} };
  const exit = { ...run, state: { ...run.state, status: 'escaped', carried: 3 } };
  assert.equal(canDescend(exit), true);
  assert.equal(secureExpedition(profile, exit).helixClears, undefined);
  const cleared = { ...exit, floor: 2, masks: [3, 3] };
  assert.equal(secureExpedition(profile, cleared).helixClears, 1);
});
