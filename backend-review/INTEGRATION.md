# Page of Cage stabilization • development handoff

This branch adds an isolated server handler, client helpers and a disabled alert policy. It does not modify the live game, register triggers, publish rules, create billing resources or wire a new client into Pages. The prior review describes the larger architecture.

## Backend owner

In a private Firebase development project with a synthetic database and no outbound SMS, put stability.cjs, recovery.cjs and catalog.cjs together in the Functions source. Use the existing initialized Admin app, protocol floor and authenticated callable setup. Example for a separate trial endpoint after review:

```js
const {createStability} = require('./stability.cjs');
const {catalog} = require('./catalog.cjs');
const {onCall} = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const {getDatabase} = require('firebase-admin/database');
const handler = createStability({
  database:getDatabase(),
  minimumProtocol:Number(process.env.CAGE_MIN_GAME_PROTOCOL || 2),
  log:event=>logger.info('game-operation',event),
  // Opt in only with a reviewed, canonical-first, frozen title list:
  // ...catalog(require('./approved-titles.json'))
});
exports.cageRecovery = onCall({region:'us-central1'},handler);
```

Keep the existing recordCheatAction endpoint intact. Its compatibility result is still required. A successful check against this new service cannot establish availability of the other endpoint. For the first staging trial, omit the title list to disable all board writes. A future catalog must cover the approved picker sources. The current picker also merges browser-specific overrides, cast additions and custom titles. Agree on handling those before enabling append. Use current turn ownership for movie adds until a different policy is approved.

Room scope is secureGames or secureGamesV5. The callable gets the UID from authenticated context. Responses contain no full room. Do not let clients write movieAddReceipts, including through a room creation payload. Before enabling writes, verify creation constraints, receipt retention across resets, concurrency with existing full-state sync and trigger behavior against the complete private code and rules. Never allow client replacement of protected state as a fallback.

| Operation | Required data beyond clientProtocol 2 | Expected result |
|---|---|---|
| compatibility | none | saved, protocol and capabilities |
| checkSeat | roomRoot, roomCode, seat | owned and capacity for the caller’s occupied seat |
| recoverBonus | same plus gameId | reserved with questionId and hintUsed, or none |
| appendMovie | same plus turnStartedAt, requestId and movie with id, name, x, y | saved with movieId and replay flag, or blocked with reason |

The handler uses the current V4/V5 game ID convention. It does not allocate or enlarge seats, migrate rooms, consume questions, change scores, send notifications or read hint contents. Test the routing and production-specific identity convention before use.

## Frankie • optional client integration

client.js is a plain script and CommonJS test module. No index.html changes were made. Create one instance per room. The context callback returns a fresh snapshot with roomRoot, roomCode, gameId, seat, uid and turnStartedAt. UID is used only for local stale-response checks. Recreate on identity change. Use the existing authenticated SDK after sign-in.

```js
const call = firebase.app().functions('us-central1').httpsCallable('cageRecovery');
const recovery = createCageRecovery({
  context:()=>wholeCageContext(),
  invoke:async payload=>(await call(payload)).data
});
```

- Join normally. On uncertain seat claim or follow-up failure, call checkSeat using the attempted room and seat, even if a prior room is still selected. Only an owned result permits a resume attempt. Re-read membership and saved state. Never write placeholders, reset, or retry the entire join automatically.
- On reconnect and before showing the already-used warning, call recoverBonus. On reserved, find the exact question ID in the current bank, restore it without drawing or charging, and honor hintUsed without publishing private content. On none, use normal turn logic. On stale, blocked or a network error preserve the draft and reconcile before another draw.
- Only use add after capability approval and a successful compatibility result. Pass a stable UUID request ID per distinct movie action. Keep pending cards outside authoritative serialized state. Retry the same in-memory intent by ID. On saved, rely on the latest listener or readback. A replay confirms the past transaction and does not authorize restoring a subsequently removed card. Do not run old and new add paths for the same intent. The in-memory queue does not survive reload.
- In board-qc.js use manualCreditKey with exact endpoint names, slot, original production and actor. Construct createEvidenceCache with loadSharedCredits and an identity/room validity check. Refresh before automatic research and after author changes. A stale entry is display-only until refreshed. If refresh fails, pause new research. Recheck pending items and honor disputed-credit holds. Continue to separate locally saved evidence from room acknowledgements.
- Retry transport failures only with the original request identity. Distinguish blocked from offline, unavailable and update-required. Persist user input separately from authoritative room state.

## Operations and release gates

billing-alert.json is an inactive Cloud Monitoring policy template. Review it in staging, select a notification channel, verify delivery and explicitly enable it only after approval. Add separate platform 5xx, availability and application rejection-rate monitoring. The handler logs no request body. The existing gameplay handler needs equivalent structured outcome logging in its private source.

Run node --test scripts/referee.test.cjs for all tests including recovery, server and client helpers. The transaction harness uses synthetic snapshots with forced races and lost acknowledgements. It does not exercise real network, IAM, rules or SDK behavior. Follow the review’s isolated emulator checklist, then test the private deployed functions in staging with authenticated browser sessions, V4 and V5 fixtures and delayed callbacks. Require review before any deployment. Never roll back a software change by restoring old game data.

## Reproduce the isolated checks

Use Node 22, npm, Bash and Java 21 on a clean machine with ports 5001, 9099 and 9100 free. From the repository root run `bash backend-review/run-emulators.sh`. The stabilization branch CI also runs this through the referee test suite. Dependency downloads require internet. No Firebase sign-in or live room code is needed.

The script constructs a disposable demo-cage project and starts Auth, Functions and Realtime Database on loopback. Five synthetic identities exercise the proposed callable and a limited rules fixture. Never publish the fixture. It omits unrelated production grants and validators.

- Two seats stay capped at two. In a four-seat game with two occupied seats, simultaneous claims compete for seat three. Seat four remains available. All members read the same saved board, scores and queue. A fifth account cannot claim or read the room.
- Check anonymous authentication, protocol mismatch, seat ownership, out-of-turn evidence submission and author protection.
- Check owner-only recovery via the callable, stale turns, concurrent additions, retry receipts, duplicate titles and read-only legacy ownership checks.

A shared queue read does not exercise browser delivery or dismissal. A placeholder draft checks preservation of unknown fields. Test actual browser drafts separately. Recovery checks cover existing reservations only. Test initial question selection, private data visibility through every read path, research suppression, action permissions, Break scoring and Challenge dialogs in private staging against the complete source and rules before rollout. Keep the production client and functions unchanged pending review.

## Four-player prompt trial

The two demo paths in prompt-rules.cjs are separate from any member-readable room. Firebase parent read grants cannot be revoked by child rules. Never duplicate private hints or bonus answers in a room snapshot, prompt, log or shared queue. Existing private data handling requires separate review.

**Backend** — A trusted producer creates a unique event with the occupied seat-to-UID audience snapshot, responder UID, responder seat (string key), expiry in server milliseconds, kind and open status. Publish only an opaque event ID through the existing notification channel. Clients read one event at a time. Only the designated current occupant can record confirm or cancel once. A response is an intent. Before changing a board, recheck game, seat, connection identity and revision, expiry, conflicts and action permissions in the authoritative transaction. Use the event ID as a receipt. A strategic Break must preserve earned points. A Challenge follows its own validity process. Close outstanding events on game change and invalidate old hints. Never reuse event IDs. Review identifier exposure before adoption.

**Frankie’s frontend** — Listen to the individual event while queued. Show “A Score to Settle?” with “Use Break for a strategic move. Use Challenge if you think this connection is invalid.” Only the designated player gets controls. Spectators see a waiting message. On response, closure, expiry, lost access or room change, detach that listener and dismiss only its matching dialog. Advance the queue without clearing unrelated reactions or drafts. Ignore late callbacks from previous rooms. Show success only after the authoritative result. Test with four separate browser sessions, including a reconnect after resolution.

The integration test reads the final event separately as each member. It does not measure live listener latency or render dialogs. The fixture provides no production event producer or game mutation trigger.
