import type { Room } from '../core/engine';

export const nocturne: readonly Room[] = [
  {
    id: 'nocturne-promenade', name: 'The Moonlit Deck', wing: 'Promenade', par: 18,
    briefing: 'Cross the open gangway to the Compass. Taking it reverses the crossings.',
    start: 20, exit: 24, walls: [6, 8, 11, 13, 17],
    gangways: [
      { between: [10, 15], opensOnTheft: false },
      { between: [14, 19], opensOnTheft: true },
    ],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'south' }, { tile: 7, facing: 'north' },
    ],
    treasures: [
      { tile: 4, name: 'The Moonwake Compass', kind: 'sphere', value: 3900, target: true },
      { tile: 5, name: 'The First Passage', kind: 'cameo', value: 1050 },
    ],
  },
  {
    id: 'nocturne-ballroom', name: 'The Ocean Salon', wing: 'Salon', par: 22,
    briefing: 'Plot your return before lifting the Pearl. A camera sweeps the approach to the exit.',
    start: 0, exit: 4, walls: [6, 8, 11, 13, 16, 18],
    gangways: [
      { between: [5, 10], opensOnTheft: false },
      { between: [7, 12], opensOnTheft: true },
      { between: [9, 14], opensOnTheft: true },
    ],
    patrol: [
      { tile: 22, facing: 'north' }, { tile: 17, facing: 'north' }, { tile: 12, facing: 'north' },
      { tile: 17, facing: 'south' }, { tile: 22, facing: 'west' }, { tile: 21, facing: 'east' },
    ],
    security: [{ kind: 'camera', tile: 3, range: 2, scan: ['east', null, 'west', null] }],
    treasures: [
      { tile: 19, name: 'The Undertow Pearl', kind: 'sphere', value: 5550, target: true },
      { tile: 20, name: 'The Captain’s Seal', kind: 'scarab', value: 1650 },
    ],
  },
  {
    id: 'nocturne-vault', name: 'The Tidal Vault', wing: 'Tidal vault', par: 26, allLoot: true,
    briefing: 'Take both relics. The Crown shifts the gangways and opens the route back to the exit.',
    start: 20, exit: 24, walls: [6, 8, 11, 13, 16, 18],
    gangways: [
      { between: [10, 15], opensOnTheft: false },
      { between: [12, 17], opensOnTheft: false },
      { between: [14, 19], opensOnTheft: true },
    ],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' }, { tile: 12, facing: 'south' },
      { tile: 7, facing: 'north' }, { tile: 2, facing: 'east' }, { tile: 1, facing: 'east' },
    ],
    extraPatrols: [[
      { tile: 24, facing: 'south' }, { tile: 23, facing: 'east' },
      { tile: 22, facing: 'west' }, { tile: 23, facing: 'east' },
    ]],
    treasures: [
      { tile: 0, name: 'The Crown of Tides', kind: 'mask', value: 9200, target: true },
      { tile: 17, name: 'The Silver Sextant', kind: 'idol', value: 2900 },
    ],
  },
];
