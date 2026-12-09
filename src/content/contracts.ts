import { manor } from './manor.ts';
import { palace } from './palace.ts';
import { rooms } from './rooms.ts';
import type { Gadget, Room } from '../core/engine.ts';

export const TRIAL_SITES = ['quick-change', 'silent-library', 'prism-lock'] as const;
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
};

export function isTrial(site?: string): site is TrialSite {
  return site !== undefined && Object.hasOwn(TRIALS, site);
}
