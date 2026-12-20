'use strict';
const assert=require('node:assert/strict');
const {createCloudRoomStore}=require('./gauntlet-room-store');
const {createSharedGauntlet}=require('./gauntlet-shared');

// A generation-aware fake bucket exercises the same compare-and-swap contract
// used by the Cloud Storage adapter. Two services have no shared room memory.
function fakeBucket(){
  const objects=new Map();let generation=0;
  const missing=()=>Object.assign(Error('missing'),{code:404});
  const conflict=()=>Object.assign(Error('generation mismatch'),{code:412});
  return {objects,file(name,options={}){return {
    async getMetadata(){const item=objects.get(name);if(!item)throw missing();return [{generation:item.current}];},
    async download(){const item=objects.get(name),value=item?.versions.get(String(options.generation||item.current));if(!value)throw missing();return [Buffer.from(value)];},
    async save(bytes,options){const expected=String(options.preconditionOpts.ifGenerationMatch),item=objects.get(name);if((item?.current||'0')!==expected)throw conflict();const next=String(++generation),record=item||{versions:new Map()};record.current=next;record.versions.set(next,bytes);objects.set(name,record);}
  };}};
}

async function main(){
  const bucket=fakeBucket(),movies=Array.from({length:10},(_,i)=>'Film '+i);
  const edges=movies.map((a,i)=>({a,b:movies[(i+1)%10],aActor:'Actor '+i,bActor:'Actor '+i,verified:true}));
  const publicCredits=edges.flatMap(e=>[{productionId:e.a,actor:e.aActor,source:'https://example.com/a'},{productionId:e.b,actor:e.bActor,source:'https://example.com/b'}]);
  const service=()=>createSharedGauntlet({movies,edges,publicCredits,store:createCloudRoomStore(bucket)});
  const hostToken='a1'.repeat(32),guestToken='b2'.repeat(32),thirdToken='c3'.repeat(32);
  let A=service(),B=service();
  const [first,duplicate]=await Promise.all([A.create('expert','Alice',hostToken),B.create('expert','Alice',hostToken)]);
  assert.deepEqual(first.state,duplicate.state);const code=first.state.code;
  let stored=await createCloudRoomStore(bucket).load(code);
  assert(!JSON.stringify(stored.room).includes(hostToken));assert.equal(stored.room.players[0].tokenHash.length,64);
  const joined=await Promise.allSettled([A.join(code,'Bob',guestToken),B.join(code,'Third',thirdToken)]);
  assert.equal(joined.filter(x=>x.status==='fulfilled').length,1);
  const guest=joined.find(x=>x.status==='fulfilled').value,session=guest.token;
  assert.equal((await service().join(code,guest.state.players[1].name,session)).seat,1);
  await assert.rejects(service().get(code,'0'.repeat(64)),/recovery code/);
  let state=(await service().get(code,hostToken)).state;
  assert.deepEqual(state.game,first.state.game);assert.equal(state.players.length,2);
  const id=name=>state.board.nodes.find(n=>n.name===name).id;
  const [a,b,c]=state.game.movieIds,edge=edges.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a);
  const move={revision:state.revision,aId:id(a),bId:id(b),type:'shared',sharedActor:edge.aActor,requestId:'11111111-1111-4111-8111-111111111111'};
  await assert.rejects(B.play(code,session,move),/turn changed/);
  const [x,y]=await Promise.all([A.play(code,hostToken,move),B.play(code,hostToken,move)]);
  assert.deepEqual(x.state,y.state);assert.equal(x.state.board.connections.length,1);assert.equal(x.state.players[0].score,1);assert.equal(x.state.board.connections[0].verifiedCreditProofs.length,2);
  A=service();B=service();state=(await A.get(code,hostToken)).state;
  assert.equal(state.turn,1);assert.deepEqual((await B.get(code,session)).state,state);
  await assert.rejects(A.play(code,hostToken,{...move,sharedActor:'Different'}),/request identifier/);
  const nextEdge=edges.find(e=>e.a===b&&e.b===c||e.a===c&&e.b===b),revision=state.revision;
  const next={revision,aId:id(b),bId:id(c),type:'shared',sharedActor:nextEdge.aActor,requestId:'22222222-2222-4222-8222-222222222222'};
  const race=await Promise.allSettled([A.play(code,session,next),B.skip(code,session,{revision,requestId:'33333333-3333-4333-8333-333333333333'})]);
  assert.equal(race.filter(result=>result.status==='fulfilled').length,1);
  state=(await service().get(code,session)).state;assert.equal(state.revision,revision+1);assert.equal(state.turn,0);
  const firstLink=state.board.connections[0];await assert.rejects(service().remove(code,session,{revision:state.revision,connectionId:firstLink.id}),/owner/);
  const removed=await service().remove(code,hostToken,{revision:state.revision,connectionId:firstLink.id,requestId:'44444444-4444-4444-8444-444444444444'});
  state=(await service().get(code,hostToken)).state;assert.deepEqual(state,removed.state);assert.equal(state.board.nodes.length,10);
  stored=await createCloudRoomStore(bucket).load(code);assert(!JSON.stringify(stored.room).includes(hostToken));assert(!JSON.stringify(stored.room).includes(session));
  assert(bucket.objects.get('shared-rooms/v1/'+code+'.json').versions.size>=5);
  for(const [index,difficulty] of ['classic','advanced','expert'].entries()){
    const h=await service().create(difficulty,'Host',String(index+4).repeat(64));
    const g=await service().join(h.state.code,'Guest',String(index+7).repeat(64));
    const tokens=[h.token,g.token];let board=g.state;
    const order=difficulty==='classic'?movies:board.game.movieIds;
    const target=difficulty==='expert'?10:9;
    if(difficulty==='advanced'){
      const a=order[2],b=order[3],edge=edges.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a);
      const nodeId=name=>board.board.nodes.find(n=>n.name===name).id;
      await assert.rejects(service().play(board.code,tokens[board.turn],{revision:board.revision,aId:nodeId(a),bId:nodeId(b),type:'shared',sharedActor:edge.aActor}),/next in the assigned order/);
      assert.deepEqual((await service().get(board.code,tokens[board.turn])).state,board);
    }
    for(let i=0;i<target;i++){
      const a=order[i],b=order[(i+1)%10],match=edges.find(e=>e.a===a&&e.b===b||e.a===b&&e.b===a);
      const nodeId=name=>board.board.nodes.find(n=>n.name===name).id;
      board=(await service().play(board.code,tokens[board.turn],{revision:board.revision,aId:nodeId(a),bId:nodeId(b),type:'shared',sharedActor:match.aActor})).state;
      assert.deepEqual((await service().get(board.code,tokens[board.turn])).state,board);
      assert.deepEqual(board.game.movieIds,h.state.game.movieIds);
    }
    const {assessGauntlet}=require('./gauntlet-board');
    const names=new Map(board.board.nodes.map(n=>[n.id,n.name]));
    assert(assessGauntlet(board.game,{nodes:board.board.nodes.map(n=>({id:n.name})),connections:board.board.connections.map(link=>({aId:names.get(link.aId),bId:names.get(link.bId)}))}).complete);
    assert.equal(board.players.reduce((sum,p)=>sum+p.score,0),target);
    assert(board.board.connections.every(link=>link.verifiedCreditProofs.length===2));
  }
  const films=['The Rock',...movies.slice(1)];
  const proofEdges=films.map((a,i)=>({a,b:films[(i+1)%10],aActor:'Actor '+i,bActor:'Actor '+i,verified:true}));
  const refereeService=createSharedGauntlet({movies:films,edges:proofEdges,store:createCloudRoomStore(bucket)});
  const refereeHost=await refereeService.create('classic','Host','d4'.repeat(32));
  const refereeGuest=await refereeService.join(refereeHost.state.code,'Guest','e5'.repeat(32));
  const refereeState=refereeGuest.state,rock=refereeState.board.nodes.find(n=>n.name==='The Rock'),other=refereeState.board.nodes.find(n=>n.name!=='The Rock');
  const request={revision:refereeState.revision,aId:rock.id,bId:other.id,type:'shared',sharedActor:'Tom Hanks'};
  await assert.rejects(refereeService.play(refereeState.code,refereeHost.token,request),/no acting or stunt credit/);
  await assert.rejects(refereeService.play(refereeState.code,refereeHost.token,{...request,type:'bridge',bridgeTitle:'The Godfather',leftActor:'Tilda Swinton',rightActor:'James Caan'}),/first film role/);
  assert.equal((await refereeService.get(refereeState.code,refereeHost.token)).state.board.connections.length,0);
  const uncertain=await refereeService.play(refereeState.code,refereeHost.token,{...request,sharedActor:'Unresearched Actor'});
  assert.equal(uncertain.state.board.connections.length,1);
  assert.equal(uncertain.state.board.connections[0].verifiedCreditProofs,undefined);
  // A saved connection made before better evidence became available must
  // acquire that evidence when either player resumes, without changing play.
  const aliasEdges=edges.map((edge,index)=>index===0?{...edge,aActor:'Jeremy Previn',bActor:'Jeremy Previn'}:edge);
  const aliasStore=createCloudRoomStore(bucket);
  const oldService=createSharedGauntlet({movies,edges:aliasEdges,store:aliasStore});
  const aliasHost=await oldService.create('classic','Host','aa'.repeat(32));
  const aliasGuest=await oldService.join(aliasHost.state.code,'Guest','bb'.repeat(32));
  const aliasId=name=>aliasGuest.state.board.nodes.find(node=>node.name===name).id;
  const savedAlias=await oldService.play(aliasHost.state.code,aliasHost.token,{revision:aliasGuest.state.revision,aId:aliasId(movies[0]),bId:aliasId(movies[1]),type:'shared',sharedActor:'Jeremy Piven'});
  assert.equal(savedAlias.state.board.connections[0].verifiedCreditProofs,undefined);
  const aliasCredits=[{productionId:movies[0],actor:'Jeremy Previn',source:'https://example.com/older-credit'},{productionId:movies[1],actor:'Jeremy Piven',source:'https://example.com/corrected-credit'}];
  const updatedService=createSharedGauntlet({movies,edges:aliasEdges,publicCredits:aliasCredits,store:aliasStore});
  const recoveredAlias=(await updatedService.get(aliasHost.state.code,aliasGuest.token)).state;
  assert.equal(recoveredAlias.revision,savedAlias.state.revision);
  assert.deepEqual(recoveredAlias.players,savedAlias.state.players);
  assert.equal(recoveredAlias.board.connections[0].verifiedCreditProofs.length,2);
  assert.equal(updatedService.proofFor({a:movies[0],b:movies[1],type:'shared',sharedActor:'Jeremy Previn'}).length,2);
  await assert.rejects(updatedService.play(aliasHost.state.code,aliasGuest.token,{revision:recoveredAlias.revision,aId:aliasId(movies[0]),bId:aliasId(movies[2]),type:'shared',sharedActor:'Jeremy Previn'}),/already used/);
  await updatedService.skip(aliasHost.state.code,aliasGuest.token,{revision:recoveredAlias.revision});
  const persistedAlias=await aliasStore.load(aliasHost.state.code);
  assert.equal(persistedAlias.room.board.connections[0].verifiedCreditProofs.length,2);
  console.log('Durable multiplayer passed: restart, identical resume, hashed recovery codes, concurrent join, duplicate move retry, score and turn atomicity, owner-only break, and persistent cast source proof.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
