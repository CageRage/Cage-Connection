/* Proposed round lifecycle for connection attempts on a server-owned board. */
'use strict';

const {drawChallenge,evaluateChallenge}=require('./challenge-deck');

function requireRevision(revision) {
  if (!Number.isSafeInteger(revision) || revision<0) throw new Error('A board revision is required.');
}

function createRound({revision,...options}) {
  requireRevision(revision);
  const card=drawChallenge(options);
  return card ? {version:1,revision,card} : null;
}

// The caller must pass the current board revision and server-computed legality and cast verdicts.
// The round has no authority to change a board or award points.
function checkRoundAttempt(round,{revision,proposal,validateConnection,usedActors,releaseYear}) {
  requireRevision(revision);
  if (!round || round.version!==1 || !round.card) throw new Error('A saved challenge round is required.');
  if (round.revision!==revision) return {status:'stale',reason:'The board changed. Draw the next challenge for the current board.'};
  if (typeof validateConnection!=='function') throw new Error('The existing server-side connection validator is required.');
  const connection=validateConnection(proposal);
  if (!connection || !['confirmed','incorrect','inconclusive'].includes(connection.status)) throw new Error('Invalid referee verdict.');
  if (connection.status==='incorrect') return {status:'violated',reason:connection.reason||'The connection violates the game rules.'};
  const constraint=evaluateChallenge(round.card,proposal,{usedActors,releaseYear});
  if (constraint.status!=='satisfied') return constraint;
  if (connection.status==='inconclusive') return {status:'inconclusive',reason:'The challenge is satisfied. Cast credit confirmation is still required.'};
  return {status:'satisfied',reason:''};
}

module.exports={createRound,checkRoundAttempt};

