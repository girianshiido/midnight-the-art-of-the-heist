# Game design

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

The compact portrait layout keeps the target, board, alarm, and commands together. Landscape moves actions beside the board. Wide screens add the room dossier and a persistent tactical legend. Direction, danger, safe moves, walls, and loot use different shapes and patterns. DOM buttons overlay the Canvas board for keyboard focus, touch input, and screen reader labels.

The strict TypeScript engine owns turn resolution. It receives a room, state, and action, then returns the next state and events without reading the DOM. Canvas 2D owns presentation. It caches the marble floor and animates pawns only while a move resolves. The build hashes its offline cache. A versioned local save keeps the active room and settings separate from room records.

## Next milestone

Phase 2 will introduce branching expeditions with extraction and forfeiture, three gadgets, seeded room variants, a small hideout, and a collection. The room campaign and its mastery routes will remain useful for teaching the mechanics and verifying balance.
