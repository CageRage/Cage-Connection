# Staged multiplayer changes

The callable runs as a separate Firebase codebase. Do not deploy until the active rules and recordCheatAction source have been checked against this branch. Keep the current game running during review.

* Compare the deployed V5 seat claim and member read rules to scripts/emulator-seats.cjs. That script replaces rules only in a disposable local emulator and omits unrelated product rules. Never deploy the fixture. Check that direct client writes to breakEvents are denied, including through parent writes.
* Check that the existing callable supports four seats for status, scoring and turn rotation, retains breakEvents on room updates, and never publishes private hint content. Verify compatibility with existing game version checks. Legacy secureGames rooms remain two-seat rooms.
* Test on a separate staging project with four signed-in clients, including a pending challenge, a reconnect with an open draft and changing capacity mid-turn. Confirm active rooms can still use older clients before enabling host expansion. No room migration runs at deployment.
* Run node --test scripts/*.test.cjs. Install dependencies with npm ci in multiplayer. Start a disposable Realtime Database emulator on 127.0.0.1 port 9100 for demo-cage. Run node scripts/emulator-check.cjs and node scripts/emulator-seats.cjs from the repository root.
* After verification, release only the new function using firebase.multiplayer.json and the reviewed rule changes before publishing index.html on Pages. Check a fresh test room before advising a refresh. Existing tabs running the earlier build cannot persist unsaved drafts across their first reload.
