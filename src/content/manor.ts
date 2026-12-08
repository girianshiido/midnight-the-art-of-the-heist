import type { Room } from '../core/engine';

export const manor: readonly Room[] = [
  {
    id: 'manor-lantern', manor: true, name: 'The Lantern Hall', wing: 'West entrance', par: 18,
    briefing: 'Cross the lantern hall under cover of shadow, and stay off the creaking parquet.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
    ],
    shadows: [11, 13, 17], creaks: [1, 21],
    treasures: [
      { tile: 14, name: 'Blackwood Signet', kind: 'cameo', value: 2450, target: true },
      { tile: 5, name: 'Amber Nightlight', kind: 'idol', value: 1050 },
    ],
  },
  {
    id: 'manor-music', manor: true, name: 'The Music Room', wing: 'North gallery', par: 22,
    briefing: 'Leave the wooden aisle silent when the steward crosses between the instruments.',
    start: 0, exit: 24, walls: [6, 8, 16, 18],
    patrol: [
      { tile: 2, facing: 'west' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'east' }, { tile: 13, facing: 'east' },
      { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
    ],
    shadows: [10, 11, 14, 17], creaks: [1, 3, 21, 23],
    treasures: [
      { tile: 14, name: 'Ivory Nocturne', kind: 'diamond', value: 4650, target: true },
      { tile: 20, name: 'Garnet Metronome', kind: 'ruby', value: 1750 },
    ],
  },
  {
    id: 'manor-library', manor: true, name: 'The Portrait Library', wing: 'Private study', par: 26, sightRange: 3,
    briefing: 'The steward patrols the bookcases. A passage in the shelving leads to a secluded cache.',
    start: 20, exit: 24, walls: [3, 6, 8, 9, 16, 18],
    patrol: [
      { tile: 2, facing: 'south' }, { tile: 7, facing: 'south' },
      { tile: 12, facing: 'east' }, { tile: 17, facing: 'east' },
      { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
    ],
    shadows: [10, 13, 22], creaks: [1, 19, 21],
    passage: [13, 4],
    treasures: [
      { tile: 14, name: 'The Blackwood Testament', kind: 'cameo', value: 8150, target: true },
      { tile: 4, name: 'Moonstone Reliquary', kind: 'mask', value: 2800 },
    ],
  },
];
