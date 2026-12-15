'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createStability}=require('./stability.cjs');
const {createCageRecovery,manualCreditKey,createEvidenceCache}=require('./client.js');

function setup() {
  let room={
    schemaVersion:5,maxPlayers:4,
    members:['one','two','three','four'].map(uid=>({uid,occupied:true})),
    state:{bonusGameId:'game',board:{nodes:[{id:'old',name:'Old'}],connections:[]},
      currentPlayerIndex:2,turnStartedAt:100,scores:[50,20,16,12],bonusUsedThisTurn:true},
    bonusReservation:{uid:'three',seat:2,gameId:'game',questionId:'q',turnStartedAt:100,
      hintUsed:true,answered:false,secret:'never return this'},
    qcCreditConfirmations:{one:{credit:{source:'example'}}},challengeResultQueue:{pending:true}
  };
  const data={clientProtocol:2,roomRoot:'secureGamesV5',roomCode:'ABC234',seat:2,
    gameId:'game',turnStartedAt:100,operation:'appendMovie',requestId:'request-a',
    movie:{id:'movie-aa',name:'A',x:3,y:7,owner:2}};
  const snapshot=()=>({val:()=>structuredClone(room)});
  const events=[];
  const ref={
    get:snapshot,once:snapshot,on(){},off(){},
    async transaction(update){
      const first=update(structuredClone(room));
      if (!first) return {committed:false};
      if (ref.race) ref.race(room);
      const result=update(structuredClone(room));
      if (!result) return {committed:false};
      room=result;
      return {committed:true};
    }
  };
  const deps={database:{ref(path){assert.equal(path,'secureGamesV5/ABC234');return ref;}},
    resolveTitle:name=>['A','B'].includes(name)?name:null,canonicalKey:name=>name.toLowerCase(),
    log:event=>events.push(event)};
  const handler=createStability(deps);
  const call=(patch={},uid='three')=>handler({auth:{uid},data:{...data,...patch}});
  return {call,deps,events,ref,data,room:()=>room};
}

test('membership, protocol and paths checked before mutation',async()=>{
  const {call,room,events}=setup();
  const before=structuredClone(room());
  for (const patch of [{roomCode:'abc/23'},{seat:0},{seat:4},{clientProtocol:1},{gameId:'old'},
    {turnStartedAt:99},{operation:'reset'},{movie:{id:'invalid',name:'B'}}])
    assert.equal((await call(patch)).status,'blocked');
  assert.equal((await call({},null)).reason,'unauthenticated');
  assert.equal((await call({seat:1},'two')).reason,'not-your-turn');
  assert.deepEqual(room(),before);
  assert.doesNotMatch(JSON.stringify(events),/ABC234|three|never return|request-a/);
});
test('only the original seat can recover its reservation, without scoring twice',async()=>{
  const {call,room}=setup(), before=structuredClone(room());
  for(let i=0;i<2;i++)
    assert.deepEqual(await call({operation:'recoverBonus'}),{status:'reserved',questionId:'q',hintUsed:true});
  assert.equal((await call({operation:'recoverBonus',seat:1},'two')).status,'none');
  assert.deepEqual(room(),before);
  room().bonusReservation.answered=true;
  assert.equal((await call({operation:'recoverBonus'})).status,'none');
});
test('claim readback accepts an owned fourth seat only',async()=>{
  const {call,room}=setup();
  const check=()=>call({operation:'checkSeat',seat:3},'four');
  assert.equal((await check()).status,'owned');
  room().maxPlayers=3;
  assert.equal((await check()).status,'blocked');
});
test('race preserves unrelated cards, scores, evidence and queue',async()=>{
  const {call,room,ref}=setup(), before=structuredClone(room());
  ref.race=r=>r.state.board.nodes.push({id:'concurrent',name:'Other'});
  assert.equal((await call()).status,'saved');
  const saved=room();
  assert.deepEqual(saved.state.board.nodes.map(x=>x.id),['old','concurrent','movie-aa']);
  assert.equal(saved.state.board.nodes[2].owner,undefined);
  assert.deepEqual(saved.state.scores,before.state.scores);
  for(const key of ['qcCreditConfirmations','challengeResultQueue','bonusReservation','members'])
    assert.deepEqual(saved[key],before[key]);
});
test('ambiguous completion, later deletion and conflicting retry',async()=>{
  const {call,room,data}=setup();
  assert.equal((await call()).replay,false);
  room().state.board.nodes.pop();
  room().state.currentPlayerIndex=3;
  assert.equal((await call()).replay,true);
  assert.equal(room().state.board.nodes.length,1);
  assert.equal((await call({movie:{...data.movie,name:'B'}})).reason,'request-reused');
});
test('transaction retry detects a turn change',async()=>{
  const {call,ref,room}=setup();
  ref.race=r=>r.state.turnStartedAt++;
  assert.equal((await call()).reason,'turn-changed');
  assert.equal(room().movieAddReceipts,undefined);
});
test('no catalog disables movie writes',async()=>{
  const {deps,data}=setup();
  const handler=createStability({...deps,resolveTitle:null});
  assert.equal((await handler({auth:{uid:'three'},data})).reason,'feature-unavailable');
});
test('lost acknowledgement retries the same operation against the server',async()=>{
  const {data,call,room}=setup();
  let calls=0;
  const client=createCageRecovery({context:()=>data,wait:async()=>{},invoke:async p=>{
    const answer=await call(p);
    if(++calls===1)throw Object.assign(Error(),{code:'functions/unavailable'});
    return answer;
  }});
  assert.equal((await client.add(data.movie,data.requestId)).replay,true);
  assert.equal(room().state.board.nodes.length,2);
  assert.deepEqual(client.pending(),[]);
});
test('failed card does not discard later cards or replay into another game',async()=>{
  const {data,call}=setup();
  const client=createCageRecovery({context:()=>data,invoke:p=>p.requestId==='request-a'?Promise.reject(Error('denied')):call(p)});
  const a=client.add(data.movie,data.requestId);
  const b=client.add({...data.movie,id:'movie-bb',name:'B'},'request-b');
  await assert.rejects(a);
  assert.equal((await b).status,'saved');
  assert.equal(client.pending().length,1);
  data.gameId='next';
  assert.equal((await client.retry(data.movie.id)).status,'stale');
  assert.equal(client.pending().length,0);
});
test('shared evidence survives read failure but never transfers to another edit or room',async()=>{
  const key=version=>manualCreditKey({id:'link',aId:1,bId:2,type:'shared',editVersion:version},'A','B',0,'A','Actor');
  let active=true,fail=false;
  const cache=createEvidenceCache(async()=>{
    if(fail)throw Error('offline');
    return new Map([[key(1),{source:'evidence'}]]);
  },()=>active);
  await cache.refresh();
  assert.equal(cache.lookup(key(2)).status,'unresolved');
  fail=true;
  await assert.rejects(cache.refresh());
  assert.deepEqual(cache.lookup(key(1)),{status:'confirmed',source:'evidence',stale:true});
  assert.equal(cache.lookup(key(2)).status,'unavailable');
  active=false;
  assert.equal(cache.lookup(key(1)).status,'inactive');
});

test('catalog uses canonical titles and rejects non-catalog names',async()=>{
  const {catalog}=require('./catalog.cjs');
  assert.throws(()=>catalog([]));
  const approved=catalog(['City of Angels','A','B']);
  assert.equal(approved.resolveTitle('City of Angles'),'City of Angels');
  assert.equal(approved.resolveTitle('Unknown'),undefined);
  assert.equal(approved.resolveTitle('constructor'),undefined);
  const {data,deps,room}=setup();
  const handler=createStability({...deps,...approved});
  data.movie.name='City of Angles';
  const call=()=>handler({auth:{uid:'three'},data});
  assert.equal((await call()).status,'saved');
  assert.equal(room().state.board.nodes.at(-1).name,'City of Angels');
  data.movie={...data.movie,id:'movie-bb',name:'City of Angels'};
  data.requestId='request-b';
  assert.equal((await call()).reason,'duplicate');
});
