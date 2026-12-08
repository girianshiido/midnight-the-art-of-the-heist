import type { Room } from '../core/engine';

export const helix: readonly Room[] = [
  {
    id: 'helix-atrium', name: 'The Glass Atrium', wing: 'Atrium', par: 16,
    briefing: 'Read the camera sweep and take the Emerald Seal.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'west' },
      { tile: 12, facing: 'east' }, { tile: 7, facing: 'north' },
    ],
    security: [{ kind: 'camera', tile: 4, range: 3, scan: ['west', null, 'south', null] }],
    treasures: [
      { tile: 14, name: 'Emerald Seal', kind: 'scarab', value: 2350, target: true },
      { tile: 5, name: 'Jade Counterweight', kind: 'idol', value: 850 },
    ],
  },
  {
    id: 'helix-relay', name: 'The Relay Chamber', wing: 'Service level', par: 18,
    briefing: 'Use the relay or time the pulse lattice. Take the Helix Cipher.',
    start: 4, exit: 20, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 12, facing: 'north' }, { tile: 12, facing: 'east' },
      { tile: 12, facing: 'south' }, { tile: 12, facing: 'west' },
    ],
    security: [
      { kind: 'camera', tile: 24, range: 4, scan: ['west', null, 'north', null] },
      { kind: 'laser', tile: 10, range: 4, facing: 'east', pulse: [false, true, true, false] },
    ],
    relay: 19,
    treasures: [
      { tile: 22, name: 'Helix Cipher', kind: 'cameo', value: 4100, target: true },
      { tile: 0, name: 'Ledger of Glass', kind: 'diamond', value: 1250 },
    ],
  },
  {
    id: 'helix-argus', name: 'The ARGUS Vault', wing: 'Central vault', par: 25, sightRange: 3,
    briefing: 'ARGUS alternates two beam circuits. Reach the relay to cut its electronics.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'east' }, { tile: 13, facing: 'west' },
      { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
    ],
    security: [
      { kind: 'laser', tile: 10, range: 4, facing: 'east', pulse: [false, true, true, false, false, false] },
      { kind: 'laser', tile: 4, range: 4, facing: 'south', pulse: [true, false, false, false, true, true] },
      { kind: 'camera', tile: 0, range: 4, scan: ['east', null, null, 'south', null, null] },
    ],
    relay: 5,
    treasures: [
      { tile: 3, name: 'ARGUS Heart', kind: 'ruby', value: 7600, target: true },
      { tile: 15, name: 'Gilded Meridian', kind: 'mask', value: 1900 },
    ],
  },
];

export const cleanCircuit: Room = {
  ...helix[1],
  id: 'helix-clean-circuit',
  name: 'Clean Circuit',
  briefing: 'Take both relics. One detection ends the contract.',
  relay: undefined,
  alarmLimit: 2,
  allLoot: true,
};
