import { ALARM_LIMIT, GADGETS, nextGuard, type Gadget, type Room } from '../core/engine';
import { FLOOR_COUNT, MAX_RELICS, relics, type Expedition, type Profile } from '../core/expedition';

const number = new Intl.NumberFormat('en');

export const gear: Record<Gadget, { title: string; detail: string }> = {
  smoke: { title: 'Smoke Veil', detail: 'Spend a turn to hide from sight now and through your next action. Contact still counts.' },
  decoy: { title: 'Clockwork Decoy', detail: 'Spend a turn to make the guard hold position and look the other way.' },
  blink: { title: 'Blink', detail: 'Leap two tiles in a straight line. The guard checks your landing tile.' },
};

export function hideoutPanel(profile: Profile, run?: Expedition, notice = ''): string {
  const count = Object.keys(profile.collection).length;
  return `<p class="eyebrow">The Ghost</p><h2 id="dialog-title">The Hideout</h2>
    ${notice ? `<p class="hideout-notice" role="status">${notice}</p>` : ''}
    <div class="heist-stats">
      <div><span class="field-label">Secured loot</span><strong>${number.format(profile.bank)}</strong></div>
      <div><span class="field-label">Relics</span><strong>${count} / ${MAX_RELICS}</strong></div>
      <div><span class="field-label">Extractions</span><strong>${profile.escapes}</strong></div>
    </div>
    <p>${run ? `Your expedition is saved on floor ${run.floor + 1} of ${FLOOR_COUNT}.` : 'Raid three museum floors. Extract at any service exit or risk your haul on the next floor.'}</p>
    <div class="dialog-actions">
      <button class="action primary" id="start-expedition" type="button" autofocus>${run ? 'Resume expedition' : 'Start expedition'}</button>
      <button class="action subtle" id="show-collection" type="button">Collection</button>
      <button class="action subtle" id="show-records" type="button">Room Records</button>
    </div>`;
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

export function gearPanel(room: Room, run: Expedition): string {
  const { state } = run;
  const decoyStep = nextGuard(room, state, 'decoy');
  return `<p class="eyebrow">Expedition kit</p><h2 id="dialog-title">Gear</h2>
    <p>Each gadget has one charge per expedition. Smoke and Blink can be used on consecutive turns to cross a watched lane.</p>
    <ul class="gear-list">${GADGETS.map(gadget => {
      const charge = state.kit?.charges[gadget] ?? 0;
      const detail = gadget === 'decoy' ? `${gear[gadget].detail} The guard will face ${decoyStep.facing}.` : gear[gadget].detail;
      return `<li><button type="button" data-gadget="${gadget}" ${charge ? '' : 'disabled'}>
        <span><strong>${gear[gadget].title}</strong><small>${detail}</small></span><span class="gear-charge">${charge ? '1 charge' : 'Spent'}</span>
      </button></li>`;
    }).join('')}</ul>`;
}

export function expeditionResult(run: Expedition, haul: number, next?: Room): string {
  if (run.state.status === 'captured') {
    const cause = run.state.reason === 'collision' ? 'You ended a turn on the guard’s tile.' : 'The alarm reached eight.';
    return `<p class="eyebrow">Floor ${run.floor + 1} of ${FLOOR_COUNT}</p><h2 id="dialog-title">Expedition lost</h2>
      <p>${cause} You lost ${number.format(haul)} in unsecured loot. The collection in your hideout is safe.</p>
      <div class="dialog-actions"><button class="action primary" id="end-expedition" type="button" autofocus>Return to Hideout</button></div>`;
  }
  const kit = run.state.kit;
  const charges = GADGETS.reduce((total, gadget) => total + (kit?.charges[gadget] ?? 0), 0);
  return `<p class="eyebrow">Floor ${run.floor + 1} of ${FLOOR_COUNT} cleared</p>
    <h2 id="dialog-title">${next ? 'The Service Exit' : 'The Final Exit'}</h2>
    <div class="heist-stats">
      <div><span class="field-label">Unsecured</span><strong>${number.format(haul)}</strong></div>
      <div><span class="field-label">Alarm</span><strong>${run.state.alarm} / ${ALARM_LIMIT}</strong></div>
      <div><span class="field-label">Charges</span><strong>${charges} / ${GADGETS.length}</strong></div>
    </div>
    <p>${next ? `Next is ${next.name}. Its guard sees up to ${next.sightRange ?? 2} tiles ahead. You carry the full haul, alarm and remaining charges.` : 'The last floor is clear. Extract to add the entire haul to your collection.'}</p>
    <div class="dialog-actions">
      <button class="action primary" id="extract" type="button" autofocus>Extract</button>
      ${next ? '<button class="action subtle" id="descend" type="button">Go deeper</button>' : ''}
    </div>`;
}
