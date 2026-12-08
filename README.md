# MIDNIGHT — The Art of the Heist

A turn-based stealth game in the Imperial Museum. Play as the Ghost across five hand-built rooms, from the Sapphire Gallery to the Crown Chamber.

## Play

Move to an orthogonally adjacent tile. Tap the board or use the arrow keys, WASD, or ZQSD. Select **Wait a turn** or press Space on the board to advance the patrol without moving. Every move and wait advances exactly one turn.

Pick up the prime target and reach the service exit. Bonus treasures raise the value of the haul. The dashed square previews the guard’s next position, the arrows show facing, and stripes show the guard’s next sightline. Pillars block both movement and sight. Ending a turn on the guard’s tile ends the attempt. Each sighting adds two points to the eight-point alarm.

Escape to unlock the next room. Each room awards up to three mastery marks for avoiding detection, collecting every treasure, and meeting its turn limit. Active attempts, room records, and settings are saved in the current browser.

## Expeditions

Open **Hideout** to start a three-floor expedition or resume a suspended one. Extract at a service exit to secure the entire haul, or go deeper with the alarm and charges you have left. Capture costs the unsecured haul. The relics you have extracted remain in **Collection**.

Use **Gear** to deploy Smoke Veil, Clockwork Decoy, or Blink. Each has one charge per expedition. **Room Records** opens the original campaign and its mastery challenges. The save migrates existing room records and settings automatically.

## Helix Bank and contracts

Select **Helix Bank** in the Hideout and choose the Ghost or the Switch. Violet dotted squares forecast camera sight, and cyan outlines forecast live lasers. The Switch carries the Pulse Key in place of the decoy. When standing on a relay, use **Gear → Cut the relay** to disable that floor’s electronics. The third floor is the ARGUS Vault.

**Clean Circuit** is a one-floor contract that requires both relics, zero alarm, and a sealed kit.

The museum and Helix backdrops are original generated illustrations for MIDNIGHT. The board, security effects, icons, and sound cues are built in code.

## Daily challenges and Night Shift

**Daily Heist** shares a deterministic floor for the UTC date. Take every relic without detection, gear, or relays. The first extraction banks the haul. Replays can improve the personal turn record. A started run keeps its original date through midnight.

**Night Shift** alternates museum and bank floors and keeps the alarm and remaining gear across floors. Depth ranks first, followed by haul at the same depth. Extract to record the result. **Heist Records** shows both modes on the current device. In **Collection**, select a secured relic to display it in the Hideout.

## Development

Requires Node.js 22.18 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The build produces `dist/`. Serve it over HTTPS or localhost. The production service worker pre-caches the build for offline play and updates after the previous session closes. No server, account, analytics, or external runtime assets are required.

For browser tests, install the browser binaries, build, then run the suite.

```sh
npx playwright install chromium webkit
npm run build
MIDNIGHT_WEBKIT=1 npm run test:browser
```

The browser suite serves the build below a project subpath. It checks small-phone, landscape, tablet, and desktop sizes and drives the five-room campaign. A physical iPhone pass is still required to measure iOS Safari chrome, touch, audio, and installation.

To create a single-page offline edition for desktop browsers, run `node scripts/standalone.mjs MIDNIGHT.html` after the build.

## GitHub Pages

In the repository’s **Settings → Pages**, select **GitHub Actions** as the source. The workflow checks the project and publishes `dist/` on a push to `main`. The build uses a relative base and supports hosting at the repository path.

## Assets

The Imperial Museum backdrop was generated for this game and optimized as WebP. The emblem, Canvas board art, and Web Audio score and effects were created for MIDNIGHT. The interface uses system fonts.
