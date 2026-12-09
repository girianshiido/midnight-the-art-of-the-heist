import { manor } from './manor.ts';
import { palace } from './palace.ts';
import { rooms } from './rooms.ts';
import type { Gadget, Room } from '../core/engine.ts';

export const TRIAL_SITES = ['quick-change', 'silent-library', 'prism-lock', 'crossed-watches', 'double-reflection', 'argus-core', 'perfect-copy'] as const;
export type TrialSite = typeof TRIAL_SITES[number];

type Trial = { location: string; room: Room; gadget?: Gadget };

export const TRIALS: Record<TrialSite, Trial> = {
  'quick-change': {
    location: 'Imperial Museum', gadget: 'blink',
    room: { ...rooms[4], id: 'quick-change', name: 'Quick Change', allLoot: true, turnLimit: 18,
      briefing: 'Take all three relics and get out within 18 turns. Your only gadget is Blink.' },
  },
  'silent-library': {
    location: 'Blackwood Manor', gadget: 'softstep',
    room: { ...manor[2], id: 'silent-library', name: 'Silent Library', allLoot: true, alarmLimit: 2,
      creaks: [...manor[2].creaks!, manor[2].passage![1]],
      briefing: 'The secret cache creaks. Take both relics without raising the alarm. You have one Softstep charge.' },
  },
  'prism-lock': {
    location: 'Palace of Masks',
    room: { ...palace[2], id: 'prism-lock', name: 'Prism Lock', allLoot: true, alarmLimit: 2,
      briefing: 'Redirect the laser and secure both relics. Your kit is sealed and one detection ends the contract.' },
  },
  'crossed-watches': {
    location: 'Imperial Museum', gadget: 'decoy',
    room: { ...rooms[4], id: 'crossed-watches', name: 'Crossed Watches', allLoot: true, alarmLimit: 2,
      extraPatrols: [[{ tile: 23, facing: 'west' }, { tile: 24, facing: 'east' }, { tile: 23, facing: 'east' }]],
      briefing: 'Two guards, one Decoy. Only the copper guard reacts to it. Take all three relics without raising the alarm.' },
  },
  'double-reflection': {
    location: 'Palace of Masks', gadget: 'smoke',
    room: { ...palace[2], id: 'double-reflection', name: 'Double Reflection', allLoot: true, alarmLimit: 2,
      extraPatrols: [[{ tile: 5, facing: 'north' }, { tile: 10, facing: 'east' }, { tile: 5, facing: 'south' }]],
      briefing: 'Two patrols cross the mirrored ballroom. Redirect the laser and secure both relics. One Smoke Veil is available.' },
  },
  'argus-core': {
    location: 'Helix Bank',
    room: {
      id: 'argus-core', name: 'ARGUS Core', wing: 'Security vault', par: 20, turnLimit: 28, alarmLimit: 6,
      briefing: 'Cut the first relay to expose the second. Shut down ARGUS, take its core, and reach the exit.',
      start: 20, exit: 24, walls: [6, 11, 18],
      patrol: [
        { tile: 7, facing: 'south' }, { tile: 8, facing: 'east' }, { tile: 13, facing: 'south' },
        { tile: 12, facing: 'west' }, { tile: 7, facing: 'north' },
      ],
      security: [{ kind: 'laser', tile: 17, facing: 'west', range: 2, pulse: [true, false, false] },
        { kind: 'camera', tile: 1, range: 3, scan: ['east', null, 'west', 'east'] }],
      core: {
        terminals: [16, 14],
        lockdown: [{ kind: 'laser', tile: 4, facing: 'south', range: 4, pulse: [true, true, false, false] },
          { kind: 'laser', tile: 22, facing: 'north', range: 4, pulse: [false, true, false] },
          { kind: 'camera', tile: 9, range: 3, scan: ['south', 'west', 'south', null] }],
      },
      treasures: [{ tile: 2, kind: 'idol', name: 'The ARGUS Core', target: true, value: 4200 }],
    },
  },
  'perfect-copy': {
    location: 'Imperial Museum', gadget: 'replica',
    room: {
      id: 'perfect-copy', name: 'Perfect Copy', wing: 'Ivory gallery', par: 18, alarmLimit: 2, allLoot: true,
      briefing: 'Use Replica from beside the guarded mask. Take the second relic and escape unseen to recruit the Forger.',
      start: 20, exit: 24, walls: [6, 8, 18],
      patrol: [
        { tile: 12, facing: 'north' }, { tile: 12, facing: 'east' }, { tile: 12, facing: 'south' }, { tile: 12, facing: 'west' },
      ],
      extraPatrols: [[{ tile: 9, facing: 'north' }, { tile: 4, facing: 'east' }, { tile: 9, facing: 'west' },
        { tile: 14, facing: 'south' }, { tile: 19, facing: 'west' }, { tile: 14, facing: 'north' }]],
      treasures: [
        { tile: 12, kind: 'mask', name: 'The Ivory Mask', target: true, value: 2600 },
        { tile: 3, kind: 'ruby', name: 'The Gilded Seal', value: 550 },
      ],
    },
  },
};

export function isTrial(site?: string): site is TrialSite {
  return site !== undefined && Object.hasOwn(TRIALS, site);
}
