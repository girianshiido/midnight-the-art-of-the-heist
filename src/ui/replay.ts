import { SHIFT_ROUTE, TOUR_KEYS, TOUR_ROUTE, relics, siteName, tourUnlocked, type Profile, type TourRecord } from '../core/expedition';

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
  const best = profile.bestNightShift;
  return `<p class="eyebrow">Endless expedition</p><h2 id="dialog-title">Night Shift</h2>
    <p>Circle all five sites. The third circuit opens the palace vault, where both relics are required. At every fifth exit, recover one spent charge or lower the alarm by two before continuing.</p>
    <ol class="tour-route" aria-label="Night Shift itinerary">${SHIFT_ROUTE.map((site, index) => `<li><span class="tour-index" aria-hidden="true">${index + 1}</span><span>${siteName(site)}</span></li>`).join('')}</ol>
    ${best ? `<p class="replay-detail">Personal record · ${best.floors} floors · ${number.format(best.loot)} loot.</p>` : ''}
    <div class="dialog-actions">
      <button class="action primary" id="start-shift-ghost" type="button" autofocus>Play as the Ghost</button>
      <button class="action subtle" id="start-shift-switch" type="button">Play as the Switch</button>
      <button class="action subtle" id="start-shift-moth" type="button">Play as the Moth</button>
      ${back}
    </div>`;
}

function tourScore(record: TourRecord): string {
  return `${number.format(record.loot)} loot · ${record.alarm} alarm · ${record.turns} turns`;
}

export function tourPanel(profile: Profile): string {
  const unlocked = tourUnlocked(profile);
  return `<h2 id="dialog-title">The Grand Tour</h2>
    <p>Six floors. One kit and one alarm meter across all three sites. Extract early to bank your haul, or reach the final exit to set a record.</p>
    ${unlocked ? `<ol class="tour-route" aria-label="Tour itinerary">${TOUR_ROUTE.map((stop, index) => `<li>
      <span class="tour-index" aria-hidden="true">${index + 1}</span><span>${stop.label}
      ${stop.rule ? `<small>${stop.rule === 'sealed-relay' ? 'Relay sealed' : 'Both relics required'}</small>` : ''}</span></li>`).join('')}</ol>
      ${profile.bestTour ? `<p class="replay-detail">Best complete tour · ${tourScore(profile.bestTour)}</p>` : ''}
      <p class="tour-loadout">Every operative carries Smoke Veil and Blink. Choose your third gadget.</p>
      <ul class="gear-list tour-crew">
        <li><button type="button" data-tour="ghost" autofocus><span><strong>The Ghost</strong><small>Clockwork Decoy</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>
        <li><button type="button" data-tour="switch"><span><strong>The Switch</strong><small>Pulse Key</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>
        <li><button type="button" data-tour="moth"><span><strong>The Moth</strong><small>Softstep</small></span><i class="operative-marker moth-marker" aria-hidden="true"></i></button></li>
      </ul>` :
      `<p class="tour-loadout">Secure all three relics to unlock the tour.</p><ul class="tour-keys">${TOUR_KEYS.map(({ site, relic }) => {
        const secured = Boolean(profile.collection[relic.name]);
        return `<li><span class="relic-display" data-kind="${relic.kind}" aria-hidden="true"></span>
          <span><strong>${relic.name}</strong><small>${siteName(site)}</small></span>
          <span class="key-status ${secured ? 'secured' : ''}">${secured ? 'Secured' : 'Missing'}</span></li>`;
      }).join('')}</ul>`}
    <div class="dialog-actions">${back}</div>`;
}

export function recordsPanel(profile: Profile): string {
  const best = profile.bestNightShift;
  const original = profile.bestShift;
  const days = Object.entries(profile.dailyBests ?? {}).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);
  return `<h2 id="dialog-title">Heist Records</h2>
    <section class="replay-records"><h3>Night Shift</h3>
      <p>${best ? `${best.floors} floors cleared · ${number.format(best.loot)} loot extracted` : 'Extract in Night Shift to set a record.'}</p>
      ${original ? `<p>Original route · ${original.floors} floors · ${number.format(original.loot)} loot</p>` : ''}
    </section>
    <section class="replay-records"><h3>The Grand Tour</h3>
      <p>${profile.bestTour ? tourScore(profile.bestTour) : 'Extract on floor six to set a record.'}</p>
      <p>Records rank by haul, then lower alarm and fewer turns.</p>
    </section>
    ${profile.bestLastCall ? `<section class="replay-records"><h3>Last Call</h3><p>${profile.bestLastCall} turns</p></section>` : ''}
    <section class="replay-records"><h3>Daily Heist</h3>
      ${days.length ? `<ol class="daily-records">${days.map(([day, turns]) => `<li><time datetime="${day}">${day}</time><strong>${turns} turns</strong></li>`).join('')}</ol>`
        : '<p>Your successful daily extractions appear here.</p>'}
    </section>
    <div class="dialog-actions">${back}</div>`;
}
