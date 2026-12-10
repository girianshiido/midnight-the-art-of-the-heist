import type { Room } from '../core/engine';

export const observatory: readonly Room[] = [
  {
    id: 'aster-gallery', name: 'The Star Gallery', wing: 'Gallery', par: 16,
    briefing: 'A raised amber plate rings when stepped on. Cross when its disk is flat.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' }, { tile: 12, facing: 'west' },
      { tile: 11, facing: 'north' }, { tile: 12, facing: 'east' }, { tile: 7, facing: 'north' },
    ],
    pressurePlates: [
      { tile: 10, armed: [true, false] },
      { tile: 14, armed: [false, true] },
      { tile: 22, armed: [true, false] },
    ],
    treasures: [
      { tile: 4, name: 'The Atlas Lens', kind: 'diamond', value: 3500, target: true },
      { tile: 15, name: 'Vesper Medallion', kind: 'cameo', value: 800 },
    ],
  },
  {
    id: 'aster-sidereal', name: 'The Sidereal Hall', wing: 'Meridian hall', par: 20,
    briefing: 'The two plate rhythms overlap. Changing pace can break the guard’s line.',
    start: 0, exit: 24, walls: [1, 7, 17, 23],
    patrol: [
      { tile: 9, facing: 'south' }, { tile: 14, facing: 'west' }, { tile: 13, facing: 'west' },
      { tile: 12, facing: 'south' }, { tile: 13, facing: 'east' }, { tile: 14, facing: 'north' },
    ],
    pressurePlates: [
      { tile: 5, armed: [true, false, false] },
      { tile: 11, armed: [false, true, true] },
      { tile: 18, armed: [true, false, true] },
      { tile: 19, armed: [true, false] },
    ],
    treasures: [
      { tile: 3, name: 'The Sidereal Dial', kind: 'idol', value: 5100, target: true },
      { tile: 21, name: 'Brass Solstice Key', kind: 'scarab', value: 1350 },
    ],
  },
  {
    id: 'aster-orrery', name: 'The Orrery Vault', wing: 'Orrery', par: 26, allLoot: true,
    briefing: 'Both relics are required. Time each crossing against the plates and both patrols.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' }, { tile: 12, facing: 'west' },
      { tile: 11, facing: 'west' }, { tile: 12, facing: 'east' }, { tile: 7, facing: 'north' },
    ],
    extraPatrols: [[
      { tile: 4, facing: 'west' }, { tile: 9, facing: 'north' },
      { tile: 14, facing: 'west' }, { tile: 9, facing: 'north' },
    ]],
    pressurePlates: [
      { tile: 5, armed: [true, true, false] },
      { tile: 13, armed: [true, false, false] },
      { tile: 15, armed: [true, false] },
      { tile: 19, armed: [true, false, false, true] },
      { tile: 22, armed: [false, true, true, false] },
    ],
    treasures: [
      { tile: 0, name: 'The Aster Sphere', kind: 'sphere', value: 8400, target: true },
      { tile: 13, name: 'Crown of the Zenith', kind: 'mask', value: 2600 },
    ],
  },
];
