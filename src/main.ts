import './ui/style.css';
import {
  ALARM_LIMIT, DIRECTIONS, collected, destination, currentGuard, nextGuard, hasTarget, sight, startRoom, takeTurn, verdict,
  type Action, type Direction, type GameState, type Treasure, type TurnEvent,
} from './core/engine';
import { rooms } from './content/rooms';
import { FLOOR_COUNT, canDescend, descend, priorHaul, roomForFloor, secureExpedition, startExpedition } from './core/expedition';
import { collectionPanel, expeditionResult, gearPanel, hideoutPanel } from './ui/expedition';
import { Board } from './ui/board';
import { playTurn, syncAudio } from './audio/score';
import { load, persist, unlockIndex } from './persistence/save';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const icons = {
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  help: 'M9 8a3.2 3.2 0 1 1 4.7 2.8c-1.6 1-1.7 1.7-1.7 3.2m0 3h.01',
  close: 'M6 6l12 12M18 6 6 18',
  retry: 'M4 10a8 8 0 1 1 1 7M4 5v5h5',
  wait: 'M6 3h12M6 21h12M7 3v3c0 3 5 4 5 6s-5 3-5 6v3m10-18v3c0 3-5 4-5 6s5 3 5 6v3',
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
let room = loadedRun ? roomForFloor(loadedRun.seed, loadedRun.floor) : rooms[roomIndex];
let state = loadedRun?.state ?? save.state ?? startRoom(room);
let haul = loadedRun ? priorHaul(loadedRun) : [];
let blinkArmed = false;
let lockedUntil = 0;
let resultTimer: number | undefined;
const number = new Intl.NumberFormat('en');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = element<HTMLDialogElement>('dialog');
const dialogContent = element('dialog-content');
const sound = element<HTMLButtonElement>('sound');
const wait = element<HTMLButtonElement>('wait');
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
element('help').innerHTML = icon('help');
element('close').innerHTML = icon('close');
element('wait').querySelector('.action-icon')!.innerHTML = icon('wait');
element('rooms').querySelector('.action-icon')!.innerHTML = icon('rooms');

function saveNow() {
  const run = activeRun();
  if (run) run.state = state;
  else {
    save.roomId = room.id;
    save.state = state;
  }
  if (!persist(save)) element('signal').textContent += ' Progress cannot be saved on this browser.';
}

function enterScene() {
  window.clearTimeout(resultTimer);
  lockedUntil = 0;
  blinkArmed = false;
  if (dialog.open) dialog.close();
  tileFocusAfterDialog = false;
  const run = activeRun();
  haul = run ? priorHaul(run) : [];
  const prompt = run ? 'Take the prime target. Gear holds three single-use gadgets.' : 'Tap a neighboring tile. Stripes show the guard’s next sightline.';
  update(false, state.turn ? message([], { type: 'move', direction: 'north' }) : prompt);
  saveNow();
}

function setRoom(index: number, resume = false) {
  save.mode = 'campaign';
  roomIndex = index;
  room = rooms[index];
  state = resume ? save.state ?? startRoom(room) : startRoom(room);
  enterScene();
}

function enterExpedition() {
  const run = save.expedition ?? startExpedition(crypto.getRandomValues(new Uint32Array(1))[0]);
  save.expedition = run;
  save.mode = 'expedition';
  room = roomForFloor(run.seed, run.floor);
  state = run.state;
  enterScene();
  if (state.status !== 'playing') showResult();
}

function totalHaul(bag: readonly Treasure[] = collected(room, state)): number {
  return [...haul, ...bag].reduce((sum, item) => sum + item.value, 0);
}

function tileName(tile: number): string {
  return 'ABCDE'[tile % 5] + (Math.floor(tile / 5) + 1);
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

function update(animate: boolean, signal: string) {
  const run = activeRun();
  const guard = currentGuard(room, state);
  const next = nextGuard(room, state);
  const danger = (state.kit?.smoke ?? 0) > 1 ? [] : sight(room, next);
  const type = blinkArmed ? 'blink' : 'move';
  const moves = DIRECTIONS.flatMap(direction => {
    const tile = destination(room, state, { type, direction });
    return tile === undefined ? [] : [tile];
  });
  const previousFocus = document.activeElement;
  const bag = collected(room, state);
  const target = room.treasures.find(item => item.target)!;
  const ready = hasTarget(room, state);

  element('room-title').textContent = room.name;
  element('room-number').textContent = run ? `Floor ${run.floor + 1} of ${FLOOR_COUNT}` : `Room ${roomIndex + 1} of ${rooms.length}`;
  document.querySelector<HTMLElement>('.museum-dossier')!.hidden = Boolean(run);
  document.querySelector<HTMLElement>('.medals-panel')!.hidden = Boolean(run);
  element('loot-label').textContent = run ? 'Unsecured loot' : 'Carried loot';
  element('briefing').textContent = run ? `Take ${target.name} and reach the service exit. Guard sight: ${room.sightRange ?? 2} tiles.` : room.briefing;
  element('wing').textContent = room.wing;
  element('turn').textContent = `Turn ${String(state.turn).padStart(2, '0')}`;
  element('par').textContent = String(room.par);
  element('target').textContent = target.name;
  element('target-state').textContent = ready ? 'Exit open' : 'Exit locked';
  element('target-state').classList.toggle('is-open', ready);
  alarm.setAttribute('aria-valuenow', String(state.alarm));
  element('alarm-value').textContent = `${state.alarm} / ${ALARM_LIMIT}`;
  Array.from(alarm.children).forEach((segment, i) => segment.classList.toggle('lit', i < state.alarm));
  element('signal').textContent = signal;
  element('signal').classList.toggle('warning', signal.startsWith('Spotted') || state.status === 'captured');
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
    if (treasure) labels.push(treasure.name, treasure.target ? 'prime target' : 'bonus treasure');
    if (guard.tile === tile) labels.push(`guard facing ${guard.facing}`);
    if (next.tile === tile && state.status === 'playing') labels.push(`guard ends next turn here, facing ${next.facing}`);
    if (danger.includes(tile) && state.status === 'playing') labels.push('spotted here next turn');
    const move = moves.includes(tile);
    if (move) labels.push(blinkArmed ? 'blink here' : 'move here');
    button.setAttribute('aria-label', labels.join(', '));
    button.setAttribute('aria-disabled', String(!move));
    button.tabIndex = tile === state.player ? 0 : -1;
  });
  if (tiles.includes(previousFocus as HTMLButtonElement)) tiles[state.player].focus({ preventScroll: true });
  wait.disabled = state.status !== 'playing' || blinkArmed;
  const gearLabel = run ? state.status !== 'playing' ? 'Result' : blinkArmed ? 'Cancel' : 'Gear' : 'Retry';
  gearButton.querySelector('span:last-child')!.textContent = gearLabel;
  gearButton.querySelector('.action-icon')!.innerHTML = icon(run ? blinkArmed ? 'close' : 'gear' : 'retry');
  gearButton.toggleAttribute('data-armed', blinkArmed);
  sound.innerHTML = icon(save.settings.sound ? 'sound' : 'mute');
  sound.setAttribute('aria-pressed', String(save.settings.sound));
  document.documentElement.classList.toggle('still', reduced.matches || !save.settings.motion);

  board.update(room, run ? run.floor + 2 : roomIndex, { state, guard, next, danger, moves, blinking: blinkArmed }, animate && !reduced.matches && save.settings.motion);
}

function message(events: readonly TurnEvent[], action: Action): string {
  if (state.status === 'captured') return state.reason === 'collision' ? 'Caught on the guard’s tile.' : 'The alarm reached its limit.';
  if (state.status === 'escaped') return 'You slipped out with the loot.';
  if (events.some(event => event.type === 'seen')) return 'Spotted. Alarm increased by two.';
  if (events.some(event => event.type === 'opened')) return 'Prime target taken. The exit is open.';
  if (events.some(event => event.type === 'locked')) return 'The exit opens once you have the prime target.';
  const loot = events.find(event => event.type === 'loot');
  if (loot) return `${loot.treasure.name} collected.`;
  if (action.type === 'smoke') return 'Veiled now and through your next action.';
  if (action.type === 'decoy') return 'The guard held position and turned around.';
  if ((state.kit?.smoke ?? 0) > 0) return 'Smoke covered that action. The veil has lifted.';
  if (action.type === 'blink') return 'Blink landed. Read the next patrol step.';
  if (activeRun()?.floor === 0 && state.turn === 1) return 'Gear opens your kit. Take the prime target to unlock the exit.';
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
  update(true, message(result.events, action));
  playTurn(result.events, save.settings.sound, action.type === 'move' || action.type === 'blink');
  saveNow();
  if (state.status !== 'playing') resultTimer = window.setTimeout(showResult, 220);
}

let tileFocusAfterDialog = false;
function showDialog(content: string) {
  dialogContent.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  (dialogContent.querySelector<HTMLElement>('[autofocus]') ?? element('close')).focus();
}

function showResult() {
  const run = activeRun();
  if (run) {
    const next = canDescend(run) ? roomForFloor(run.seed, run.floor + 1) : undefined;
    showDialog(expeditionResult(run, totalHaul(), next));
    element('descend')?.addEventListener('click', () => {
      save.expedition = descend(run);
      enterExpedition();
    });
    element('extract')?.addEventListener('click', () => {
      const secured = secureExpedition(save.profile, run, room);
      const value = secured.bank - save.profile.bank;
      save.profile = secured;
      finishExpedition(`${number.format(value)} secured. Your collection has been updated.`);
    });
    element('end-expedition')?.addEventListener('click', () => finishExpedition('You escaped custody. Your secured haul is intact.'));
    return;
  }
  const won = state.status === 'escaped';
  const score = verdict(room, state);
  const finalRoom = roomIndex === rooms.length - 1;
  const marks = [
    { earned: state.alarm === 0, label: 'Never spotted' },
    { earned: collected(room, state).length === room.treasures.length, label: 'Every treasure recovered' },
    { earned: state.turn <= room.par, label: `Finished within ${room.par} turns` },
  ];
  showDialog(`<p class="eyebrow">${room.name}</p>
    <h2 id="dialog-title">${won ? (finalRoom ? 'The museum is yours' : state.alarm ? 'Out with the loot' : 'Clean getaway') : 'Caught after midnight'}</h2>
    <p>${won ? `${number.format(score.loot)} secured in ${score.turns} turns.`
      : state.reason === 'collision' ? 'You ended a turn on the guard’s tile. This room’s loot was lost.' : 'The alarm reached eight. This room’s loot was lost.'}</p>
    ${won ? `<ul class="result-marks">${marks.map(mark => `<li class="${mark.earned ? 'earned' : ''}"><span aria-hidden="true">${mark.earned ? '◆' : '◇'}</span> ${mark.label}</li>`).join('')}</ul>` : ''}
    <div class="dialog-actions">
      <button class="action ${won ? 'subtle' : 'primary'}" id="replay" type="button" ${won ? '' : 'autofocus'}>${won ? 'Replay room' : 'Try again'}</button>
      ${won ? `<button class="action primary" id="advance" type="button" autofocus>${finalRoom ? 'Room Records' : 'Next room'}</button>` : ''}
    </div>`);
  element('replay').addEventListener('click', () => setRoom(roomIndex));
  element('advance')?.addEventListener('click', () => finalRoom ? roomSelect() : setRoom(roomIndex + 1));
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
  if (index === roomIndex) { dialog.close(); return; }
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

function showHideout(notice = '') {
  window.clearTimeout(resultTimer);
  showDialog(hideoutPanel(save.profile, save.expedition, notice));
  element('start-expedition').addEventListener('click', enterExpedition);
  element('show-records').addEventListener('click', roomSelect);
  element('show-collection').addEventListener('click', () => {
    showDialog(collectionPanel(save.profile));
    element('back-hideout').addEventListener('click', () => showHideout());
  });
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
  dialogContent.querySelector<HTMLButtonElement>('[data-gadget="smoke"]')!.addEventListener('click', () => {
    dialog.close();
    lockedUntil = 0;
    act({ type: 'smoke' });
  });
  dialogContent.querySelector<HTMLButtonElement>('[data-gadget="decoy"]')!.addEventListener('click', () => {
    dialog.close();
    lockedUntil = 0;
    act({ type: 'decoy' });
  });
  const blink = dialogContent.querySelector<HTMLButtonElement>('[data-gadget="blink"]')!;
  blink.disabled ||= !DIRECTIONS.some(direction => destination(room, state, { type: 'blink', direction }) !== undefined);
  blink.addEventListener('click', () => {
    dialog.close();
    blinkArmed = true;
    update(false, 'Blink armed. Choose a landing tile two squares away.');
    tiles[state.player].focus({ preventScroll: true });
  });
}

function guide() {
  showDialog(`<p class="eyebrow">The Ghost</p><h2 id="dialog-title">Field guide</h2>
    <ol class="guide">
      <li><strong>Move one tile.</strong> Tap an adjacent square, or use arrows, WASD, or ZQSD. Press Space to wait.</li>
      <li><strong>Watch the patrol.</strong> The dashed box marks where the guard will stand. Stripes show the tiles the guard will see. Pillars block sight.</li>
      <li><strong>Take the prime target and escape.</strong> Step onto treasure to lift it. Bonus items are optional. Ending a turn on the guard’s tile or reaching eight alarm ends the room.</li>
    </ol>
    <div class="settings">
      <label><input id="music" type="checkbox" ${save.settings.music ? 'checked' : ''}> Music when sound is on</label>
      <label><input id="motion" type="checkbox" ${save.settings.motion ? 'checked' : ''}> Animate moves</label>
    </div>`);
  element<HTMLInputElement>('music').addEventListener('change', event => {
    save.settings.music = (event.currentTarget as HTMLInputElement).checked;
    syncAudio(save.settings.sound, save.settings.music);
    saveNow();
  });
  element<HTMLInputElement>('motion').addEventListener('change', event => {
    save.settings.motion = (event.currentTarget as HTMLInputElement).checked;
    update(false, element('signal').textContent ?? '');
    saveNow();
  });
}

element('close').addEventListener('click', () => dialog.close());
element('help').addEventListener('click', guide);
element('rooms').addEventListener('click', () => showHideout());
gearButton.addEventListener('click', toggleGear);
wait.addEventListener('click', () => act({ type: 'wait' }));
sound.addEventListener('click', () => {
  save.settings.sound = !save.settings.sound;
  syncAudio(save.settings.sound, save.settings.music);
  sound.innerHTML = icon(save.settings.sound ? 'sound' : 'mute');
  sound.setAttribute('aria-pressed', String(save.settings.sound));
  saveNow();
});
dialog.addEventListener('close', () => {
  if (tileFocusAfterDialog) tiles[state.player].focus({ preventScroll: true });
  tileFocusAfterDialog = false;
});
document.addEventListener('pointerdown', () => {
  if (save.settings.sound) syncAudio(save.settings.sound, save.settings.music);
}, { once: true });
document.addEventListener('visibilitychange', () => syncAudio(save.settings.sound, save.settings.music));
reduced.addEventListener('change', () => update(false, element('signal').textContent ?? ''));

const controls: Record<string, Direction> = {
  ArrowUp: 'north', w: 'north', z: 'north', ArrowRight: 'east', d: 'east',
  ArrowDown: 'south', s: 'south', ArrowLeft: 'west', a: 'west', q: 'west',
};
window.addEventListener('keydown', event => {
  if (dialog.open || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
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
update(false, state.turn ? message([], { type: 'move', direction: 'north' })
  : loadedRun ? 'Take the prime target. Gear holds three single-use gadgets.'
  : 'Tap a neighboring tile. Stripes show the guard’s next sightline.');
if (state.status !== 'playing') {
  tileFocusAfterDialog = true;
  showResult();
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  }, { once: true });
}
