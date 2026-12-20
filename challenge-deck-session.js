/* Private, single-player Challenge Deck playtest. Signed state survives reloads and service restarts. */
'use strict';
const {createHmac,timingSafeEqual,randomUUID}=require('node:crypto');
const {generateGauntlet}=require('./gauntlet-generator');
const {assessGauntlet}=require('./gauntlet-board');
const {createRound,checkRoundAttempt}=require('./challenge-deck-round');
const {documentedBridgeFinding,documentedCreditFinding}=require('./gauntlet-documented-findings');
const {actorIdentityKey}=require('./gauntlet-evidence');

const norm=value=>String(value||'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const clean=value=>String(value||'').trim().slice(0,150);
const bridgeName=id=>String(id||'').replace(/^film:\d+:/,'');
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};

function createChallengeDeck({movies,edges,publicCredits=[],releaseYears={},secret,random=Math.random}){
  if(typeof secret!=='string'||secret.length<20)throw Error('Challenge Deck requires a private session signing key.');
  const proofSources=new Map(publicCredits.filter(c=>c.source&&/^https?:\/\//.test(c.source)).map(c=>[JSON.stringify([c.productionId,actorIdentityKey(c.actor)]),c.source]));
  const dateByTitle=new Map(Object.entries(releaseYears));
  for(const c of publicCredits)if(Number.isInteger(c.year||c.releaseYear))dateByTitle.set(c.productionId,c.year||c.releaseYear);
  const releaseYear=id=>dateByTitle.get(id)||Number(String(id).match(/^film:(\d{4}):/)?.[1])||null;
  const appearances=edge=>edge.bridge?[[edge.a,edge.aActor],[edge.bridge,edge.aActor],[edge.bridge,edge.bActor],[edge.b,edge.bActor]]:[[edge.a,edge.aActor],[edge.b,edge.bActor]];
  const proof=edge=>appearances(edge).map(([production,actor])=>({production:bridgeName(production),actor,source:proofSources.get(JSON.stringify([production,actorIdentityKey(actor)]))||null}));
  const knownEdges=edges.filter(edge=>edge.verified===true&&proof(edge).every(c=>c.source));
  function assess(state,extra=[]){return assessGauntlet(state.game,{nodes:state.game.movieIds.map(id=>({id})),connections:[...state.connections,...extra].map(edge=>({aId:edge.a,bId:edge.b}))});}
  function legal(state,edge){
    if(!state.game.movieIds.includes(edge.a)||!state.game.movieIds.includes(edge.b)||edge.a===edge.b)return false;
    const actors=[edge.aActor,edge.bActor].map(actorIdentityKey);
    if(actors.some(actor=>!actor||actor==='nicolas cage')||edge.bridge&&actors[0]===actors[1])return false;
    const used=new Set(state.connections.flatMap(link=>appearances(link).map(([film,actor])=>JSON.stringify([film,actorIdentityKey(actor)]))));
    if(appearances(edge).some(([film,actor])=>used.has(JSON.stringify([film,actorIdentityKey(actor)]))))return false;
    return assess(state,[edge]).valid;
  }
  function usedActors(state){return state.connections.flatMap(edge=>[edge.aActor,edge.bActor]);}
  function draw(state){return createRound({revision:state.revision,verifiedEdges:knownEdges,isLegal:edge=>legal(state,edge),usedActors:usedActors(state),releaseYear,random});}
  function sign(state){const body=Buffer.from(JSON.stringify(state)).toString('base64url');return body+'.'+createHmac('sha256',secret).update(body).digest('base64url');}
  function decode(token){
    if(typeof token!=='string'||token.length>48000||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))fail(400,'Saved playtest session is invalid.');
    const [body,digest]=token.split('.'),actual=Buffer.from(digest,'base64url'),expected=createHmac('sha256',secret).update(body).digest();
    if(actual.length!==expected.length||!timingSafeEqual(actual,expected))fail(403,'Saved playtest session could not be verified.');
    let state;try{state=JSON.parse(Buffer.from(body,'base64url').toString());}catch{fail(400,'Saved playtest session is invalid.');}
    if(state.version!==1||!Array.isArray(state.connections)||!assess(state).valid)fail(400,'Saved playtest board is invalid.');
    return state;
  }
  function result(state,outcome={status:'ready',reason:''}){
    const assessment=assess(state);return {token:sign(state),state:{game:state.game,connections:state.connections,card:state.round?.card||null,revision:state.revision,score:state.connections.reduce((sum,edge)=>sum+(edge.bridge?2:1),0),complete:assessment.complete},outcome};
  }
  function create(){const game=generateGauntlet({movies,edges:knownEdges,difficulty:'classic',random,maxAttempts:250000});const state={version:1,revision:0,game,connections:[],round:null};state.round=draw(state);return result(state);}
  function selectRoute(input){
    const a=clean(input.a),b=clean(input.b),type=input.type,bridge=clean(input.bridge),left=clean(type==='shared'?input.actor:input.leftActor),right=clean(type==='shared'?input.actor:input.rightActor);
    if(!['shared','bridge'].includes(type)||!a||!b||!left||!right||(type==='bridge'&&!bridge))return {error:'Enter two films and all required actor and bridge fields.'};
    const proposed={a,b,aActor:left,bActor:right,...(type==='bridge'?{bridge}: {})};
    if([left,right].map(actorIdentityKey).includes('nicolas cage'))return {error:'Nicolas Cage cannot be the connecting actor.'};
    if(type==='bridge'&&actorIdentityKey(left)===actorIdentityKey(right))return {error:'A bridge needs two different actors.'};
    const negative=[documentedCreditFinding(a,left,null,null,true),documentedCreditFinding(b,right,null,null,true),...(type==='bridge'?[documentedBridgeFinding({type:'bridge',bridgeTitle:bridge,leftActor:left,rightActor:right})]:[])].find(f=>f?.status==='incorrect');
    if(negative)return {error:negative.detail};
    const matches=[];
    for(const edge of knownEdges){
      const forward=edge.a===a&&edge.b===b,reverse=edge.a===b&&edge.b===a;
      if(!forward&&!reverse)continue;
      if(actorIdentityKey(forward?edge.aActor:edge.bActor)!==actorIdentityKey(left)||actorIdentityKey(forward?edge.bActor:edge.aActor)!==actorIdentityKey(right))continue;
      if(type==='shared'&&edge.bridge||type==='bridge'&&(!edge.bridge||norm(bridgeName(edge.bridge))!==norm(bridge)))continue;
      matches.push({...proposed,...(edge.bridge?{bridge:edge.bridge}:{}),verified:true});
    }
    const unique=new Map(matches.map(edge=>[edge.bridge||'',edge]));
    return unique.size===1?{edge:[...unique.values()][0]}:{edge:proposed,inconclusive:true};
  }
  function attempt(token,input){
    const state=decode(token);
    if(!state.round)return result(state,{status:'inconclusive',reason:'No playable card remains. Break a connection or start a new puzzle.'});
    const route=selectRoute(input);
    if(route.error)return result(state,{status:'violated',reason:route.error});
    const edge=route.edge;
    const outcome=checkRoundAttempt(state.round,{revision:state.revision,proposal:edge,usedActors:usedActors(state),releaseYear,validateConnection:proposal=>!legal(state,proposal)?{status:'incorrect',reason:'The connection would reuse an appearance, branch, or form a closed part of the chain.'}:route.inconclusive?{status:'inconclusive'}:{status:'confirmed'}});
    if(outcome.status!=='satisfied')return result(state,outcome);
    state.connections.push({...edge,id:randomUUID(),card:state.round.card.name,verifiedCreditProofs:proof(edge)});
    state.revision++;state.round=draw(state);return result(state,{status:'satisfied',reason:'Challenge completed. Connection saved.'});
  }
  function redraw(token){const state=decode(token);state.revision++;state.round=draw(state);return result(state,{status:'ready',reason:'New challenge drawn. Your score is preserved.'});}
  function remove(token,id){const state=decode(token);const index=state.connections.findIndex(edge=>edge.id===id);if(index<0)fail(404,'Connection was not found.');state.connections.splice(index,1);state.revision++;state.round=draw(state);return result(state,{status:'ready',reason:'Connection removed and score updated.'});}
  return {create,resume:token=>result(decode(token)),attempt,redraw,remove};
}
module.exports={createChallengeDeck};
