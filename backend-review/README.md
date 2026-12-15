# Cage Connection • Firebase stabilization and integration plan

Review draft against [Pages revision ed721d4](https://github.com/CageRage/Cage-Connection/tree/ed721d48b2d9618d8b1d8e24517c267298685b17). No runtime imports, Firebase deployment files or migrations. Keep the earlier strategic break experiment separate. Operational findings and account details are excluded from this public handoff.

## First release candidate • stabilize Page of Cage

Keep the existing protocol and operation names working. Before proposing a release, recover the exact deployed source to a private repository, including the lockfile, question data and rules. Keep credentials, environment files, backups, logs and real rooms out of Git. Compare triggers and runtime settings against the console. Run the full existing server test suite with the matching emulator rules. Use synthetic fixtures with outbound SMS disabled. No automatic deployment.

| Priority and symptom | Backend owner | Frankie’s frontend owner |
|---|---|---|
| P0 • Intermittent online checks | Separate platform errors from structured application refusals. Record operation, protocol, latency, retry count, result and bounded reason code. Use an opaque correlation ID. Alert on preflight failures, 5xx, quota, billing incidents and changes to blocked rates. | See index.html 7950–7979 and 13616–13628. Wait for Auth readiness, observe identity changes and recheck after connection. Show offline, session lost, update required and temporary outage separately. Retry only transient failures with jitter. Preserve pending input. |
| P0 • Movie vanishes | Add a narrow append operation that reads the latest board in the existing transaction. Check membership, authorized action, game, expected turn where applicable, catalog ID, coordinates and duplicate policy. Return the individual outcome and committed ID. | See 9192–9306, 7998–8034 and 13837 onward. Keep a per-room queue of complete proposed cards, independent of rendered nodes. Render pending separately over authoritative snapshots. Reconcile each ID after acknowledgement or readback. A failed batch must leave later cards available for retry. Disable connecting pending cards. |
| P0 • Bonus draw lost | Keep the original reservation and receipt. Add authenticated recovery of an unanswered reservation on the same game and turn. Return the same question ID and assist-used flag only to its owner. Keep draw, history and reservation atomic. | See 8043 onward, 10886–10934. Check for a pending reservation on reconnect and before the used-this-turn warning. Recover before allowing a new action. Use the original request ID for identical retries. Distinguish exhausted category, stale turn, missing question, unavailable storage and network errors. |
| P0 • Seat errors | Keep room privacy, capacity, seat vacancy and unique UID checks. Add a post-claim readback or idempotent join operation. A retry by the existing seat owner should resume. No changes to board, history, scores or turn on join. | See 14014–14076. Separate claim, room read, listener attachment, status and optional SMS errors. On timeout, try authenticated resume for that seat. Do not assume a rejected promise means the server rolled back. Use a separate browser profile per player. |
| P1 • Cast confirmations | Preserve existing per-author hashes, original URLs and edit versions. Validate URL and key lengths consistently. Introduce no automatic promotion of manual evidence to global evidence. | See board-qc.js 221–303, 879–920, 1021–1070. Mark local-only versus shared and pending versus acknowledged. Reconcile on timeout and watch for other authors’ changes. Retain last good room-scoped evidence during temporary read failures with a stale indicator. Clear on room or identity change. |
| P1 • Repeated research | Preserve separate evidence provenance. Resolve an exact credit before scheduling network lookup. Retain explicit disputed-credit holds. | board-referee-trial.js 117–140 consults automatic evidence. board-qc-online.js 180–203 filters the current snapshot. Use one resolver for both paths. Await the shared read, check local and shared manual evidence and published and automatic evidence, then recheck before each batch. Do not deduplicate remakes by title and actor alone. |
| P1 • Multiplayer actions | Establish an operation-by-role matrix. Enforce it in each server handler as well as in direct database rules. Keep owner-only edits distinct from strategic breaks. | Use the authenticated seat for the actor and separate it from the active seat. Challenge creation currently derives the challenger from the active player (8542 onward). Align all buttons, board clicks and confirmations with the approved matrix. |
| P1 • Notifications | Preserve queue order, recipient scope, idempotency and delivery preferences. Verify withdrawal of consent separately from temporary pause. | Audit the legacy consent button and current alert toggle against the deployed inventory. Never show success without an acknowledgement. Remove hint content from shared Bonus Round payloads and spectator rendering. |

### Transaction contract for review

1. Authenticate, validate protocol and input shape, bind UID to occupied seat and expected game. Check existing receipt for the exact operation and fingerprint before checking mutable turn state on a retry. Preserve the established receipt format. Reject conflicting reuse.
2. For a new intent validate the turn and server policy inside the transaction. Read the latest state on every retry. Never accept a client-supplied replacement for scores, ownership, assignments or protected settings. Reconcile writers with compare-and-swap while old clients remain supported.
3. Apply only the requested change and record its receipt atomically. On abort, return a typed reason. Emit logs and external effects after commit, with deduplication. Do not log answers, names, codes, full state, URLs, tokens or phone data.
4. Add a monotonically increasing revision to server writes before relying on revision ordering. An older HTTP response must not rewind a newer listener snapshot. On ambiguous results retry the identical request or read the receipt. Never automatically replay a reset or a stale turn.
5. Introduce new operations behind a server capability response. Maintain protocol 2 until old clients are accounted for. Stage narrow writers, compare results with the existing writers, migrate clients, then retire broad writes after a compatibility review.

The pure functions in recovery.cjs are examples for integration inside the existing handler. They cannot authorize a request on their own. Pass a trusted current game ID, canonical title function and sanitized movie, never the full client payload. A missing or malformed board needs explicit validation before any write. A valid empty room may omit empty arrays. The test policy is synthetic.

## Expansion proposal • separate from stabilization

Keep secureGames and secureGamesV5 in place. Derive Page of Cage and legacy behavior in memory for pre-expansion games with no settings. Preserve existing room codes, schema, unknown fields, layout preferences, confirmations and historical scores. Never seed settings during resume. Unsupported new configurations should open read-only with an update message.

Use an additive room version for new games only. Reserve codes through a server-owned directory that checks existing namespaces, prevents collisions and never exposes a readable room index. Allow authorized members to resume old codes through existing paths. For new codes validate invitations and rate-limit joins. Do not repurpose a live legacy room.

| Logical record | Ownership and lifetime |
|---|---|
| Room metadata | Server sets schema, capacity 1–4, host, occupied seats and active game ID. Distinguish playing alone from a permanent seat limit of one. |
| Game settings | Server validates an approved mode ID, difficulty ID, rules version, catalog version and board model once. Store outside generic state sync. No client writes. |
| Assignment | For Gauntlet, sample ten distinct stable production IDs from an approved eligible pool on the server. Persist the ordered list and catalog snapshot or immutable version before making the game playable. Fail creation if fewer than ten qualify. Use a creation receipt so retries never redraw. |
| Boards | Default shared board for existing play. New schema may use a shared board ID or one board per participant referenced to the same assignment. Authorize each board separately. Keep confidential boards and answers outside any parent with room-wide read access. |
| Events and scoring | Use existing receipts and scoring logic where applicable. Store per-game and per-board revisions. Derive legal transitions, scoring and completion on the server. Reuse server-owned connection provenance, bonus reservations and challenge resolution. |
| Evidence | Preserve room evidence and existing keys. Scope new link evidence by game, board, production identity, actor, slot and link revision. Share only explicitly reusable published evidence. |
| Private data | Owner-only reads or server-only data for drafts, hints and unresolved answers. Publish a minimal spectator event with ID, audience, phase and expiry. Existing shared parents cannot hide individual descendants. |

Select a versioned policy by the persisted settings. Require explicit implementations of allowed actions, connection validation, completion and scoring. Apply them on every mutation path, including edits, challenges and maintenance. Block unsupported combinations. Keep Challenge Deck disabled until specified. If independent races are approved, define start synchronization, turn model, opponent visibility, per-board bonus state and ties before enabling them.

Join and resume must first bind the member and game ID, then load settings, assignment, correct board and revision, then attach matching listeners. Discard stale callbacks. Never regenerate assignments or silently use local defaults. Use a new game ID for a separately authorized new round.

## Decisions before implementation

- Which actions require the current turn, ownership, host rights, consensus or just membership? Include adding movies, editing cast, strategic breaks, challenges, skipping, reset and changing capacity.
- May hosts open extra seats mid-game? How should late joiners enter rotation, start scoring, and recover seats after a device change?
- What are the eligible movie pool, difficulty definitions, connection limits, completion, scoring, Bonus Round and Challenge policies? Are assignments replayable?
- Are manual credits tied to an exact edit, reusable across cosmetic edits or shareable across boards? Who resolves conflicting evidence?
- Are future boards independent or shared, simultaneous or turn-based? What is visible before the finish? How are ties handled?

## Verification and rollout

Run node --test scripts/*.test.cjs backend-review/recovery.test.cjs from the repository root. For the optional rules checks, use a disposable demo-cage RTDB emulator on 127.0.0.1 port 9100. Run node backend-review/emulator.cjs for the partial fixture or append a path to a private complete rules JSON export. The script writes only to its dedicated local test namespace. Never publish this fixture.

Before approving a release, replay synthetic V4 and V5 rooms with one through four occupants, delayed and reordered responses, two concurrent joins, stale tabs, storage denial, lost acknowledgement, offline recovery, concurrent evidence edits and a challenged connection. Confirm room data outside the intended diff remains identical. Test normal and rejected operations with real Auth emulation and the entire rule set. Verify operator alerts, rates of refusal, latency, recovery and old clients in a separate Firebase project. Roll back by disabling new capabilities and restoring the previous client and reviewed compatible service revision. Never restore an old database over live play.
