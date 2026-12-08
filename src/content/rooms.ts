import type { Direction, PatrolStep, Room } from '../core/engine';

function patrol(tiles: readonly number[], facings: string): PatrolStep[] {
  const bearings: Record<string, Direction> = { N: 'north', E: 'east', S: 'south', W: 'west' };
  return tiles.map((tile, index) => ({ tile, facing: bearings[facings[index]] }));
}

export const rooms: readonly Room[] = [
  {
    id: 'sapphire', name: 'The Sapphire Gallery', wing: 'East wing', par: 16,
    briefing: 'Lift the Star of Orsay and take the service exit. The gilded scarab is worth a detour.',
    start: 20, exit: 24, walls: [6, 8, 16, 18],
    patrol: patrol([2, 7, 12, 11, 12, 7], 'SSWWEN'),
    treasures: [
      { tile: 13, kind: 'diamond', name: 'Star of Orsay', value: 1200, target: true },
      { tile: 10, kind: 'scarab', name: 'Gilded Scarab', value: 350 },
    ],
  },
  {
    id: 'portrait', name: 'The Portrait Hall', wing: 'South wing', par: 14,
    briefing: 'The Countess’s cameo is in the south alcove. Cross the patrol route twice to take both pieces.',
    start: 4, exit: 20, walls: [6, 8, 16, 18],
    patrol: patrol([12, 13, 14, 19, 14, 13, 12, 11], 'EESSWWWN'),
    treasures: [
      { tile: 22, kind: 'cameo', name: 'The Countess’s Cameo', value: 1800, target: true },
      { tile: 7, kind: 'ruby', name: 'Signet of Anjou', value: 550 },
    ],
  },
  {
    id: 'sculpture', name: 'The Marble Court', wing: 'Inner court', par: 16,
    briefing: 'Slip between the plinths. The bronze idol is on the far side of the court.',
    start: 4, exit: 0, walls: [6, 11, 13, 18],
    patrol: patrol([19, 14, 9, 8, 7, 12, 17, 12, 7, 8, 9, 14], 'NNWWSSWNEESS'),
    treasures: [
      { tile: 23, kind: 'idol', name: 'Bronze of Selene', value: 2300, target: true },
      { tile: 15, kind: 'cameo', name: 'Saltwater Cameo', value: 700 },
    ],
  },
  {
    id: 'ruby', name: 'The Ruby Reliquary', wing: 'Lower galleries', par: 24,
    briefing: 'The guard turns in place at the center display. Read the arrow before crossing the aisle.',
    start: 20, exit: 24, walls: [3, 8, 11, 16, 18],
    patrol: patrol([12, 12, 13, 14, 19, 14, 13, 12, 7, 2, 7], 'SEESNWWNNWS'),
    treasures: [
      { tile: 4, kind: 'ruby', name: 'The Veiled Flame', value: 3000, target: true },
      { tile: 0, kind: 'scarab', name: 'The Sun Beetle', value: 800 },
    ],
  },
  {
    id: 'crown', name: 'The Crown Chamber', wing: 'Imperial vault', par: 20,
    briefing: 'Take the Empress’s mask. Two pieces from the royal collection sit on opposite sides of the patrol.',
    start: 22, exit: 20, walls: [1, 8, 11, 16, 18],
    patrol: patrol([2, 7, 12, 13, 14, 19, 14, 13, 12, 7], 'SSEESNWWNN'),
    treasures: [
      { tile: 4, kind: 'mask', name: 'Mask of the Empress', value: 4200, target: true },
      { tile: 0, kind: 'diamond', name: 'The Winter Star', value: 950 },
      { tile: 24, kind: 'idol', name: 'The King’s Falcon', value: 1050 },
    ],
  },
];
