import { ALARM_LIMIT, mirrorSlash, nextGuard, relayTile, replicaTarget, takeTurn, tileName, type Gadget, type Room } from '../core/engine';
import { ATLAS, atlasCount, expeditionRecordKey, MAX_RELICS, shiftRoute, TOUR_ROUTE, expeditionLoadout, floorLabel, forgerUnlocked, isDaily, lastCallUnlocked, operativeNames, sealedKit, shiftServices, siteName, type Expedition, type Profile } from '../core/expedition';
import { rooms } from '../content/rooms';
import { helix } from '../content/helix';
import { manor } from '../content/manor';
import { casino } from '../content/casino';
import { palace } from '../content/palace';
import { meridian } from '../content/meridian';
import { observatory } from '../content/observatory';
import { nocturne } from '../content/nocturne';
import { TRIAL_SITES, TRIALS, isTrial } from '../content/contracts';
import { featuredRelic } from './replay';

const number = new Intl.NumberFormat('en');

export const gear: Record<Gadget, { title: string; detail: string }> = {
  smoke: { title: 'Smoke Veil', detail: 'Spend a turn to hide from sight now and through your next action. Contact still counts.' },
  decoy: { title: 'Clockwork Decoy', detail: 'Spend a turn to make the guard hold position and look the other way.' },
  blink: { title: 'Blink', detail: 'Leap two tiles in a straight line. The guard checks your landing tile.' },
  jam: { title: 'Pulse Key', detail: 'Black out cameras and lasers now and through your next action. Guards keep moving.' },
  softstep: { title: 'Softstep', detail: 'Spend a turn to silence your next two landings on boards or pressure plates. Guards keep patrolling.' },
  replica: { title: 'Replica', detail: 'Swap the prime target for a copy from an adjacent tile. You stay in place while the guard moves.' },
};

function forgerOption(profile: Profile): string {
  return forgerUnlocked(profile) ? `<li><button type="button" id="choose-forger"><span><strong>The Forger</strong>
    <small>Replica, Smoke Veil, and Blink. Swap a target from the next tile.</small></span><i class="operative-marker forger-marker" aria-hidden="true"></i></button></li>` : '';
}

const backAtlas = '<div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>';

export function hideoutPanel(profile: Profile, campaign: string, run?: Expedition, notice = ''): string {
  const count = Object.keys(profile.collection).length;
  return `<h2 id="dialog-title">The Hideout</h2>
    ${notice ? `<p class="hideout-notice" role="status">${notice}</p>` : ''}
    <div class="hideout-entry">
      <strong>${run ? `${isDaily(run.site) ? floorLabel(run) : `${siteName(run.site)} · ${floorLabel(run)}`} saved` : 'Museum campaign'}</strong>
      ${run ? '' : `<small>${campaign}</small>`}
      <button class="action primary" id="${run ? 'start-expedition' : 'resume-campaign'}" type="button" autofocus>${run ? 'Resume expedition' : 'Continue campaign'}</button>
    </div>
    <div class="hideout-entry">
      <small>${run ? 'View signature relics across the eight venues.' : 'Choose a venue and track its signature relic.'}</small>
      <button class="action subtle" id="show-atlas" type="button">Heist Atlas · ${atlasCount(profile)}/${ATLAS.length}</button>
    </div>
    ${run ? '' : `<details class="hideout-group"><summary>Other modes</summary><div class="dialog-actions">
      <button class="action subtle" id="select-daily" type="button">Daily Heist</button>
      <button class="action subtle" id="select-shift" type="button">Night Shift</button>
      <button class="action subtle" id="select-tour" type="button">The Grand Tour</button>
      <button class="action subtle" id="select-trials" type="button">Contract Board</button>
      <button class="action subtle" id="select-contract" type="button">Clean Circuit</button>
    </div></details>`}
    <details class="hideout-group"><summary>Collection &amp; records</summary>
      <div class="heist-stats">
        <div><span class="field-label">Secured loot</span><strong>${number.format(profile.bank)}</strong></div>
        <div><span class="field-label">Relics</span><strong>${count} / ${MAX_RELICS}</strong></div>
        <div><span class="field-label">Extractions</span><strong>${profile.escapes}</strong></div>
      </div>
      ${featuredRelic(profile)}
      <div class="dialog-actions">
        <button class="action subtle" id="show-collection" type="button">Collection</button>
        <button class="action subtle" id="show-records" type="button">Room Records</button>
        <button class="action subtle" id="show-heist-records" type="button">Heist Records</button>
      </div>
    </details>
    ${run ? '<details class="hideout-group"><summary>Expedition options</summary><div class="dialog-actions"><button class="action subtle" id="abandon-expedition" type="button">Abandon expedition</button></div></details>' : ''}`;
}

export function museumPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Imperial Museum</h2>
    <p>Start in The Sapphire Gallery. Bank the Star of Orsay to add it to your Atlas, or press on with your haul.</p>
    <ul class="gear-list"><li><button type="button" id="choose-museum-ghost" autofocus><span><strong>The Ghost</strong><small>Hold the guard with a Clockwork Decoy.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    ${backAtlas}`;
}

export function helixPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Helix Bank</h2>
    <p>Read the camera sweeps and laser pulses. The final vault belongs to ARGUS.</p>
    <ul class="gear-list"><li><button type="button" id="choose-switch" autofocus><span><strong>The Switch</strong><small>Pulse Key, Smoke Veil, and Blink. Use the blackout to cross an electronic barrier.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-ghost"><span><strong>The Ghost</strong><small>Clockwork Decoy, Smoke Veil, and Blink. Redirect the guard on a risky turn.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    ${profile.helixClears ? `<p class="hideout-notice">ARGUS vault extractions: ${profile.helixClears}.</p>` : ''}
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function manorPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Blackwood Manor</h2>
    <p>Slip through the shadows and listen for creaking parquet. The steward is guarding the Blackwood Testament.</p>
    <ul class="gear-list"><li><button type="button" id="choose-moth" autofocus><span><strong>The Moth</strong><small>Softstep, Smoke Veil, and Blink. Cross creaking boards in silence.</small></span><i class="operative-marker moth-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-manor-ghost"><span><strong>The Ghost</strong><small>Clockwork Decoy, Smoke Veil, and Blink. Redirect the steward on a risky turn.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function casinoPanel(profile: Profile): string {
  const unlocked = lastCallUnlocked(profile);
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Royal Casino</h2>
    <p>Time your crossings through brass shutters. Closing them cuts off sight as well as movement. A camera watches the House Vault.</p>
    <ul class="gear-list"><li><button type="button" id="choose-casino-ghost" autofocus><span><strong>The Ghost</strong><small>Use the Clockwork Decoy to hold the guard for a turn.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-casino-switch"><span><strong>The Switch</strong><small>Use the Pulse Key to disable the vault camera.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    ${unlocked ? '' : '<p class="security-guide">Secure The Night Dividend to unlock Last Call.</p>'}
    <div class="dialog-actions">
      ${unlocked ? '<button class="action subtle" id="select-last-call" type="button">Last Call</button>' : ''}
      <button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button>
    </div>`;
}

export function palacePanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Palace of Masks</h2>
    <p>Mirrors turn sightlines around corners. Rotate them from an adjacent tile to change the guard’s view, the camera sweep, or the ballroom’s laser.</p>
    <ul class="gear-list"><li><button type="button" id="choose-palace-ghost" autofocus><span><strong>The Ghost</strong><small>Hold the guard in place with the Clockwork Decoy.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-palace-switch"><span><strong>The Switch</strong><small>Black out cameras and the laser with the Pulse Key.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function lastCallPanel(profile: Profile): string {
  return `<p class="eyebrow">Royal Casino contract</p><h2 id="dialog-title">Last Call</h2>
    <p>Clean out the House Vault. The shutters have a new cycle, both relics are required, and your kit is sealed. A single detection ends the attempt.</p>
    ${profile.bestLastCall ? `<p class="replay-detail">Personal best · ${profile.bestLastCall} turns</p>` : ''}
    <div class="dialog-actions"><button class="action primary" id="start-last-call" type="button" autofocus>Start Last Call</button>
    <button class="action subtle" id="back-casino" type="button">Back to Royal Casino</button></div>`;
}

export function meridianPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Meridian Terminal</h2>
    <p>Follow the moving searchlights from the Lantern Concourse to the Signal Vault. Both relics are needed at the last exit.</p>
    <ul class="gear-list"><li><button type="button" id="choose-meridian-ghost" autofocus><span><strong>The Ghost</strong><small>Use Smoke Veil to cross a searchlight beam.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-meridian-switch"><span><strong>The Switch</strong><small>Use Pulse Key to black out searchlights and the vault laser.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function observatoryPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Aster Observatory</h2>
    <p>Bronze plates rise and fall as the clockwork turns. Cross an idle plate, or spend Softstep to keep it silent. Two guards protect the Orrery Vault.</p>
    <ul class="gear-list"><li><button type="button" id="choose-observatory-moth" autofocus><span><strong>The Moth</strong><small>Silence the next two landings with Softstep.</small></span><i class="operative-marker moth-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-observatory-ghost"><span><strong>The Ghost</strong><small>Hold the guard with the Decoy while the plates cycle.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function nocturnePanel(profile: Profile): string {
  return `<p class="eyebrow">Three decks</p><h2 id="dialog-title">The Nocturne</h2>
    <p>Board the ocean liner under cover of night. Every gangway reverses when its deck’s prime relic is lifted. Two guards protect the Crown of Tides and the Silver Sextant.</p>
    <ul class="gear-list"><li><button type="button" id="choose-nocturne-ghost" autofocus><span><strong>The Ghost</strong><small>Hold the guard with a Clockwork Decoy when the route changes.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-nocturne-switch"><span><strong>The Switch</strong><small>Black out the Ocean Salon camera with Pulse Key.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>${forgerOption(profile)}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-atlas" type="button">Back to Heist Atlas</button></div>`;
}

export function trialPanel(profile: Profile): string {
  return `<h2 id="dialog-title">Contract Board</h2>
    <p>Each contract pays on the first extraction. Replays improve your record by lowering alarm, then turns.</p>
    <ul class="gear-list trial-list">${TRIAL_SITES.map((id, index) => {
      const { location, room } = TRIALS[id];
      const best = profile.trialBests?.[id];
      return `<li><button type="button" data-trial="${id}"${index === 0 ? ' autofocus' : ''}>
        <span><strong>${room.name}</strong><small>${location}${room.core ? ' · Security boss' : ''} · ${room.briefing}</small>
        ${best ? `<small class="trial-record">${best.alarm} alarm · ${best.turns} turns</small>` : ''}</span>
      </button></li>`;
    }).join('')}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-hideout" type="button">Back to Hideout</button></div>`;
}

export function contractPanel(profile: Profile): string {
  return `<p class="eyebrow">Helix Bank contract</p><h2 id="dialog-title">Clean Circuit</h2>
    <p>Steal the Helix Cipher and the Ledger of Glass. The relay is sealed and your kit is empty. A single detection ends the contract.</p>
    ${profile.contractClears ? `<p class="hideout-notice">Contract clearances: ${profile.contractClears}.</p>` : ''}
    <div class="dialog-actions"><button class="action primary" id="start-contract" type="button" autofocus>Start contract</button>
    <button class="action subtle" id="back-hideout" type="button">Back to Hideout</button></div>`;
}

export function collectionPanel(profile: Profile): string {
  return `<p class="eyebrow">The Hideout</p><h2 id="dialog-title">Collection</h2>
    <p>${Object.keys(profile.collection).length} of ${MAX_RELICS} relics secured on expeditions.</p>
    ${([{ places: [...rooms, TRIALS['perfect-copy'].room], label: 'Imperial Museum' }, { places: [...helix, TRIALS['argus-core'].room], label: 'Helix Bank' }, { places: manor, label: 'Blackwood Manor' }, { places: casino, label: 'Royal Casino' }, { places: palace, label: 'Palace of Masks' }, { places: meridian, label: 'Meridian Terminal' }, { places: observatory, label: 'Aster Observatory' }, { places: nocturne, label: 'The Nocturne' }]).map(({ places, label }) => `<section class="vault-gallery"><h3>${label}</h3>
      <ul class="vault-list">${places.flatMap(room => room.treasures).map(item => {
        const copies = profile.collection[item.name];
        const shown = profile.featured === item.name;
        return `<li class="${copies ? 'secured' : ''}"><i aria-hidden="true">${copies ? '◆' : '◇'}</i><span>${item.name}</span>
          ${copies ? `<button class="action subtle" type="button" aria-label="Display ${item.name}" aria-pressed="${shown}" data-feature="${item.name}">${shown ? 'Displayed' : 'Display'}</button>`
            : '<small>Unfound</small>'}</li>`;
      }).join('')}</ul></section>`).join('')}
    <div class="dialog-actions"><button class="action subtle" id="back-hideout" type="button" autofocus>Back to Hideout</button></div>`;
}

export function gearPanel(room: Room, run: Expedition): string {
  const { state } = run;
  const decoyStep = nextGuard(room, state, 'decoy');
  const passageControl = room.passage?.includes(state.player)
    ? '<li><button type="button" data-gadget="passage" autofocus><span><strong>Use secret passage</strong><small>Cross to the other end in one turn. The guard keeps patrolling.</small></span></button></li>' : '';
  const relayReady = relayTile(room, state) === state.player;
  if (room.core) {
    const stage = state.coreStage ?? 0;
    const next = room.core.terminals[stage];
    const switched = relayReady ? takeTurn(room, state, { type: 'relay' }).state : state;
    const warning = switched.status === 'captured' ? 'You will be caught.' : switched.alarm > state.alarm ? 'Alarm will rise by two.' : 'No alarm this turn.';
    const detail = stage === 0 ? 'Starts lockdown and unlocks Relay 2.' : 'Powers down the cameras and lasers, and unseals the core.';
    return `<p class="eyebrow">ARGUS Core</p><h2 id="dialog-title">Gear</h2>
      <p>${next === undefined ? 'Both relays are cut. Take the core and reach the exit.' : `Relay ${stage + 1} is at ${tileName(next)}. Stand on its console to cut it.`}</p>
      ${relayReady ? `<ul class="gear-list"><li><button type="button" data-gadget="relay" autofocus>
        <span><strong>Cut Relay ${stage + 1}</strong><small>Costs one turn. ${detail} ${warning}</small></span></button></li></ul>` : ''}`;
  }
  const mirrorControls = (room.mirrors ?? []).flatMap((mirror, index) => {
    const turned = takeTurn(room, state, { type: 'mirror', index }).state;
    if (turned === state) return [];
    const warning = turned.status === 'captured' ? 'You will be caught.' : turned.alarm > state.alarm ? 'Alarm will rise by two.' : 'No alarm this turn.';
    return [`<li><button type="button" data-mirror="${index}"${index === 0 ? ' autofocus' : ''}>
      <span><strong>Turn mirror at ${tileName(mirror.tile)}</strong><small>Costs one turn. ${warning}</small></span>
      <span class="gear-charge" aria-hidden="true">${mirrorSlash(mirror, index, turned.mirrorsTurned) ? '/' : '&#92;'}</span>
    </button></li>`];
  }).join('');
  if (sealedKit(run.site)) return `<p class="eyebrow">${siteName(run.site)}</p><h2 id="dialog-title">Gear</h2>
    <p>Your kit is sealed. ${room.mirrors?.length ? 'Stand next to a mirror to turn it.' : room.passage ? 'Stand on a passage entrance to use it.' : 'Read the next security cycle and wait to time each crossing.'}</p>
    ${passageControl || mirrorControls ? `<ul class="gear-list">${passageControl}${mirrorControls}</ul>` : ''}`;
  return `<p class="eyebrow">Expedition kit</p><h2 id="dialog-title">Gear</h2>
    <p>${shiftRoute(run.site) ? 'Each gadget holds one charge.' : 'Each gadget has one charge per expedition.'}${room.pressurePlates?.length ? ' Softstep silences armed plates. An armed Blink landing still rings without Softstep.' : room.casino ? ' Shutters cycle on every turn. Blink also needs an open crossing.' : room.manor ? ' Shadows hide you from the guard. Creaking boards add two alarm.' : room.security?.length ? ' Smoke defeats sight, but lasers still detect you.' : ' Smoke and Blink can be chained to cross a watched lane.'}</p>
    ${state.kit?.softstep ? `<p class="hideout-notice">Softstep active for ${state.kit.softstep === 1 ? 'one more move' : 'two moves'}.</p>` : ''}
    <ul class="gear-list">${passageControl}
    ${mirrorControls}
    ${relayReady ? '<li><button type="button" data-gadget="relay"><span><strong>Cut the relay</strong><small>Spend a turn to silence cameras and lasers for the rest of this floor.</small></span></button></li>' : ''}
    ${expeditionLoadout(run.site, run.operative).map(gadget => {
      const charge = state.kit?.charges[gadget] ?? 0;
      const replica = gadget === 'replica' ? replicaTarget(room, state) : undefined;
      const detail = gadget === 'decoy' ? `${gear[gadget].detail} The ${room.extraPatrols?.length ? 'copper guard' : 'guard'} will face ${decoyStep.facing}.`
        : replica ? `Swap ${replica.name} at ${tileName(replica.tile)}. ${gear.replica.detail}` : gear[gadget].detail;
      const restriction = gadget === 'jam' && (!room.security?.length || state.relayOff) ? 'No devices'
        : gadget === 'softstep' && !room.creaks?.length && !room.pressurePlates?.length ? 'No creaking boards'
        : gadget === 'replica' && !replica ? 'Out of reach' : '';
      return `<li><button type="button" data-gadget="${gadget}" ${charge && !restriction ? '' : 'disabled'}>
        <span><strong>${gear[gadget].title}</strong><small>${detail}</small></span><span class="gear-charge">${!charge ? 'Spent' : restriction || '1 charge'}</span>
      </button></li>`;
    }).join('')}</ul>`;
}

export function expeditionResult(run: Expedition, room: Room, haul: number, next?: Room): string {
  const label = floorLabel(run);
  const limit = room.alarmLimit ?? ALARM_LIMIT;
  if (run.state.status === 'captured') {
    const cause = run.state.reason === 'collision' ? 'You ended a turn on a guard’s tile.'
      : run.state.reason === 'time' ? 'The contract ran out of turns.'
      : limit === 2 ? 'A detection ended the attempt.' : `The alarm reached ${limit}.`;
    return `<p class="eyebrow">${label}</p><h2 id="dialog-title">Expedition lost</h2>
      <p>${cause} You lost ${number.format(haul)} in unsecured loot. The collection in your hideout is safe.</p>
      <div class="dialog-actions"><button class="action primary" id="end-expedition" type="button" autofocus>Return to Hideout</button></div>`;
  }
  const nextRule = run.site === 'tour' ? TOUR_ROUTE[run.floor + 1]?.rule : undefined;
  const atlasNext = run.site === 'atlas-tour' ? ATLAS[run.floor + 1] : undefined;
  const route = shiftRoute(run.site);
  const shiftSite = route ? siteName(route[(run.floor + 1) % route.length]) : undefined;
  const shiftNotice = shiftSite && next?.allLoot ? ' Every relic is required.' : '';
  const tourNotice = nextRule === 'sealed-relay' ? ' The vault relay is sealed.' : nextRule === 'all-loot' ? ' Both relics are required to open the exit.' : '';
  const kit = run.state.kit;
  const loadout = expeditionLoadout(run.site, run.operative);
  const services = shiftServices(run);
  const charges = loadout.reduce((total, gadget) => total + (kit?.charges[gadget] ?? 0), 0);
  return `<p class="eyebrow">${label} cleared</p>
    <h2 id="dialog-title">${next ? 'The Service Exit' : 'The Final Exit'}</h2>
    <div class="heist-stats">
      <div><span class="field-label">Unsecured</span><strong>${number.format(haul)}</strong></div>
      <div><span class="field-label">Alarm</span><strong>${run.state.alarm} / ${limit}</strong></div>
      <div><span class="field-label">Charges</span><strong>${sealedKit(run.site) ? 'Sealed' : `${charges} / ${loadout.length}`}</strong></div>
    </div>
    <p>${next ? `Next is ${next.name}${shiftSite ? ` at ${shiftSite}` : atlasNext ? ` at ${siteName(atlasNext.site)}` : ''}. ${next.gangways?.length ? 'Plan the return route before lifting the target.' : next.pressurePlates?.length ? 'Expect overlapping plate cycles and patrols.' : next.mirrors?.length ? 'Watch the reflected sightlines.' : next.casino ? 'Read the shutter cycles before each crossing.' : next.manor ? 'Look for shadow cover and creaking boards.' : next.security?.length ? 'Expect cameras or lasers in addition to the guard.' : `Its guard sees up to ${next.sightRange ?? 2} tiles ahead.`}${tourNotice}${shiftNotice} ${services.length ? 'Choose a service below, then continue.' : 'You carry the full haul, alarm and remaining charges.'}` : isDaily(run.site) ? 'Extract to save your turn count. The first successful extraction of the day also banks the haul.' : isTrial(run.site) ? 'Extract to save your record. The first clear also secures the haul.' : expeditionRecordKey(run.site) ? 'Extract to secure the haul and register your record.' : 'The last floor is clear. Extract to add the entire haul to your collection.'}</p>
    ${services.length ? `<fieldset class="shift-services">
      <legend>Resupply stop</legend>
      <label><input type="radio" name="shift-service" value="" checked> Keep current kit and alarm</label>
      ${services.map(service => `<label><input type="radio" name="shift-service" value="${service}">
        ${service === 'alarm' ? 'Reduce alarm by two' : `Refill ${gear[service].title}`}</label>`).join('')}
    </fieldset>` : ''}
    <div class="dialog-actions next-actions">
      ${next ? `<button class="action primary" id="descend" type="button" autofocus>Continue to floor ${run.floor + 2}</button>` : ''}
      <button class="action ${next ? 'subtle' : 'primary'}" id="extract" type="button" ${next ? '' : 'autofocus'}>Extract</button>
    </div>
    ${next ? '<p class="extract-hint">Extract to bank your loot and return to the Hideout.</p>' : ''}`;
}
