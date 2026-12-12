import { ALARM_LIMIT, GADGETS, SIZE, hasTarget, type GameState, type Room, type Verdict } from '../core/engine.ts';
import { rooms } from '../content/rooms.ts';
import { TRIALS, TRIAL_SITES, isTrial } from '../content/contracts.ts';
import { OPERATIVES, SITES, MAX_CHARGES, dailySeed, endlessSite, expeditionLoadout, expeditionRecordKey, floorsFor, isDaily, relics, roomForFloor, sealedKit, validDay, type Expedition, type Haul, type Profile } from '../core/expedition.ts';

const KEY = 'midnight:imperial-museum';
const SAVE_VERSION = 12;
const BACKUP_FORMAT = 'midnight:backup';
export type Settings = { sound: boolean; music: boolean; motion: boolean; musicVolume: number; effectsVolume: number };
export type Save = {
  version: typeof SAVE_VERSION;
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
  if (room.turnLimit !== undefined && (state.turn > room.turnLimit
    || (state.status === 'playing' && state.turn === room.turnLimit))) return false;
  if (state.status === 'playing' && (state.reason !== null || state.alarm === limit)) return false;
  if (state.status === 'captured' && !['collision', 'alarm'].includes(state.reason ?? '')
    && !(state.reason === 'time' && state.turn === room.turnLimit)) return false;
  if (state.status === 'escaped' && (state.reason !== null || state.alarm === limit || state.player !== room.exit || !hasTarget(room, state))) return false;
  if (!['playing', 'escaped', 'captured'].includes(state.status)) return false;
  if (state.relayOff !== undefined && (state.relayOff !== true || room.relay === undefined)) return false;
  if (state.coreStage !== undefined && (!room.core || !integer(state.coreStage, 1, Math.min(2, state.turn)))) return false;
  if (room.core && state.carried && state.coreStage !== 2) return false;
  if (state.mirrorsTurned !== undefined && (!room.mirrors?.length
    || !integer(state.mirrorsTurned, 0, 2 ** room.mirrors.length - 1))) return false;
  if (state.replicaTile !== undefined && (!expedition || state.kit?.charges.replica !== 0 || state.turn === 0
    || !room.treasures.some((item, index) => item.target && item.tile === state.replicaTile
      && (state.carried & (1 << index))))) return false;
  if (!expedition) return !state.kit;
  const kit = state.kit;
  return !!kit && GADGETS.every(gadget => integer(kit.charges?.[gadget] ?? (gadget === 'jam' || gadget === 'softstep' || gadget === 'replica' ? 0 : undefined), 0, MAX_CHARGES))
    && integer(kit.smoke, 0, 2) && integer(kit.jam ?? 0, 0, 2) && integer(kit.softstep ?? 0, 0, 2) && integer(kit.delay, 0, Math.min(state.turn, MAX_CHARGES))
    && typeof kit.turned === 'boolean' && (!kit.turned || kit.delay > 0);
}

function validEscrow(escrow: Haul | undefined, floors: number): boolean {
  if (!floors) return escrow === undefined;
  if (!escrow || !integer(escrow.value, 1) || !escrow.relics || Array.isArray(escrow.relics)) return false;
  let count = 0;
  for (const [name, copies] of Object.entries(escrow.relics)) {
    if (!relics.some(item => item.name === name) || !integer(copies, 1, floors)) return false;
    count += copies;
  }
  return count >= floors && count <= 3 * floors;
}

function validExpedition(run: Expedition | undefined): run is Expedition {
  if (!run || (run.site !== undefined && !SITES.includes(run.site))
    || (run.operative !== undefined && !OPERATIVES.includes(run.operative))
    || !integer(run.seed, 0, 0xffffffff) || !integer(run.floor, 0, floorsFor(run.site) - 1)
    || !Array.isArray(run.masks)) return false;

  if (isDaily(run.site) ? !validDay(run.day) || run.seed !== dailySeed(run.day, run.site) : run.day !== undefined) return false;
  if (endlessSite(run.site)) {
    if (run.masks.length || !validEscrow(run.escrow, run.floor)) return false;
  } else if (run.masks.length !== run.floor || run.escrow !== undefined || !run.masks.every((carried, floor) => {
    const room = roomForFloor(run.seed, floor, run.site);
    return integer(carried, 0, 2 ** room.treasures.length - 1) && hasTarget(room, { carried });
  })) return false;

  if (!validState(run.state, roomForFloor(run.seed, run.floor, run.site), true)) return false;
  if (run.operative !== 'forger' && (run.state.kit?.charges.replica || run.state.replicaTile !== undefined)) return false;
  if (expeditionRecordKey(run.site)) {
    if (!integer(run.tourTurns, run.floor, run.floor ? Number.MAX_SAFE_INTEGER - run.state.turn : 0)) return false;
  } else if (run.tourTurns !== undefined) return false;
  if (isTrial(run.site) || sealedKit(run.site)) {
    const loadout = expeditionLoadout(run.site, run.operative);
    return GADGETS.every(gadget => loadout.includes(gadget) || !run.state.kit?.charges[gadget]);
  }
  return true;
}

export function newSave(settings?: Settings): Save {
  return {
    version: SAVE_VERSION, roomId: rooms[0].id, records: {},
    settings: settings ? { ...settings } : { sound: false, music: true, motion: true, musicVolume: 60, effectsVolume: 80 },
    mode: 'campaign', profile: { bank: 0, escapes: 0, collection: {} },
  };
}

function decodeSave(value: Stored): Save {
  const empty = newSave();
  if (!integer(value?.version, 1, SAVE_VERSION)) return empty;
  try {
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
    for (const key of ['musicVolume', 'effectsVolume'] as const) {
      if (integer(value.settings?.[key], 0, 100)) empty.settings[key] = value.settings![key];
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
      const featured = value.profile?.featured;
      if (typeof featured === 'string' && Object.hasOwn(empty.profile.collection, featured)) empty.profile.featured = featured;
      for (const key of ['bestShift', 'bestNightShift', 'bestAtlasShift'] as const) {
        const best = value.profile?.[key];
        if (best && integer(best.floors, 1) && integer(best.loot, 1)) empty.profile[key] = best;
      }
      if (integer(value.profile?.bestLastCall, 1)) empty.profile.bestLastCall = value.profile.bestLastCall;
      for (const id of TRIAL_SITES) {
        const best = value.profile?.trialBests?.[id];
        const room = TRIALS[id].room;
        if (best && integer(best.turns, 1, room.turnLimit)
          && integer(best.alarm, 0, (room.alarmLimit ?? ALARM_LIMIT) - 1) && best.alarm % 2 === 0) {
          (empty.profile.trialBests ??= {})[id] = { turns: best.turns, alarm: best.alarm };
        }
      }
      for (const site of ['tour', 'atlas-tour'] as const) {
        const key = expeditionRecordKey(site)!;
        const tour = value.profile?.[key];
        if (tour && integer(tour.loot, 1) && integer(tour.alarm, 0, ALARM_LIMIT - 1) && tour.alarm % 2 === 0
          && integer(tour.turns, floorsFor(site))) {
          empty.profile[key] = { loot: tour.loot, alarm: tour.alarm, turns: tour.turns };
        }
      }
      for (const key of ['dailyBests', 'dailyCircuitBests', 'dailyAtlasBests'] as const) {
        for (const [day, turns] of Object.entries(value.profile?.[key] ?? {})) {
          if (!validDay(day) || !integer(turns, 1)) continue;
          (empty.profile[key] ??= {})[day] = turns;
        }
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

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return decodeSave(JSON.parse(raw) as Stored);
  } catch {
    // Start with an empty profile if the browser blocks storage or the saved JSON is unreadable.
  }
  return newSave();
}

function sameJson(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object'
    || Array.isArray(left) !== Array.isArray(right)) return false;
  const entries = Object.entries(left);
  return entries.length === Object.keys(right).length && entries.every(([key, value]) =>
    Object.hasOwn(right, key) && sameJson(value, (right as Record<string, unknown>)[key]));
}

export function exportBackup(save: Save): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, save }, null, 2);
}

export function importBackup(text: string): Save | undefined {
  try {
    const backup = JSON.parse(text) as { format?: unknown; version?: unknown; save?: Stored };
    if (backup?.format !== BACKUP_FORMAT || backup.version !== 1 || backup.save?.version !== SAVE_VERSION) return;
    const canonical = decodeSave(backup.save);
    // Startup can recover partial saves. Imports run only when the whole snapshot survives validation.
    if (sameJson(backup.save, canonical)) return canonical;
  } catch {
    // Malformed files never replace the current save.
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
