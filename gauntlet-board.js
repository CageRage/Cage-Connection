/* Shared rule checks for the Gauntlet prototype. */
(function(root,factory){
  if(typeof module==="object"&&module.exports) module.exports=factory(require("./game-config"));
  else root.CageGauntletRules=factory(root.CageGameConfig);
})(typeof globalThis!=="undefined"?globalThis:this,function(config){
  "use strict";
  // Old Advanced boards may have existing later links. Identify the first
  // missing pair in the immutable assignment, independently of board layout.
  function nextRequiredPair(saved,board){
    const game=config.normalize(saved);
    if(game.mode!=="gauntlet"||game.difficulty!=="advanced")return null;
    const key=(a,b)=>JSON.stringify([String(a),String(b)].sort());
    const connected=new Set(board.connections.map(link=>key(link.aId,link.bId)));
    for(let i=1;i<game.movieIds.length;i++){
      const a=game.movieIds[i-1],b=game.movieIds[i];
      if(!connected.has(key(a,b)))return [a,b];
    }
    return null;
  }
  function assessGauntlet(saved,board){
    const game=config.normalize(saved);
    if(game.mode!=="gauntlet")throw new Error("Gauntlet configuration required.");
    const rule=config.rules.gauntlet[game.difficulty];
    const assigned=new Set(game.movieIds);
    const ids=board.nodes.map(node=>String(node.id));
    const problems=[];
    if(ids.length!==assigned.size || new Set(ids).size!==ids.length || ids.some(id=>!assigned.has(id))){
      return {valid:false,complete:false,problems:["The assigned movies must stay on the board."]};
    }
    const neighbors=new Map(ids.map(id=>[id,new Set()]));
    const actual=new Set();
    const pair=(a,b)=>JSON.stringify([a,b].sort());
    const expected=new Set();
    for(let i=1;i<game.movieIds.length;i++)expected.add(pair(game.movieIds[i-1],game.movieIds[i]));
    if(rule.goal==="loop")expected.add(pair(game.movieIds.at(-1),game.movieIds[0]));
    for(const connection of board.connections){
      const a=String(connection.aId),b=String(connection.bId),key=pair(a,b);
      if(!assigned.has(a)||!assigned.has(b)||a===b||actual.has(key)){
        problems.push("Each connection must join two distinct assigned movies once.");
        continue;
      }
      if(rule.order==="fixed"&&!expected.has(key))problems.push("This connection does not follow the assigned order.");
      actual.add(key);neighbors.get(a).add(b);neighbors.get(b).add(a);
    }
    if([...neighbors.values()].some(set=>set.size>2))problems.push("A Caged In board must remain unbranched.");
    const seen=new Set();
    const queue=[ids[0]];
    while(queue.length){
      const next=queue.pop();
      if(seen.has(next))continue;
      seen.add(next);
      queue.push(...neighbors.get(next));
    }
    const degree=[...neighbors.values()].map(set=>set.size);
    const target=rule.goal==="loop"?ids.length:ids.length-1;
    if(actual.size>target)problems.push("This game has too many connections.");
    // Any smaller closed component consumes both endpoints and cannot be extended.
    const visited=new Set();
    for(const id of ids){
      if(visited.has(id))continue;
      const pending=[id],part=[];
      while(pending.length){const v=pending.pop();if(visited.has(v))continue;visited.add(v);part.push(v);pending.push(...neighbors.get(v));}
      if(part.every(v=>neighbors.get(v).size===2)&&(part.length<ids.length||rule.goal==="chain"))
        problems.push("This circular connection prevents completing the assigned chain.");
    }
    const complete=problems.length===0 && seen.size===ids.length && actual.size===target &&
      (rule.goal==="loop"?degree.every(n=>n===2):degree.filter(n=>n===1).length===2&&degree.every(n=>n===1||n===2));
    return {valid:problems.length===0,complete,problems,connections:actual.size,target};
  }
  return Object.freeze({assessGauntlet,nextRequiredPair});
});

