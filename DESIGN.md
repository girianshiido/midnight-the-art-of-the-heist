# Game design

## Meridian Terminal

Rail-mounted searchlights compute their origin and beam direction on independent cycles. The board predicts both next-turn values, and the turn resolver uses the same origin. The procedural generator transforms the rails with their room and reserves all rail tiles against added pillars. The Signal Vault requires both relics. This station is available as its own expedition. Existing Daily Heist and Night Shift schedules retain their itineraries.

## Imperial Museum

Phase 1 is a fixed five-room campaign. The Ghost has one action each turn. The guard follows a deterministic cycle, moves after the player, and can also turn in place. Detection uses the next guard position and facing. A pillar terminates the two-tile forward sightline. Contact is checked after both figures have moved. Entering the square the guard has left only triggers detection if it falls in the new sightline.

The player can take an exposed step to reach treasure sooner, or wait and cross the sightline at a quiet moment. Alarm accumulates for the room. Capture forfeits the current room’s loot. A clear records up to three mastery marks and opens the next room. The small state-space search in the tests verifies that every room permits a full-loot, zero-alarm escape within its mastery limit.

| Room | Primary pressure | Mastery limit |
| --- | --- | ---: |
| Sapphire Gallery | Approach from either side. The scarab adds an optional crossing. | 16 turns |
| Portrait Hall | Compare the center crossing with a longer route around the perimeter. | 14 turns |
| Marble Court | Work through staggered pillars as the guard cycles across the court. | 16 turns |
| Ruby Reliquary | Time the guard’s pivot and decide whether to take the western detour. | 24 turns |
| Crown Chamber | Clear both flanks and leave with three pieces. | 20 turns |

## Screen layout and architecture

The compact portrait layout keeps the target, board, alarm, and commands together. Landscape moves actions beside the board. Wide screens add the room records and a persistent tactical legend. Direction, danger, safe moves, walls, and loot use different shapes and patterns. DOM buttons overlay the Canvas board for keyboard focus, touch input, and screen reader labels.

The strict TypeScript engine owns turn resolution. It receives a room, state, and action, then returns the next state and events without reading the DOM. Canvas 2D owns presentation. It caches the floor art and animates pawns only while a move resolves. The build hashes its offline cache. A versioned local save keeps the active room and settings separate from room records.

## Museum expeditions

The Hideout is the entry point. An expedition uses a random 32-bit seed and three difficulty tiers. Rotations, mirrors, patrol offsets, optional treasure placement and extra pillars vary the authored rooms. The state-space search accepts a floor only if the player can escape unseen with every treasure and no gadgets. Eight rejected candidates fall back to the authored layout. The deepest floor usually has a three-tile sightline.

The service exit offers extraction or descent. Descent preserves the current alarm, unbanked loot and remaining charges. Extraction updates the permanent vault and clears the active run in the same save. Capture discards that run alone. The room campaign has its own saved state and records. Saves remain local to the browser.

Smoke Veil hides the Ghost through the following action, making the two-tile Blink useful through a watched lane. It cannot stop contact. The Clockwork Decoy consumes a turn and holds and reverses the guard for that resolution, delaying the cycle by one step. All three gadgets are single-use per expedition.

## Helix Bank

Helix runs use the same haul-and-extraction rules over three new authored templates. The glass atrium teaches the camera sweep, the relay chamber adds a stationary scanning guard and a pulsed laser, and the ARGUS Vault combines multiple synchronized circuits. Bank layouts inherit the museum’s seed transforms and clean-route validation. The solver includes camera and laser turns and the relay state in its search key.

Camera sweeps are violet with dotted outlines. Active laser tiles have a cyan outline and bar. All previews indicate the next resolution. Guards, cameras and lasers add two alarm per exposed turn in total. Smoke blocks visual detection only. The Switch trades the decoy for a Pulse Key that temporarily disables electronics. Blink pairs with either smoke or the key according to the hazard. The relay can be cut from its tile and permanently disables electronics on that floor while guard movement continues.

Clean Circuit is a fixed single-floor contract. Both relics are required, one detection ends the attempt, and neither gear nor relay is available. The Hideout tracks completed ARGUS extractions and successful contracts.

## Daily Heist and Night Shift

The UTC date maps to an ordinal. Its remainder modulo five selects the venue, while its parity alternates the tier on successive visits to a venue. The ordinal determines a seeded layout with all relics required, sealed relays and a one-detection limit. Each candidate is checked for clean full-loot extraction, including environmental actions where needed. Each venue has an authored fallback under the same rules.

The original daily generator remains available to resume old saves. An expedition stores its day and calendar. The records are separate because the layouts differ. The first successful extraction per UTC date pays once across both calendars.

Night Shift follows a repeating five-site itinerary. The second circuit uses intermediate rooms. From the third circuit, the palace ballroom requires both relics. Each floor has a clean full-loot route without gadgets. Alarm and charges carry between floors. On every fifth cleared floor, continuing can restore one charge for the selected operative or reduce the alarm by two. With no service selected, descent carries the current resources. Choosing a service preserves the full unsecured haul.

Unsecured loot is summarized by relic name and value. Extracted depth sets the primary record and haul breaks ties. The original two-site itinerary is preserved for existing runs and its record is archived separately.


## Blackwood Manor

The Lantern Hall introduces shadow and noise. The Music Room puts creaking boards on several perimeter routes and gives the steward a longer patrol. The Portrait Library adds three-tile sight and an optional cache that can be reached through a two-way passage. Each end of the passage consumes one turn to cross. The steward’s next position and sightline still apply on arrival.

A shadow square is exempt from guard sight without shortening the sightline. Contact is still resolved at the end of the turn. Creaks add two alarm on entry. The Moth replaces the decoy with Softstep, which spends one turn to suppress noise on the next two displacements. The effect ends on descent. Using a shadow, a detour, or a gadget lets the player manage a noisy crossing.

The seeded transforms preserve the passage, the cache and marked terrain. The generator verifies a full-loot zero-alarm route through the passage without gear. The Manor has its own six relics in the collection and shares the expedition progression and save format.


## The Grand Tour

Three relics already banked in the collection unlock a six-floor route through the three buildings. Museum, bank, and manor each supply a first pass and an advanced floor. The three operatives offer different ways to reserve the shared kit for later hazards. There is no charge refill or alarm reset at site boundaries. The record requires extraction on the final floor. Earlier exits pay the current haul.

The back half has a fixed roster of the Crown Chamber, ARGUS Vault, and Portrait Library to hold maximum loot constant across seeds. ARGUS has no relay. Its layouts are checked with the relay already removed. The library exit requires the Moonstone Reliquary from the passage cache in addition to the Testament. Total elapsed turns are accumulated at each descent and saved with the current expedition. Final records rank by loot, then by lower alarm, then by fewer turns.


## Royal Casino

A shutter guards an edge between adjacent tiles. Movement and sight both use the upcoming shutter phase. A closed shutter stops a sightline and blocks movement in both directions. A Blink traces two edges before spending its charge. The camera and patrol share the same sight rules, and the camera blackout leaves the shutter schedule running.

The Velvet Foyer teaches alternating crossings. The Roulette Salon places both prizes across the divide and the exit on the entrance side. The House Vault adds a rotating camera and longer guard sight. Each authored guard patrol stays on its side of the shutters. Seeded generation transforms the edges with the room, varies their opening phases, and reserves both endpoints from added walls. Its solver checks the gate cycle alongside patrol and security phases.

Last Call unlocks when the Night Dividend is secured. It uses a fixed vault layout, a distinct shutter cycle, a sealed kit, and a one-detection limit. Both relics are required. The fastest successful run is saved locally. Grand Tour and Daily Heist keep their established layouts.


## Palace of Masks

Mirrors preserve a ray’s remaining range and reflect it by 90 degrees. A pillar or closed shutter still stops the ray. Both the turn resolver and the board preview trace the ray through the same mirror orientations. A rotation spends one turn before detection resolves and can be performed from the mirror tile or any orthogonally adjacent tile.

The Silver Vestibule introduces reflections with a patrol. The Looking Glass Gallery adds a camera, and the Midnight Ballroom aims a continuous laser at the exit. A clean extraction in the ballroom requires moving that beam or temporarily blocking it with a gadget. The generator rotates and mirrors the initial geometry, protects the mirrors and the final beam path from extra pillars, and checks routes over both patrol phase and mirror orientation. A room-local bitmask stores the player’s rotations.


## Contract Board

Fixed trials use existing rooms with explicit restrictions on kit, objectives, or detection. Quick Change checks the countdown after resolving the action, so a valid exit on turn 18 wins. Silent Library makes the passage cache creak and restricts the kit to Softstep. Prism Lock allows environmental mirror rotation from Gear even with a sealed kit. All three require full loot.

The first successful extraction credits the collection and bank. Replays compare fewer alarm points, then fewer turns. Contract records are stored per trial in the profile.


## Independent patrols and updates

Rooms can have more than one scripted patrol. The next-turn overlay combines their sightlines, and contact is checked against every guard’s final tile. Overlap still adds two alarm total. The Decoy delays and turns the copper guard while the silver guard follows the regular turn count. The planner uses each patrol’s phase. Crossed Watches requires all three Crown Chamber relics, and Double Reflection combines Smoke Veil with the reflected exit laser.

The service worker waits for the player to choose Update game in the field guide. The client saves the current turn before requesting activation. Only the requesting tab reloads, and older asset files remain cached for tabs still running the previous version.

## ARGUS Core

The Helix Bank boss is a fixed Contract Board room with a 28-turn limit and six points of alarm. Cutting Relay 1 spends a turn and immediately switches the electronic forecast to the lockdown pattern. Relay 2 works only after Relay 1. Cutting it switches off all electronics and makes the core collectible. The guard follows the same patrol throughout. Gear shows the expected alarm consequence before a relay is cut.

The save preserves the current phase along with the turn and carried loot. A clean route takes 22 turns. The first extraction adds the core to the Helix Bank collection and pays the haul. Replays improve the contract record.

## The Forger

Perfect Copy introduces Replica with a guard stationed on the prime target and a second independent patrol. The player must get next to the mask, perform the swap, then extract with both relics and zero alarm. A clean route exists in 18 turns. The first successful extraction recruits the Forger through the existing contract record.

Replica replaces the Decoy in the Forger’s regular kit. It spends a turn and one charge, leaves the player in place, and collects only the adjacent prime target. A closed shutter or sealed core prevents the swap. The copy marker is saved for the current floor. Descent preserves charges and clears the marker for the next layout.
