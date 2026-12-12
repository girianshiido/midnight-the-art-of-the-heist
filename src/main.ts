import './ui/style.css';
import { version } from '../package.json';
import {
  ALARM_LIMIT, DIRECTIONS, collected, destination, gangwayOpen, guardsAt, hasTarget, sight, electronicSight, mirrorSlash, plateArmed, primeTaken, relayTile, replicaTarget, securityDevices, securityOrigin, shutterOpen, startRoom, takeTurn, tileName, verdict,
  type Action, type Direction, type GameState, type Treasure, type TurnEvent,
} from './core/engine';
import { rooms } from './content/rooms';
import { isTrial, TRIAL_SITES } from './content/contracts';
import { ATLAS, CURRENT_DAILY, CURRENT_SHIFT, atlasCount, atlasUnlocked, expeditionRecordKey, OPERATIVES, canDescend, dailyBest, dayKey, descend, floorLabel, forgerUnlocked, isDaily, lastCallUnlocked, priorHaul, roomForFloor, secureExpedition, siteName, startDailyExpedition, startExpedition, tourUnlocked, type Operative, type ShiftService, type Site } from './core/expedition';
import { casinoPanel, collectionPanel, contractPanel, expeditionResult, gearPanel, helixPanel, hideoutPanel, lastCallPanel, manorPanel, meridianPanel, museumPanel, nocturnePanel, observatoryPanel, palacePanel, trialPanel } from './ui/expedition';
import { atlasPanel, dailyPanel, recordsPanel, shiftPanel, tourPanel } from './ui/replay';
import { Board } from './ui/board';
import { createTutorial } from './ui/tutorial';
import { playTurn, syncAudio } from './audio/score';
import { exportBackup, importBackup, load, newSave, persist, unlockIndex, type Save } from './persistence/save';
import { watchInstall } from './persistence/install';
import { watchUpdate } from './persistence/update';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const icons = {
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  help: 'M9 8a3.2 3.2 0 1 1 4.7 2.8c-1.6 1-1.7 1.7-1.7 3.2m0 3h.01',
  install: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  update: 'M20 10a8 8 0 1 0-1.6 7.3M20 5v5h-5',
  close: 'M6 6l12 12M18 6 6 18',
  retry: 'M4 10a8 8 0 1 1 1 7M4 5v5h5',
  wait: 'M6 3h12M6 21h12M7 3v3c0 3 5 4 5 6s-5 3-5 6v3m10-18v3c0 3-5 4-5 6s5 3 5 6v3',
  advance: 'M4 12h15m-6-6 6 6-6 6',
  rooms: 'M3 5h7v6H3zm11 0h7v6h-7zM3 15h7v5H3zm11 0h7v5h-7z',
  gear: 'M12 2l8 5v10l-8 5-8-5V7z M12 7l4 5-4 5-4-5z',
};

function icon(name: keyof typeof icons): string {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

const save = load();
let roomIndex = rooms.findIndex(room => room.id === save.roomId);
const activeRun = () => save.mode === 'expedition' ? save.expedition : undefined;
const loadedRun = activeRun();
let room = loadedRun ? roomForFloor(loadedRun.seed, loadedRun.floor, loadedRun.site) : rooms[roomIndex];
let state = loadedRun?.state ?? save.state ?? startRoom(room);
let haul = priorHaul(loadedRun);
let blinkArmed = false;
let lockedUntil = 0;
let resultTimer: number | undefined;
const number = new Intl.NumberFormat('en');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = element<HTMLDialogElement>('dialog');
const dialogContent = element('dialog-content');
const sound = element<HTMLButtonElement>('sound');
const help = element<HTMLButtonElement>('help');
const installApp = element<HTMLButtonElement>('install-app');
const updateApp = element<HTMLButtonElement>('update-app');
const home = element<HTMLButtonElement>('home');
const titleScreen = element('title-screen');
const titlePlay = element<HTMLButtonElement>('title-play');
const titleProgress = element('title-progress');
const heist = element('heist');
let applyUpdate: (() => void) | undefined;
let checkUpdate: Promise<() => Promise<void>> | undefined;
const primaryAction = element<HTMLButtonElement>('wait');
const gearButton = element<HTMLButtonElement>('restart');
const board = new Board(element<HTMLCanvasElement>('board'));
const alarm = element('alarm');
const tiles = Array.from({ length: 25 }, (_, tile) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tile';
  button.dataset.tile = String(tile);
  button.addEventListener('click', () => {
    const type = blinkArmed ? 'blink' : 'move';
    const direction = DIRECTIONS.find(dir => destination(room, state, { type, direction: dir }) === tile);
    if (direction) act({ type, direction });
  });
  return button;
});

element('tiles').append(...tiles);
alarm.replaceChildren(...Array.from({ length: ALARM_LIMIT }, () => document.createElement('i')));
help.innerHTML = icon('help');
installApp.insertAdjacentHTML('afterbegin', icon('install'));
updateApp.insertAdjacentHTML('afterbegin', icon('update'));
element('close').innerHTML = icon('close');
element('rooms').querySelector('.action-icon')!.innerHTML = icon('rooms');

function syncSaveState() {
  const run = activeRun();
  if (run) run.state = state;
  else {
    save.roomId = room.id;
    save.state = state;
  }
}

function saveNow() {
  syncSaveState();
  const saved = persist(save);
  if (!saved) element('signal').textContent += ' Progress cannot be saved on this browser.';
  return saved;
}

function enterScene() {
  window.clearTimeout(resultTimer);
  lockedUntil = 0;
  blinkArmed = false;
  if (dialog.open) dialog.close();
  tileFocusAfterDialog = false;
  const run = activeRun();
  haul = priorHaul(run);
  setScreen('heist');
  const prompt = floorPrompt(run?.site);
  update(false, state.turn ? message([], { type: 'move', direction: 'north' }) : prompt);
  saveNow();
}

function refreshAudio() {
  syncAudio(save.settings, titleScreen.hidden ? 'heist' : 'title');
}

function setScreen(screen: 'title' | 'heist') {
  const title = screen === 'title';
  document.body.dataset.screen = screen;
  titleScreen.hidden = !title;
  heist.hidden = title;
  home.hidden = title;
  if (history.state?.midnightScreen !== screen) history.replaceState({ midnightScreen: screen }, '');
  if (title) {
    const hasProgress = Boolean(state.turn || roomIndex > 0 || activeRun());
    titlePlay.textContent = activeRun() ? 'Resume expedition' : hasProgress ? 'Continue campaign' : 'Start campaign';
    titleProgress.hidden = !hasProgress;
    titleProgress.textContent = hasProgress ? `${room.name} · ${state.status === 'escaped' ? 'Cleared' : `Turn ${state.turn}`}` : '';
  }
  refreshAudio();
}

function resumeHeist() {
  setScreen('heist');
  update(false, element('signal').textContent ?? '');
  if (state.status !== 'playing') {
    tileFocusAfterDialog = true;
    showResult();
  } else tiles[state.player].focus({ preventScroll: true });
}

function setRoom(index: number, resume = false) {
  save.mode = 'campaign';
  roomIndex = index;
  room = rooms[index];
  state = resume ? save.state ?? startRoom(room) : startRoom(room);
  enterScene();
}

function floorPrompt(site?: Site): string {
  if (site === 'perfect-copy') return 'Reach a tile beside the mask. Read the patrol before using Replica.';
  if (site === 'argus-core') return 'Reach Relay 1. Its console is available in Gear.';
  if (site === 'quick-change') return 'All three relics. One Blink. Eighteen turns.';
  if (site === 'silent-library') return 'Save Softstep for the passage to the cache.';
  if (site === 'crossed-watches') return 'The Decoy turns only the copper guard.';
  if (site === 'double-reflection') return 'Watch both patrols and the reflected laser.';
  if (site === 'prism-lock') return 'Turn the mirror to clear the exit. Zero alarm required.';
  if (room.allLoot && site === 'tour') return 'Both relics are required. Find the secret passage.';
  if (site === 'last-call') return 'Take both relics. One detection ends the contract.';
  if (site === CURRENT_SHIFT && room.allLoot) return 'Take every relic before reaching the exit.';
  if (site === 'night-shift' && room.allLoot) return 'Both relics are required. Redirect the laser to escape.';
  if (isDaily(site)) return 'Take every relic. A single detection ends the daily heist.';
  if (room.gangways?.length) return 'Taking the prime target reverses the gangways.';
  if (room.pressurePlates?.length) return room.allLoot ? 'Both relics required. Watch the plates and both guards.' : 'Raised plates ring on entry. Wait for a flat disk.';
  if (room.meridian) return room.allLoot ? 'Both relics required. Watch the laser and lights.' : 'Violet tiles show the next searchlight sweep.';
  if (room.mirrors?.length) return room.security?.some(device => device.kind === 'laser')
    ? 'A laser covers the exit. Turn its mirror to redirect it.' : 'Mirrors bend sightlines. Turn them from Gear.';
  if (room.casino) return 'Cross the open gaps. Brass bars block the next move.';
  if (room.manor) return 'Hide in shadows. Creaking boards raise the alarm.';
  if (room.security?.length) return 'Violet squares show cameras. Cyan lines show live lasers.';
  if (site) return 'Take the prime target. Gear holds three single-use gadgets.';
  return 'Tap a neighboring tile. Stripes show the guard’s next sightline.';
}

function enterExpedition(site: Site = 'museum', operative: Operative = 'ghost', day = dayKey()) {
  if (!save.expedition && ((site === 'tour' && !tourUnlocked(save.profile))
    || (site === 'atlas-tour' && !atlasUnlocked(save.profile))
    || (site === 'last-call' && !lastCallUnlocked(save.profile))
    || (operative === 'forger' && !forgerUnlocked(save.profile)))) return;
  const run = save.expedition ?? (isDaily(site)
    ? startDailyExpedition(day, site)
    : startExpedition(crypto.getRandomValues(new Uint32Array(1))[0], site, operative));
  save.expedition = run;
  save.mode = 'expedition';
  room = roomForFloor(run.seed, run.floor, run.site);
  state = run.state;
  enterScene();
  if (state.status !== 'playing') showResult();
}

function totalHaul(bag: readonly Treasure[] = collected(room, state)): number {
  return bag.reduce((sum, item) => sum + item.value, haul.value);
}

let roomTrackSignature = '';
function showRoomTrack() {
  if (activeRun()) return;
  const unlocked = unlockIndex(save);
  const signature = [roomIndex, unlocked, ...Object.keys(save.records)].join(':');
  if (signature === roomTrackSignature) return;
  roomTrackSignature = signature;
  element('room-track').replaceChildren(...rooms.map((entry, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = index > unlocked;
    button.textContent = String(index + 1).padStart(2, '0');
    button.setAttribute('aria-label', entry.name + (save.records[entry.id] ? ', cleared' : ''));
    button.dataset.cleared = String(Boolean(save.records[entry.id]));
    if (index === roomIndex) button.setAttribute('aria-current', 'step');
    button.addEventListener('click', () => index === roomIndex ? roomSelect() : selectRoom(index));
    item.append(button);
    return item;
  }));
}

function update(animate: boolean, signal: string, usingPassage = false) {
  const run = activeRun();
  const guards = guardsAt(room, state);
  const next = guardsAt(room, state, 1);
  const veiled = (state.kit?.smoke ?? 0) > 1;
  const blackout = Boolean(state.relayOff || (state.kit?.jam ?? 0) > 1);
  const danger = veiled ? [] : next.flatMap(guard => sight(room, guard, state.turn + 1, state.mirrorsTurned));
  const stage = state.coreStage ?? 0;
  const devices = securityDevices(room, stage);
  const beams = electronicSight(room, state.turn + 1, blackout, state.mirrorsTurned, stage);
  if (veiled) beams.camera = [];
  const scene = room.gangways?.length ? 'nocturne' : room.pressurePlates?.length ? 'observatory' : room.meridian ? 'meridian' : room.mirrors?.length ? 'palace'
    : room.casino ? 'casino' : room.manor ? 'manor' : room.security?.length ? 'helix' : 'museum';
  const limit = room.alarmLimit ?? ALARM_LIMIT;
  const type = blinkArmed ? 'blink' : 'move';
  const moves = DIRECTIONS.flatMap(direction => {
    const tile = destination(room, state, { type, direction });
    return tile === undefined ? [] : [tile];
  });
  const previousFocus = document.activeElement;
  const bag = collected(room, state);
  const target = room.treasures.find(item => item.target)!;
  const ready = hasTarget(room, state);
  const stolen = Boolean(room.gangways?.length) && primeTaken(room, state);

  document.body.dataset.site = scene;
  element('site-label').textContent = siteName(scene);
  element('tiles').setAttribute('aria-label', `${element('site-label').textContent} map. Use the arrow keys to move.`);
  element('mirror-legend').hidden = !room.mirrors?.length;
  element('shutter-legend').hidden = !room.shutters?.length;
  element('camera-legend').hidden = !devices.some(device => device.kind === 'camera');
  element('camera-legend').querySelector('span')!.textContent = room.meridian ? 'Searchlight sweep' : 'Camera sweep';
  element('laser-legend').hidden = !devices.some(device => device.kind === 'laser');
  element('shadow-legend').hidden = !room.shadows?.length;
  element('creak-legend').hidden = !room.creaks?.length;
  element('pressure-legend').hidden = !room.pressurePlates?.length;
  element('gangway-legend').hidden = !room.gangways?.length;
  element('passage-legend').hidden = !room.passage;
  element('room-title').textContent = room.name;
  element('room-number').textContent = run ? isDaily(run.site) ? 'Daily Heist' : floorLabel(run) : `Room ${roomIndex + 1} of ${rooms.length}`;
  if (room.turnLimit !== undefined) element('room-number').textContent = `${room.core ? 'Boss' : 'Contract'} · ${Math.max(0, room.turnLimit - state.turn)} turns left`;
  element('room-number').classList.toggle('deadline', room.turnLimit !== undefined && room.turnLimit - state.turn <= 4);
  document.querySelector<HTMLElement>('.museum-dossier')!.hidden = Boolean(run);
  document.querySelector<HTMLElement>('.medals-panel')!.hidden = Boolean(run);
  element('loot-label').textContent = run ? 'Unsecured loot' : 'Carried loot';
  element('briefing').textContent = run && !isTrial(run.site) && !room.manor && !room.casino && !room.meridian && !room.mirrors?.length && !room.pressurePlates?.length && !room.gangways?.length ? room.allLoot ? 'Take every relic. A single detection ends the attempt.'
    : `Take ${target.name} and reach the service exit.` : room.briefing;
  element('wing').textContent = room.core ? ['Sweep', 'Lockdown', 'Core offline'][stage] : stolen ? 'Return route' : room.wing;
  element('turn').textContent = `Turn ${String(state.turn).padStart(2, '0')}${run?.tourTurns ? ` · ${run.tourTurns + state.turn} total` : ''}`;
  element('par').textContent = String(room.par);
  element('objective-label').textContent = room.allLoot ? 'Required loot' : 'Prime target';
  element('target').textContent = room.allLoot ? `All relics (${bag.length}/${room.treasures.length})` : target.name;
  element('target-state').textContent = ready ? 'Exit open' : room.core && stage < 2 ? `Relays ${stage}/2` : 'Exit locked';
  element('target-state').classList.toggle('is-open', ready);
  alarm.setAttribute('aria-valuenow', String(state.alarm));
  alarm.setAttribute('aria-valuemax', String(limit));
  alarm.style.gridTemplateColumns = `repeat(${limit}, 1fr)`;
  element('alarm-value').textContent = `${state.alarm} / ${limit}`;
  Array.from(alarm.children).forEach((segment, i) => {
    (segment as HTMLElement).hidden = i >= limit;
    segment.classList.toggle('lit', i < state.alarm);
  });
  element('signal').textContent = signal;
  element('signal').classList.toggle('warning', /^(Spotted|Creaking|Laser|Camera spotted|Plate rang)/.test(signal) || state.status === 'captured');
  const value = number.format(totalHaul(bag));
  element('loot-value').textContent = value;
  element('loot-mobile').textContent = 'Loot ' + value;
  element('bag').replaceChildren(...room.treasures.map(item => {
    const row = document.createElement('li');
    row.className = bag.includes(item) ? 'in-bag' : '';
    row.innerHTML = `<i aria-hidden="true">${bag.includes(item) ? '◆' : '◇'}</i><span>${item.name}</span><small>${number.format(item.value)}</small>`;
    return row;
  }));
  showRoomTrack();

  tiles.forEach((button, tile) => {
    const labels = [tileName(tile)];
    const treasure = room.treasures.find(item => item.tile === tile && !bag.includes(item));
    if (room.walls.includes(tile)) labels.push('stone pillar');
    if (state.player === tile) labels.push('your position');
    if (room.exit === tile) labels.push(ready ? 'exit open' : 'exit locked');
    if (treasure) labels.push(treasure.name, room.core && stage < 2 ? 'sealed' : room.allLoot ? 'required relic' : treasure.target ? 'prime target' : 'bonus treasure');
    if (state.replicaTile === tile) labels.push('replica in the display');
    for (const [index, guard] of guards.entries()) {
      const label = guards.length === 1 ? 'guard' : index === 0 ? 'copper guard' : 'silver guard';
      if (guard.tile === tile) labels.push(`${label} facing ${guard.facing}`);
      if (next[index].tile === tile && state.status === 'playing') labels.push(`${label} ends next turn here, facing ${next[index].facing}`);
    }
    if (danger.includes(tile) && state.status === 'playing') labels.push('spotted here next turn');
    if (state.status === 'playing' && beams.camera.includes(tile)) labels.push(room.meridian ? 'searchlight sweep next turn' : 'camera sweep next turn');
    if (state.status === 'playing' && beams.laser.includes(tile)) labels.push('live laser next turn');
    if (room.shadows?.includes(tile)) labels.push('shadow cover from the guard');
    if (room.creaks?.includes(tile)) labels.push('creaking floor');
    const plate = room.pressurePlates?.find(entry => entry.tile === tile);
    if (plate) {
      if (state.status !== 'playing') labels.push('pressure plate');
      else if (!plateArmed(plate, state.turn + 1)) labels.push('pressure plate idle next turn');
      else labels.push(state.kit?.softstep ? 'armed pressure plate, covered by Softstep' : 'pressure plate rings on entry next turn');
    }
    if (room.passage?.includes(tile)) labels.push('secret passage');
    room.mirrors?.forEach((mirror, index) => {
      if (mirror.tile === tile) labels.push(mirrorSlash(mirror, index, state.mirrorsTurned) ? 'slash mirror' : 'backslash mirror');
    });
    for (const shutter of room.shutters ?? []) {
      const [a, b] = shutter.between;
      if (a === tile || b === tile) {
        labels.push(`shutter to ${tileName(a === tile ? b : a)} ${shutterOpen(shutter, state.turn + 1) ? 'open' : 'closed'} next turn`);
      }
    }
    for (const gangway of room.gangways ?? []) {
      const [a, b] = gangway.between;
      if (a !== tile && b !== tile) continue;
      const open = gangwayOpen(gangway, stolen);
      labels.push(`gangway to ${tileName(a === tile ? b : a)} ${open ? 'open' : 'raised'}${stolen ? '' : open ? ', raises on theft' : ', lowers on theft'}`);
    }
    if (room.relay === tile) labels.push(state.relayOff ? 'relay disabled' : 'security relay');
    room.core?.terminals.forEach((terminal, index) => {
      if (terminal === tile) labels.push(`relay ${index + 1} ${index < stage ? 'cut' : index === stage ? 'ready' : 'locked'}`);
    });
    for (const device of devices) {
      if (device.kind === 'camera' && device.track?.length) {
        if (state.status === 'playing' && securityOrigin(device, state.turn + 1) === tile) labels.push('searchlight stops here next turn');
      } else if (device.tile === tile) labels.push(device.kind === 'camera' ? 'camera mount' : 'laser emitter');
    }
    const move = moves.includes(tile);
    if (move) labels.push(blinkArmed ? 'blink here' : 'move here');
    button.setAttribute('aria-label', labels.join(', '));
    button.setAttribute('aria-disabled', String(!move));
    button.tabIndex = tile === state.player ? 0 : -1;
  });
  if (tiles.includes(previousFocus as HTMLButtonElement)) tiles[state.player].focus({ preventScroll: true });
  const playing = state.status === 'playing';
  const restartCampaignRoom = !run && state.status === 'captured';
  const primaryLabel = playing ? 'Wait a turn' : run ? state.status === 'captured' ? 'Result' : 'Review exit'
    : restartCampaignRoom ? 'Restart room' : roomIndex < rooms.length - 1 ? 'Next room' : 'Next heist';
  primaryAction.querySelector('span:last-child')!.textContent = primaryLabel;
  primaryAction.querySelector('.action-icon')!.innerHTML = icon(playing ? 'wait' : restartCampaignRoom ? 'retry' : 'advance');
  primaryAction.disabled = playing && blinkArmed;
  const gearLabel = run ? blinkArmed ? 'Cancel' : 'Gear' : 'Retry';
  gearButton.disabled = !playing && (Boolean(run) || state.status === 'captured');
  gearButton.querySelector('span:last-child')!.textContent = gearLabel;
  gearButton.querySelector('.action-icon')!.innerHTML = icon(run ? blinkArmed ? 'close' : 'gear' : 'retry');
  gearButton.toggleAttribute('data-armed', blinkArmed);
  sound.innerHTML = icon(save.settings.sound ? 'sound' : 'mute');
  sound.setAttribute('aria-pressed', String(save.settings.sound));
  document.documentElement.classList.toggle('still', reduced.matches || !save.settings.motion);

  board.update(room, run ? run.floor + 2 : roomIndex, {
    state, guards, next, danger, moves, beams, blackout, scene, operative: run?.operative, blinking: blinkArmed, usingPassage,
  }, animate && !reduced.matches && save.settings.motion);
}

function message(events: readonly TurnEvent[], action: Action): string {
  if (state.reason === 'time') return 'Out of turns. The exit has closed.';
  if (state.status === 'captured') return state.reason === 'collision' ? 'Caught on a guard’s tile.' : room.alarmLimit === 2 ? 'This heist required zero alarm.' : 'The alarm reached its limit.';
  if (state.status === 'escaped') return 'You slipped out with the loot.';
  if (events.some(event => event.type === 'laser')) return 'Laser tripped. Alarm increased by two.';
  if (events.some(event => event.type === 'camera')) return room.meridian ? 'Spotted by a searchlight. Alarm increased by two.' : 'Camera spotted you. Alarm increased by two.';
  if (events.some(event => event.type === 'seen')) return 'Spotted. Alarm increased by two.';
  if (events.some(event => event.type === 'creak')) return 'Creaking boards. Alarm increased by two.';
  if (events.some(event => event.type === 'pressure')) return 'Plate rang. Alarm increased by two.';
  if (events.some(event => event.type === 'gangway')) return 'Gangways reversed. Follow the open crossings.';
  if (action.type === 'replica') return hasTarget(room, state) ? 'Replica placed. The exit is open.'
    : 'Replica placed. The original is in your bag.';
  if (events.some(event => event.type === 'opened')) return room.allLoot ? 'All relics recovered. The exit is open.' : 'Prime target taken. The exit is open.';
  if (events.some(event => event.type === 'locked')) return room.core && state.coreStage !== 2 ? 'Cut both relays and take the core before leaving.'
    : room.allLoot ? 'The exit opens once every relic is in your bag.' : 'The exit opens once you have the prime target.';
  const loot = events.find(event => event.type === 'loot');
  if (loot) return `${loot.treasure.name} collected.`;
  if (action.type === 'mirror') return 'Mirror turned. Check the new sightlines.';
  if (action.type === 'softstep') return 'Softstep ready. Your next two moves are silent.';
  if (action.type === 'passage') return 'Passage crossed. Open Gear to return.';
  if (room.passage?.includes(state.player)) return 'Secret passage underfoot. Open Gear to enter.';
  if (room.shadows?.includes(state.player)) return 'In shadow. The guard can still catch you by contact.';
  if (action.type === 'smoke') return 'Veiled now and through your next action.';
  if (action.type === 'decoy') return room.extraPatrols?.length
    ? 'The copper guard turned. The silver guard kept moving.' : 'The guard held position and turned around.';
  if (action.type === 'jam') return 'Electronics blacked out through your next action.';
  if (action.type === 'relay') return room.core && state.coreStage === 1 ? 'Lockdown. Read the new beams and reach Relay 2.'
    : 'Relay cut. Cameras and lasers are offline on this floor.';
  if (state.player === relayTile(room, state)) return 'Relay within reach. Open Gear to cut the circuit.';
  if (replicaTarget(room, state)) return 'Target within reach. Open Gear to swap it for a replica.';
  if ((state.kit?.smoke ?? 0) > 0) return 'Smoke covered that action. The veil has lifted.';
  if (action.type === 'blink') return 'Blink landed. Read the next patrol step.';
  if (room.mirrors?.some((_, index) => destination(room, state, { type: 'mirror', index }) !== undefined)) {
    return 'Mirror within reach. Open Gear to turn it.';
  }
  if (!room.allLoot && activeRun()?.floor === 0 && state.turn === 1) return 'Gear opens your kit. Take the prime target to unlock the exit.';
  return action.type === 'wait' ? 'You held position. The guard advanced.' : 'Choose your next move or wait.';
}

function act(action: Action) {
  if (dialog.open || performance.now() < lockedUntil) return;
  const result = takeTurn(room, state, action);
  if (result.state === state) return;
  state = result.state;
  blinkArmed = false;
  if (state.status === 'escaped' && !activeRun()) {
    const score = verdict(room, state);
    const previous = save.records[room.id];
    if (!previous || score.medals > previous.medals || (score.medals === previous.medals &&
      (score.loot > previous.loot || (score.loot === previous.loot && score.turns < previous.turns)))) {
      save.records[room.id] = score;
    }
  }
  lockedUntil = performance.now() + (save.settings.motion && !reduced.matches ? 165 : 120);
  update(true, message(result.events, action), action.type === 'passage');
  playTurn(result.events, save.settings.sound, action.type === 'move' || action.type === 'blink');
  saveNow();
  if (state.status !== 'playing') resultTimer = window.setTimeout(showResult, 220);
}

let tileFocusAfterDialog = false;
function showDialog(content: string, inHideout = false) {
  dialog.classList.toggle('hideout-scene', inHideout);
  dialogContent.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  (dialogContent.querySelector<HTMLElement>('[autofocus]') ?? element('close')).focus();
}

function showResult() {
  window.clearTimeout(resultTimer);
  const run = activeRun();
  if (run) {
    const next = canDescend(run) ? roomForFloor(run.seed, run.floor + 1, run.site) : undefined;
    showDialog(expeditionResult(run, room, totalHaul(), next));
    element('descend')?.addEventListener('click', () => {
      const choice = dialogContent.querySelector<HTMLInputElement>('[name="shift-service"]:checked')?.value;
      save.expedition = descend(run, room, choice ? choice as ShiftService : undefined);
      enterExpedition();
    });
    element('extract')?.addEventListener('click', () => {
      const secured = secureExpedition(save.profile, run, room);
      const value = secured.bank - save.profile.bank;
      const openedLastCall = !lastCallUnlocked(save.profile) && lastCallUnlocked(secured);
      const atlasProgress = atlasCount(secured);
      const gainedSignature = atlasProgress > atlasCount(save.profile);
      const openedTour = !tourUnlocked(save.profile) && tourUnlocked(secured);
      const recruitedForger = !forgerUnlocked(save.profile) && forgerUnlocked(secured);
      const note = isDaily(run.site) && run.day
        ? `Extracted in ${state.turn} turns. Best for ${run.day}: ${dailyBest(secured, run.day, run.site)} turns.`
        : expeditionRecordKey(run.site) && !next
          ? `${siteName(run.site).replace(/^The /, '')} complete. ${number.format(value)} secured in ${(run.tourTurns ?? 0) + state.turn} turns.`
          : `${number.format(value)} secured. Your collection has been updated.`;
      const proceeds = isTrial(run.site)
        ? `${room.name} cleared in ${state.turn} turns with ${state.alarm} alarm.${value > 0 ? ` ${number.format(value)} loot secured.` : ''}`
        : isDaily(run.site) && value > 0 ? `${note} ${number.format(value)} loot secured.` : note;
      save.profile = secured;
      finishExpedition(proceeds + (openedTour ? ' The Grand Tour is now open.' : '')
        + (openedLastCall ? ' Last Call is now open at Royal Casino.' : '')
        + (recruitedForger ? ' The Forger has joined your crew.' : '')
        + (gainedSignature ? atlasUnlocked(secured) ? ' The Midnight Circuit is now open in Heist Atlas.'
          : ` Heist Atlas · ${atlasProgress}/${ATLAS.length} signature relics.` : ''));
    });
    element('end-expedition')?.addEventListener('click', () => finishExpedition('You escaped custody. Your secured haul is intact.'));
    return;
  }
  const won = state.status === 'escaped';
  const score = verdict(room, state);
  const finalRoom = roomIndex === rooms.length - 1;
  const followUp = won && finalRoom ? campaignFollowUp() : undefined;
  const marks = [
    { earned: state.alarm === 0, label: 'Never spotted' },
    { earned: collected(room, state).length === room.treasures.length, label: 'Every treasure recovered' },
    { earned: state.turn <= room.par, label: `Finished within ${room.par} turns` },
  ];
  showDialog(`<p class="eyebrow">${room.name}</p>
    <h2 id="dialog-title">${won ? (finalRoom ? 'The museum is yours' : state.alarm ? 'Out with the loot' : 'Clean getaway') : 'Caught after midnight'}</h2>
    <p>${won ? `${number.format(score.loot)} recovered in ${score.turns} turns.`
      : state.reason === 'collision' ? 'You ended a turn on the guard’s tile. This room’s loot was lost.' : 'The alarm reached eight. This room’s loot was lost.'}</p>
    ${won ? `<ul class="result-marks">${marks.map(mark => `<li class="${mark.earned ? 'earned' : ''}"><span aria-hidden="true">${mark.earned ? '◆' : '◇'}</span> ${mark.label}</li>`).join('')}</ul>` : ''}
    ${followUp ? `<p class="campaign-handoff">${followUp.detail}</p>` : ''}
    <div class="dialog-actions next-actions">
      ${won ? `<button class="action primary" id="advance" type="button" autofocus>${followUp?.label ?? `Next room · ${rooms[roomIndex + 1].name}`}</button>` : ''}
      ${followUp ? '<button class="action subtle" id="campaign-records" type="button">Room Records</button>'
        : `<button class="action ${won ? 'subtle' : 'primary'}" id="replay" type="button" ${won ? '' : 'autofocus'}>${won ? 'Replay room' : 'Try again'}</button>`}
    </div>`);
  element('replay')?.addEventListener('click', () => setRoom(roomIndex));
  element('advance')?.addEventListener('click', continueCampaign);
  element('campaign-records')?.addEventListener('click', roomSelect);
}

function campaignFollowUp() {
  if (save.expedition) return {
    label: 'Resume saved expedition',
    detail: 'Campaign complete. Your expedition is still saved in the Hideout.',
    open: () => enterExpedition(),
  };
  if (save.profile.collection[ATLAS[0].relic.name]) return {
    label: 'Open Heist Atlas',
    detail: 'Campaign complete. Follow another signature relic in the Heist Atlas or revisit a favourite venue.',
    open: showAtlas,
  };
  return {
    label: 'Start museum expedition',
    detail: 'Campaign complete. In the museum expedition, recover the Star of Orsay and choose Extract to bank it in the Heist Atlas.',
    open: () => showVenue('museum'),
  };
}

function continueCampaign() {
  window.clearTimeout(resultTimer);
  if (roomIndex < rooms.length - 1) setRoom(roomIndex + 1);
  else campaignFollowUp().open();
}

function confirmRestart() {
  if (!state.turn || state.status !== 'playing') { setRoom(roomIndex); return; }
  showDialog(`<p class="eyebrow">${room.name}</p><h2 id="dialog-title">Retry this room?</h2>
    <p>Your current route and carried loot will be reset.</p>
    <div class="dialog-actions"><button class="action subtle" id="cancel" type="button" autofocus>Keep playing</button>
    <button class="action primary" id="confirm" type="button">Retry room</button></div>`);
  element('cancel').addEventListener('click', () => dialog.close());
  element('confirm').addEventListener('click', () => setRoom(roomIndex));
}

function selectRoom(index: number) {
  if (activeRun()) { setRoom(index, index === roomIndex); return; }
  if (index === roomIndex) {
    dialog.close();
    if (heist.hidden) resumeHeist();
    return;
  }
  if (!state.turn || state.status !== 'playing') { setRoom(index); return; }
  showDialog(`<p class="eyebrow">${rooms[index].name}</p><h2 id="dialog-title">Leave this room?</h2>
    <p>Your current route and carried loot will be reset.</p>
    <div class="dialog-actions"><button class="action subtle" id="cancel-change" type="button" autofocus>Keep playing</button>
    <button class="action primary" id="confirm-change" type="button">Change room</button></div>`);
  element('cancel-change').addEventListener('click', () => dialog.close());
  element('confirm-change').addEventListener('click', () => setRoom(index));
}

function roomSelect() {
  const unlocked = unlockIndex(save);
  showDialog(`<p class="eyebrow">Imperial Museum</p><h2 id="dialog-title">Room Records</h2>
    <ol class="room-list">${rooms.map((entry, index) => {
      const best = save.records[entry.id];
      return `<li><button type="button" data-room="${index}" ${index > unlocked ? 'disabled' : ''}>
        <span class="room-id">${String(index + 1).padStart(2, '0')}</span><span>${entry.name}<small>${entry.wing}</small></span>
        <span class="record">${best ? `<span aria-label="${best.medals} of 3 marks">${'◆'.repeat(best.medals) + '◇'.repeat(3 - best.medals)}</span><small>${best.turns} turns</small>` : index > unlocked ? 'Locked' : 'Open'}</span>
      </button></li>`;
    }).join('')}</ol>
    <div class="dialog-actions"><button class="action subtle" id="back-hideout" type="button">Back to Hideout</button></div>`);
  element('back-hideout').addEventListener('click', () => showHideout());
  dialogContent.querySelectorAll<HTMLButtonElement>('[data-room]').forEach(button => {
    button.addEventListener('click', () => selectRoom(Number(button.dataset.room)));
  });
}

function bindForger(site: Site) {
  element('choose-forger')?.addEventListener('click', () => enterExpedition(site, 'forger'));
}

const venueBriefings = {
  museum: { panel: museumPanel, choices: { 'choose-museum-ghost': 'ghost' } },
  helix: { panel: helixPanel, choices: { 'choose-ghost': 'ghost', 'choose-switch': 'switch' } },
  manor: { panel: manorPanel, choices: { 'choose-manor-ghost': 'ghost', 'choose-moth': 'moth' } },
  palace: { panel: palacePanel, choices: { 'choose-palace-ghost': 'ghost', 'choose-palace-switch': 'switch' } },
  meridian: { panel: meridianPanel, choices: { 'choose-meridian-ghost': 'ghost', 'choose-meridian-switch': 'switch' } },
  observatory: { panel: observatoryPanel, choices: { 'choose-observatory-ghost': 'ghost', 'choose-observatory-moth': 'moth' } },
  nocturne: { panel: nocturnePanel, choices: { 'choose-nocturne-ghost': 'ghost', 'choose-nocturne-switch': 'switch' } },
} satisfies Record<Exclude<typeof ATLAS[number]['site'], 'casino'>, { panel: (profile: typeof save.profile) => string; choices: Record<string, Operative> }>;

function showVenue(site: typeof ATLAS[number]['site']) {
  if (site === 'casino') { showCasino(); return; }
  const { panel, choices } = venueBriefings[site];
  showDialog(panel(save.profile), true);
  for (const [id, operative] of Object.entries(choices)) {
    element(id).addEventListener('click', () => enterExpedition(site, operative));
  }
  bindForger(site);
  element('back-atlas').addEventListener('click', showAtlas);
}

function showAtlas() {
  showDialog(atlasPanel(save.profile, Boolean(save.expedition)), true);
  element('back-hideout').addEventListener('click', () => showHideout());
  for (const { site } of ATLAS) {
    dialogContent.querySelector(`[data-atlas-site="${site}"]`)?.addEventListener('click', () => showVenue(site));
  }
  for (const operative of OPERATIVES) {
    dialogContent.querySelector(`[data-atlas-crew="${operative}"]`)?.addEventListener('click', () => enterExpedition('atlas-tour', operative));
  }
}

function showHideout(notice = '') {
  window.clearTimeout(resultTimer);
  const campaign = `${rooms[roomIndex].name} · Room ${roomIndex + 1} of ${rooms.length}`;
  showDialog(hideoutPanel(save.profile, campaign, save.expedition, notice), true);
  element('start-expedition')?.addEventListener('click', () => enterExpedition());
  element('resume-campaign')?.addEventListener('click', () => { dialog.close(); resumeHeist(); });
  element('show-atlas').addEventListener('click', showAtlas);
  element('select-tour')?.addEventListener('click', () => {
    showDialog(tourPanel(save.profile), true);
    for (const operative of OPERATIVES) {
      dialogContent.querySelector(`[data-tour="${operative}"]`)?.addEventListener('click', () => enterExpedition('tour', operative));
    }
    element('back-hideout').addEventListener('click', () => showHideout());
  });
  element('select-trials')?.addEventListener('click', () => {
    showDialog(trialPanel(save.profile), true);
    for (const id of TRIAL_SITES) {
      dialogContent.querySelector(`[data-trial="${id}"]`)?.addEventListener('click', () => enterExpedition(id));
    }
    element('back-hideout').addEventListener('click', () => showHideout());
  });
  element('select-contract')?.addEventListener('click', () => {
    showDialog(contractPanel(save.profile));
    element('start-contract').addEventListener('click', () => enterExpedition('contract'));
    element('back-hideout').addEventListener('click', () => showHideout());
  });
  element('select-daily')?.addEventListener('click', showDaily);
  element('select-shift')?.addEventListener('click', () => {
    showDialog(shiftPanel(save.profile), true);
    for (const operative of OPERATIVES) {
      element(`start-shift-${operative}`)?.addEventListener('click', () => enterExpedition(CURRENT_SHIFT, operative));
    }
    element('back-hideout').addEventListener('click', () => showHideout());
  });
  element('show-heist-records').addEventListener('click', () => {
    showDialog(recordsPanel(save.profile));
    element('back-hideout').addEventListener('click', () => showHideout());
  });
  element('abandon-expedition')?.addEventListener('click', () => {
    showDialog(`<p class="eyebrow">The Hideout</p><h2 id="dialog-title">Abandon expedition?</h2>
      <p>The current route and unsecured loot will be lost.</p>
      <div class="dialog-actions"><button class="action subtle" id="back-hideout" type="button" autofocus>Keep expedition</button>
      <button class="action primary" id="confirm-abandon" type="button">Abandon</button></div>`);
    element('back-hideout').addEventListener('click', () => showHideout());
    element('confirm-abandon').addEventListener('click', () => finishExpedition('Expedition abandoned. Your secured haul is intact.'));
  });
  element('show-records').addEventListener('click', roomSelect);
  element('show-collection').addEventListener('click', () => showCollection());
}

function showDaily() {
  const day = dayKey();
  showDialog(dailyPanel(save.profile, day), true);
  element('start-daily').addEventListener('click', () => {
    if (dayKey() !== day) showDaily();
    else enterExpedition(CURRENT_DAILY, 'ghost', day);
  });
  element('back-hideout').addEventListener('click', () => showHideout());
}

function showCasino() {
  showDialog(casinoPanel(save.profile), true);
  element('choose-casino-ghost').addEventListener('click', () => enterExpedition('casino'));
  element('choose-casino-switch').addEventListener('click', () => enterExpedition('casino', 'switch'));
  bindForger('casino');
  element('select-last-call')?.addEventListener('click', () => {
    showDialog(lastCallPanel(save.profile));
    element('start-last-call').addEventListener('click', () => enterExpedition('last-call'));
    element('back-casino').addEventListener('click', showCasino);
  });
  element('back-atlas').addEventListener('click', showAtlas);
}

function showCollection() {
  showDialog(collectionPanel(save.profile));
  element('back-hideout').addEventListener('click', () => showHideout());
  const displays = Array.from(dialogContent.querySelectorAll<HTMLButtonElement>('[data-feature]'));
  for (const button of displays) {
    button.addEventListener('click', () => {
      const name = button.dataset.feature!;
      if (save.profile.featured === name) delete save.profile.featured;
      else save.profile.featured = name;
      for (const display of displays) {
        const featured = display.dataset.feature === save.profile.featured;
        display.setAttribute('aria-pressed', String(featured));
        display.textContent = featured ? 'Displayed' : 'Display';
      }
      saveNow();
    });
  }
}

function finishExpedition(notice: string) {
  delete save.expedition;
  setRoom(roomIndex, true);
  showHideout(notice);
}

function toggleGear() {
  const run = activeRun();
  if (!run) { confirmRestart(); return; }
  if (state.status !== 'playing') { showResult(); return; }
  if (blinkArmed) {
    blinkArmed = false;
    update(false, 'Blink targeting canceled. Choose your next move.');
    return;
  }
  showDialog(gearPanel(room, run));
  for (const type of ['smoke', 'decoy', 'jam', 'softstep', 'replica', 'relay', 'passage'] as const) {
    dialogContent.querySelector<HTMLButtonElement>(`[data-gadget="${type}"]`)?.addEventListener('click', () => {
      dialog.close();
      lockedUntil = 0;
      act({ type });
    });
  }
  dialogContent.querySelectorAll<HTMLButtonElement>('[data-mirror]').forEach(button => {
    button.addEventListener('click', () => {
      dialog.close();
      lockedUntil = 0;
      act({ type: 'mirror', index: Number(button.dataset.mirror) });
    });
  });
  const blink = dialogContent.querySelector<HTMLButtonElement>('[data-gadget="blink"]');
  if (!blink) return;
  blink.disabled ||= !DIRECTIONS.some(direction => destination(room, state, { type: 'blink', direction }) !== undefined);
  blink.addEventListener('click', () => {
    dialog.close();
    blinkArmed = true;
    update(false, 'Blink armed. Choose a landing tile two squares away.');
    tiles[state.player].focus({ preventScroll: true });
  });
}

function showInstall() {
  showDialog(`<p class="eyebrow">MIDNIGHT</p><h2 id="dialog-title">Install MIDNIGHT</h2>
    <ol class="guide">
      <li>Open Safari’s page menu and tap <strong>Share</strong>.</li>
      <li>Choose <strong>Add to Home Screen</strong>.</li>
      <li>Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</li>
    </ol>
    <p class="security-guide">Launch MIDNIGHT from its icon on your Home Screen.</p>`);
}

function showUpdate() {
  showDialog(`<p class="eyebrow">MIDNIGHT</p><h2 id="dialog-title">Game update</h2>
    <p class="update-version">Version ${version}</p>
    <p role="status" id="update-status"></p>
    <div class="dialog-actions">
      <button class="action subtle" id="defer-update" type="button" autofocus>Keep playing</button>
      <button class="action subtle" id="check-updates" type="button">Check now</button>
      <button class="action primary" id="apply-update" type="button" hidden>Update game</button>
    </div>`);
  const status = element('update-status');
  const checkButton = element<HTMLButtonElement>('check-updates');
  element('defer-update').addEventListener('click', () => dialog.close());
  async function check() {
    if (applyUpdate) { showUpdateReady(); return; }
    status.textContent = 'Checking for updates…';
    checkButton.disabled = true;
    try {
      const request = await checkUpdate;
      if (!request) throw new Error('Update check unavailable');
      await request();
      if (!applyUpdate) status.textContent = 'MIDNIGHT is up to date.';
    } catch {
      if (!applyUpdate) status.textContent = 'Could not check for updates. Check your connection and try again.';
    } finally { checkButton.disabled = false; }
  }
  checkButton.addEventListener('click', () => { void check(); });
  element<HTMLButtonElement>('apply-update').addEventListener('click', event => {
    if (!applyUpdate) return;
    if (!saveNow()) {
      element('update-status').textContent = 'Progress could not be saved. Try again before updating.';
      return;
    }
    (event.currentTarget as HTMLButtonElement).disabled = true;
    element('update-status').textContent = 'Loading the update…';
    applyUpdate();
  });
  void check();
}

function showUpdateReady() {
  updateApp.classList.add('update-ready');
  updateApp.setAttribute('aria-label', 'Update available');
  if (!document.getElementById('update-status')) return;
  element('check-updates').hidden = true;
  element('apply-update').hidden = false;
  element('update-status').textContent = 'An update is ready. Your saved game will resume after it loads.';
}

let tutorial: ReturnType<typeof createTutorial> | undefined;
function showTutorial() {
  showDialog('<h2 id="dialog-title">Training Heist</h2><div id="tutorial"></div>');
  tutorial ??= createTutorial(
    () => dialog.close(),
    (events, moved) => playTurn(events, save.settings.sound, moved),
    () => save.settings.motion && !reduced.matches,
  );
  tutorial.start(element('tutorial'));
}

function confirmSaveChange(replacement: Save, change: 'import' | 'reset') {
  const importing = change === 'import';
  showDialog(`<p class="eyebrow">Save data</p><h2 id="dialog-title">${importing ? 'Replace this save?' : 'Reset all progress?'}</h2>
    <p>${importing
      ? 'This backup will replace your campaign progress, expedition, collection, records, and settings on this device.'
      : 'Your campaign progress, expedition, collection, and records will be erased. Audio and motion settings will be kept.'}</p>
    <p role="status" id="save-status"></p>
    <div class="dialog-actions">
      <button class="action subtle" id="cancel-save-change" type="button" autofocus>Cancel</button>
      <button class="action primary" id="confirm-save-change" type="button">${importing ? 'Replace save' : 'Reset progress'}</button>
    </div>`);
  element('cancel-save-change').addEventListener('click', showSaveData);
  const confirm = element<HTMLButtonElement>('confirm-save-change');
  confirm.addEventListener('click', () => {
    if (!persist(replacement)) {
      element('save-status').textContent = 'Could not write to browser storage. Your current save is still intact.';
      return;
    }
    confirm.disabled = true;
    history.replaceState({ midnightScreen: 'title' }, '');
    location.reload();
  });
}

function showSaveData() {
  showDialog(`<p class="eyebrow">MIDNIGHT</p><h2 id="dialog-title">Save data</h2>
    <p>Keep a JSON copy of your progress and settings. You can import it on this device or another one.</p>
    <input id="backup-file" type="file" accept=".json,application/json" hidden>
    <p role="status" id="save-status"></p>
    <div class="dialog-actions">
      <button class="action primary" id="backup-export" type="button">Export backup</button>
      <button class="action subtle" id="backup-import" type="button">Import backup</button>
      <button class="action subtle" id="reset-progress" type="button">Reset progress</button>
      <button class="action subtle" id="back-to-guide" type="button">Back to field guide</button>
    </div>`);
  const status = element('save-status');
  const picker = element<HTMLInputElement>('backup-file');
  const importButton = element<HTMLButtonElement>('backup-import');
  element('backup-export').addEventListener('click', () => {
    syncSaveState();
    const url = URL.createObjectURL(new Blob([exportBackup(save)], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = `MIDNIGHT-backup-${dayKey()}.json`;
    dialog.append(download);
    download.click();
    download.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    status.textContent = 'Backup download started.';
  });
  importButton.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    if (!file) return;
    picker.value = '';
    importButton.disabled = true;
    status.textContent = 'Reading backup…';
    try {
      const backup = importBackup(await file.text());
      if (!picker.isConnected || !dialog.open) return;
      if (backup) confirmSaveChange(backup, 'import');
      else status.textContent = 'This file is not a valid MIDNIGHT backup for this version.';
    } catch {
      status.textContent = 'Could not read the backup file.';
    } finally {
      importButton.disabled = false;
    }
  });
  element('reset-progress').addEventListener('click', () => confirmSaveChange(newSave(save.settings), 'reset'));
  element('back-to-guide').addEventListener('click', guide);
}

function guide() {
  showDialog(`<p class="eyebrow">The Ghost</p><h2 id="dialog-title">Field guide</h2>
    <ol class="guide">
      <li><strong>Move one tile.</strong> Tap an adjacent square, or use arrows, WASD, or ZQSD. Press Space to wait.</li>
      <li><strong>Watch the patrol.</strong> The dashed box marks where the guard will stand. Stripes show the tiles the guard will see. Pillars block sight.</li>
      <li><strong>${room.allLoot ? 'Take all the relics and escape.' : 'Take the prime target and escape.'}</strong> Step onto treasure to lift it. ${room.allLoot ? 'The exit opens once you have every relic.' : 'Bonus items are optional.'} Ending a turn on the guard’s tile or reaching ${room.alarmLimit ?? ALARM_LIMIT} alarm ends the room.</li>
    </ol>
    ${room.extraPatrols?.length ? '<p class="security-guide">Copper and silver guards have separate patrols. Their next tiles are both outlined. A Decoy affects only the copper guard.</p>' : ''}
    ${room.mirrors?.length ? '<p class="security-guide">Mirrors bend guard sight, camera sweeps and laser beams by 90 degrees. Next to a mirror, open Gear to turn it. This takes a turn and changes the sightline immediately.</p>' : ''}
    ${room.casino ? '<p class="security-guide">Brass bars block passage and sight on the next turn. Paired posts mark an open crossing. Waiting advances the shutters and the patrol together.</p>' : ''}
    ${room.manor ? '<p class="security-guide">Blue tiles hide you from the guard’s sight. Amber cracks add two alarm on entry. If you stand on a double arch, open Gear to cross the passage.</p>' : ''}
    ${room.pressurePlates?.length ? '<p class="security-guide">The disks forecast the next turn. Raised amber disks ring on entry and add two alarm. Flat disks are idle. Waiting on a plate is quiet. Softstep silences entry, including a Blink landing.</p>' : ''}
    ${room.gangways?.length ? '<p class="security-guide">Cross slatted gangways. Amber chevrons mark a raised crossing. The gangways reverse as soon as the prime target leaves its display, even if a bonus relic is still aboard. Blink needs an open crossing, and guards can see across a raised one.</p>' : ''}
    ${room.meridian ? '<p class="security-guide">Follow the rails to the next searchlight position. Violet marks show its next sweep. Smoke hides you from the beam, and the Pulse Key switches it off. Cyan laser lines remain dangerous through smoke.</p>'
      : room.security?.length ? '<p class="security-guide">Violet marks show the next camera sweep. Cyan lines show lasers. Smoke hides you from sight. The Pulse Key and relay shut down electronics.</p>' : ''}
    <div class="settings">
      <label><input id="music" type="checkbox" ${save.settings.music ? 'checked' : ''}> Music when sound is on</label>
      <label class="volume"><span>Music volume</span><input id="musicVolume" type="range" min="0" max="100" value="${save.settings.musicVolume}"><output for="musicVolume">${save.settings.musicVolume}%</output></label>
      <label class="volume"><span>Sound effects volume</span><input id="effectsVolume" type="range" min="0" max="100" value="${save.settings.effectsVolume}"><output for="effectsVolume">${save.settings.effectsVolume}%</output></label>
      <label><input id="motion" type="checkbox" ${save.settings.motion ? 'checked' : ''}> Animate moves</label>
      <button class="action subtle" id="guide-tutorial" type="button">Play tutorial</button>
      <button class="action subtle" id="guide-saves" type="button">Save data</button>
      ${checkUpdate ? '<button class="action subtle" id="guide-updates" type="button">Check for updates</button>' : ''}
    </div>`);
  element<HTMLInputElement>('music').addEventListener('change', event => {
    save.settings.music = (event.currentTarget as HTMLInputElement).checked;
    refreshAudio();
    saveNow();
  });
  element<HTMLInputElement>('motion').addEventListener('change', event => {
    save.settings.motion = (event.currentTarget as HTMLInputElement).checked;
    update(false, element('signal').textContent ?? '');
    saveNow();
  });
  for (const key of ['musicVolume', 'effectsVolume'] as const) {
    const input = element<HTMLInputElement>(key);
    const value = input.nextElementSibling as HTMLOutputElement;
    input.addEventListener('input', () => {
      save.settings[key] = input.valueAsNumber;
      value.value = `${input.value}%`;
      refreshAudio();
      saveNow();
    });
  }
  document.getElementById('guide-updates')?.addEventListener('click', showUpdate);
  element('guide-tutorial').addEventListener('click', showTutorial);
  element('guide-saves').addEventListener('click', showSaveData);
}

element('close').addEventListener('click', () => dialog.close());
element('title-version').textContent = `v${version}`;
titlePlay.addEventListener('click', resumeHeist);
element('title-hideout').addEventListener('click', () => showHideout());
element('title-tutorial').addEventListener('click', showTutorial);
home.addEventListener('click', () => {
  window.clearTimeout(resultTimer);
  setScreen('title');
  titlePlay.focus();
});
help.addEventListener('click', guide);
element('rooms').addEventListener('click', () => showHideout());
gearButton.addEventListener('click', toggleGear);
primaryAction.addEventListener('click', () => {
  if (state.status === 'playing') act({ type: 'wait' });
  else if (activeRun()) showResult();
  else if (state.status === 'escaped') continueCampaign();
  else setRoom(roomIndex);
});
sound.addEventListener('click', () => {
  save.settings.sound = !save.settings.sound;
  refreshAudio();
  sound.innerHTML = icon(save.settings.sound ? 'sound' : 'mute');
  sound.setAttribute('aria-pressed', String(save.settings.sound));
  saveNow();
});
dialog.addEventListener('close', () => {
  if (!heist.hidden && !dialog.open && state.status !== 'playing') primaryAction.focus({ preventScroll: true });
  else if (tileFocusAfterDialog) tiles[state.player].focus({ preventScroll: true });
  tileFocusAfterDialog = false;
});
document.addEventListener('pointerdown', refreshAudio, { once: true });
document.addEventListener('visibilitychange', refreshAudio);
reduced.addEventListener('change', () => update(false, element('signal').textContent ?? ''));

const controls: Record<string, Direction> = {
  ArrowUp: 'north', w: 'north', z: 'north', ArrowRight: 'east', d: 'east',
  ArrowDown: 'south', s: 'south', ArrowLeft: 'west', a: 'west', q: 'west',
};
window.addEventListener('keydown', event => {
  if (heist.hidden || dialog.open || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
  if (event.key === 'Escape' && blinkArmed) {
    toggleGear();
    return;
  }
  const direction = controls[event.key] ?? controls[event.key.toLowerCase()];
  if (direction) {
    event.preventDefault();
    act({ type: blinkArmed ? 'blink' : 'move', direction });
  } else if (!blinkArmed && event.code === 'Space' && (!(event.target instanceof HTMLButtonElement) || event.target.classList.contains('tile'))) {
    event.preventDefault();
    act({ type: 'wait' });
  }
});
update(false, state.turn ? message([], { type: 'move', direction: 'north' }) : floorPrompt(loadedRun?.site));
if (history.state?.midnightScreen === 'heist') resumeHeist();
else setScreen('title');

if (import.meta.env.PROD && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  watchInstall(installApp, showInstall);
  updateApp.hidden = false;
  updateApp.addEventListener('click', showUpdate);
  checkUpdate = watchUpdate(install => {
    applyUpdate = install;
    showUpdateReady();
  });
  void checkUpdate.catch(() => undefined);
}
