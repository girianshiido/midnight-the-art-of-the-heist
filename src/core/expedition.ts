import { rooms } from '../content/rooms.ts';
import {
  DIRECTIONS, SIZE, collected, startRoom, takeTurn,
  type Action, type Direction, type GameState, type Kit, type Room,
} from './engine.ts';

export const FLOOR_COUNT = 3;
export const MAX_CHARGES = 1;
export const relics = rooms.flatMap(room => room.treasures);
export const MAX_RELICS = new Set(relics.map(relic => relic.name)).size;

export type Expedition = { seed: number; floor: number; masks: number[]; state: GameState };
export type Profile = { bank: number; escapes: number; collection: Record<string, number> };

const variants = [[0], [1, 2], [3, 4]] as const;
const actions: readonly Action[] = [...DIRECTIONS.map(direction => ({ type: 'move', direction }) as const), { type: 'wait' }];

function random(seed: number) {
  let bits = seed >>> 0;
  return (limit: number) => {
    bits = (Math.imul(bits, 1664525) + 1013904223) >>> 0;
    return Math.floor(bits / 4294967296 * limit);
  };
}

function transform(base: Room, turns: number, mirror: boolean): Room {
  const tile = (index: number) => {
    let x = index % SIZE;
    let y = Math.floor(index / SIZE);
    if (mirror) x = SIZE - 1 - x;
    for (let turn = 0; turn < turns; turn++) [x, y] = [SIZE - 1 - y, x];
    return y * SIZE + x;
  };
  const direction = (facing: Direction) => {
    const index = DIRECTIONS.indexOf(facing);
    return DIRECTIONS[((mirror ? 4 - index : index) + turns) % 4];
  };
  return {
    ...base,
    start: tile(base.start), exit: tile(base.exit),
    walls: base.walls.map(tile),
    patrol: base.patrol.map(step => ({ tile: tile(step.tile), facing: direction(step.facing) })),
    treasures: base.treasures.map(treasure => ({ ...treasure, tile: tile(treasure.tile) })),
  };
}

function variant(base: Room, floor: number, pick: (limit: number) => number): Room {
  const room = transform(base, pick(4), Boolean(pick(2)));
  const phase = pick(room.patrol.length);
  const reserved = new Set([room.start, room.exit, ...room.walls, ...room.treasures.map(treasure => treasure.tile)]);
  const free = Array.from({ length: SIZE ** 2 }, (_, tile) => tile).filter(tile => !reserved.has(tile));
  const bonusTile = free.splice(pick(free.length), 1)[0];
  const wallTiles = free.filter(tile => !room.patrol.some(step => step.tile === tile));
  const pillar = floor > 0 && pick(2) ? wallTiles[pick(wallTiles.length)] : undefined;
  return {
    ...room,
    walls: pillar === undefined ? room.walls : [...room.walls, pillar],
    patrol: [...room.patrol.slice(phase), ...room.patrol.slice(0, phase)],
    treasures: room.treasures.map((treasure, i) => i === 1 && bonusTile !== undefined ? { ...treasure, tile: bonusTile } : treasure),
  };
}

export function cleanEscapeExists(room: Room): boolean {
  const queue = [startRoom(room)];
  const visited = new Set<string>();
  const full = 2 ** room.treasures.length - 1;
  for (let i = 0; i < queue.length && i < 5000; i++) {
    const prior = queue[i];
    for (const action of actions) {
      const after = takeTurn(room, prior, action).state;
      if (after === prior || after.alarm || after.status === 'captured') continue;
      if (after.status === 'escaped') {
        if (after.carried === full) return true;
        continue;
      }
      const key = [after.player, after.turn % room.patrol.length, after.carried].join(':');
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push(after);
    }
  }
  return false;
}

export function roomForFloor(seed: number, floor: number): Room {
  const pick = random(seed ^ Math.imul(floor + 1, 0x9e3779b9));
  const templates = variants[floor];
  const base = rooms[templates[pick(templates.length)]];
  const blueprint = {
    ...base,
    id: 'expedition-' + floor,
    sightRange: floor === 2 ? 3 : 2,
    treasures: base.treasures.map(treasure => ({
      ...treasure, value: Math.round(treasure.value * [1, 1.3, 1.65][floor]),
    })),
  };
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = variant(blueprint, floor, pick);
    if (cleanEscapeExists(candidate)) return candidate;
  }
  return cleanEscapeExists(blueprint) ? blueprint : { ...blueprint, sightRange: 2 };
}

export function startExpedition(seed: number): Expedition {
  const charges = { smoke: MAX_CHARGES, decoy: MAX_CHARGES, blink: MAX_CHARGES };
  const run = { seed, floor: 0, masks: [], state: startRoom(roomForFloor(seed, 0)) };
  run.state.kit = { charges, smoke: 0, delay: 0, turned: false };
  return run;
}

export function canDescend(run: Expedition): boolean {
  return run.state.status === 'escaped' && run.floor < FLOOR_COUNT - 1;
}

export function descend(run: Expedition): Expedition {
  if (!canDescend(run) || !run.state.kit) return run;
  const floor = run.floor + 1;
  const kit: Kit = { charges: { ...run.state.kit.charges }, smoke: 0, delay: 0, turned: false };
  return {
    seed: run.seed, floor, masks: [...run.masks, run.state.carried],
    state: { ...startRoom(roomForFloor(run.seed, floor)), alarm: run.state.alarm, kit },
  };
}

export function priorHaul(run: Expedition) {
  return run.masks.flatMap((carried, floor) => collected(roomForFloor(run.seed, floor), { carried }));
}

export function secureExpedition(profile: Profile, run: Expedition, room = roomForFloor(run.seed, run.floor)): Profile {
  if (run.state.status !== 'escaped') return profile;
  const collection = { ...profile.collection };
  let bank = profile.bank;
  for (const item of [...priorHaul(run), ...collected(room, run.state)]) {
    collection[item.name] = (collection[item.name] ?? 0) + 1;
    bank += item.value;
  }
  return { bank, escapes: profile.escapes + 1, collection };
}
