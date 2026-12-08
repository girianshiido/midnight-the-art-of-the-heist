export const SIZE = 5;
export const ALARM_LIMIT = 8;
export const DIRECTIONS = ['north', 'east', 'south', 'west'] as const;
export type Direction = typeof DIRECTIONS[number];
export const GADGETS = ['smoke', 'decoy', 'blink'] as const;
export type Gadget = typeof GADGETS[number];
export type Action =
  | { type: 'move' | 'blink'; direction: Direction }
  | { type: 'wait' | 'smoke' | 'decoy' };
export type Kit = {
  charges: Record<Gadget, number>;
  smoke: number;
  delay: number;
  turned: boolean;
};
export type TreasureKind = 'diamond' | 'scarab' | 'cameo' | 'idol' | 'ruby' | 'mask';
export type Treasure = { tile: number; name: string; kind: TreasureKind; value: number; target?: true };
export type PatrolStep = { tile: number; facing: Direction };
export type Room = {
  id: string;
  name: string;
  wing: string;
  briefing: string;
  par: number;
  sightRange?: number;
  start: number;
  exit: number;
  walls: readonly number[];
  patrol: readonly PatrolStep[];
  treasures: readonly Treasure[];
};
export type GameState = {
  player: number;
  turn: number;
  alarm: number;
  carried: number;
  kit?: Kit;
  status: 'playing' | 'escaped' | 'captured';
  reason: 'collision' | 'alarm' | null;
};
export type TurnEvent = { type: 'loot'; treasure: Treasure } | {
  type: 'locked' | 'opened' | 'seen' | 'escaped' | 'captured' | Gadget;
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

export function sight(room: Room, step: PatrolStep): number[] {
  const tiles: number[] = [];
  for (let distance = 1; distance <= (room.sightRange ?? 2); distance++) {
    const tile = tileAt(step.tile, step.facing, distance);
    if (tile === undefined || room.walls.includes(tile)) break;
    tiles.push(tile);
  }
  return tiles;
}

export function hasTarget(room: Room, state: GameState): boolean {
  return room.treasures.some((treasure, index) => treasure.target && !!(state.carried & (1 << index)));
}

export function collected(room: Room, state: Pick<GameState, 'carried'>): Treasure[] {
  return room.treasures.filter((_, index) => state.carried & (1 << index));
}

export function destination(room: Room, state: GameState, action: Action): number | undefined {
  if (state.status !== 'playing') return;
  if (action.type !== 'move' && action.type !== 'wait' && !state.kit?.charges[action.type]) return;
  if (!('direction' in action)) return state.player;
  const tile = tileAt(state.player, action.direction, action.type === 'blink' ? 2 : 1);
  if (tile !== undefined && !room.walls.includes(tile)) return tile;
}

export function takeTurn(room: Room, previous: GameState, action: Action): { state: GameState; events: TurnEvent[] } {
  const player = destination(room, previous, action);
  if (player === undefined) return { state: previous, events: [] };

  const state: GameState = { ...previous, player, turn: previous.turn + 1 };
  const events: TurnEvent[] = [];
  if (previous.kit) {
    const kit = previous.kit;
    const gadget = action.type !== 'move' && action.type !== 'wait' ? action.type : undefined;
    const charges = { ...kit.charges };
    if (gadget) {
      charges[gadget]--;
      events.push({ type: gadget });
    }
    state.kit = {
      charges,
      smoke: action.type === 'smoke' ? 2 : Math.max(0, kit.smoke - 1),
      delay: kit.delay + Number(action.type === 'decoy'),
      turned: action.type === 'decoy',
    };
  }
  const found = room.treasures.findIndex((treasure, index) => treasure.tile === player && !(state.carried & (1 << index)));
  if (found >= 0) {
    const treasure = room.treasures[found];
    state.carried |= 1 << found;
    events.push({ type: 'loot', treasure });
    if (treasure.target) events.push({ type: 'opened' });
  }

  const guard = currentGuard(room, state);
  if (player === guard.tile) {
    state.reason = 'collision';
  } else if (!state.kit?.smoke && sight(room, guard).includes(player)) {
    state.alarm = Math.min(ALARM_LIMIT, state.alarm + 2);
    events.push({ type: 'seen' });
    if (state.alarm === ALARM_LIMIT) state.reason = 'alarm';
  }

  if (state.reason) {
    state.status = 'captured';
    events.push({ type: 'captured' });
  } else if (player === room.exit && 'direction' in action) {
    state.status = hasTarget(room, state) ? 'escaped' : 'playing';
    events.push({ type: state.status === 'escaped' ? 'escaped' : 'locked' });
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
