import assert from 'node:assert/strict';
import test from 'node:test';
import { ALARM_LIMIT, DIRECTIONS, collected, guardAt, sight, startRoom, takeTurn, tileAt, verdict } from '../src/core/engine.ts';
import { rooms } from '../src/content/rooms.ts';
import { cleanRoute } from './routes.mjs';

const wait = { type: 'wait' };
const move = direction => ({ type: 'move', direction });


const room = {
  id: 'test', name: 'Training Room', wing: '', briefing: '', par: 5,
  start: 20, exit: 22, walls: [6],
  patrol: [
    { tile: 2, facing: 'south' }, { tile: 7, facing: 'west' },
    { tile: 8, facing: 'south' }, { tile: 7, facing: 'south' },
  ],
  treasures: [{ tile: 21, kind: 'diamond', name: 'Star', target: true, value: 10 }],
};

test('illegal actions preserve state identity and never wrap edges', () => {
  const state = startRoom(room);
  assert.strictEqual(takeTurn(room, state, move('west')).state, state);
  assert.strictEqual(takeTurn(room, state, move('south')).state, state);
  const nearWall = { ...state, player: 5 };
  assert.strictEqual(takeTurn(room, nearWall, move('east')).state, nearWall);
  assert.equal(tileAt(4, 'east'), undefined);
});

test('each legal move or wait advances one deterministic turn', () => {
  const state = startRoom(room);
  const moveResult = takeTurn(room, state, move('east'));
  assert.equal(moveResult.state.turn, 1);
  assert.equal(moveResult.state.player, 21);
  const waitResult = takeTurn(room, moveResult.state, wait);
  assert.equal(waitResult.state.turn, 2);
  assert.equal(waitResult.state.player, 21);
  assert.deepEqual(takeTurn(room, state, move('east')), moveResult);
  assert.equal(state.turn, 0);
});

test('the patrol sightline stops immediately at the first pillar', () => {
  assert.deepEqual(sight(room, guardAt(room, 1)), []);
  assert.deepEqual(sight(room, guardAt(room, 2)), [13, 18]);
});

test('sight checks the next patrol facing, and four sightings fill the alarm', () => {
  const crossing = { ...room, patrol: [{ tile: 2, facing: 'north' }, { tile: 2, facing: 'south' }] };
  let state = { ...startRoom(crossing), player: 7 };
  for (let alert = 2; alert <= ALARM_LIMIT; alert += 2) {
    const spotted = takeTurn(crossing, state, wait);
    state = spotted.state;
    assert.equal(state.alarm, alert);
    assert.ok(spotted.events.some(event => event.type === 'seen'));
    state = takeTurn(crossing, state, wait).state;
  }
  assert.equal(state.status, 'captured');
  assert.equal(state.reason, 'alarm');
});

test('only the final guard cell causes contact capture', () => {
  const previous = { ...startRoom(room), player: 1 };
  const vacated = takeTurn(room, previous, move('east')).state;
  assert.equal(vacated.player, 2);
  assert.equal(vacated.status, 'playing');
  assert.equal(vacated.alarm, 0);
  const lookingBack = { ...room, patrol: [room.patrol[0], { tile: 7, facing: 'north' }] };
  const exposed = takeTurn(lookingBack, previous, move('east')).state;
  assert.equal(exposed.status, 'playing');
  assert.equal(exposed.alarm, 2);
  const next = { ...startRoom(room), player: 12 };
  assert.equal(takeTurn(room, next, move('north')).state.reason, 'collision');
});

test('treasure is collected once, the prime target opens the exit, and a finished turn is final', () => {
  const original = startRoom(room);
  const before = takeTurn(room, { ...original, player: 23 }, move('west'));
  assert.equal(before.state.status, 'playing');
  assert.ok(before.events.some(event => event.type === 'locked'));
  const step = takeTurn(room, original, move('east'));
  assert.deepEqual(step.events.map(event => event.type), ['loot', 'opened']);
  assert.deepEqual(takeTurn(room, step.state, wait).events, []);
  const win = takeTurn(room, step.state, move('east')).state;
  assert.equal(win.status, 'escaped');
  assert.deepEqual(verdict(room, win), { medals: 3, loot: 10, turns: 2 });
  assert.strictEqual(takeTurn(room, win, wait).state, win);
});

test('capture takes precedence over escape', () => {
  const watchedDoor = { ...room, patrol: [{ tile: 23, facing: 'east' }, { tile: 22, facing: 'south' }] };
  const state = { ...startRoom(watchedDoor), player: 21, carried: 1 };
  assert.equal(takeTurn(watchedDoor, state, move('east')).state.status, 'captured');
});

for (const entry of rooms) {
  test(entry.name + ' has a continuous patrol and feasible mastery', t => {
    assert.equal(entry.treasures.filter(item => item.target).length, 1);
    const floor = [entry.start, entry.exit, ...entry.patrol.map(step => step.tile), ...entry.treasures.map(item => item.tile)];
    assert.ok(floor.every(tile => tile >= 0 && tile < 25 && !entry.walls.includes(tile)));
    for (const [i, step] of entry.patrol.entries()) {
      assert.ok(DIRECTIONS.includes(step.facing));
      const next = guardAt(entry, i + 1);
      const adjacent = DIRECTIONS.some(direction => tileAt(step.tile, direction) === next.tile);
      assert.ok(adjacent || step.tile === next.tile);
    }
    const route = cleanRoute(entry);
    assert.ok(route, 'room needs a clean route that collects all treasures');
    t.diagnostic('Clean full-loot route: ' + route.length + ' turns. Par: ' + entry.par);
    assert.ok(route.length <= entry.par, 'three mastery marks must be achievable');
  });
}
