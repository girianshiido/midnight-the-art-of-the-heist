import { manor } from './manor.ts';
import { palace } from './palace.ts';
import { rooms } from './rooms.ts';
import type { Gadget, Room } from '../core/engine.ts';

export const TRIAL_SITES = ['quick-change', 'silent-library', 'prism-lock', 'crossed-watches', 'double-reflection'] as const;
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
};

export function isTrial(site?: string): site is TrialSite {
  return site !== undefined && Object.hasOwn(TRIALS, site);
}
