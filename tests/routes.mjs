import { DIRECTIONS, GADGETS, collected, startRoom, takeTurn, turnPhase } from '../src/core/engine.ts';
const actions = [...DIRECTIONS.map(direction => ({ type: 'move', direction })), { type: 'wait' }, { type: 'relay' }, { type: 'passage' }];

export function cleanRoute(entry, all = true, initial = startRoom(entry), maxAlarm = 0) {
  const available = [...actions, ...(entry.mirrors ?? []).map((_, index) => ({ type: 'mirror', index }))];
  for (const gadget of GADGETS) {
    if (!initial.kit?.charges[gadget]) continue;
    if (gadget === 'blink') available.push(...DIRECTIONS.map(direction => ({ type: 'blink', direction })));
    else available.push({ type: gadget });
  }
  const queue = [{ state: initial, route: [] }];
  const visited = new Set();
  for (let i = 0; i < queue.length; i++) {
    const { state, route } = queue[i];
    for (const action of available) {
      const result = takeTurn(entry, state, action).state;
      if (result === state || result.alarm > maxAlarm || result.status === 'captured') continue;
      const next = [...route, action];
      if (result.status === 'escaped') {
        if (!all || collected(entry, result).length === entry.treasures.length) return next;
        continue;
      }
      const kit = result.kit;
      const signature = [result.player, turnPhase(entry, result.turn, result.coreStage), result.carried, result.alarm,
        Number(Boolean(result.relayOff)), result.mirrorsTurned ?? 0, result.coreStage ?? 0,
        ...(kit ? [kit.smoke, kit.jam ?? 0, kit.softstep ?? 0, kit.delay, Number(kit.turned),
          ...GADGETS.map(gadget => kit.charges[gadget] ?? 0)] : [])].join(':');
      if (visited.has(signature)) continue;
      visited.add(signature);
      queue.push({ state: result, route: next });
    }
  }
}
