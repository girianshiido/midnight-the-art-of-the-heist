import { DIRECTIONS, collected, startRoom, takeTurn, turnPhase } from '../src/core/engine.ts';
const actions = [...DIRECTIONS.map(direction => ({ type: 'move', direction })), { type: 'wait' }, { type: 'relay' }, { type: 'passage' }];

export function cleanRoute(entry, all = true) {
  const available = [...actions, ...(entry.mirrors ?? []).map((_, index) => ({ type: 'mirror', index }))];
  const initial = startRoom(entry);
  const queue = [{ state: initial, route: [] }];
  const visited = new Set();
  for (let i = 0; i < queue.length; i++) {
    const { state, route } = queue[i];
    for (const action of available) {
      const result = takeTurn(entry, state, action).state;
      if (result === state || result.alarm || result.status === 'captured') continue;
      const next = [...route, action];
      if (result.status === 'escaped') {
        if (!all || collected(entry, result).length === entry.treasures.length) return next;
        continue;
      }
      const signature = [result.player, turnPhase(entry, result.turn), result.carried, Number(Boolean(result.relayOff)), result.mirrorsTurned ?? 0].join(':');
      if (visited.has(signature)) continue;
      visited.add(signature);
      queue.push({ state: result, route: next });
    }
  }
}
