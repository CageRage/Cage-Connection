/* Proposed Challenge Deck rules. Server-side draw uses verified legal routes. */
'use strict';

const CARDS = Object.freeze({
  oldWay: Object.freeze({id:'oldWay', name:'The Old Way', description:'Use a bridge production released before both Cage movies.'}),
  unbearableWeight: Object.freeze({id:'unbearableWeight', name:'The Unbearable Weight', description:'Use connecting actors who have not been used elsewhere on the board.'}),
  next: Object.freeze({id:'next', name:'Next', description:'Connect the selected Cage movie.'})
});

const actorKey = name => String(name || '').normalize('NFKD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase().replace(/\s+/g,' ');
const verdict = (status,reason='') => ({status,reason});

function evaluateChallenge(card, proposal, {usedActors=[], releaseYear=()=>null}={}) {
  if (!card || !Object.hasOwn(CARDS,card.id)) throw new Error('Unknown challenge card.');
  if (!proposal || !proposal.a || !proposal.b || proposal.a===proposal.b) return verdict('violated','Choose two distinct Cage movies.');
  switch (card.id) {
    case 'oldWay': {
      if (!proposal.bridge) return verdict('violated','The Old Way requires a bridge production.');
      const [a,b,bridge]=[proposal.a,proposal.b,proposal.bridge].map(releaseYear);
      if (![a,b,bridge].every(year=>Number.isInteger(year)&&year>1800)) return verdict('inconclusive','Release dates require evidence.');
      return bridge<a && bridge<b ? verdict('satisfied') : verdict('violated','The bridge must predate both Cage movies.');
    }
    case 'unbearableWeight': {
      const used=new Set(usedActors.map(actorKey));
      const actors=[proposal.aActor,proposal.bActor].map(actorKey);
      if (actors.some(actor=>!actor)) return verdict('inconclusive','Both connecting actor identities are required.');
      return actors.some(actor=>used.has(actor)) ? verdict('violated','A connecting actor has already been used on this board.') : verdict('satisfied');
    }
    case 'next':
      if (!card.targetMovie) throw new Error('Next requires an assigned movie.');
      return [proposal.a,proposal.b].includes(card.targetMovie) ? verdict('satisfied') : verdict('violated','The connection must include the selected Cage movie.');
  }
}

/** Draw only a challenge for which an independently verified, board-legal route exists.
 * Return just the public card. The matching actors and bridge stay on the server.
 * isLegal must use the existing board validator and current server-side room state.
 */
function drawChallenge({verifiedEdges, isLegal, usedActors=[], releaseYear, random=Math.random}) {
  if (!Array.isArray(verifiedEdges) || typeof isLegal!=='function') throw new Error('Verified routes and board validator are required.');
  const context={usedActors,releaseYear};
  const legal=verifiedEdges.filter(edge=>edge.verified===true && isLegal(edge));
  const possible=[];
  for (const id of ['oldWay','unbearableWeight']) {
    const card=CARDS[id];
    if (legal.some(edge=>evaluateChallenge(card,edge,context).status==='satisfied')) possible.push({...card});
  }
  const targets=[...new Set(legal.flatMap(edge=>[edge.a,edge.b]))];
  if (targets.length) possible.push({...CARDS.next,targetMovie:targets[Math.floor(random()*targets.length)]});
  if (!possible.length) return null;
  return possible[Math.floor(random()*possible.length)];
}

module.exports={CARDS,evaluateChallenge,drawChallenge};

