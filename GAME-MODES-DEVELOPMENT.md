# Cage Connection game modes — development proposal

Production remains Page of Cage. Existing saved games with no mode metadata resolve to Page of Cage / Classic. This development branch is isolated from the release fixes.

## Architecture

The current game has a browser-based board, room persistence and Firebase Realtime Database rules, with Cloud Functions supporting multiplayer actions and notifications. Board QC and the referee are shared scripts. Game-specific rules currently live in the main board UI and must be factored into shared configuration and validation before a second mode is enabled.

Use a versioned room configuration containing mode, difficulty, assigned movie IDs, required order (where applicable), multiplayer format and rule-set version. Once a game starts, the host cannot silently change the configuration; joining and resuming restore the persisted settings. Existing rooms without metadata default to the current rules. Store per-player layout preferences independently. Validate authoritative game mutations on the server for new modes while maintaining compatibility with legacy rooms.

Use one compact New Game entry and a themed selection dialog. Page of Cage is the default. Gauntlet is selectable only once playable; Challenge Deck remains Coming Soon in the prototype. Show selected mode and difficulty below the title. Use existing movie cards and board components.

## Gauntlet proposal for Frankie

- Classic: ten assigned eligible movies, any order, continuous open chain.
- Advanced: same ten, specified order, open chain.
- Expert: specified order, closed loop.
- No mandatory timer initially. Do not permit replacements.
- Generate only puzzles with an independently confirmed hidden solution consisting of eligible cast links. For advanced and expert generate from an already verified path or cycle. Keep solution data server-side; do not deliver it in room snapshots or client code. If no solvable puzzle can be constructed, retry with a bounded generator and report unavailable rather than give a player an impossible assignment. Any future restrictions must also be applied during generation.

Multiplayer recommendation: begin with shared board, because it reuses existing turn, scores, challenge and chat infrastructure with the least risk. Independent boards offer a fair head-to-head race but require separate board state, privacy boundaries, win comparison, and additional synchronization. Offer both after Frankie evaluates the shared prototype. Scoring and exact reuse restrictions need Frankie’s decision before finalizing.

## Sequence

1. Establish pure mode configuration and tests, then selection dialog in this branch.
2. Build a single-player Classic Gauntlet prototype using verified paths; desktop and mobile test.
3. Review difficulty names, win rules, scoring, lookup access, restrictions and multiplayer format with Frankie.
4. Implement authoritative room validation and shared multiplayer Gauntlet, test joining/resume and migration.
5. Develop independent multiplayer if selected.
6. Explore Challenge Deck separately; first select challenges with reliable verification and assess time-limit accessibility.

## Existing release defects (separate work)

- Firebase interoperability, saving, third/fourth player and multiplayer action permissions.
- Manual confirmations and extended lookup reuse of saved evidence.
- Automatic referee distinction between proven false and inconclusive, and victory verification.
- Duplicate card plus diagonal line in closed-loop layout.
- General SMS opt-in, abuse controls, delivery and public eligibility.

No new mode should be merged into production until its backward compatibility, server authorization, solvability, desktop/mobile gameplay and acceptance tests pass.
