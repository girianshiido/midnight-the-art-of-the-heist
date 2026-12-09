import type { Room } from '../core/engine';

export const palace: readonly Room[] = [
  {
    id: 'palace-foyer', name: 'The Silver Vestibule', wing: 'West arcade', par: 18, sightRange: 3,
    briefing: 'The guard can see around corners. Turn a mirror from beside it to change the next sightline.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    mirrors: [{ tile: 12, slash: false }],
    patrol: [
      { tile: 10, facing: 'south' }, { tile: 15, facing: 'east' }, { tile: 10, facing: 'east' },
      { tile: 5, facing: 'east' }, { tile: 10, facing: 'east' }, { tile: 10, facing: 'north' },
    ],
    treasures: [
      { tile: 3, name: 'The Silver Invitation', kind: 'cameo', value: 2850, target: true },
      { tile: 11, name: 'Carnival Medallion', kind: 'scarab', value: 1050 },
    ],
  },
  {
    id: 'palace-gallery', name: 'The Looking Glass Gallery', wing: 'Upper gallery', par: 23, sightRange: 3,
    briefing: 'A camera follows the mirrored lanes. Read its reflected sweep before crossing the gallery.',
    start: 20, exit: 24, walls: [1, 8, 16, 19],
    mirrors: [{ tile: 7, slash: true }, { tile: 12, slash: true }],
    patrol: [
      { tile: 3, facing: 'west' }, { tile: 4, facing: 'south' }, { tile: 9, facing: 'south' },
      { tile: 14, facing: 'west' }, { tile: 9, facing: 'north' }, { tile: 4, facing: 'west' },
    ],
    security: [{ kind: 'camera', tile: 2, range: 4, scan: ['south', 'south', null, 'east'] }],
    treasures: [
      { tile: 13, name: 'Venetian Cameo', kind: 'cameo', value: 5300, target: true },
      { tile: 5, name: 'The Onyx Fan', kind: 'idol', value: 1800 },
    ],
  },
  {
    id: 'palace-ballroom', name: 'The Midnight Ballroom', wing: 'State apartments', par: 28, sightRange: 3,
    briefing: 'A continuous beam covers the exit. Stand beside its mirror and turn it to redirect the beam.',
    start: 20, exit: 22, walls: [6, 8, 16],
    mirrors: [{ tile: 12, slash: false }, { tile: 9, slash: true }],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'west' }, { tile: 7, facing: 'south' },
    ],
    security: [
      { kind: 'laser', tile: 10, range: 4, facing: 'east', pulse: [true] },
      { kind: 'camera', tile: 4, range: 3, scan: ['south', 'west', null, 'south'] },
    ],
    treasures: [
      { tile: 3, name: 'The Midnight Masque', kind: 'mask', value: 9750, target: true },
      { tile: 5, name: 'The Violet Crown', kind: 'diamond', value: 2900 },
    ],
  },
];
