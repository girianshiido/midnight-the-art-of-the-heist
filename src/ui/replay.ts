import { relics, type Profile } from '../core/expedition';

const number = new Intl.NumberFormat('en');

const back = '<button class="action subtle" id="back-hideout" type="button">Back to Hideout</button>';

export function featuredRelic(profile: Profile): string {
  const item = relics.find(relic => relic.name === profile.featured);
  if (!item) return '';
  return `<div class="featured-relic"><span class="relic-display" data-kind="${item.kind}" aria-hidden="true"></span>
    <div><span class="field-label">On display</span><strong>${item.name}</strong></div></div>`;
}

export function dailyPanel(profile: Profile, day: string): string {
  const best = profile.dailyBests?.[day];
  return `<p class="eyebrow">${day} UTC</p><h2 id="dialog-title">Daily Heist</h2>
    <p>Everyone plays the same floor today. Take every relic and extract without raising the alarm. Gear and relays are sealed.</p>
    <p class="replay-detail">${best ? `Personal best: ${best} turns. Play again to improve it.` : 'Bank the haul on your first successful extraction. Your best turn count is saved on this device.'}</p>
    <div class="dialog-actions"><button class="action primary" id="start-daily" type="button" autofocus>${best ? 'Replay daily heist' : 'Start daily heist'}</button>${back}</div>`;
}

export function shiftPanel(profile: Profile): string {
  const best = profile.bestShift;
  return `<p class="eyebrow">Endless expedition</p><h2 id="dialog-title">Night Shift</h2>
    <p>Move between museum and bank floors. Alarm and gadget charges carry forward. Extract whenever you like to bank the haul and record your depth.</p>
    ${best ? `<p class="replay-detail">Personal record: ${best.floors} floors · ${number.format(best.loot)} loot.</p>` : ''}
    <div class="dialog-actions">
      <button class="action primary" id="start-shift-ghost" type="button" autofocus>Play as the Ghost</button>
      <button class="action subtle" id="start-shift-switch" type="button">Play as the Switch</button>
      ${back}
    </div>`;
}

export function recordsPanel(profile: Profile): string {
  const best = profile.bestShift;
  const days = Object.entries(profile.dailyBests ?? {}).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);
  return `<h2 id="dialog-title">Heist Records</h2>
    <section class="replay-records"><h3>Night Shift</h3>
      <p>${best ? `${best.floors} floors cleared · ${number.format(best.loot)} loot extracted` : 'Extract in Night Shift to set a record.'}</p>
    </section>
    <section class="replay-records"><h3>Daily Heist</h3>
      ${days.length ? `<ol class="daily-records">${days.map(([day, turns]) => `<li><time datetime="${day}">${day}</time><strong>${turns} turns</strong></li>`).join('')}</ol>`
        : '<p>Your successful daily extractions appear here.</p>'}
    </section>
    <div class="dialog-actions">${back}</div>`;
}
