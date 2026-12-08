import type { GameState, Verdict } from '../core/engine';
import { rooms } from '../content/rooms';

const KEY = 'midnight:imperial-museum';
export type Settings = { sound: boolean; music: boolean; motion: boolean };
export type Save = {
  version: 1;
  roomId: string;
  state?: GameState;
  records: Record<string, Verdict>;
  settings: Settings;
};

export function unlockIndex(save: Save): number {
  const first = rooms.findIndex(room => !save.records[room.id]);
  return first === -1 ? rooms.length - 1 : first;
}

export function load(): Save {
  const empty: Save = { version: 1, roomId: rooms[0].id, records: {}, settings: { sound: false, music: true, motion: true } };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const value = JSON.parse(raw) as Save;
    if (value.version !== 1) return empty;
    for (const room of rooms) {
      const entry = value.records?.[room.id];
      if (entry && Number.isInteger(entry.turns) && entry.turns >= 0
        && Number.isInteger(entry.medals) && entry.medals >= 0 && entry.medals <= 3
        && Number.isInteger(entry.loot) && entry.loot >= 0) empty.records[room.id] = entry;
    }
    const roomIndex = rooms.findIndex(room => room.id === value.roomId);
    if (roomIndex >= 0 && roomIndex <= unlockIndex(empty)) {
      const room = rooms[roomIndex];
      empty.roomId = room.id;
      const state = value.state;
      if (state && Number.isInteger(state.player) && state.player >= 0 && state.player < 25
        && !room.walls.includes(state.player) && Number.isSafeInteger(state.turn) && state.turn >= 0
        && Number.isInteger(state.alarm) && state.alarm >= 0 && state.alarm <= 8 && state.alarm % 2 === 0
        && Number.isInteger(state.carried) && state.carried >= 0 && state.carried < 2 ** room.treasures.length
        && ['playing', 'escaped', 'captured'].includes(state.status)
        && [null, 'collision', 'alarm'].includes(state.reason)) empty.state = state;
    }
    for (const key of ['sound', 'music', 'motion'] as const) {
      if (typeof value.settings?.[key] === 'boolean') empty.settings[key] = value.settings[key];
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
