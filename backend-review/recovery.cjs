'use strict';
// Review draft. No Firebase imports, trigger registration or writes.
// Call after protocol checks, inside the existing room transaction. uid comes
// from request.auth.uid. Never serialize the entire room into a client result.
function member(room, uid, seat) {
  const m = room?.members?.[seat];
  return !!uid && Number.isInteger(seat) && seat >= 0 &&
    [2,3,4].includes(room?.maxPlayers) && seat < room.maxPlayers &&
    m?.occupied === true && m.uid === uid;
}

function pendingBonus(room, uid, seat, currentGame, expectedGame) {
  if (!member(room, uid, seat)) return {status:'blocked', reason:'not-authorized'};
  if (!currentGame || expectedGame !== currentGame) return {status:'blocked', reason:'game-changed'};
  const s = room.state, r = room.bonusReservation;
  if (!s || !r || r.uid !== uid || r.seat !== seat || r.gameId !== currentGame ||
      !s.bonusUsedThisTurn || s.currentPlayerIndex !== seat || r.answered !== false ||
      !Number.isSafeInteger(s.turnStartedAt) || s.turnStartedAt !== r.turnStartedAt ||
      typeof r.questionId !== 'string' || !r.questionId) return {status:'none'};
  return {status:'reserved', questionId:r.questionId, hintUsed:r.hintUsed === true};
}

// Pass only sanitized server-resolved production data and the accepted position.
// The caller owns authorization policy and must store a receipt in the same
// transaction. Never substitute an empty array for an unknown board format.
function appendMovie(board, card, canonicalKey) {
  const prior = board?.nodes ?? [];
  if (!Array.isArray(prior) || prior.some(n => !n || typeof n.name !== 'string') ||
      !card || typeof card.name !== 'string' || !card.name.trim() || card.name.length > 200 ||
      !((typeof card.id === 'string' && card.id.length > 0) || Number.isSafeInteger(card.id)) ||
      !Number.isFinite(card.x) || !Number.isFinite(card.y)) return {status:'invalid'};
  const key = canonicalKey(card.name);
  if (!key) return {status:'invalid'};
  const existing = prior.find(n => String(n.id) === String(card.id));
  if (existing) return {status:canonicalKey(existing.name) === key ? 'present' : 'id-conflict'};
  if (prior.some(n => canonicalKey(n.name) === key)) return {status:'duplicate'};
  return {status:'added', board:{...board,nodes:[...prior,card]}};
}

// Room creation is the only assignment point. The server registry, not the
// request, supplies approved mode/difficulty versions. Unknowns fail closed.
function readSettings(room, registry) {
  if (!room || ![4,5,6].includes(room.schemaVersion)) throw Error('unknown-schema');
  if (room.schemaVersion < 6 && !Object.hasOwn(room,'settings'))
    return {mode:'page', difficulty:null, legacy:true};
  const s = room.settings;
  if (!s || !registry.some(policy => policy.mode === s.mode &&
      policy.difficulty === s.difficulty && policy.version === s.version))
    throw Error('unsupported-rules');
  if (s.mode === 'gauntlet') {
    const ids = s.movieIds;
    if (!Array.isArray(ids) || ids.length !== 10 || new Set(ids).size !== 10 ||
        !ids.every(id => typeof id === 'string' && id.trim()) ||
        typeof s.catalogVersion !== 'string' || !s.catalogVersion.trim())
      throw Error('incomplete-assignment');
  }
  return structuredClone(s);
}
module.exports = {member, pendingBonus, appendMovie, readSettings};
