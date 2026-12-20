/* Development-only shared-board authority. No production game or Firebase writes. */
"use strict";

const {randomBytes, randomUUID,createHash,timingSafeEqual}=require('node:crypto');
const {createMemoryRoomStore}=require('./gauntlet-room-store');
const {documentedBridgeFinding,documentedCreditFinding}=require('./gauntlet-documented-findings');
const {assessGauntlet,nextRequiredPair}=require('./gauntlet-board');
const {generateGauntlet}=require('./gauntlet-generator');
const {actorIdentityKey}=require('./gauntlet-evidence');

function createSharedGauntlet({movies,edges,publicCredits=[],store=createMemoryRoomStore()}) {
  const clean=value=>String(value||'').trim().slice(0,150);
  const norm=value=>clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const proofSource=new Map(publicCredits.map(credit=>[JSON.stringify([credit.productionId,actorIdentityKey(credit.actor)]),credit.source]));
  const displayBridge=id=>String(id||'').replace(/^film:\d+:/,'');
  function proofFor(input){
    const a=clean(input.a),b=clean(input.b),type=input.type;
    if(!movies.includes(a)||!movies.includes(b)||a===b||!['shared','bridge'].includes(type))return [];
    const left=actorIdentityKey(type==='shared'?input.sharedActor:input.leftActor),right=actorIdentityKey(type==='shared'?input.sharedActor:input.rightActor);
    if(!left||!right)return [];
    for(const edge of edges){
      const forward=edge.a===a&&edge.b===b,reverse=edge.a===b&&edge.b===a;
      if(!forward&&!reverse)continue;
      if(actorIdentityKey(forward?edge.aActor:edge.bActor)!==left||actorIdentityKey(forward?edge.bActor:edge.aActor)!==right)continue;
      if(type==='shared'&&edge.bridge||type==='bridge'&&(!edge.bridge||norm(displayBridge(edge.bridge))!==norm(input.bridgeTitle)))continue;
      const actors=type==='shared'?[[a,input.sharedActor],[b,input.sharedActor]]:[[a,input.leftActor],[edge.bridge,input.leftActor],[edge.bridge,input.rightActor],[b,input.rightActor]];
      const proof=actors.map(([productionId,actor])=>({production:displayBridge(productionId),actor:clean(actor),source:proofSource.get(JSON.stringify([productionId,actorIdentityKey(actor)]))||null}));
      if(proof.every(credit=>credit.source))return proof;
    }
    return [];
  }
  const fail=(status,message)=>{const error=new Error(message);error.status=status;throw error;};
  function enrichSavedProofs(board){
    const names=new Map(board.nodes.map(node=>[node.id,node.name]));
    for(const connection of board.connections){
      if(connection.verifiedCreditProofs?.length)continue;
      const proof=proofFor({...connection,a:names.get(connection.aId),b:names.get(connection.bId)});
      if(proof.length)connection.verifiedCreditProofs=proof;
    }
    return board;
  }
  const publicState=room=>({code:room.code,game:structuredClone(room.game),board:enrichSavedProofs(structuredClone(room.board)),players:room.players.map(({name,score})=>({name,score})),turn:room.turn,revision:room.revision});
  const digest=value=>createHash('sha256').update(value).digest('hex');
  const validToken=token=>typeof token==='string'&&/^[a-f0-9]{48,64}$/.test(token);
  function tokenFor(provided){
    if(provided==null)return randomBytes(32).toString('hex');
    if(!validToken(provided))fail(400,'Invalid player recovery code.');
    return provided;
  }
  function seatFor(room,token){
    if(!validToken(token))fail(403,'This game requires your own player recovery code.');
    const hash=Buffer.from(digest(token),'hex');
    const seat=room.players.findIndex(player=>{
      const stored=Buffer.from(player.tokenHash||'','hex');
      return stored.length===hash.length&&timingSafeEqual(stored,hash);
    });
    if(seat<0)fail(403,'This game requires your own player recovery code.');
    return seat;
  }
  async function findRoom(code){
    code=clean(code).toUpperCase();
    if(!/^[A-F0-9]{6}$/.test(code))fail(404,'Shared game was not found.');
    const saved=await store.load(code);
    if(!saved)fail(404,'Shared game was not found.');
    return saved;
  }
  function player(name,token){return {name:clean(name).slice(0,24)||'Player',score:0,tokenHash:digest(token)};}
  async function create(difficulty,name,providedToken){
    for(let attempt=0;attempt<8;attempt++){
      const token=tokenFor(providedToken),code=digest(token).slice(0,6).toUpperCase(),host=player(name,token);
      const previous=await store.load(code);
      if(previous){
        if(previous.room.players[0]?.tokenHash===host.tokenHash){if(previous.room.game.difficulty!==difficulty)fail(409,'This recovery code already belongs to a different game.');return {state:publicState(previous.room),token,seat:0};}
        if(providedToken!=null)fail(409,'Room code collision. Start again with a new recovery code.');
        continue;
      }
      const game=generateGauntlet({movies,edges,difficulty,maxAttempts:500000});
      const now=Date.now();
      const room={schemaVersion:1,code,game,board:{nodes:game.movieIds.map((name,i)=>({id:randomUUID(),name,x:100+(i%5)*180,y:100+Math.floor(i/5)*180})),connections:[]},players:[host],turn:0,revision:0,createdAt:now,updatedAt:now,lastActions:{}};
      if(await store.create(room))return {state:publicState(room),token,seat:0};
      const prior=await store.load(code);
      if(prior&&prior.room.players[0]?.tokenHash===host.tokenHash){
        if(prior.room.game.difficulty!==difficulty)fail(409,'This recovery code already belongs to a different game.');
        return {state:publicState(prior.room),token,seat:0};
      }
      if(providedToken!=null)fail(409,'Room code collision. Start again with a new recovery code.');
    }
    fail(503,'Could not allocate a room code. Try again.');
  }
  async function join(code,name,providedToken){
    const saved=await findRoom(code),room=saved.room,token=tokenFor(providedToken),guest=player(name,token);
    const existing=room.players.findIndex(player=>player.tokenHash===guest.tokenHash);
    if(existing>=0)return {state:publicState(room),token,seat:existing};
    if(room.players.length>=2)fail(409,'Both seats in this shared game are occupied.');
    room.players.push(guest);room.revision++;room.updatedAt=Date.now();
    if(!await store.save(room,saved.generation)){
      const fresh=await findRoom(code),seat=fresh.room.players.findIndex(player=>player.tokenHash===guest.tokenHash);
      if(seat>=0)return {state:publicState(fresh.room),token,seat};
      fail(409,'The room changed while you were joining. Please try again.');
    }
    return {state:publicState(room),token,seat:1};
  }
  async function get(code,token){const {room}=await findRoom(code);return {state:publicState(room),seat:seatFor(room,token)};}
  async function mutate(code,token,input,kind,apply){
    const saved=await findRoom(code),room=saved.room,seat=seatFor(room,token);
    const requestId=typeof input.requestId==='string'&&/^[a-f0-9-]{16,64}$/i.test(input.requestId)?input.requestId:null;
    const requestHash=digest(JSON.stringify([kind,input.revision,input.aId,input.bId,input.type,input.sharedActor,input.bridgeTitle,input.leftActor,input.rightActor,input.connectionId,input.wrong]));
    const last=room.lastActions?.[seat];
    if(requestId&&last?.id===requestId){
      if(last.hash!==requestHash)fail(409,'A request identifier cannot be reused for a different action.');
      return {state:publicState(room),seat};
    }
    apply(room,seat);
    enrichSavedProofs(room.board);
    room.updatedAt=Date.now();
    if(requestId){room.lastActions??={};room.lastActions[seat]={id:requestId,hash:requestHash};}
    if(!await store.save(room,saved.generation)){
      const fresh=await findRoom(code),last=fresh.room.lastActions?.[seat];
      if(requestId&&last?.id===requestId&&last.hash===requestHash)return {state:publicState(fresh.room),seat};
      fail(409,'The board or turn changed. Refresh and try again.');
    }
    return {state:publicState(room),seat};
  }
  function checkTurn(room,seat,revision){
    if(room.players.length<2)fail(409,'Wait for the second player to join.');
    if(room.revision!==revision||room.turn!==seat)fail(409,'The board or turn changed. Refresh and try on your turn.');
    return seat;
  }
  function castPairs(connection,nodes){
    const a=nodes.get(connection.aId),b=nodes.get(connection.bId);
    if(connection.type==='shared')return [[a,connection.sharedActor],[b,connection.sharedActor]];
    return [[a,connection.leftActor],[connection.bridgeTitle,connection.leftActor],[connection.bridgeTitle,connection.rightActor],[b,connection.rightActor]];
  }
  function play(code,token,input){return mutate(code,token,input,'play',(room,seat)=>{
    checkTurn(room,seat,input.revision);
    const nodes=new Map(room.board.nodes.map(node=>[node.id,node.name]));
    const aId=clean(input.aId),bId=clean(input.bId),type=input.type;
    if(!nodes.has(aId)||!nodes.has(bId)||aId===bId||!['shared','bridge'].includes(type))fail(400,'Choose two assigned movies and a connection type.');
    const existingBoard={nodes:room.board.nodes.map(node=>({id:node.name})),connections:room.board.connections.map(link=>({aId:nodes.get(link.aId),bId:nodes.get(link.bId)}))};
    const next=nextRequiredPair(room.game,existingBoard);
    if(next&&(!next.includes(nodes.get(aId))||!next.includes(nodes.get(bId))))fail(400,'Connect '+next.join(' and ')+' next in the assigned order.');
    const connection={id:randomUUID(),aId,bId,type,owner:seat,rowMergeBonus:0,sharedActor:'',bridgeTitle:'',leftActor:'',rightActor:''};
    if(type==='shared')connection.sharedActor=clean(input.sharedActor);
    else Object.assign(connection,{bridgeTitle:clean(input.bridgeTitle),leftActor:clean(input.leftActor),rightActor:clean(input.rightActor)});
    if(type==='bridge'&&(!connection.bridgeTitle||actorIdentityKey(connection.leftActor)===actorIdentityKey(connection.rightActor)))fail(400,'A bridge requires a production and two different actors.');
    const documented=documentedBridgeFinding(connection);
    if(documented?.status==='incorrect')fail(400,documented.detail);
    const appearances=castPairs(connection,nodes);
    for(const [slot,[production,actor]] of appearances.entries()){
      const endpoint=type==='shared'||slot===0||slot===3;
      const finding=documentedCreditFinding(production,actor,null,null,endpoint);
      if(finding?.status==='incorrect')fail(400,finding.detail);
    }
    if(appearances.some(([,actor])=>!actorIdentityKey(actor)||actorIdentityKey(actor)==='nicolas cage'))fail(400,'Enter valid connecting actors other than Nicolas Cage.');
    const pairKey=([production,actor])=>JSON.stringify([norm(production),actorIdentityKey(actor)]);
    const existing=new Set(room.board.connections.flatMap(link=>castPairs(link,nodes).map(pairKey)));
    const proposedKeys=appearances.map(pairKey);
    if(new Set(proposedKeys).size!==proposedKeys.length||proposedKeys.some(key=>existing.has(key)))fail(400,'An actor and production appearance is already used.');
    const proposed=[...room.board.connections,connection];
    const assessment=assessGauntlet(room.game,{nodes:room.board.nodes.map(node=>({id:node.name})),connections:proposed.map(link=>({aId:nodes.get(link.aId),bId:nodes.get(link.bId)}))});
    if(!assessment.valid)fail(400,assessment.problems[0]);
    const proof=proofFor({...connection,a:nodes.get(aId),b:nodes.get(bId)});
    if(proof.length)connection.verifiedCreditProofs=proof;
    // Preserve normal direct and bridge points for the shared prototype. The
    // scoring policy and additional bonuses remain game-design decisions.
    room.board.connections=proposed;room.players[seat].score+=type==='shared'?1:2;
    room.turn=1-seat;room.revision++;
  });}
  function skip(code,token,input){return mutate(code,token,input,'skip',(room,seat)=>{checkTurn(room,seat,input.revision);room.turn=1-seat;room.revision++;});}
  function remove(code,token,input){return mutate(code,token,input,'remove',(room,seat)=>{
    if(room.revision!==input.revision)fail(409,'The board changed. Try again.');
    const link=room.board.connections.find(item=>item.id===input.connectionId);
    if(!link)fail(404,'The connection no longer exists.');
    if(link.owner!==seat)fail(403,'Only the connection owner can break it.');
    room.board.connections=room.board.connections.filter(item=>item.id!==link.id);
    if(input.wrong===true)room.players[seat].score-=3;
    room.revision++;
  });}
  return {create,join,get,play,skip,remove,proofFor};
}

module.exports={createSharedGauntlet};


