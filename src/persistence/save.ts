import { ALARM_LIMIT, GADGETS, SIZE, hasTarget, type GameState, type Room, type Verdict } from '../core/engine';
import { rooms } from '../content/rooms';
import { SITES, MAX_CHARGES, floorsFor, relics, roomForFloor, type Expedition, type Profile } from '../core/expedition';

const KEY = 'midnight:imperial-museum';
export type Settings = { sound: boolean; music: boolean; motion: boolean };
export type Save = {
  version: 3;
  roomId: string;
  state?: GameState;
  records: Record<string, Verdict>;
  settings: Settings;
  profile: Profile;
  expedition?: Expedition;
  mode: 'campaign' | 'expedition';
};

type Stored = Omit<Partial<Save>, 'version'> & { version?: number };

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function unlockIndex(save: Save): number {
  const first = rooms.findIndex(room => !save.records[room.id]);
  return first === -1 ? rooms.length - 1 : first;
}

function validState(state: GameState | undefined, room: Room, expedition = false): state is GameState {
  const limit = room.alarmLimit ?? ALARM_LIMIT;
  if (!state || !integer(state.player, 0, SIZE * SIZE - 1) || room.walls.includes(state.player)
    || !integer(state.turn) || !integer(state.alarm, 0, limit) || state.alarm % 2 !== 0
    || !integer(state.carried, 0, 2 ** room.treasures.length - 1)) return false;
  if (state.status === 'playing' && (state.reason !== null || state.alarm === limit)) return false;
  if (state.status === 'captured' && !['collision', 'alarm'].includes(state.reason ?? '')) return false;
  if (state.status === 'escaped' && (state.reason !== null || state.alarm === limit || state.player !== room.exit || !hasTarget(room, state))) return false;
  if (!['playing', 'escaped', 'captured'].includes(state.status)) return false;
  if (state.relayOff !== undefined && (state.relayOff !== true || room.relay === undefined)) return false;
  if (!expedition) return !state.kit;
  const kit = state.kit;
  return !!kit && GADGETS.every(gadget => integer(kit.charges?.[gadget] ?? (gadget === 'jam' ? 0 : undefined), 0, MAX_CHARGES))
    && integer(kit.smoke, 0, 2) && integer(kit.jam ?? 0, 0, 2) && integer(kit.delay, 0, Math.min(state.turn, MAX_CHARGES))
    && typeof kit.turned === 'boolean' && (!kit.turned || kit.delay > 0);
}

function validExpedition(run: Expedition | undefined): run is Expedition {
  if (!run || (run.site !== undefined && !SITES.includes(run.site))
    || (run.operative !== undefined && run.operative !== 'ghost' && run.operative !== 'switch')
    || !integer(run.seed, 0, 0xffffffff) || !integer(run.floor, 0, floorsFor(run.site) - 1)
    || !Array.isArray(run.masks) || run.masks.length !== run.floor) return false;
  return run.masks.every((carried, floor) => {
    const room = roomForFloor(run.seed, floor, run.site);
    return integer(carried, 0, 2 ** room.treasures.length - 1)
      && room.treasures.some((item, index) => item.target && (carried & (1 << index)));
  }) && validState(run.state, roomForFloor(run.seed, run.floor, run.site), true);
}

export function load(): Save {
  const empty: Save = {
    version: 3, roomId: rooms[0].id, records: {}, settings: { sound: false, music: true, motion: true },
    mode: 'campaign', profile: { bank: 0, escapes: 0, collection: {} },
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const value = JSON.parse(raw) as Stored;
    if (value.version !== 1 && value.version !== 2 && value.version !== 3) return empty;
    for (const room of rooms) {
      const entry = value.records?.[room.id];
      if (entry && integer(entry.turns) && integer(entry.medals, 0, 3) && integer(entry.loot)) empty.records[room.id] = entry;
    }
    const roomIndex = rooms.findIndex(room => room.id === value.roomId);
    if (roomIndex >= 0 && roomIndex <= unlockIndex(empty)) {
      const room = rooms[roomIndex];
      empty.roomId = room.id;
      if (validState(value.state, room)) empty.state = value.state;
    }
    for (const key of ['sound', 'music', 'motion'] as const) {
      if (typeof value.settings?.[key] === 'boolean') empty.settings[key] = value.settings[key];
    }
    if (value.version >= 2) {
      if (integer(value.profile?.bank)) empty.profile.bank = value.profile.bank;
      if (integer(value.profile?.escapes)) empty.profile.escapes = value.profile.escapes;
      if (integer(value.profile?.helixClears)) empty.profile.helixClears = value.profile.helixClears;
      if (integer(value.profile?.contractClears)) empty.profile.contractClears = value.profile.contractClears;
      for (const { name } of relics) {
        const copies = value.profile?.collection?.[name];
        if (integer(copies, 1)) empty.profile.collection[name] = copies;
      }
      if (validExpedition(value.expedition)) {
        empty.expedition = value.expedition;
        if (value.mode === 'expedition') empty.mode = value.mode;
      }
    }
    return empty;
  } catch {
    return empty;
  }
}

export function persist(save: Save): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
