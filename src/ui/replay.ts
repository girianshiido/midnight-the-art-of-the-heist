import { ATLAS, CURRENT_DAILY, OPERATIVES, SHIFT_RESUPPLY_INTERVAL, atlasCount, atlasUnlocked, operativeNames, SHIFT_ROUTE, TOUR_KEYS, TOUR_ROUTE, dailyBest, dailyPaid, dailySeed, dailyVenue, forgerUnlocked, relics, roomForFloor, siteName, tourUnlocked, type Profile, type TourRecord } from '../core/expedition';

const number = new Intl.NumberFormat('en');

const back = '<button class="action subtle" id="back-hideout" type="button">Back to Hideout</button>';

export function featuredRelic(profile: Profile): string {
  const item = relics.find(relic => relic.name === profile.featured);
  if (!item) return '';
  return `<div class="featured-relic"><span class="relic-display" data-kind="${item.kind}" aria-hidden="true"></span>
    <div><span class="field-label">On display</span><strong>${item.name}</strong></div></div>`;
}

export function dailyPanel(profile: Profile, day: string): string {
  const best = dailyBest(profile, day);
  const seed = dailySeed(day, CURRENT_DAILY);
  const venue = siteName(dailyVenue(seed));
  const room = roomForFloor(seed, 0, CURRENT_DAILY);
  const advice = room.gangways?.length ? 'Plan the return route before lifting the prime target.'
    : room.pressurePlates?.length ? 'Raised plates forecast a ring on entry. Wait for a flat disk.'
    : room.meridian ? 'Follow the rails to predict the next searchlight sweep.'
    : room.mirrors?.length ? 'Mirrors still turn from Gear.' : room.passage ? 'The secret passage is still usable from Gear.'
    : room.casino ? 'Read the shutter forecast before you cross.' : room.manor ? 'Keep to the shadows and avoid creaking boards.'
    : room.security?.length ? 'Time the security sweep. Relays are sealed.' : 'Read the patrol’s next move before crossing.';
  const paid = dailyPaid(profile, day);
  return `<p class="eyebrow">${day} UTC</p><h2 id="dialog-title">Daily Heist</h2>
    <div class="daily-briefing"><span class="field-label">${venue}</span><strong>${room.name}</strong></div>
    <p>Take every relic with zero alarm. Your kit is sealed. ${advice}</p>
    <p class="replay-detail">${best !== undefined ? `Personal best · ${best} turns.` : paid ? 'Today’s haul is already banked. Set a time on the new route.' : 'The first extraction banks the haul. The best time is saved on this device.'}</p>
    <div class="dialog-actions"><button class="action primary" id="start-daily" type="button" autofocus>${best !== undefined ? 'Replay daily heist' : 'Start daily heist'}</button>${back}</div>`;
}

export function shiftPanel(profile: Profile): string {
  const best = profile.bestAtlasShift;
  return `<p class="eyebrow">Endless expedition</p><h2 id="dialog-title">Night Shift</h2>
    <p>Circle all eight venues. From the third circuit, every relic is required. After every ${SHIFT_RESUPPLY_INTERVAL} floors, recover one spent charge or lower the alarm by two before continuing.</p>
    <ol class="tour-route" aria-label="Night Shift itinerary">${SHIFT_ROUTE.map((site, index) => `<li><span class="tour-index" aria-hidden="true">${index + 1}</span><span>${siteName(site)}</span></li>`).join('')}</ol>
    ${best ? `<p class="replay-detail">Personal record · ${best.floors} floors · ${number.format(best.loot)} loot.</p>` : ''}
    <div class="dialog-actions">
      <button class="action primary" id="start-shift-ghost" type="button" autofocus>Play as the Ghost</button>
      <button class="action subtle" id="start-shift-switch" type="button">Play as the Switch</button>
      <button class="action subtle" id="start-shift-moth" type="button">Play as the Moth</button>
      ${forgerUnlocked(profile) ? '<button class="action subtle" id="start-shift-forger" type="button">Play as the Forger</button>' : ''}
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
        ${forgerUnlocked(profile) ? '<li><button type="button" data-tour="forger"><span><strong>The Forger</strong><small>Replica</small></span><i class="operative-marker forger-marker" aria-hidden="true"></i></button></li>' : ''}
      </ul>` :
      `<p class="tour-loadout">Secure all three relics to unlock the tour.</p><ul class="tour-keys">${TOUR_KEYS.map(({ site, relic }) => {
        const secured = Boolean(profile.collection[relic.name]);
        return `<li><span class="relic-display" data-kind="${relic.kind}" aria-hidden="true"></span>
          <span><strong>${relic.name}</strong><small>${siteName(site)}</small></span>
          <span class="key-status ${secured ? 'secured' : ''}">${secured ? 'Secured' : 'Missing'}</span></li>`;
      }).join('')}</ul>`}
    <div class="dialog-actions">${back}</div>`;
}

export function atlasPanel(profile: Profile, running: boolean): string {
  const count = atlasCount(profile);
  const next = ATLAS.find(({ relic }) => !profile.collection[relic.name]);
  return `<p class="eyebrow">The Hideout</p><h2 id="dialog-title">Heist Atlas</h2>
    <p class="atlas-tally"><strong>${count} / ${ATLAS.length}</strong> signature relics secured</p>
    <p>${next ? 'Secure one signature relic from each venue to unlock The Midnight Circuit.' : 'The Midnight Circuit is open. Take one kit through all eight venues.'}</p>
    ${running ? '<p>Finish your current expedition to start another.</p>' : ''}
    <ol class="atlas-list">${ATLAS.map(stop => {
      const { site, room, relic } = stop;
      const secured = Boolean(profile.collection[relic.name]);
      return `<li><button type="button" class="atlas-stop" data-atlas-site="${site}" ${running ? 'disabled' : ''}>
        <span class="relic-display" data-kind="${relic.kind}" aria-hidden="true"></span>
        <span><strong>${siteName(site)}</strong><small>${room.name} · ${relic.name}</small></span>
        <span class="key-status ${secured ? 'secured' : ''}">${secured ? 'Secured' : next === stop ? 'Next lead' : 'Open'}</span>
      </button></li>`;
    }).join('')}</ol>
    ${atlasUnlocked(profile) ? `<section class="replay-records"><h3>The Midnight Circuit</h3>
      <p>${profile.bestAtlasTour ? tourScore(profile.bestAtlasTour) : 'Extract on floor eight to set a record. Alarm and charges carry between venues.'}</p>
      ${running ? '' : `<div class="dialog-actions">${OPERATIVES.filter(operative => operative !== 'forger' || forgerUnlocked(profile))
        .map(operative => `<button class="action subtle" type="button" data-atlas-crew="${operative}">${operativeNames[operative]}</button>`).join('')}</div>`}</section>` : ''}
    <div class="dialog-actions">${back}</div>`;
}

export function recordsPanel(profile: Profile): string {
  const best = profile.bestAtlasShift;
  const fiveVenue = profile.bestNightShift;
  const original = profile.bestShift;
  const recent = (records: Record<string, number> = {}) => Object.entries(records).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);
  const days = recent(profile.dailyAtlasBests);
  const previous = recent(profile.dailyCircuitBests);
  const earlier = recent(profile.dailyBests);
  const dailyRows = (records: [string, number][], calendar: 'daily-circuit' | typeof CURRENT_DAILY) =>
    `<ol class="daily-records">${records.map(([day, turns]) =>
      `<li><span><time datetime="${day}">${day}</time><small>${siteName(dailyVenue(dailySeed(day, calendar), calendar))}</small></span><strong>${turns} turns</strong></li>`).join('')}</ol>`;
  return `<h2 id="dialog-title">Heist Records</h2>
    <section class="replay-records"><h3>Night Shift</h3>
      <p>${best ? `${best.floors} floors cleared · ${number.format(best.loot)} loot extracted` : 'Extract in Night Shift to set a record.'}</p>
      ${fiveVenue ? `<p>Five-venue route · ${fiveVenue.floors} floors · ${number.format(fiveVenue.loot)} loot</p>` : ''}
      ${original ? `<p>Original route · ${original.floors} floors · ${number.format(original.loot)} loot</p>` : ''}
    </section>
    <section class="replay-records"><h3>The Grand Tour</h3>
      <p>${profile.bestTour ? tourScore(profile.bestTour) : 'Extract on floor six to set a record.'}</p>
      <p>Records rank by haul, then lower alarm and fewer turns.</p>
    </section>
    ${atlasUnlocked(profile) || profile.bestAtlasTour ? `<section class="replay-records"><h3>The Midnight Circuit</h3>
      <p>${profile.bestAtlasTour ? tourScore(profile.bestAtlasTour) : 'Extract on floor eight to set a record.'}</p></section>` : ''}
    ${profile.bestLastCall ? `<section class="replay-records"><h3>Last Call</h3><p>${profile.bestLastCall} turns</p></section>` : ''}
    <section class="replay-records"><h3>Daily Heist</h3>
      ${days.length ? dailyRows(days, CURRENT_DAILY) : '<p>Your successful daily extractions appear here.</p>'}
      ${previous.length ? `<details class="daily-archive"><summary>Five-venue daily records</summary>${dailyRows(previous, 'daily-circuit')}</details>` : ''}
      ${earlier.length ? `<details class="daily-archive"><summary>Original daily records</summary><ol class="daily-records">${earlier.map(([day, turns]) =>
        `<li><time datetime="${day}">${day}</time><strong>${turns} turns</strong></li>`).join('')}</ol></details>` : ''}
    </section>
    <div class="dialog-actions">${back}</div>`;
}
