'use strict';

// Called on every RTDB transaction retry. Never accept client board or score data.
function move(room, uid, p, now) {
  const {seat, action, id, gameId} = p;
  const state = room?.state;
  const max = p.roomRoot === 'secureGames' ? 2 : room?.maxPlayers;
  if (!uid || !state || ![2,3,4].includes(max) || !Number.isInteger(seat) ||
      seat < 0 || seat >= max || room.members?.[seat]?.uid !== uid ||
      gameId !== (state.bonusGameId || 'legacy:' + p.roomCode)) return;

  if (action === 'expand') {
    if (seat !== 0 || p.roomRoot !== 'secureGamesV5' || max === 4 ||
        !Array.isArray(state.scores) || state.scores.length !== max) return;
    for (let i = max; i < 4; i++) {
      if (room.members[i]?.uid || room.members[i]?.occupied) return;
    }
    for (let i = max; i < 4; i++) {
      room.members[i] = {name:'Player ' + (i+1), occupied:false};
      state.scores.push(0);
    }
    room.maxPlayers = 4;
    return room;
  }

  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return;
  const events = room.breakEvents ||= {};
  const event = events[id];
  if (action === 'cancel' || action === 'confirm') {
    if (!event || event.seat !== seat || event.gameId !== gameId) return;
    if (event.phase === action) return room;
    if (event.phase !== 'pending') return;
    if (action === 'cancel') {
      Object.assign(event, {phase:action, at:now});
      return room;
    }
  } else if (action !== 'pending' || event) return;

  const request = event || p;
  if (state.currentPlayerIndex !== seat || state.turnStartedAt !== request.turnStartedAt ||
      (room.challenge && !room.challenge.result && !state.resolvedChallengeIds?.[room.challenge.id])) return;
  const links = state.board?.connections;
  if (!Array.isArray(links)) return;
  const matches = links.filter(c => c && c.id === request.connectionId);
  const link = matches[0];
  if (matches.length !== 1 || !Number.isInteger(link.owner) ||
      link.owner < 0 || link.owner >= max || link.owner === seat ||
      link.owner !== request.owner || (link.editVersion ?? 0) !== request.expectedVersion ||
      link.aId !== request.aId || link.bId !== request.bId) return;

  if (event) {
    if (now >= event.expires) return;
    links.splice(links.indexOf(link), 1);
    state.updatedAt = now;
    Object.assign(event, {phase:action, at:now});
  } else {
    for (const [key, previous] of Object.entries(events)) {
      if (previous.at < now - 120000 || previous.gameId !== gameId) delete events[key];
      else if (previous.phase === 'pending' && previous.expires > now &&
               previous.turnStartedAt === state.turnStartedAt) return;
    }
    const {owner, aId, bId} = link;
    events[id] = {seat, gameId, owner, aId, bId, connectionId:link.id,
      expectedVersion:link.editVersion ?? 0, turnStartedAt:state.turnStartedAt,
      phase:action, at:now, expires:now + 90000};
  }
  return room;
}
module.exports = {move};
