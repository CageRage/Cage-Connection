'use strict';
const {createHash} = require('node:crypto');
const {member, pendingBonus, appendMovie} = require('./recovery.cjs');

const operations = new Set(['compatibility','checkSeat','recoverBonus','appendMovie']);
const blocked = reason => ({status:'blocked',reason});
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{8,100}$/.test(id);
const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
const schemas = new Map([['secureGames',4],['secureGamesV5',5]]);

function inspect(room, uid, d) {
  if (!record(room?.state) || room.schemaVersion !== schemas.get(d.roomRoot) ||
      (room.schemaVersion === 4 && room.maxPlayers !== 2) ||
      !member(room,uid,d.seat)) return blocked('not-authorized');
  const game = room.state.bonusGameId || 'legacy:'+d.roomCode;
  if (d.operation === 'checkSeat') return {status:'owned',seat:d.seat,capacity:room.maxPlayers};
  if (game !== d.gameId) return blocked('game-changed');
  if (d.operation === 'recoverBonus') return pendingBonus(room,uid,d.seat,game,d.gameId);
  if (d.operation !== 'appendMovie') return blocked('invalid-request');
  return {status:'eligible'};
}

// Only called from an authenticated transaction. Never merge a client board.
// resolveTitle is synchronous and must use the approved server catalog.
function append(room, uid, d, {resolveTitle, canonicalKey}, now) {
  const access = inspect(room,uid,d);
  if (access.status !== 'eligible') return {reply:access};
  const card = d.movie;
  if (!validId(d.requestId) || !validId(card?.id) || typeof card.name !== 'string' ||
      !card.name.trim() || card.name.length > 200 || !Number.isFinite(card.x) ||
      !Number.isFinite(card.y) || !Number.isSafeInteger(d.turnStartedAt))
    return {reply:blocked('invalid-request')};
  const state = room.state;
  const key = digest(['appendMovie',uid,d.gameId,d.requestId]);
  const fingerprint = digest([d.seat,d.turnStartedAt,card.id,card.name,card.x,card.y]);
  const receipts = room.movieAddReceipts ?? {};
  if (!record(receipts)) return {reply:blocked('invalid-receipts')};
  const prior = receipts[key];
  if (prior) {
    if (prior.fingerprint !== fingerprint) return {reply:blocked('request-reused')};
    // A subsequent removal must never be undone by retrying an old request.
    return {reply:{status:'saved',movieId:card.id,replay:true}};
  }
  if (state.currentPlayerIndex !== d.seat) return {reply:blocked('not-your-turn')};
  if (state.turnStartedAt !== d.turnStartedAt) return {reply:blocked('turn-changed')};
  if (state.board != null && !record(state.board)) return {reply:blocked('invalid-board')};
  if (state.board?.connections != null && (!Array.isArray(state.board.connections) ||
      (state.board.connections.length && !state.board.nodes?.length))) return {reply:blocked('invalid-board')};
  const title = resolveTitle(card.name);
  if (typeof title !== 'string' || !title.trim()) return {reply:blocked('unknown-movie')};
  const result = appendMovie(state.board,{id:card.id,name:title,x:card.x,y:card.y},canonicalKey);
  if (result.status !== 'added') return {reply:blocked(result.status)};
  return {
    reply:{status:'saved',movieId:card.id,replay:false},
    next:{...room,state:{...state,board:result.board,updatedAt:now},
      movieAddReceipts:{...receipts,[key]:{fingerprint,createdAt:now}}}
  };
}

// Install as a separate callable in a private staging project only after review.
// This factory has no deployment side effects. No catalog means read-only.
function createStability({database, resolveTitle, canonicalKey, minimumProtocol=2,
                          clock=Date.now, log=()=>{}}) {
  const enabled = typeof resolveTitle === 'function' && typeof canonicalKey === 'function';
  async function handle(uid,d) {
    if (!uid) return blocked('unauthenticated');
    if (minimumProtocol !== 2 || d.clientProtocol !== 2) return blocked('client-update-required');
    if (!operations.has(d.operation)) return blocked('invalid-request');
    if (d.operation === 'compatibility')
      return {status:'saved',protocol:2,capabilities:{checkSeat:true,recoverBonus:true,appendMovie:enabled}};
    if (!schemas.has(d.roomRoot) || typeof d.roomCode !== 'string' ||
        !/^[A-Z2-9]{6}$/.test(d.roomCode) || !Number.isInteger(d.seat) || d.seat<0 || d.seat>=4)
      return blocked('invalid-request');
    if (d.operation === 'appendMovie' && !enabled) return blocked('feature-unavailable');
    const ref = database.ref(d.roomRoot+'/'+d.roomCode);
    if (d.operation !== 'appendMovie') return inspect((await ref.get()).val(),uid,d);
    // Keep cache warm until the transaction starts, including competing writes.
    const keep = ()=>{};
    ref.on('value',keep);
    try {
      const initial = inspect((await ref.once('value')).val(),uid,d);
      if (initial.status !== 'eligible') return initial;
      let reply;
      const now = clock();
      const result = await ref.transaction(room=>{
        const change = append(room,uid,d,{resolveTitle,canonicalKey},now);
        reply = change.reply;
        return change.next;
      },undefined,false);
      if (!result.committed && !reply?.replay && reply?.status !== 'blocked')
        return blocked('retry');
      return reply;
    } finally { ref.off('value',keep); }
  }
  return async request=>{
    const started = clock(), d = request?.data || {};
    let result;
    try {
      result = await handle(request?.auth?.uid,d);
      return result;
    } finally {
      // No user identifiers, URLs, room codes, answers or request bodies.
      try { log({event:'game-operation',operation:operations.has(d.operation)?d.operation:'other',
        status:result?.status || 'error',reason:result?.reason || 'none',elapsedMs:clock()-started}); }
      catch { /* Logging failure must not invalidate an acknowledged move. */ }
    }
  };
}
module.exports = {createStability};
