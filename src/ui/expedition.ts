import { ALARM_LIMIT, GADGETS, nextGuard, type Gadget, type Room } from '../core/engine';
import { MAX_RELICS, floorsFor, relics, siteName, type Expedition, type Profile } from '../core/expedition';

const number = new Intl.NumberFormat('en');

export const gear: Record<Gadget, { title: string; detail: string }> = {
  smoke: { title: 'Smoke Veil', detail: 'Spend a turn to hide from sight now and through your next action. Contact still counts.' },
  decoy: { title: 'Clockwork Decoy', detail: 'Spend a turn to make the guard hold position and look the other way.' },
  blink: { title: 'Blink', detail: 'Leap two tiles in a straight line. The guard checks your landing tile.' },
  jam: { title: 'Pulse Key', detail: 'Black out cameras and lasers now and through your next action. Guards keep moving.' },
};

export function hideoutPanel(profile: Profile, run?: Expedition, notice = ''): string {
  const count = Object.keys(profile.collection).length;
  return `<p class="eyebrow">${run?.operative === 'switch' ? 'The Switch' : 'The Ghost'}</p><h2 id="dialog-title">The Hideout</h2>
    ${notice ? `<p class="hideout-notice" role="status">${notice}</p>` : ''}
    <div class="heist-stats">
      <div><span class="field-label">Secured loot</span><strong>${number.format(profile.bank)}</strong></div>
      <div><span class="field-label">Relics</span><strong>${count} / ${MAX_RELICS}</strong></div>
      <div><span class="field-label">Extractions</span><strong>${profile.escapes}</strong></div>
    </div>
    <p>${run ? `${siteName(run.site)} is saved on floor ${run.floor + 1} of ${floorsFor(run.site)}.` : 'Choose a site. Every service exit lets you bank your haul or risk the next floor.'}</p>
    <div class="dialog-actions">
      <button class="action primary" id="start-expedition" type="button" autofocus>${run ? 'Resume expedition' : 'Start expedition'}</button>
      ${run ? '' : '<button class="action subtle" id="select-helix" type="button">Helix Bank</button><button class="action subtle" id="select-contract" type="button">Clean Circuit</button>'}
      <button class="action subtle" id="show-collection" type="button">Collection</button>
      <button class="action subtle" id="show-records" type="button">Room Records</button>
      ${run ? '<button class="action subtle" id="abandon-expedition" type="button">Abandon expedition</button>' : ''}
    </div>`;
}

export function helixPanel(profile: Profile): string {
  return `<p class="eyebrow">Three floors</p><h2 id="dialog-title">Helix Bank</h2>
    <p>Read the camera sweeps and laser pulses. The final vault belongs to ARGUS.</p>
    <ul class="gear-list"><li><button type="button" id="choose-switch" autofocus><span><strong>The Switch</strong><small>Pulse Key, Smoke Veil, and Blink. Use the blackout to cross an electronic barrier.</small></span><i class="operative-marker switch-marker" aria-hidden="true"></i></button></li>
    <li><button type="button" id="choose-ghost"><span><strong>The Ghost</strong><small>Clockwork Decoy, Smoke Veil, and Blink. Redirect the guard on a risky turn.</small></span><i class="operative-marker" aria-hidden="true"></i></button></li></ul>
    ${profile.helixClears ? `<p class="hideout-notice">ARGUS vault extractions: ${profile.helixClears}.</p>` : ''}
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
    <ul class="vault-list">${relics.map(item => {
      const copies = profile.collection[item.name];
      return `<li class="${copies ? 'secured' : ''}"><i aria-hidden="true">${copies ? '◆' : '◇'}</i><span>${item.name}</span><small>${copies ? `×${copies}` : 'Unfound'}</small></li>`;
    }).join('')}</ul>
    <div class="dialog-actions"><button class="action subtle" id="back-hideout" type="button" autofocus>Back to Hideout</button></div>`;
}

function loadout(run: Expedition): readonly Gadget[] {
  return GADGETS.filter(gadget => run.operative === 'switch' ? gadget !== 'decoy' : gadget !== 'jam');
}

export function gearPanel(room: Room, run: Expedition): string {
  const { state } = run;
  const decoyStep = nextGuard(room, state, 'decoy');
  const relayReady = room.relay === state.player && !state.relayOff;
  if (run.site === 'contract') return '<p class="eyebrow">Clean Circuit</p><h2 id="dialog-title">Gear</h2><p>The kit is sealed for this contract. Read the next security cycle and use the wait action to time each crossing.</p>';
  return `<p class="eyebrow">Expedition kit</p><h2 id="dialog-title">Gear</h2>
    <p>Each gadget has one charge per expedition.${room.security?.length ? ' Smoke defeats sight, but lasers still detect you.' : ' Smoke and Blink can be chained to cross a watched lane.'}</p>
    <ul class="gear-list">${relayReady ? '<li><button type="button" data-gadget="relay"><span><strong>Cut the relay</strong><small>Spend a turn to silence cameras and lasers for the rest of this floor.</small></span></button></li>' : ''}
    ${loadout(run).map(gadget => {
      const charge = state.kit?.charges[gadget] ?? 0;
      const detail = gadget === 'decoy' ? `${gear[gadget].detail} The guard will face ${decoyStep.facing}.` : gear[gadget].detail;
      const unavailable = gadget === 'jam' && (!room.security?.length || state.relayOff);
      return `<li><button type="button" data-gadget="${gadget}" ${charge && !unavailable ? '' : 'disabled'}>
        <span><strong>${gear[gadget].title}</strong><small>${detail}</small></span><span class="gear-charge">${!charge ? 'Spent' : unavailable ? 'No devices' : '1 charge'}</span>
      </button></li>`;
    }).join('')}</ul>`;
}

export function expeditionResult(run: Expedition, haul: number, next?: Room): string {
  const floors = floorsFor(run.site);
  const limit = run.site === 'contract' ? 2 : ALARM_LIMIT;
  if (run.state.status === 'captured') {
    const cause = run.state.reason === 'collision' ? 'You ended a turn on the guard’s tile.'
      : run.site === 'contract' ? 'A detection broke the clean contract.' : 'The alarm reached eight.';
    return `<p class="eyebrow">Floor ${run.floor + 1} of ${floors}</p><h2 id="dialog-title">Expedition lost</h2>
      <p>${cause} You lost ${number.format(haul)} in unsecured loot. The collection in your hideout is safe.</p>
      <div class="dialog-actions"><button class="action primary" id="end-expedition" type="button" autofocus>Return to Hideout</button></div>`;
  }
  const kit = run.state.kit;
  const charges = loadout(run).reduce((total, gadget) => total + (kit?.charges[gadget] ?? 0), 0);
  return `<p class="eyebrow">Floor ${run.floor + 1} of ${floors} cleared</p>
    <h2 id="dialog-title">${next ? 'The Service Exit' : 'The Final Exit'}</h2>
    <div class="heist-stats">
      <div><span class="field-label">Unsecured</span><strong>${number.format(haul)}</strong></div>
      <div><span class="field-label">Alarm</span><strong>${run.state.alarm} / ${limit}</strong></div>
      <div><span class="field-label">Charges</span><strong>${run.site === 'contract' ? 'Sealed' : `${charges} / ${loadout(run).length}`}</strong></div>
    </div>
    <p>${next ? `Next is ${next.name}. ${next.security?.length ? 'Expect cameras or lasers in addition to the guard.' : `Its guard sees up to ${next.sightRange ?? 2} tiles ahead.`} You carry the full haul, alarm and remaining charges.` : 'The last floor is clear. Extract to add the entire haul to your collection.'}</p>
    <div class="dialog-actions">
      <button class="action primary" id="extract" type="button" autofocus>Extract</button>
      ${next ? '<button class="action subtle" id="descend" type="button">Go deeper</button>' : ''}
    </div>`;
}
