# MIDNIGHT — The Art of the Heist

A turn-based stealth game across the Imperial Museum, Helix Bank, Blackwood Manor, Royal Casino, Palace of Masks, Meridian Terminal, Aster Observatory, and The Nocturne. Start as the Ghost in the museum’s five-room campaign, from the Sapphire Gallery to the Crown Chamber.

## Play

**Start campaign** enters the Imperial Museum. **Continue campaign** and **Resume expedition** return to the indicated progress. In the **Hideout**, choose a venue from **Heist Atlas**, find optional challenges in **Other modes**, or browse **Collection & records**. Select the wordmark during a heist to return to the title.

Select **Tutorial** on the title screen or **Play tutorial** in the field guide to practise five turns in a separate gallery. Read the patrol, wait for a sightline to clear, take the diamond, and leave through the exit. A detection shows how the alarm works and offers a rewind for that step.

Move to an orthogonally adjacent tile. Tap the board or use the arrow keys, WASD, or ZQSD. Select **Wait a turn** or press Space on the board to advance the patrol without moving. Every move and wait advances exactly one turn.

Pick up the prime target and reach the service exit. Bonus treasures raise the value of the haul. The dashed square previews the guard’s next position, the arrows show facing, and stripes show the guard’s next sightline. Pillars block both movement and sight. Ending a turn on the guard’s tile ends the attempt. Each sighting adds two points to the eight-point alarm.

Escape to unlock the next room. If you close the result, the main board button still takes you to the next room. After the campaign, start a museum expedition and extract with the Star of Orsay to add it to the Atlas. Each campaign room awards up to three mastery marks for avoiding detection, collecting every treasure, and meeting its turn limit. Active attempts, room records, and settings are saved in the current browser.

## Install and update

Select **Install** in the header to open the browser’s install prompt. On iPhone and iPad, the button shows how to add MIDNIGHT to the Home Screen from Safari. Launch it from its icon to play in app mode.

The installed app’s **Update** button checks for a newer build and turns gold when one is ready. You can also choose **Check for updates** in the field guide. Select **Update game** to save the current turn and reload, or **Keep playing** to apply it later.

## Backups

Open **Field guide → Save data** and select **Export backup** to download a JSON file with your progress and settings. Select **Import backup** on the same device or another one, choose the file, and confirm **Replace save** after it passes the check. **Reset progress** clears the campaign, expedition, collection, and records after confirmation and keeps your audio and motion settings.

## Sound

The field guide has separate **Music volume** and **Sound effects volume** controls. **After Hours** plays on the title screen, **Under Glass** plays during a heist, and **Lights Out** briefly takes over on defeat. All three are rendered with FluidSynth and MuseScore General HQ, with Ogg and AAC versions for browser playback. Regenerate them with `python3 scripts/render-score.py /path/to/your/soundfont.sf2` using FluidSynth and FFmpeg.

## Expeditions

Open **Hideout → Heist Atlas** to choose a three-floor expedition. Use **Resume expedition** to return to a suspended run. At the service exit, **Continue to floor …** names the next stage. Choose **Extract** to bank your haul and return to the Hideout. Capture costs the unsecured haul. The relics you have extracted remain in **Collection**.

Use **Gear** to deploy Smoke Veil, Clockwork Decoy, or Blink. Each has one charge per expedition. **Room Records** opens the original campaign and its mastery challenges. The save migrates existing room records and settings automatically.

## Helix Bank and contracts

Select **Helix Bank** in the Hideout and choose the Ghost or the Switch. Violet dotted squares forecast camera sight, and cyan outlines forecast live lasers. The Switch carries the Pulse Key in place of the decoy. When standing on a relay, use **Gear → Cut the relay** to disable that floor’s electronics. The third floor is the ARGUS Vault.

**Clean Circuit** is a one-floor contract that requires both relics, zero alarm, and a sealed kit.

## Blackwood Manor

Choose **Blackwood Manor** in the Hideout. Three seeded floors lead from the Lantern Hall to the Portrait Library. Blue shadow tiles conceal you from the steward’s sight. Ending a turn on the steward’s tile still results in capture. Stepping on an amber-marked creaking board adds two alarm.

**The Moth** carries Softstep in place of the Clockwork Decoy. Activation spends one turn, then silences the next two moves. Waiting preserves the effect. The Ghost is also available. A double arch marks a passage. From its tile, open **Gear → Use secret passage** to cross it and search for the Moonstone Reliquary.

## Daily challenges and Night Shift

**Daily Heist** shares a deterministic floor for the UTC date. The schedule cycles through all eight venues, alternating between the intermediate and vault layouts on successive visits. The briefing shows today’s room. Take every relic without detection. Gear and relays are sealed. Mirrors and secret passages remain available through **Gear**.

The first extraction per date banks the haul. Replays improve the time. A started run keeps its original date and layout through midnight and upgrades. **Heist Records** keeps the earlier two- and five-venue daily records.

**Night Shift** cycles through all eight venues. Play as the Ghost, Switch, or Moth. Alarm and gadget charges carry between floors. Every fourth exit offers a choice before continuing. Restore one spent charge, lower the alarm by two, or keep the current kit and alarm. From the third circuit, every relic is required on each floor.

Extract to secure the haul and set a record. Depth ranks first, followed by loot at the same depth. **Heist Records** archives scores from the two- and five-venue routes. Saved runs continue on their original itinerary. In **Collection**, select a secured relic to display it in the Hideout.

## Heist Atlas

Open **Hideout → Heist Atlas** to see a signature relic and its room at each of the eight venues. The Atlas marks the next suggested lead and lets you choose any venue. Relics you have already banked count. A signature is registered when you extract and bank it.

Collect all eight signatures to unlock **The Midnight Circuit**. Take a single kit across all eight venues, carrying your alarm and remaining charges between floors. You can extract early to secure the haul. Extract at the eighth stop to set a separate local record, ranked by loot, then lower alarm and fewer turns. Curate the Hideout’s display from **Collection**.

## The Grand Tour

Secure the **Star of Orsay**, **ARGUS Heart**, and **Blackwood Testament** to unlock the six-floor expedition in the Hideout. Relics secured before the update count. Choose the Ghost, Switch, or Moth and take one kit through the museum, bank, and manor. Alarm and charges carry across every floor. The ARGUS relay is sealed, and the Portrait Library exit requires both relics.

Every service exit still lets you bank the haul. A sixth-floor extraction sets a **Grand Tour** record in **Heist Records**. Higher loot comes first, followed by lower alarm and fewer total turns. Every seed offers the same potential haul.

## Royal Casino

Choose **Royal Casino** in the Hideout and play as the Ghost or the Switch. The Velvet Foyer, Roulette Salon, and House Vault use brass shutters between tiles. The board shows their position on the next turn. Paired posts mark an open crossing, while a solid bar blocks movement and sight. Blink also requires an open path through both edges. A camera covers the deepest floor, so save the Pulse Key if you plan to use it there.

Extract with **The Night Dividend** to unlock **Last Call**, a fixed version of the vault with a different shutter cycle. Take both relics without gadgets or detection. Your fastest successful extraction appears in **Heist Records**.

## Palace of Masks

Choose **Palace of Masks** in the Hideout. Three floors introduce mirrors that turn a guard’s view, a camera sweep, or a laser beam by 90 degrees. The board projects the reflected danger for the next turn. Open **Gear** from an adjacent tile to rotate a mirror. The rotation costs a turn and changes detection immediately. Gear previews whether that turn will raise the alarm.

The ballroom exit is covered by a continuous laser. Redirect it to extract quietly with **The Midnight Masque**. The Ghost and the Switch can both attempt the palace. Mirror positions are saved after every turn.

## Meridian Terminal

Open **Meridian Terminal** in the Hideout. Three floors introduce moving searchlights, starting with a single rail and ending with two searchlights and a pulsed laser. Dashed rails show their paths. Violet tiles mark the next sweep. Smoke Veil hides you from the searchlights, and the Switch’s Pulse Key blacks out all electronics. Both relics are required in the Signal Vault.

## Aster Observatory

Open **Aster Observatory** in the Hideout. Three floors lead from the Star Gallery to the Orrery Vault. A raised amber disk marks a plate that will ring if you enter its tile on the next turn. A flat disk marks an idle plate. A ring adds two alarm. Waiting on a plate is quiet, and the Moth’s Softstep silences two landings, including Blink. The vault requires both relics and has two independent guards.

## The Nocturne

Choose **The Nocturne** in the Hideout. Three decks lead from the Moonlit Deck through the Ocean Salon to the Tidal Vault. A slatted crossing is open and amber chevrons mark a raised gangway. Taking the prime relic immediately raises the open gangways and lowers the others, including when you use Replica. Both steps of a Blink need open crossings, and guards can see across a raised one. In the vault, both relics are needed before you can extract.

## Contract Board

Find fixed, single-room trials in the Hideout. Bring every relic to the exit.

- **Quick Change** gives you 18 turns and one Blink to clear the Crown Chamber. You can exit on turn 18.
- **Silent Library** puts a creaking board inside the passage cache. Spend the single Softstep charge carefully and leave with zero alarm.
- **Prism Lock** seals the kit and allows no detection. Turn the ballroom mirrors from Gear to clear the laser while the vault camera is still active.

- **Crossed Watches** pairs two independent patrols in the Crown Chamber. Take all three relics with zero alarm. Your single Decoy changes the copper patrol alone.
- **Double Reflection** adds a second guard to the ballroom. Time your Smoke Veil and turn the mirror to clear the laser without raising the alarm.
- **ARGUS Core** is the Helix Bank security boss. Reach each numbered relay in order and cut it from **Gear**. The first puts the vault into lockdown with a new camera and laser pattern. The second shuts down the electronics and unseals the core. The guard keeps moving. Extract within 28 turns to secure the core.
- **Perfect Copy** places a guard directly on the Ivory Mask. Use **Gear → Replica** from an adjacent tile, take the Gilded Seal and escape unseen. The first extraction recruits the Forger for regular expeditions, the Grand Tour and Night Shift.

The Forger carries one **Replica** charge alongside Smoke Veil and Blink. A swap takes one turn, leaves a copy in the display, and keeps you on your current tile. Closed shutters block the swap. Guards and electronic security still resolve that turn.

The first extraction from each contract banks the haul. Replays improve the board record by lowering alarm first, then reducing the number of turns.

## Development

Requires Node.js 22.18 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The build produces `dist/`. Serve it over HTTPS or localhost. The production service worker pre-caches the build for offline play. No server, account, analytics, or external runtime assets are required.

For browser tests, install the browser binaries, build, then run the suite.

```sh
npx playwright install chromium webkit
npm run build
MIDNIGHT_WEBKIT=1 npm run test:browser
```

The browser suite serves the build below a project subpath. It checks small-phone, landscape, tablet, and desktop sizes and drives the campaign and expeditions, including Blackwood Manor, the Grand Tour, and touchscreen Royal Casino and Palace of Masks runs on Chromium and WebKit. A physical iPhone pass is still required to measure iOS Safari chrome, touch, audio, and installation.

To create a single-page offline edition for desktop browsers, run `node scripts/standalone.mjs MIDNIGHT.html` after the build.

## GitHub Pages

In the repository’s **Settings → Pages**, select **GitHub Actions** as the source. The workflow checks the project and publishes `dist/` on a push to `main`. The build uses a relative base and supports hosting at the repository path.

## Assets

The Imperial Museum, Helix Bank, Blackwood Manor, the Hideout, Royal Casino, Palace of Masks, and Meridian Terminal backdrops are original generated illustrations optimized as WebP. The emblem, Canvas board art, and Web Audio score and effects were created for MIDNIGHT. The interface uses system fonts.
