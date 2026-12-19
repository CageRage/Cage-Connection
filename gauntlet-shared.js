/* Development-only shared-board authority. No production game or Firebase writes. */
"use strict";

const {randomBytes, randomUUID}=require('node:crypto');
const {assessGauntlet}=require('./gauntlet-board');
const {generateGauntlet}=require('./gauntlet-generator');

function createSharedGauntlet({movies,edges,publicCredits=[]}) {
  const rooms=new Map();
  const clean=value=>String(value||'').trim().slice(0,150);
  const norm=value=>clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const proofSource=new Map(publicCredits.map(credit=>[JSON.stringify([credit.productionId,norm(credit.actor)]),credit.source]));
  const displayBridge=id=>String(id||'').replace(/^film:\d+:/,'');
  function proofFor(input){
    const a=clean(input.a),b=clean(input.b),type=input.type;
    if(!movies.includes(a)||!movies.includes(b)||a===b||!['shared','bridge'].includes(type))return [];
    const left=norm(type==='shared'?input.sharedActor:input.leftActor),right=norm(type==='shared'?input.sharedActor:input.rightActor);
    if(!left||!right)return [];
    for(const edge of edges){
      const forward=edge.a===a&&edge.b===b,reverse=edge.a===b&&edge.b===a;
      if(!forward&&!reverse)continue;
      if(norm(forward?edge.aActor:edge.bActor)!==left||norm(forward?edge.bActor:edge.aActor)!==right)continue;
      if(type==='shared'&&edge.bridge||type==='bridge'&&(!edge.bridge||norm(displayBridge(edge.bridge))!==norm(input.bridgeTitle)))continue;
      const actors=type==='shared'?[[a,input.sharedActor],[b,input.sharedActor]]:[[a,input.leftActor],[edge.bridge,input.leftActor],[edge.bridge,input.rightActor],[b,input.rightActor]];
      const proof=actors.map(([productionId,actor])=>({production:displayBridge(productionId),actor:clean(actor),source:proofSource.get(JSON.stringify([productionId,norm(actor)]))||null}));
      if(proof.every(credit=>credit.source))return proof;
    }
    return [];
  }
  const fail=(status,message)=>{const error=new Error(message);error.status=status;throw error;};
  const publicState=room=>({code:room.code,game:room.game,board:room.board,players:room.players.map(({name,score})=>({name,score})),turn:room.turn,revision:room.revision});
  function seatFor(room,token){
    const seat=room.players.findIndex(player=>player.token===token);
    if(seat<0)fail(403,'This test game requires your own player session.');
    return seat;
  }
  function findRoom(code){const room=rooms.get(clean(code).toUpperCase());if(!room)fail(404,'Shared test game was not found.');return room;}
  function player(name){return {name:clean(name).slice(0,24)||'Player',score:0,token:randomBytes(24).toString('hex')};}
  function create(difficulty,name){
    const game=generateGauntlet({movies,edges,difficulty,maxAttempts:500000});
    let code;
    do{code=randomBytes(4).toString('hex').slice(0,6).toUpperCase();}while(rooms.has(code));
    const host=player(name);
    const room={code,game,board:{nodes:game.movieIds.map((name,i)=>({id:randomUUID(),name,x:100+(i%5)*180,y:100+Math.floor(i/5)*180})),connections:[]},players:[host],turn:0,revision:0};
    rooms.set(code,room);
    return {state:publicState(room),token:host.token,seat:0};
  }
  function join(code,name){
    const room=findRoom(code);
    if(room.players.length>=2)fail(409,'Both seats in this shared test game are occupied.');
    const guest=player(name);room.players.push(guest);room.revision++;
    return {state:publicState(room),token:guest.token,seat:1};
  }
  function get(code,token){const room=findRoom(code);return {state:publicState(room),seat:seatFor(room,token)};}
  function checkTurn(room,token,revision){
    const seat=seatFor(room,token);
    if(room.players.length<2)fail(409,'Wait for the second player to join.');
    if(room.revision!==revision||room.turn!==seat)fail(409,'The board or turn changed. Refresh and try on your turn.');
    return seat;
  }
  function castPairs(connection,nodes){
    const a=nodes.get(connection.aId),b=nodes.get(connection.bId);
    if(connection.type==='shared')return [[a,connection.sharedActor],[b,connection.sharedActor]];
    return [[a,connection.leftActor],[connection.bridgeTitle,connection.leftActor],[connection.bridgeTitle,connection.rightActor],[b,connection.rightActor]];
  }
  function play(code,token,input){
    const room=findRoom(code),seat=checkTurn(room,token,input.revision);
    const nodes=new Map(room.board.nodes.map(node=>[node.id,node.name]));
    const aId=clean(input.aId),bId=clean(input.bId),type=input.type;
    if(!nodes.has(aId)||!nodes.has(bId)||aId===bId||!['shared','bridge'].includes(type))fail(400,'Choose two assigned movies and a connection type.');
    const connection={id:randomUUID(),aId,bId,type,owner:seat,rowMergeBonus:0,sharedActor:'',bridgeTitle:'',leftActor:'',rightActor:''};
    if(type==='shared')connection.sharedActor=clean(input.sharedActor);
    else Object.assign(connection,{bridgeTitle:clean(input.bridgeTitle),leftActor:clean(input.leftActor),rightActor:clean(input.rightActor)});
    if(type==='bridge'&&(!connection.bridgeTitle||norm(connection.leftActor)===norm(connection.rightActor)))fail(400,'A bridge requires a production and two different actors.');
    const appearances=castPairs(connection,nodes);
    if(appearances.some(([,actor])=>!actor||norm(actor)==='nicolas cage'))fail(400,'Enter valid connecting actors other than Nicolas Cage.');
    const pairKey=([production,actor])=>JSON.stringify([norm(production),norm(actor)]);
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
    return {state:publicState(room),seat};
  }
  function skip(code,token,input){const room=findRoom(code),seat=checkTurn(room,token,input.revision);room.turn=1-seat;room.revision++;return {state:publicState(room),seat};}
  function remove(code,token,input){
    const room=findRoom(code),seat=seatFor(room,token);
    if(room.revision!==input.revision)fail(409,'The board changed. Try again.');
    const link=room.board.connections.find(item=>item.id===input.connectionId);
    if(!link)fail(404,'The connection no longer exists.');
    if(link.owner!==seat)fail(403,'Only the connection owner can break it.');
    room.board.connections=room.board.connections.filter(item=>item.id!==link.id);
    if(input.wrong===true)room.players[seat].score-=3;
    room.revision++;
    return {state:publicState(room),seat};
  }
  return {create,join,get,play,skip,remove,proofFor};
}

module.exports={createSharedGauntlet};

