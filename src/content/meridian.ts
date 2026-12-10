import type { Room } from '../core/engine';

export const meridian: readonly Room[] = [
  {
    id: 'meridian-concourse', name: 'The Lantern Concourse', wing: 'Concourse', par: 17, meridian: true,
    briefing: 'Follow the rail to see where the searchlight will move. Take the Night Express Crest.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' }, { tile: 12, facing: 'east' },
      { tile: 13, facing: 'north' }, { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
    ],
    security: [{ kind: 'camera', tile: 0, range: 3, track: [0, 1, 2, 3, 4, 3, 2, 1], scan: ['south'] }],
    treasures: [
      { tile: 14, name: 'Night Express Crest', kind: 'mask', value: 3200, target: true },
      { tile: 15, name: 'Gilt Carriage Token', kind: 'scarab', value: 900 },
    ],
  },
  {
    id: 'meridian-platform', name: 'The South Platform', wing: 'Platforms', par: 21, meridian: true,
    briefing: 'Two searchlights cross the platform. Read the next beam before moving between the pillars.',
    start: 4, exit: 20, walls: [6, 11, 13, 16],
    patrol: [
      { tile: 7, facing: 'south' }, { tile: 12, facing: 'west' }, { tile: 17, facing: 'east' },
      { tile: 18, facing: 'north' }, { tile: 17, facing: 'south' }, { tile: 12, facing: 'north' },
    ],
    security: [
      { kind: 'camera', tile: 21, range: 3, track: [21, 22, 23, 24, 23, 22], scan: ['north', 'north', null] },
      { kind: 'camera', tile: 0, range: 3, track: [0, 5, 10, 15, 10, 5], scan: ['east', null, 'east', null] },
    ],
    treasures: [
      { tile: 19, name: 'The Silver Timetable', kind: 'cameo', value: 4900, target: true },
      { tile: 1, name: 'Conductor’s Signet', kind: 'ruby', value: 1400 },
    ],
  },
  {
    id: 'meridian-vault', name: 'The Signal Vault', wing: 'Signal vault', par: 25, sightRange: 3, meridian: true, allLoot: true,
    briefing: 'Take both relics. The laser and moving searchlights follow separate cycles.',
    start: 20, exit: 24, walls: [6, 8, 16],
    patrol: [
      { tile: 12, facing: 'east' }, { tile: 13, facing: 'east' }, { tile: 14, facing: 'north' },
      { tile: 9, facing: 'south' }, { tile: 14, facing: 'west' }, { tile: 13, facing: 'west' },
    ],
    security: [
      { kind: 'camera', tile: 0, range: 3, track: [0, 1, 2, 3, 2, 1], scan: ['south', 'south', null, 'south'] },
      { kind: 'camera', tile: 20, range: 3, track: [20, 15, 10, 5, 10, 15], scan: ['east', null, 'east'] },
      { kind: 'laser', tile: 4, range: 4, facing: 'south', pulse: [false, true, true, false] },
    ],
    treasures: [
      { tile: 7, name: 'The Midnight Chronometer', kind: 'idol', value: 6500, target: true },
      { tile: 19, name: 'The Platinum Rail', kind: 'diamond', value: 2000 },
    ],
  },
];
