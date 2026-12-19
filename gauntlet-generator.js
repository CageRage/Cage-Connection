/* Server-side Gauntlet assignment generation over independently verified edges. */
"use strict";

const {rules}=require("./game-config");

/**
 * Each edge represents a verified usable connection between two distinct eligible
 * Cage movies. The server returns only assigned movie IDs and difficulty.
 * No actor or bridge hints are included in the public configuration.
 */
function generateGauntlet({movies, edges, difficulty, random=Math.random, maxAttempts=50000}) {
  const rule = rules.gauntlet[difficulty];
  if (!rule) throw new Error("Unsupported Gauntlet difficulty.");
  const ids=[...new Set(movies)];
  const byId=new Map(ids.map(id=>[id,new Set()]));
  for (const edge of edges) {
    if (edge.verified!==true || edge.a===edge.b || !byId.has(edge.a) || !byId.has(edge.b)) continue;
    byId.get(edge.a).add(edge.b);
    byId.get(edge.b).add(edge.a);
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
  const path=[], visited=new Set();
  function extend(id) {
    if (++attempts>maxAttempts) return false;
    path.push(id); visited.add(id);
    if (path.length===rule.count) {
      if(rule.goal!=="loop" || byId.get(id).has(path[0])) return true;
    } else {
      for(const neighbor of shuffled(byId.get(id))) {
        if(!visited.has(neighbor) && extend(neighbor)) return true;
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
