/* Server-side Gauntlet assignment generation over independently verified edges. */
"use strict";

const {rules}=require("./game-config");
const {actorIdentityKey}=require('./gauntlet-evidence');

/**
 * Each edge represents a verified usable connection between two distinct eligible
 * Cage movies. The server returns only assigned movie IDs and difficulty.
 * No actor or bridge hints are included in the public configuration.
 */
function generateGauntlet({movies, edges, difficulty, random=Math.random, maxAttempts=50000}) {
  const rule = rules.gauntlet[difficulty];
  if (!rule) throw new Error("Unsupported Gauntlet difficulty.");
  const ids=[...new Set(movies)];
  const byId=new Map(ids.map(id=>[id,[]]));
  for (const edge of edges) {
    if (edge.verified!==true || edge.a===edge.b || !byId.has(edge.a) || !byId.has(edge.b)) continue;
    const left=actorIdentityKey(edge.aActor),right=actorIdentityKey(edge.bActor);
    if(!left || !right || left==="nicolas cage" || right==="nicolas cage") continue;
    if(edge.bridge&&left===right)continue;
    const appearances=edge.bridge?[JSON.stringify([edge.bridge,left]),JSON.stringify([edge.bridge,right])]:[];
    byId.get(edge.a).push({to:edge.b,fromActor:left,toActor:right,appearances});
    byId.get(edge.b).push({to:edge.a,fromActor:right,toActor:left,appearances});
  }
  function shuffled(values) {
    const items=[...values];
    for(let i=items.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  let attempts=0;
  const path=[], visited=new Set(), usedBridgeCredits=new Set();
  const available=edge=>edge.appearances.every(credit=>!usedBridgeCredits.has(credit));
  function extend(id, incomingActor=null, firstActor=null) {
    if (++attempts>maxAttempts) return false;
    path.push(id); visited.add(id);
    if (path.length===rule.count) {
      if(rule.goal!=="loop" || byId.get(id).some(edge=>edge.to===path[0] &&
        edge.fromActor!==incomingActor && edge.toActor!==firstActor && available(edge))) return true;
    } else {
      for(const edge of shuffled(byId.get(id))) {
        if(visited.has(edge.to) || edge.fromActor===incomingActor || !available(edge)) continue;
        edge.appearances.forEach(credit=>usedBridgeCredits.add(credit));
        if(extend(edge.to,edge.toActor,firstActor??edge.fromActor)) return true;
        edge.appearances.forEach(credit=>usedBridgeCredits.delete(credit));
        if(attempts>maxAttempts) break;
      }
    }
    path.pop(); visited.delete(id);
    return false;
  }
  for(const id of shuffled(ids)) {
    if(extend(id)) return {
      version:1,mode:"gauntlet",difficulty,format:"shared",
      movieIds:rule.order==="fixed"?[...path]:shuffled(path)
    };
    if(attempts>maxAttempts) break;
  }
  throw new Error("No verified playable assignment was found. Try another puzzle.");
}
module.exports={generateGauntlet};

