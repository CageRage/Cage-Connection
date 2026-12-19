/* Fixed movie-slot layout. Saved connections are never moved or changed. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CagedInSlots=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function namesFor(board){const byId=new Map(board.nodes.map(node=>[String(node.id),node.name]));return board.connections.map(link=>[byId.get(String(link.aId)),byId.get(String(link.bId))]);}
  function connectedMovies(board){return new Set(namesFor(board).flat().filter(Boolean));}
  function validSlots(slots,assigned,links){
    if(!Array.isArray(slots)||slots.length!==assigned.length)return false;
    const names=slots.filter(Boolean);
    if(new Set(names).size!==names.length||names.some(name=>!assigned.includes(name)))return false;
    return links.every(([a,b])=>slots.includes(a)&&slots.includes(b)&&Math.abs(slots.indexOf(a)-slots.indexOf(b))===1);
  }
  function restoreSlots(game,board,saved){
    if(game.difficulty!=='classic')return [...game.movieIds];
    const links=namesFor(board);
    if(validSlots(saved,game.movieIds,links))return [...saved];
    const neighbors=new Map(game.movieIds.map(name=>[name,[]]));
    for(const [a,b] of links)if(neighbors.has(a)&&neighbors.has(b)){neighbors.get(a).push(b);neighbors.get(b).push(a);}
    const placed=[],visited=new Set();
    // A valid Classic board contains only one or more open paths. Preserve every existing edge.
    for(const [start,adjacent] of neighbors){
      if(adjacent.length!==1||visited.has(start))continue;
      let cursor=start;
      while(cursor&&!visited.has(cursor)){
        visited.add(cursor);placed.push(cursor);cursor=neighbors.get(cursor).find(name=>!visited.has(name));
      }
    }
    for(const name of Array.isArray(saved)?saved:[])if(name&&game.movieIds.includes(name)&&!placed.includes(name))placed.push(name);
    return [...placed,...Array(game.movieIds.length-placed.length).fill(null)];
  }
  function placeMovie(game,board,slots,movie,index){
    if(game.difficulty!=='classic')throw Error('The assigned order is fixed at this difficulty.');
    if(!game.movieIds.includes(movie)||!Number.isInteger(index)||index<0||index>=slots.length)throw Error('Choose an assigned movie and a numbered slot.');
    const connected=connectedMovies(board);
    const original=slots.indexOf(movie),target=slots[index];
    if(original===index)return [...slots];
    if(connected.has(movie)||connected.has(target))throw Error('Break the existing connection before moving this movie.');
    const next=[...slots];
    if(original>=0)next[original]=target||null;
    next[index]=movie;
    return next;
  }
  function removeMovie(game,board,slots,index){
    if(game.difficulty!=='classic'||connectedMovies(board).has(slots[index]))throw Error('Connected movies and fixed-order slots cannot be removed.');
    return slots.map((movie,i)=>i===index?null:movie);
  }
  return {restoreSlots,placeMovie,removeMovie,connectedMovies};
});

