import { Board } from './board';
import { ALARM_LIMIT, destination, guardsAt, hasTarget, sight, SIZE, startRoom, takeTurn, tileName, type Action, type GameState, type Room, type TurnEvent } from '../core/engine';

const room: Room = {
  id: 'training', name: 'Training Heist', wing: 'Practice gallery', briefing: '', par: 5,
  start: 20, exit: 24, walls: [6, 18],
  patrol: [
    { tile: 7, facing: 'east' }, { tile: 12, facing: 'east' }, { tile: 12, facing: 'south' },
    { tile: 13, facing: 'east' }, { tile: 13, facing: 'north' }, { tile: 12, facing: 'west' },
  ],
  treasures: [{ tile: 23, name: 'Practice diamond', kind: 'diamond', target: true, value: 100 }],
};

const lessons = [
  'Move right onto the outlined tile. The dashed square marks where the guard will stand after your move.',
  'The next tile is striped. The guard will see you there this turn. Wait to let the patrol pass.',
  'The guard has turned away. Cross onto the outlined tile now.',
  'Step onto the diamond to take it and unlock the exit.',
  'The exit is open. Step through it to finish the practice heist.',
];

export function createTutorial(done: () => void, feedback: (events: readonly TurnEvent[], moved: boolean) => void, animate: () => boolean) {
  const root = document.createElement('div');
  root.className = 'training';
  root.innerHTML = `
    <div class="board-frame training-board">
      <div class="board-inner">
        <canvas aria-hidden="true" width="500" height="500"></canvas>
        <div class="tile-grid" role="group" aria-label="Practice gallery. Press Right Arrow to move or Space to wait."></div>
      </div>
    </div>
    <div class="training-copy">
      <p class="training-meta"><span></span><span></span></p>
      <p class="training-prompt" role="status"></p>
      <button class="action primary" type="button"></button>
    </div>`;
  const board = new Board(root.querySelector('canvas')!);
  const grid = root.querySelector('.tile-grid')!;
  const [progress, alarm] = root.querySelectorAll('.training-meta span');
  const prompt = root.querySelector('.training-prompt')!;
  const button = root.querySelector<HTMLButtonElement>('.training-copy button')!;
  let state = startRoom(room);
  let checkpoint: GameState | undefined;
  const move = { type: 'move', direction: 'east' } as const;
  const tiles = Array.from({ length: SIZE * SIZE }, (_, tile) => {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'tile';
    control.addEventListener('click', () => {
      if (tile === destination(room, state, move)) play(move);
    });
    return control;
  });
  grid.append(...tiles);

  function render(animated: boolean) {
    const escaped = state.status === 'escaped';
    const guards = guardsAt(room, state);
    const next = guardsAt(room, state, 1);
    const danger = escaped ? [] : sight(room, next[0], state.turn + 1);
    const target = !checkpoint && !escaped ? destination(room, state, move) : undefined;
    const wait = state.turn === 1;
    const ready = hasTarget(room, state);
    const focusedControl = grid.contains(document.activeElement) || document.activeElement === button;
    progress.textContent = escaped ? 'Training complete' : `Step ${checkpoint ? 2 : state.turn + 1} of ${lessons.length}`;
    alarm.textContent = `Alarm ${state.alarm} / ${ALARM_LIMIT}`;
    prompt.textContent = checkpoint
      ? 'Spotted. Crossing the striped tile raised the alarm by two. Rewind and try waiting first.'
      : escaped ? 'You read the patrol, took the diamond and escaped unseen.' : lessons[state.turn];
    button.textContent = checkpoint ? 'Rewind' : escaped ? 'Done' : 'Wait a turn';
    button.disabled = !checkpoint && !escaped && !wait;
    tiles.forEach((tile, index) => {
      const current = index === state.player;
      const label = [tileName(index)];
      if (current) label.push('your position');
      if (room.walls.includes(index)) label.push('stone pillar');
      if (!escaped && index === next[0].tile) label.push('guard ends next turn here');
      if (danger.includes(index)) label.push('spotted here next turn');
      if (index === room.treasures[0].tile && !ready) label.push('practice diamond');
      if (index === room.exit) label.push(ready ? 'exit open' : 'exit locked');
      if (index === target) label.push('move here');
      tile.setAttribute('aria-label', label.join(', '));
      tile.setAttribute('aria-disabled', String(index !== target));
      tile.toggleAttribute('data-training-target', index === target && !wait);
      tile.tabIndex = current && !checkpoint && !escaped ? 0 : -1;
    });
    board.update(room, 0, {
      state, guards, next, danger, moves: target === undefined ? [] : [target],
      beams: { camera: [], laser: [] }, blackout: false, scene: 'museum', usingPassage: false,
    }, animated && animate());
    if (checkpoint || escaped) button.focus({ preventScroll: true });
    else if (focusedControl) tiles[state.player].focus({ preventScroll: true });
  }

  function play(action: Action) {
    if (checkpoint || state.status !== 'playing' || (action.type === 'wait' && state.turn !== 1)) return;
    const previous = state;
    const result = takeTurn(room, previous, action);
    if (result.state === previous) return;
    state = result.state;
    if (state.alarm > previous.alarm) checkpoint = previous;
    feedback(result.events, action.type === 'move');
    render(true);
  }

  button.addEventListener('click', () => {
    if (checkpoint) {
      state = checkpoint;
      checkpoint = undefined;
      render(false);
    } else if (state.status === 'escaped') done();
    else play({ type: 'wait' });
  });
  grid.addEventListener('keydown', event => {
    if (!(event instanceof KeyboardEvent) || event.repeat) return;
    if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
      event.preventDefault();
      play(move);
    } else if (event.code === 'Space') {
      event.preventDefault();
      play({ type: 'wait' });
    }
  });
  return {
    start(host: HTMLElement) {
      state = startRoom(room);
      checkpoint = undefined;
      host.replaceChildren(root);
      render(false);
      tiles[state.player].focus({ preventScroll: true });
    },
  };
}
