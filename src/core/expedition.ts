import { rooms } from '../content/rooms.ts';
import { cleanCircuit, helix } from '../content/helix.ts';
import {
  DIRECTIONS, SIZE, collected, startRoom, takeTurn, tileAt, turnPhase,
  type Action, type Direction, type GameState, type Kit, type Room,
} from './engine.ts';

export const FLOOR_COUNT = 3;
export const MAX_CHARGES = 1;
export const relics = [...rooms, ...helix].flatMap(room => room.treasures);
export const MAX_RELICS = new Set(relics.map(relic => relic.name)).size;

export const SITES = ['museum', 'helix', 'contract'] as const;
export type Site = typeof SITES[number];
export type Operative = 'ghost' | 'switch';
export type Expedition = { seed: number; site?: Site; operative?: Operative; floor: number; masks: number[]; state: GameState };
export type Profile = { bank: number; escapes: number; collection: Record<string, number>; helixClears?: number; contractClears?: number };

export function floorsFor(site?: Site): number {
  return site === 'contract' ? 1 : FLOOR_COUNT;
}

export function siteName(site?: Site): string {
  return site === 'contract' ? 'Clean Circuit' : site === 'helix' ? 'Helix Bank' : 'Imperial Museum';
}

const variants = [[0], [1, 2], [3, 4]] as const;
const actions: readonly Action[] = [...DIRECTIONS.map(direction => ({ type: 'move', direction }) as const), { type: 'wait' }, { type: 'relay' }];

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
    relay: base.relay === undefined ? undefined : tile(base.relay),
    security: base.security?.map(device => device.kind === 'camera'
      ? { ...device, tile: tile(device.tile), scan: device.scan.map(facing => facing ? direction(facing) : null) }
      : { ...device, tile: tile(device.tile), facing: direction(device.facing) }),
    treasures: base.treasures.map(treasure => ({ ...treasure, tile: tile(treasure.tile) })),
  };
}

function variant(base: Room, floor: number, pick: (limit: number) => number): Room {
  const room = transform(base, pick(4), Boolean(pick(2)));
  const phase = pick(room.patrol.length);
  const reserved = new Set([room.start, room.exit, ...room.walls, ...room.treasures.map(treasure => treasure.tile)]);
  if (room.relay !== undefined) reserved.add(room.relay);
  for (const device of room.security ?? []) reserved.add(device.tile);
  const free = Array.from({ length: SIZE ** 2 }, (_, tile) => tile).filter(tile => !reserved.has(tile));
  const bonusTile = free.splice(pick(free.length), 1)[0];
  const deviceEntries = new Set((room.security ?? []).flatMap(device =>
    (device.kind === 'camera' ? device.scan : [device.facing]).map(facing =>
      facing ? tileAt(device.tile, facing) : undefined,
    ),
  ));
  const wallTiles = free.filter(tile => !deviceEntries.has(tile) && !room.patrol.some(step => step.tile === tile));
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
      const key = [after.player, turnPhase(room, after.turn), after.carried, Number(Boolean(after.relayOff))].join(':');
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push(after);
    }
  }
  return false;
}

export function roomForFloor(seed: number, floor: number, site: Site = 'museum'): Room {
  if (site === 'contract') return cleanCircuit;
  const pick = random(seed ^ Math.imul(floor + 1, 0x9e3779b9));
  const templates = variants[floor];
  const base = site === 'helix' ? helix[floor] : rooms[templates[pick(templates.length)]];
  const blueprint = {
    ...base,
    id: site === 'helix' ? base.id : 'expedition-' + floor,
    sightRange: floor === 2 ? 3 : 2,
    treasures: base.treasures.map(treasure => ({
      ...treasure, value: site === 'helix' ? treasure.value : Math.round(treasure.value * [1, 1.3, 1.65][floor]),
    })),
  };
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = variant(blueprint, floor, pick);
    if (cleanEscapeExists(candidate)) return candidate;
  }
  return site === 'helix' || cleanEscapeExists(blueprint) ? blueprint : { ...blueprint, sightRange: 2 };
}

export function startExpedition(seed: number, site: Site = 'museum', operative: Operative = 'ghost'): Expedition {
  const charge = site === 'contract' ? 0 : MAX_CHARGES;
  const charges = { smoke: charge, decoy: operative === 'switch' ? 0 : charge, blink: charge, jam: operative === 'switch' ? charge : 0 };
  const state = startRoom(roomForFloor(seed, 0, site));
  state.kit = { charges, smoke: 0, jam: 0, delay: 0, turned: false };
  return { seed, site, operative, floor: 0, masks: [], state };
}

export function canDescend(run: Expedition): boolean {
  return run.state.status === 'escaped' && run.floor < floorsFor(run.site) - 1;
}

export function descend(run: Expedition): Expedition {
  if (!canDescend(run) || !run.state.kit) return run;
  const floor = run.floor + 1;
  const kit: Kit = { charges: { ...run.state.kit.charges }, smoke: 0, jam: 0, delay: 0, turned: false };
  return {
    ...run, floor, masks: [...run.masks, run.state.carried],
    state: { ...startRoom(roomForFloor(run.seed, floor, run.site)), alarm: run.state.alarm, kit },
  };
}

export function priorHaul(run: Expedition) {
  return run.masks.flatMap((carried, floor) => collected(roomForFloor(run.seed, floor, run.site), { carried }));
}

export function secureExpedition(profile: Profile, run: Expedition, room = roomForFloor(run.seed, run.floor, run.site)): Profile {
  if (run.state.status !== 'escaped') return profile;
  const collection = { ...profile.collection };
  let bank = profile.bank;
  for (const item of [...priorHaul(run), ...collected(room, run.state)]) {
    collection[item.name] = (collection[item.name] ?? 0) + 1;
    bank += item.value;
  }
  const updated = { ...profile, bank, escapes: profile.escapes + 1, collection };
  if (run.site === 'helix' && !canDescend(run)) updated.helixClears = (profile.helixClears ?? 0) + 1;
  if (run.site === 'contract') updated.contractClears = (profile.contractClears ?? 0) + 1;
  return updated;
}
