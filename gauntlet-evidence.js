/* Server-only graph construction from source-confirmed cast appearances. */
"use strict";
function buildGauntletEdges({movies,credits}){
  const eligible=new Set(movies.map(String));
  const productions=new Map();
  const actorKey=value=>String(value||"").normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
  for(const credit of credits){
    if(credit.verified!==true || !/^https?:\/\//i.test(credit.source||"") || !credit.productionId)continue;
    const id=String(credit.productionId),actor=actorKey(credit.actor);
    if(!actor||actor==="nicolas cage")continue;
    if(!productions.has(id))productions.set(id,new Map());
    productions.get(id).set(actor,credit);
  }
  const endpointsByActor=new Map();
  for(const id of eligible){
    for(const actor of (productions.get(id)||new Map()).keys()){
      if(!endpointsByActor.has(actor))endpointsByActor.set(actor,[]);
      endpointsByActor.get(actor).push(id);
    }
  }
  const output=[],seen=new Set();
  function add(a,b,aActor,bActor,bridge){
    if(a===b)return;
    if(a>b){[a,b]=[b,a];[aActor,bActor]=[bActor,aActor];}
    const key=JSON.stringify([a,b,aActor,bActor,bridge||null]);
    if(seen.has(key))return;
    seen.add(key);
    output.push({a,b,aActor,bActor,verified:true,...(bridge?{bridge}: {})});
  }
  for(const [actor,ids] of endpointsByActor)for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)
    add(ids[i],ids[j],actor,actor);
  for(const [bridge,cast] of productions){
    if(eligible.has(bridge))continue;
    const actors=[...cast.keys()].filter(actor=>endpointsByActor.has(actor));
    for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
      for(const a of endpointsByActor.get(actors[i]))for(const b of endpointsByActor.get(actors[j]))
        add(a,b,actors[i],actors[j],bridge);
    }
  }
  return output;
}
module.exports={buildGauntletEdges};
