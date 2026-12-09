import type { Room } from '../core/engine';

export const casino: readonly Room[] = [
  {
    id: 'casino-foyer', casino: true, name: 'The Velvet Foyer', wing: 'Main entrance', par: 18,
    briefing: 'Time a crossing through the brass shutters. A closed shutter blocks the guard’s sight.',
    start: 20, exit: 24, walls: [1, 16, 8],
    shutters: [
      { between: [6, 7], open: [true, false] },
      { between: [11, 12], open: [false, true] },
      { between: [21, 22], open: [true, false] },
    ],
    patrol: [
      { tile: 3, facing: 'west' }, { tile: 4, facing: 'south' }, { tile: 9, facing: 'south' },
      { tile: 14, facing: 'west' }, { tile: 13, facing: 'west' }, { tile: 14, facing: 'north' },
      { tile: 9, facing: 'north' }, { tile: 4, facing: 'west' },
    ],
    treasures: [
      { tile: 19, name: 'Sovereign Chip', kind: 'cameo', value: 2650, target: true },
      { tile: 5, name: 'The Green Marker', kind: 'scarab', value: 950 },
    ],
  },
  {
    id: 'casino-salon', casino: true, name: 'The Roulette Salon', wing: 'Gaming floor', par: 25,
    briefing: 'The service exit is on the entrance side. Read the shutter cycles before crossing back with the loot.',
    start: 20, exit: 0, walls: [3, 6, 16, 17],
    shutters: [
      { between: [7, 8], open: [false, true, true, false] },
      { between: [12, 13], open: [true, false, false, true] },
      { between: [22, 23], open: [false, false, true, false] },
    ],
    patrol: [
      { tile: 13, facing: 'west' }, { tile: 18, facing: 'south' }, { tile: 23, facing: 'west' },
      { tile: 18, facing: 'north' }, { tile: 13, facing: 'west' }, { tile: 8, facing: 'north' },
      { tile: 9, facing: 'south' }, { tile: 14, facing: 'west' },
    ],
    treasures: [
      { tile: 19, name: 'The Ivory Wheel', kind: 'idol', value: 4900, target: true },
      { tile: 4, name: 'The Dealer’s Eye', kind: 'diamond', value: 1600 },
    ],
  },
  {
    id: 'casino-vault', casino: true, name: 'The House Vault', wing: 'Private reserve', par: 30, sightRange: 3,
    briefing: 'Time the shutter openings against the camera sweep and the guard’s turns.',
    start: 20, exit: 24, walls: [1, 6, 16, 18],
    shutters: [
      { between: [11, 12], open: [false, true, false, false] },
      { between: [21, 22], open: [true, false, false, true] },
    ],
    patrol: [
      { tile: 8, facing: 'south' }, { tile: 13, facing: 'west' }, { tile: 12, facing: 'west' },
      { tile: 17, facing: 'south' }, { tile: 12, facing: 'west' }, { tile: 13, facing: 'east' },
      { tile: 14, facing: 'south' }, { tile: 13, facing: 'north' },
    ],
    security: [{ kind: 'camera', tile: 2, range: 4, scan: [null, 'south', null, 'east'] }],
    treasures: [
      { tile: 4, name: 'The Night Dividend', kind: 'diamond', value: 8900, target: true },
      { tile: 10, name: 'The House Key', kind: 'mask', value: 2600 },
    ],
  },
];

export const lastCall: Room = {
  ...casino[2],
  id: 'casino-last-call',
  name: 'Last Call',
  briefing: 'Take both relics. One detection ends the contract.',
  alarmLimit: 2,
  allLoot: true,
  shutters: [
    { between: [11, 12], open: [false, false, true, false] },
    { between: [21, 22], open: [false, true, true, false] },
  ],
};
