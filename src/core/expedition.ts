import { rooms } from '../content/rooms.ts';
import { cleanCircuit, helix } from '../content/helix.ts';
import { manor } from '../content/manor.ts';
import { casino, lastCall } from '../content/casino.ts';
import { palace } from '../content/palace.ts';
import { meridian } from '../content/meridian.ts';
import { observatory } from '../content/observatory.ts';
import { nocturne } from '../content/nocturne.ts';
import { TRIALS, TRIAL_SITES, isTrial, type TrialSite } from '../content/contracts.ts';
import {
  DIRECTIONS, GADGETS, SIZE, collected, electronicSight, securityOrigin, startRoom, takeTurn, tileAt, turnPhase,
  type Action, type Direction, type Gadget, type GameState, type Kit, type Room,
} from './engine.ts';

export const FLOOR_COUNT = 3;
export const MAX_CHARGES = 1;
export const relics = [...rooms, ...helix, ...manor, ...casino, ...palace, ...meridian, ...observatory, ...nocturne, TRIALS['argus-core'].room,
  TRIALS['perfect-copy'].room].flatMap(room => room.treasures);
export const MAX_RELICS = new Set(relics.map(relic => relic.name)).size;

export const CURRENT_DAILY = 'daily-atlas';
export const CURRENT_SHIFT = 'night-shift-atlas';
const DAILY_SITES = ['daily', 'daily-circuit', CURRENT_DAILY] as const;
export type DailySite = typeof DAILY_SITES[number];

export const SITES = ['museum', 'helix', 'contract', ...DAILY_SITES, 'endless', 'manor', 'tour', 'atlas-tour', 'casino', 'last-call', 'palace', 'meridian', 'observatory', 'nocturne', 'night-shift', CURRENT_SHIFT, ...TRIAL_SITES] as const;
export type Site = typeof SITES[number];
export const OPERATIVES = ['ghost', 'switch', 'moth', 'forger'] as const;
export type Operative = typeof OPERATIVES[number];
export const operativeNames: Record<Operative, string> = {
  ghost: 'The Ghost', switch: 'The Switch', moth: 'The Moth', forger: 'The Forger',
};
export type Haul = { value: number; relics: Record<string, number> };
export type ShiftService = 'alarm' | Gadget;
export type ShiftRecord = { floors: number; loot: number };
export type TrialRecord = { turns: number; alarm: number };
export type TourRecord = { loot: number; alarm: number; turns: number };
export type Expedition = {
  seed: number; site?: Site; operative?: Operative; day?: string;
  floor: number; tourTurns?: number; masks: number[]; escrow?: Haul; state: GameState;
};
export type Profile = {
  bank: number; escapes: number; collection: Record<string, number>;
  helixClears?: number; contractClears?: number;
  bestLastCall?: number;
  trialBests?: Partial<Record<TrialSite, TrialRecord>>;
  dailyBests?: Record<string, number>; dailyCircuitBests?: Record<string, number>; dailyAtlasBests?: Record<string, number>;
  bestShift?: ShiftRecord; bestNightShift?: ShiftRecord; bestAtlasShift?: ShiftRecord;
  bestTour?: TourRecord; bestAtlasTour?: TourRecord; featured?: string;
};

const ORIGINAL_SHIFT_ROUTE = ['museum', 'helix', 'manor', 'casino', 'palace'] as const;
export const SHIFT_ROUTE = [...ORIGINAL_SHIFT_ROUTE, 'meridian', 'observatory', 'nocturne'] as const;
export const SHIFT_RESUPPLY_INTERVAL = 4;

export function shiftRoute(site?: Site) {
  if (site === CURRENT_SHIFT) return SHIFT_ROUTE;
  if (site === 'night-shift') return ORIGINAL_SHIFT_ROUTE;
}

export function endlessSite(site?: Site): boolean {
  return site === 'endless' || site === 'night-shift' || site === CURRENT_SHIFT;
}

export function operativeLoadout(operative: Operative = 'ghost'): readonly Gadget[] {
  const specialties: Record<Operative, Gadget> = { ghost: 'decoy', switch: 'jam', moth: 'softstep', forger: 'replica' };
  const specialty = specialties[operative];
  return GADGETS.filter(gadget => gadget === 'smoke' || gadget === 'blink' || gadget === specialty);
}

export const TOUR_KEYS = [
  { site: 'museum', relic: rooms[0].treasures[0] },
  { site: 'helix', relic: helix[2].treasures[0] },
  { site: 'manor', relic: manor[2].treasures[0] },
] as const;

export const ATLAS = ([
  { site: 'museum', room: rooms[0], tier: 0 },
  { site: 'helix', room: helix[2], tier: 2 },
  { site: 'manor', room: manor[2], tier: 2 },
  { site: 'casino', room: casino[2], tier: 2 },
  { site: 'palace', room: palace[2], tier: 2 },
  { site: 'meridian', room: meridian[2], tier: 2 },
  { site: 'observatory', room: observatory[2], tier: 2 },
  { site: 'nocturne', room: nocturne[2], tier: 2 },
] as const).map(({ site, room, tier }) => ({ site, room, tier, relic: room.treasures.find(item => item.target)! }));

export function atlasCount(profile: Profile): number {
  return ATLAS.filter(({ relic }) => (profile.collection[relic.name] ?? 0) > 0).length;
}

export function atlasUnlocked(profile: Profile): boolean {
  return atlasCount(profile) === ATLAS.length;
}

export function expeditionRecordKey(site?: Site): 'bestTour' | 'bestAtlasTour' | undefined {
  if (site === 'tour') return 'bestTour';
  if (site === 'atlas-tour') return 'bestAtlasTour';
}

export const TOUR_ROUTE: readonly {
  site: 'museum' | 'helix' | 'manor'; tier: number; label: string; rule?: 'sealed-relay' | 'all-loot';
}[] = [
  { site: 'museum', tier: 0, label: 'Sapphire Gallery' },
  { site: 'helix', tier: 0, label: 'Glass Atrium' },
  { site: 'manor', tier: 1, label: 'Music Room' },
  { site: 'museum', tier: 2, label: 'Crown Chamber' },
  { site: 'helix', tier: 2, label: 'ARGUS Vault', rule: 'sealed-relay' },
  { site: 'manor', tier: 2, label: 'Portrait Library', rule: 'all-loot' },
];

export function lastCallUnlocked(profile: Profile): boolean {
  return (profile.collection[casino[2].treasures[0].name] ?? 0) > 0;
}

export function forgerUnlocked(profile: Profile): boolean {
  return Boolean(profile.trialBests?.['perfect-copy']);
}

export function tourUnlocked(profile: Profile): boolean {
  return TOUR_KEYS.every(({ relic }) => (profile.collection[relic.name] ?? 0) > 0);
}

export function dayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function validDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(day + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && dayKey(parsed) === day;
}

export function isDaily(site?: Site): site is DailySite {
  return DAILY_SITES.some(daily => daily === site);
}

export function dailySeed(day: string, site: DailySite = 'daily'): number {
  const utcDay = Date.parse(day + 'T00:00:00Z') / 86_400_000;
  // The ordinal is nonnegative for the four-digit years accepted by validDay.
  return site === 'daily' ? Math.imul(utcDay, 0x9e3779b9) >>> 0 : utcDay + 719528;
}

export function dailyVenue(seed: number, site: Exclude<DailySite, 'daily'> = CURRENT_DAILY) {
  const route = site === CURRENT_DAILY ? SHIFT_ROUTE : ORIGINAL_SHIFT_ROUTE;
  return route[seed % route.length];
}

const dailyRecordKeys = {
  daily: 'dailyBests', 'daily-circuit': 'dailyCircuitBests', [CURRENT_DAILY]: 'dailyAtlasBests',
} as const;

export function dailyBest(profile: Profile, day: string, site: DailySite = CURRENT_DAILY): number | undefined {
  return profile[dailyRecordKeys[site]]?.[day];
}

export function dailyPaid(profile: Profile, day: string): boolean {
  return DAILY_SITES.some(site => dailyBest(profile, day, site) !== undefined);
}

export function floorsFor(site?: Site): number {
  if (endlessSite(site)) return Infinity;
  if (site === 'tour') return TOUR_ROUTE.length;
  if (site === 'atlas-tour') return ATLAS.length;
  return isTrial(site) || sealedKit(site) ? 1 : FLOOR_COUNT;
}

export function sealedKit(site?: Site): boolean {
  return site === 'contract' || isDaily(site) || site === 'last-call' || (isTrial(site) && !TRIALS[site].gadget);
}

export function siteName(site?: Site): string {
  if (isTrial(site)) return TRIALS[site].room.name;
  switch (site) {
    case 'helix': return 'Helix Bank';
    case 'manor': return 'Blackwood Manor';
    case 'casino': return 'Royal Casino';
    case 'palace': return 'Palace of Masks';
    case 'meridian': return 'Meridian Terminal';
    case 'observatory': return 'Aster Observatory';
    case 'nocturne': return 'The Nocturne';
    case 'last-call': return 'Last Call';
    case 'contract': return 'Clean Circuit';
    case 'daily':
    case 'daily-circuit':
    case CURRENT_DAILY: return 'Daily Heist';
    case 'endless':
    case 'night-shift':
    case CURRENT_SHIFT: return 'Night Shift';
    case 'tour': return 'The Grand Tour';
    case 'atlas-tour': return 'The Midnight Circuit';
    default: return 'Imperial Museum';
  }
}

export function floorLabel(run: Expedition): string {
  if (isDaily(run.site)) return `Daily Heist · ${run.day}`;
  if (run.site === 'argus-core') return 'Security boss';
  if (run.site === 'contract' || run.site === 'last-call' || isTrial(run.site)) return 'Contract';
  if (endlessSite(run.site)) return `Floor ${run.floor + 1}`;
  return `Floor ${run.floor + 1} of ${floorsFor(run.site)}`;
}

const variants = [[0], [1, 2], [3, 4]] as const;
const actions: readonly Action[] = [...DIRECTIONS.map(direction => ({ type: 'move', direction }) as const), { type: 'wait' }, { type: 'relay' }, { type: 'passage' }];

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
    ...(base.extraPatrols ? { extraPatrols: base.extraPatrols.map(patrol =>
      patrol.map(step => ({ tile: tile(step.tile), facing: direction(step.facing) }))) } : {}),
    shadows: base.shadows?.map(tile),
    creaks: base.creaks?.map(tile),
    passage: base.passage ? [tile(base.passage[0]), tile(base.passage[1])] : undefined,
    mirrors: base.mirrors?.map(m => ({ tile: tile(m.tile), slash: m.slash !== (mirror !== (turns % 2 === 1)) })),
    shutters: base.shutters?.map(shutter => ({
      ...shutter, between: [tile(shutter.between[0]), tile(shutter.between[1])],
    })),
    pressurePlates: base.pressurePlates?.map(plate => ({ ...plate, tile: tile(plate.tile) })),
    gangways: base.gangways?.map(gangway => ({ ...gangway, between: [tile(gangway.between[0]), tile(gangway.between[1])] })),
    relay: base.relay === undefined ? undefined : tile(base.relay),
    security: base.security?.map(device => device.kind === 'camera'
      ? { ...device, tile: tile(device.tile), ...(device.track ? { track: device.track.map(tile) } : {}), scan: device.scan.map(facing => facing ? direction(facing) : null) }
      : { ...device, tile: tile(device.tile), facing: direction(device.facing) }),
    treasures: base.treasures.map(treasure => ({ ...treasure, tile: tile(treasure.tile) })),
  };
}

function variant(base: Room, floor: number, pick: (limit: number) => number): Room {
  const room = transform(base, pick(4), Boolean(pick(2)));
  const phase = pick(room.patrol.length);
  const reserved = new Set([room.start, room.exit, ...room.walls, ...room.treasures.map(treasure => treasure.tile)]);
  if (room.relay !== undefined) reserved.add(room.relay);
  for (const tile of room.passage ?? []) reserved.add(tile);
  for (const { tile } of room.mirrors ?? []) reserved.add(tile);
  for (const { tile } of room.pressurePlates ?? []) reserved.add(tile);
  for (const { between } of room.gangways ?? []) {
    for (const tile of between) reserved.add(tile);
  }
  for (const shutter of room.shutters ?? []) {
    for (const tile of shutter.between) reserved.add(tile);
  }
  for (const device of room.security ?? []) {
    reserved.add(device.tile);
    if (device.kind === 'camera') for (const tile of device.track ?? []) reserved.add(tile);
  }
  if (room.mirrors?.length) for (const tile of electronicSight(room, 0, false).laser) reserved.add(tile);
  const free = Array.from({ length: SIZE ** 2 }, (_, tile) => tile).filter(tile => !reserved.has(tile));
  const bonusTile = free.splice(pick(free.length), 1)[0];
  const deviceEntries = new Set((room.security ?? []).flatMap(device => {
    const directions = device.kind === 'camera' ? device.scan : [device.facing];
    const length = device.kind === 'camera' ? device.track?.length ?? 1 : 1;
    return Array.from({ length: length * directions.length }, (_, turn) => {
      const facing = directions[turn % directions.length];
      return facing ? tileAt(securityOrigin(device, turn), facing) : undefined;
    });
  }));
  const terrain = [...(room.shadows ?? []), ...(room.creaks ?? [])];
  const wallTiles = free.filter(tile => !deviceEntries.has(tile) && !terrain.includes(tile)
    && !room.patrol.some(step => step.tile === tile) && !room.extraPatrols?.some(patrol => patrol.some(step => step.tile === tile)));
  const pillar = floor > 0 && pick(2) ? wallTiles[pick(wallTiles.length)] : undefined;
  const shutters = room.shutters?.map(shutter => {
    const shift = pick(shutter.open.length);
    return { ...shutter, open: [...shutter.open.slice(shift), ...shutter.open.slice(0, shift)] };
  });
  return {
    ...room,
    shutters,
    walls: pillar === undefined ? room.walls : [...room.walls, pillar],
    patrol: [...room.patrol.slice(phase), ...room.patrol.slice(0, phase)],
    treasures: room.treasures.map((treasure, i) => i === 1 && !room.casino && !room.mirrors && !room.pressurePlates && !room.gangways
      && bonusTile !== undefined && treasure.tile !== room.passage?.[1] ? { ...treasure, tile: bonusTile } : treasure),
  };
}

export function cleanEscapeExists(room: Room): boolean {
  const legalActions = [...actions, ...(room.mirrors ?? []).map((_, index) => ({ type: 'mirror', index }) as const)];
  const queue = [startRoom(room)];
  const visited = new Set<string>();
  const full = 2 ** room.treasures.length - 1;
  for (let i = 0; i < queue.length && i < 5000; i++) {
    const prior = queue[i];
    for (const action of legalActions) {
      const after = takeTurn(room, prior, action).state;
      if (after === prior || after.alarm || after.status === 'captured') continue;
      if (after.status === 'escaped') {
        if (after.carried === full) return true;
        continue;
      }
      const key = [after.player, turnPhase(room, after.turn, after.coreStage), after.carried,
        Number(Boolean(after.relayOff)), after.mirrorsTurned ?? 0, after.coreStage ?? 0].join(':');
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push(after);
    }
  }
  return false;
}

function checkedVariant(blueprint: Room, floor: number, pick: (limit: number) => number): Room | undefined {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = variant(blueprint, floor, pick);
    if (cleanEscapeExists(candidate)) return candidate;
  }
}

export function roomForFloor(seed: number, floor: number, site: Site = 'museum'): Room {
  if (site === 'daily') {
    const pick = random(seed ^ 0x143fac3b);
    const building = pick(2) ? 'museum' : 'helix';
    const tier = 1 + pick(2);
    for (let attempt = 0; attempt < 4; attempt++) {
      const room = { ...roomForFloor((seed + attempt) >>> 0, tier, building), allLoot: true as const, alarmLimit: 2, relay: undefined };
      if (cleanEscapeExists(room)) return room;
    }
    return { ...cleanCircuit, name: helix[1].name };
  }
  if (site === 'daily-circuit' || site === CURRENT_DAILY) {
    const venue = dailyVenue(seed, site);
    // Eight is even, so use the parity of the circuit to alternate a venue's tier.
    const parity = site === CURRENT_DAILY ? Math.floor(seed / SHIFT_ROUTE.length) % 2 : seed % 2;
    const tier = parity ? 1 : 2;
    const strict = (room: Room): Room => ({
      ...room, allLoot: true, alarmLimit: 2, relay: undefined,
      briefing: 'Take every relic. A single detection ends the daily heist.',
    });
    const floorSeed = Math.imul(seed, 0x9e3779b9) >>> 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      const room = strict(roomForFloor((floorSeed + attempt) >>> 0, tier, venue));
      if (cleanEscapeExists(room)) return room;
    }
    const fallback = {
      museum: rooms[4], helix: cleanCircuit, manor: manor[2], casino: lastCall, palace: palace[2],
      meridian: meridian[2], observatory: observatory[2], nocturne: nocturne[2],
    };
    return strict(fallback[venue]);
  }
  if (site === 'endless') {
    const block = Math.floor(floor / 4);
    const position = floor % 4;
    const building = position % 2 === 0 ? 'museum' : 'helix';
    const tier = position === 3 ? 2 : Math.min(2, block + Number(position === 2));
    return roomForFloor((seed ^ Math.imul(floor + 1, 0x85ebca6b)) >>> 0, tier, building);
  }
  const route = shiftRoute(site);
  if (route) {
    const building = route[floor % route.length];
    const circuit = Math.floor(floor / route.length);
    const tier = Math.min(2, circuit);
    const floorSeed = (seed ^ Math.imul(floor + 1, 0x7feb352d)) >>> 0;
    const room = roomForFloor(floorSeed, tier, building);
    if (site === CURRENT_SHIFT && circuit >= 2) {
      return { ...room, allLoot: true, briefing: 'Take every relic before reaching the exit.' };
    }
    if (building === 'palace' && circuit >= 2) {
      return { ...room, allLoot: true, briefing: 'Redirect the laser and secure both relics to unlock the exit.' };
    }
    return room;
  }
  if (site === 'atlas-tour') {
    const { site: venue, tier } = ATLAS[floor];
    return roomForFloor((seed ^ Math.imul(floor + 1, 0x85ebca6b)) >>> 0, tier, venue);
  }
  if (site === 'tour') {
    const stop = TOUR_ROUTE[floor];
    const floorSeed = (seed ^ Math.imul(floor + 1, 0x85ebca6b)) >>> 0;
    if (stop.site === 'museum' && stop.tier === 2) {
      const crown = { ...rooms[4], sightRange: 3 };
      return checkedVariant(crown, stop.tier, random(floorSeed)) ?? crown;
    }
    if (stop.rule === 'sealed-relay') {
      const vault = { ...helix[2], relay: undefined };
      return checkedVariant(vault, stop.tier, random(floorSeed)) ?? vault;
    }
    const room = roomForFloor(floorSeed, stop.tier, stop.site);
    if (stop.rule === 'all-loot') {
      return { ...room, allLoot: true, briefing: 'Take both relics. The Moonstone Reliquary is behind the secret passage.' };
    }
    return room;
  }
  if (site === 'contract') return cleanCircuit;
  if (site === 'last-call') return lastCall;
  if (isTrial(site)) return TRIALS[site].room;
  const pick = random(seed ^ Math.imul(floor + 1, 0x9e3779b9));
  const templates = variants[floor];
  const base = site === 'nocturne' ? nocturne[floor] : site === 'observatory' ? observatory[floor] : site === 'meridian' ? meridian[floor]
    : site === 'palace' ? palace[floor] : site === 'casino' ? casino[floor] : site === 'manor' ? manor[floor]
    : site === 'helix' ? helix[floor] : rooms[templates[pick(templates.length)]];
  const blueprint = {
    ...base,
    id: site === 'museum' ? 'expedition-' + floor : base.id,
    sightRange: site === 'palace' ? base.sightRange : floor === 2 ? 3 : 2,
    treasures: base.treasures.map(treasure => ({
      ...treasure, value: site === 'museum' ? Math.round(treasure.value * [1, 1.3, 1.65][floor]) : treasure.value,
    })),
  };
  return checkedVariant(blueprint, floor, pick)
    ?? (site !== 'museum' || cleanEscapeExists(blueprint) ? blueprint : { ...blueprint, sightRange: 2 });
}

export function expeditionLoadout(site?: Site, operative?: Operative): readonly Gadget[] {
  if (sealedKit(site)) return [];
  if (isTrial(site)) return [TRIALS[site].gadget!];
  return operativeLoadout(operative);
}

function newExpedition(seed: number, site: Site, operative: Operative): Expedition {
  if (isTrial(site)) operative = site === 'perfect-copy' ? 'forger' : site === 'silent-library' ? 'moth' : 'ghost';
  const loadout = expeditionLoadout(site, operative);
  const charges = {
    smoke: Number(loadout.includes('smoke')), blink: Number(loadout.includes('blink')),
    decoy: Number(loadout.includes('decoy')), jam: Number(loadout.includes('jam')),
    softstep: Number(loadout.includes('softstep')),
    ...(loadout.includes('replica') ? { replica: 1 } : {}),
  };
  const state = startRoom(roomForFloor(seed, 0, site));
  state.kit = { charges, smoke: 0, jam: 0, softstep: 0, delay: 0, turned: false };
  return { seed, site, operative, floor: 0, masks: [], state, ...(expeditionRecordKey(site) ? { tourTurns: 0 } : {}) };
}

export function startExpedition(seed: number, site: Exclude<Site, DailySite> = 'museum', operative: Operative = 'ghost'): Expedition {
  return newExpedition(seed, site, operative);
}

export function startDailyExpedition(day: string, site: DailySite = CURRENT_DAILY): Expedition {
  return { ...newExpedition(dailySeed(day, site), site, 'ghost'), day };
}

export function canDescend(run: Expedition): boolean {
  return run.state.status === 'escaped' && run.floor < floorsFor(run.site) - 1;
}

export function shiftServices(run: Expedition): ShiftService[] {
  const { state } = run;
  const interval = run.site === CURRENT_SHIFT ? SHIFT_RESUPPLY_INTERVAL : run.site === 'night-shift' ? ORIGINAL_SHIFT_ROUTE.length : 0;
  if (!interval || state.status !== 'escaped' || (run.floor + 1) % interval || !state.kit) return [];
  const { charges } = state.kit;
  return [...(state.alarm ? ['alarm'] as const : []), ...operativeLoadout(run.operative).filter(gadget => !charges[gadget])];
}

export function descend(run: Expedition, room = roomForFloor(run.seed, run.floor, run.site), service?: ShiftService): Expedition {
  if (!canDescend(run) || !run.state.kit || (service && !shiftServices(run).includes(service))) return run;
  const floor = run.floor + 1;
  const kit: Kit = { charges: { ...run.state.kit.charges }, smoke: 0, jam: 0, softstep: 0, delay: 0, turned: false };
  if (service && service !== 'alarm') kit.charges[service] = MAX_CHARGES;
  const alarm = run.state.alarm - (service === 'alarm' ? 2 : 0);
  const state = { ...startRoom(roomForFloor(run.seed, floor, run.site)), alarm, kit };
  if (endlessSite(run.site)) {
    return { ...run, floor, state, escrow: addLoot(priorHaul(run), collected(room, run.state)) };
  }
  return {
    ...run, floor, masks: [...run.masks, run.state.carried], state,
    ...(run.tourTurns === undefined ? {} : { tourTurns: run.tourTurns + run.state.turn }),
  };
}

function addLoot(haul: Haul, items: ReturnType<typeof collected>): Haul {
  const relics = { ...haul.relics };
  let value = haul.value;
  for (const item of items) {
    relics[item.name] = (relics[item.name] ?? 0) + 1;
    value += item.value;
  }
  return { value, relics };
}

export function priorHaul(run?: Expedition): Haul {
  const empty = { value: 0, relics: {} };
  if (!run) return empty;
  if (endlessSite(run.site)) return run.escrow ?? empty;
  return addLoot(empty, run.masks.flatMap((carried, floor) => collected(roomForFloor(run.seed, floor, run.site), { carried })));
}

export function secureExpedition(profile: Profile, run: Expedition, room = roomForFloor(run.seed, run.floor, run.site)): Profile {
  if (run.state.status !== 'escaped') return profile;
  const trial = isTrial(run.site) ? run.site : undefined;
  const previousTrial = trial ? profile.trialBests?.[trial] : undefined;
  const paidDaily = run.day && isDaily(run.site) && dailyPaid(profile, run.day);
  const haul = addLoot(priorHaul(run), collected(room, run.state));
  const collection = { ...profile.collection };
  const firstClear = !paidDaily && previousTrial === undefined;
  if (firstClear) {
    for (const [name, count] of Object.entries(haul.relics)) collection[name] = (collection[name] ?? 0) + count;
  }
  const bank = firstClear ? profile.bank + haul.value : profile.bank;
  const updated = { ...profile, bank, escapes: profile.escapes + 1, collection };
  if (trial && (!previousTrial || run.state.alarm < previousTrial.alarm
    || (run.state.alarm === previousTrial.alarm && run.state.turn < previousTrial.turns))) {
    updated.trialBests = { ...profile.trialBests, [trial]: { turns: run.state.turn, alarm: run.state.alarm } };
  }
  if (run.site === 'helix' && !canDescend(run)) updated.helixClears = (profile.helixClears ?? 0) + 1;
  if (run.site === 'last-call') updated.bestLastCall = Math.min(profile.bestLastCall ?? Infinity, run.state.turn);
  if (run.site === 'contract') updated.contractClears = (profile.contractClears ?? 0) + 1;
  if (isDaily(run.site) && run.day) {
    const best = dailyBest(profile, run.day, run.site) ?? Infinity;
    const key = dailyRecordKeys[run.site];
    if (run.state.turn < best) updated[key] = { ...profile[key], [run.day]: run.state.turn };
  }
  if (endlessSite(run.site)) {
    const floors = run.floor + 1;
    const key = run.site === CURRENT_SHIFT ? 'bestAtlasShift' : run.site === 'night-shift' ? 'bestNightShift' : 'bestShift';
    const best = profile[key];
    if (!best || floors > best.floors || (floors === best.floors && haul.value > best.loot)) {
      updated[key] = { floors, loot: haul.value };
    }
  }
  const recordKey = expeditionRecordKey(run.site);
  if (recordKey && !canDescend(run)) {
    const record = { loot: haul.value, alarm: run.state.alarm, turns: (run.tourTurns ?? 0) + run.state.turn };
    const best = profile[recordKey];
    if (!best || record.loot > best.loot || (record.loot === best.loot &&
      (record.alarm < best.alarm || (record.alarm === best.alarm && record.turns < best.turns)))) {
      updated[recordKey] = record;
    }
  }
  return updated;
}
