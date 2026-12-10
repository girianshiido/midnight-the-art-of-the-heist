export const SIZE = 5;
export const ALARM_LIMIT = 8;
export const DIRECTIONS = ['north', 'east', 'south', 'west'] as const;
export type Direction = typeof DIRECTIONS[number];
export const GADGETS = ['smoke', 'decoy', 'blink', 'jam', 'softstep', 'replica'] as const;
export type Gadget = typeof GADGETS[number];
export type Action =
  | { type: 'move' | 'blink'; direction: Direction }
  | { type: 'mirror'; index: number }
  | { type: 'wait' | 'smoke' | 'decoy' | 'jam' | 'softstep' | 'replica' | 'relay' | 'passage' };
export type Kit = {
  charges: Record<'smoke' | 'decoy' | 'blink', number> & Partial<Record<'jam' | 'softstep' | 'replica', number>>;
  smoke: number;
  jam?: number;
  softstep?: number;
  delay: number;
  turned: boolean;
};
export type TreasureKind = 'diamond' | 'scarab' | 'cameo' | 'idol' | 'ruby' | 'mask' | 'sphere';
export type Treasure = { tile: number; name: string; kind: TreasureKind; value: number; target?: true };
export type PatrolStep = { tile: number; facing: Direction };
export type Mirror = { tile: number; slash: boolean };
export type Shutter = { between: readonly [number, number]; open: readonly boolean[] };
export type PressurePlate = { tile: number; armed: readonly boolean[] };
export type Gangway = { between: readonly [number, number]; opensOnTheft: boolean };
export type SecurityDevice =
  | { kind: 'camera'; tile: number; range: number; scan: readonly (Direction | null)[]; track?: readonly number[] }
  | { kind: 'laser'; tile: number; range: number; facing: Direction; pulse: readonly boolean[] };
export type Room = {
  id: string;
  name: string;
  wing: string;
  briefing: string;
  par: number;
  sightRange?: number;
  alarmLimit?: number;
  turnLimit?: number;
  security?: readonly SecurityDevice[];
  relay?: number;
  core?: { terminals: readonly [number, number]; lockdown: readonly SecurityDevice[] };
  allLoot?: true;
  manor?: true;
  casino?: true;
  meridian?: true;
  mirrors?: readonly Mirror[];
  shutters?: readonly Shutter[];
  pressurePlates?: readonly PressurePlate[];
  gangways?: readonly Gangway[];
  shadows?: readonly number[];
  creaks?: readonly number[];
  passage?: readonly [number, number];
  start: number;
  exit: number;
  walls: readonly number[];
  patrol: readonly PatrolStep[];
  extraPatrols?: readonly (readonly PatrolStep[])[];
  treasures: readonly Treasure[];
};
export type GameState = {
  player: number;
  turn: number;
  alarm: number;
  carried: number;
  kit?: Kit;
  relayOff?: true;
  coreStage?: number;
  mirrorsTurned?: number;
  replicaTile?: number;
  status: 'playing' | 'escaped' | 'captured';
  reason: 'collision' | 'alarm' | 'time' | null;
};
export type TurnEvent = { type: 'loot'; treasure: Treasure } | {
  type: 'locked' | 'opened' | 'seen' | 'camera' | 'laser' | 'creak' | 'pressure' | 'gangway' | 'escaped' | 'captured' | 'relay' | 'passage' | 'mirror' | Gadget;
};
export type Verdict = { turns: number; medals: number; loot: number };

const VECTORS: Record<Direction, readonly [number, number]> = {
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
};

export function tileAt(tile: number, direction: Direction, distance = 1): number | undefined {
  const [dx, dy] = VECTORS[direction];
  const x = tile % SIZE + dx * distance;
  const y = Math.floor(tile / SIZE) + dy * distance;
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) return y * SIZE + x;
}

export function tileName(tile: number): string {
  return 'ABCDE'[tile % SIZE] + (Math.floor(tile / SIZE) + 1);
}

export function startRoom(room: Room): GameState {
  return { player: room.start, turn: 0, alarm: 0, carried: 0, status: 'playing', reason: null };
}

export function guardAt(room: Room, turn: number): PatrolStep {
  return room.patrol[turn % room.patrol.length];
}

export function currentGuard(room: Room, state: GameState): PatrolStep {
  const step = guardAt(room, state.turn - (state.kit?.delay ?? 0));
  return state.kit?.turned ? reverse(step) : step;
}

function reverse(step: PatrolStep): PatrolStep {
  const opposite = DIRECTIONS[(DIRECTIONS.indexOf(step.facing) + 2) % DIRECTIONS.length];
  return { ...step, facing: opposite };
}

export function nextGuard(room: Room, state: GameState, action?: Action['type']): PatrolStep {
  const phase = state.turn - (state.kit?.delay ?? 0);
  return action === 'decoy' ? reverse(guardAt(room, phase)) : guardAt(room, phase + 1);
}

export function guardsAt(room: Room, state: GameState, offset: 0 | 1 = 0): PatrolStep[] {
  return [offset ? nextGuard(room, state) : currentGuard(room, state),
    ...(room.extraPatrols ?? []).map(patrol => patrol[(state.turn + offset) % patrol.length])];
}

export function shutterOpen(shutter: Shutter, turn: number): boolean {
  return shutter.open[turn % shutter.open.length];
}

export function plateArmed(plate: PressurePlate, turn: number): boolean {
  return plate.armed[turn % plate.armed.length];
}

function shutterBlocks(room: Room, from: number, to: number, turn: number): boolean {
  return room.shutters?.some(shutter => {
    const [a, b] = shutter.between;
    return ((a === from && b === to) || (a === to && b === from)) && !shutterOpen(shutter, turn);
  }) ?? false;
}

export function mirrorSlash(mirror: Mirror, index: number, turned = 0): boolean {
  return mirror.slash !== Boolean(turned & (1 << index));
}

function ray(room: Room, step: PatrolStep, range: number, turn: number, turned: number): number[] {
  const tiles: number[] = [];
  let previous = step.tile;
  let facing = step.facing;
  for (let distance = 1; distance <= range; distance++) {
    const tile = tileAt(previous, facing);
    if (tile === undefined || room.walls.includes(tile) || shutterBlocks(room, previous, tile, turn)) break;
    if (!tiles.includes(tile)) tiles.push(tile);
    previous = tile;
    const index = room.mirrors?.findIndex(mirror => mirror.tile === tile) ?? -1;
    const mirror = room.mirrors?.[index];
    if (mirror) {
      const slash = mirrorSlash(mirror, index, turned);
      facing = DIRECTIONS[DIRECTIONS.indexOf(facing) ^ (slash ? 1 : 3)];
    }
  }
  return tiles;
}

export function sight(room: Room, step: PatrolStep, turn = 0, mirrorsTurned = 0): number[] {
  return ray(room, step, room.sightRange ?? 2, turn, mirrorsTurned).filter(tile => !room.shadows?.includes(tile));
}

export function securityFacing(device: SecurityDevice, turn: number): Direction | null {
  return device.kind === 'camera'
    ? device.scan[turn % device.scan.length]
    : device.pulse[turn % device.pulse.length] ? device.facing : null;
}

export function securityOrigin(device: SecurityDevice, turn: number): number {
  const track = device.kind === 'camera' ? device.track : undefined;
  return track?.length ? track[turn % track.length] : device.tile;
}

export function securityDevices(room: Room, stage = 0): readonly SecurityDevice[] {
  if (room.core && stage === 1) return room.core.lockdown;
  if (room.core && stage === 2) return [];
  return room.security ?? [];
}

export function electronicSight(room: Room, turn: number, disabled: boolean, mirrorsTurned = 0, stage = 0) {
  const beams = { camera: [] as number[], laser: [] as number[] };
  if (!disabled) {
    for (const device of securityDevices(room, stage)) {
      const facing = securityFacing(device, turn);
      if (facing) beams[device.kind].push(...ray(room, { tile: securityOrigin(device, turn), facing }, device.range, turn, mirrorsTurned));
    }
  }
  return beams;
}

export function turnPhase(room: Room, turn: number, stage = 0): string {
  return [turn % room.patrol.length, ...securityDevices(room, stage).flatMap(device =>
    device.kind === 'camera' ? [turn % device.scan.length, ...(device.track?.length ? [turn % device.track.length] : [])]
      : [turn % device.pulse.length],
  ), ...(room.extraPatrols ?? []).map(patrol => turn % patrol.length), ...(room.shutters ?? []).map(shutter => turn % shutter.open.length),
  ...(room.pressurePlates ?? []).map(plate => turn % plate.armed.length)].join(':');
}

export function hasTarget(room: Room, state: Pick<GameState, 'carried' | 'coreStage'>): boolean {
  if (room.core && state.coreStage !== 2) return false;
  if (room.allLoot) return state.carried === 2 ** room.treasures.length - 1;
  return primeTaken(room, state);
}

export function primeTaken(room: Room, state: Pick<GameState, 'carried'>): boolean {
  return room.treasures.some((treasure, index) => treasure.target && !!(state.carried & (1 << index)));
}

export function gangwayOpen(gangway: Gangway, stolen: boolean): boolean {
  return gangway.opensOnTheft === stolen;
}

function crossingBlocked(room: Room, state: GameState, from: number, to: number): boolean {
  return shutterBlocks(room, from, to, state.turn + 1) || (room.gangways?.some(gangway => {
    const [a, b] = gangway.between;
    return ((a === from && b === to) || (a === to && b === from)) && !gangwayOpen(gangway, primeTaken(room, state));
  }) ?? false);
}

export function collected(room: Room, state: Pick<GameState, 'carried'>): Treasure[] {
  return room.treasures.filter((_, index) => state.carried & (1 << index));
}

export function relayTile(room: Room, state: Pick<GameState, 'relayOff' | 'coreStage'>): number | undefined {
  if (room.core) return room.core.terminals[state.coreStage ?? 0];
  if (!state.relayOff) return room.relay;
}

export function replicaTarget(room: Room, state: GameState): Treasure | undefined {
  if (!state.kit?.charges.replica || (room.core && state.coreStage !== 2)) return;
  return room.treasures.find((treasure, index) => treasure.target && !(state.carried & (1 << index))
    && DIRECTIONS.some(direction => tileAt(state.player, direction) === treasure.tile)
    && !crossingBlocked(room, state, state.player, treasure.tile));
}

export function destination(room: Room, state: GameState, action: Action): number | undefined {
  if (state.status !== 'playing') return;
  if (action.type === 'mirror') {
    const mirror = room.mirrors?.[action.index];
    if (mirror && (mirror.tile === state.player || DIRECTIONS.some(direction => tileAt(state.player, direction) === mirror.tile))) {
      return state.player;
    }
    return;
  }
  if (action.type === 'relay') return relayTile(room, state) === state.player ? state.player : undefined;
  if (action.type === 'passage') {
    const pair = room.passage;
    if (pair?.includes(state.player)) return state.player === pair[0] ? pair[1] : pair[0];
    return;
  }
  if (action.type !== 'move' && action.type !== 'wait' && !state.kit?.charges[action.type]) return;
  if (action.type === 'jam' && (!securityDevices(room, state.coreStage).length || state.relayOff)) return;
  if (action.type === 'softstep' && !room.creaks?.length && !room.pressurePlates?.length) return;
  if (action.type === 'replica' && !replicaTarget(room, state)) return;
  if (!('direction' in action)) return state.player;
  const tile = tileAt(state.player, action.direction, action.type === 'blink' ? 2 : 1);
  if (tile === undefined || room.walls.includes(tile)) return;
  const step = tileAt(state.player, action.direction)!;
  if (crossingBlocked(room, state, state.player, step)
    || (action.type === 'blink' && crossingBlocked(room, state, step, tile))) return;
  return tile;
}

export function takeTurn(room: Room, previous: GameState, action: Action): { state: GameState; events: TurnEvent[] } {
  const player = destination(room, previous, action);
  if (player === undefined) return { state: previous, events: [] };

  const state: GameState = { ...previous, player, turn: previous.turn + 1 };
  const events: TurnEvent[] = [];
  if (action.type === 'relay') {
    if (room.core) state.coreStage = (state.coreStage ?? 0) + 1;
    else state.relayOff = true;
    events.push({ type: 'relay' });
  }
  if (action.type === 'passage') events.push({ type: 'passage' });
  if (action.type === 'mirror') {
    state.mirrorsTurned = (previous.mirrorsTurned ?? 0) ^ (1 << action.index);
    events.push({ type: 'mirror' });
  }
  if (previous.kit) {
    const kit = previous.kit;
    const gadget = action.type !== 'move' && action.type !== 'wait' && action.type !== 'relay' && action.type !== 'passage' && action.type !== 'mirror'
      ? action.type : undefined;
    const charges = { ...kit.charges };
    if (gadget) {
      charges[gadget] = (charges[gadget] ?? 0) - 1;
      events.push({ type: gadget });
    }
    state.kit = {
      charges,
      smoke: action.type === 'smoke' ? 2 : Math.max(0, kit.smoke - 1),
      jam: action.type === 'jam' ? 2 : Math.max(0, (kit.jam ?? 0) - 1),
      softstep: action.type === 'softstep' ? 2 : Math.max(0, (kit.softstep ?? 0) - Number(player !== previous.player)),
      delay: kit.delay + Number(action.type === 'decoy'),
      turned: action.type === 'decoy',
    };
  }
  const swap = action.type === 'replica' ? replicaTarget(room, previous) : undefined;
  const found = room.treasures.findIndex((treasure, index) => treasure.tile === (swap?.tile ?? player) && !(state.carried & (1 << index)));
  if (found >= 0 && (!room.core || state.coreStage === 2)) {
    const treasure = room.treasures[found];
    state.carried |= 1 << found;
    if (swap) state.replicaTile = swap.tile;
    events.push({ type: 'loot', treasure });
    if (treasure.target && room.gangways?.length && !primeTaken(room, previous)) events.push({ type: 'gangway' });
    if (!hasTarget(room, previous) && hasTarget(room, state)) events.push({ type: 'opened' });
  }

  const guards = guardsAt(room, state);
  if (guards.some(guard => player === guard.tile)) {
    state.reason = 'collision';
  } else {
    const beams = electronicSight(room, state.turn, Boolean(state.relayOff || state.kit?.jam), state.mirrorsTurned, state.coreStage);
    const laser = beams.laser.includes(player);
    const camera = !state.kit?.smoke && beams.camera.includes(player);
    const watched = !state.kit?.smoke && guards.some(guard => sight(room, guard, state.turn, state.mirrorsTurned).includes(player));
    const audibleEntry = player !== previous.player && !previous.kit?.softstep;
    const creak = audibleEntry && room.creaks?.includes(player);
    const pressure = audibleEntry && room.pressurePlates?.some(plate => plate.tile === player && plateArmed(plate, state.turn));
    if (laser || camera || watched || creak || pressure) {
      const limit = room.alarmLimit ?? ALARM_LIMIT;
      state.alarm = Math.min(limit, state.alarm + 2);
      events.push({ type: laser ? 'laser' : camera ? 'camera' : pressure ? 'pressure' : creak ? 'creak' : 'seen' });
      if (state.alarm === limit) state.reason = 'alarm';
    }
  }

  if (state.reason) {
    state.status = 'captured';
    events.push({ type: 'captured' });
  } else if (player === room.exit && ('direction' in action || action.type === 'passage')) {
    state.status = hasTarget(room, state) ? 'escaped' : 'playing';
    events.push({ type: state.status === 'escaped' ? 'escaped' : 'locked' });
  }
  if (state.status === 'playing' && room.turnLimit !== undefined && state.turn >= room.turnLimit) {
    state.reason = 'time';
    state.status = 'captured';
    events.push({ type: 'captured' });
  }

  return { state, events };
}

export function verdict(room: Room, state: GameState): Verdict {
  const bag = collected(room, state);
  return {
    turns: state.turn,
    loot: bag.reduce((total, treasure) => total + treasure.value, 0),
    medals: Number(state.alarm === 0) + Number(bag.length === room.treasures.length) + Number(state.turn <= room.par),
  };
}
