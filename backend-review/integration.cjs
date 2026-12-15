'use strict';
const assert=require('node:assert/strict');
const {test,before}=require('node:test');
const db='http://127.0.0.1:9100';
const auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-only';
const endpoint='http://127.0.0.1:5001/demo-cage/us-central1/cageRecovery';
const users=[];
async function read(path,user,value){
  const response=await fetch(db+'/'+path+'.json?ns=demo-cage-default-rtdb'+(user?'&auth='+encodeURIComponent(user.idToken):''),{
    method:value===undefined?'GET':'PUT',headers:{'Content-Type':'application/json',...(user?{}:{Authorization:'Bearer owner'})},
    body:JSON.stringify(value),redirect:'error'});
  return {status:response.status,body:await response.json()};
}
async function call(user,extra={}){
  const data={operation:'checkSeat',roomRoot:'secureGamesV5',roomCode:'ABC234',clientProtocol:2,seat:0,gameId:'test',turnStartedAt:100,...extra};
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(user?{Authorization:'Bearer '+user.idToken}:{})},body:JSON.stringify({data}),redirect:'error'});
  const body=await response.text();
  assert.equal(response.status,200,body.slice(0,180));
  return JSON.parse(body).result;
}
before(async()=>{
  for(let i=0;i<5;i++){
    const result=await fetch(auth,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"returnSecureToken":true}',redirect:'error'});
    assert.equal(result.status,200);
    const user=await result.json();
    assert.ok(user.idToken && user.localId);
    users.push(user);
  }
});
const member=i=>({uid:users[i].localId,name:'Player '+(i+1),occupied:true});
const path='secureGamesV5/ABC234';
async function seed(capacity=4){
  const room={schemaVersion:5,maxPlayers:capacity,members:[member(0),member(1),{occupied:false},{occupied:false}].slice(0,capacity),
    state:{currentPlayerIndex:0,scores:[12,9,0,0].slice(0,capacity),turnStartedAt:100,bonusGameId:'test',bonusUsedThisTurn:true,
      board:{nodes:[{id:'old-a',name:'A',x:5,y:3},{id:'old-b',name:'B',x:8,y:3}],connections:[{id:'old-link',aId:'old-a',bId:'old-b',owner:1}]}},
    bonusReservation:{gameId:'test',seat:0,uid:users[0].localId,answered:false,questionId:'Q1',turnStartedAt:100,hintUsed:true},
    history:{old:{event:'prior-move'}},
    qcCreditConfirmations:{[users[1].localId]:{['a'.repeat(64)]:{key:'previous',source:'https://example.org/prior'}}},
    draftSentinel:{text:'local draft stand-in'},
    challengeResultQueue:{first:{phase:'queued'}}};
  assert.equal((await read(path,null,room)).status,200);
  return room;
}
test('callable accepts anonymous Auth, rejects absent identity and wrong protocol',async()=>{
  const op={operation:'compatibility'};
  assert.equal((await call(null,op)).reason,'unauthenticated');
  assert.equal((await call(users[0],{...op,clientProtocol:1})).reason,'client-update-required');
  assert.equal((await call(users[0],op)).status,'saved');
});
test('active game seat claims preserve state and enforce capacity, vacancy and uniqueness',async()=>{
  const join=(i,j)=>read(path+'/members/'+i,users[j],member(j));
  await seed(2);
  assert.equal((await join(2,2)).status,401);
  const before=await seed();
  assert.equal((await join(2,0)).status,401);
  const results=await Promise.all([join(2,2),join(2,4)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
  const winner=results[0].status===200?2:4;
  assert.equal((await join(3,3)).status,200);
  const outsider=winner===2?4:2;
  assert.equal((await join(4,outsider)).status,401);
  assert.equal((await read(path,users[outsider])).status,401);
  assert.equal((await call(users[outsider],{seat:2})).status,'blocked');
  for(const [seat,i] of [0,1,winner,3].entries()){
    const saved=(await read(path,users[i])).body;
    assert.deepEqual(saved.state,before.state);
    assert.deepEqual(saved.challengeResultQueue,before.challengeResultQueue);
    assert.equal((await call(users[i],{seat})).status,'owned');
  }
  assert.equal((await read(path+'/state/scores/0',users[0],100)).status,401);
});
test('off-turn evidence is shared and only its author can change it',async()=>{
  await seed();
  const key='manual-key';
  const hash=require('node:crypto').createHash('sha256').update(key).digest('hex');
  const credit=path+'/qcCreditConfirmations/'+users[1].localId+'/'+hash;
  const entry={key,source:'https://example.org/cast'};
  assert.equal((await read(credit,users[1],entry)).status,200);
  assert.equal((await read(credit,users[0],entry)).status,401);
  assert.equal((await read(credit,users[1],{key,source:'bad'})).status,401);
  assert.deepEqual((await read(credit,users[0])).body,entry);
});
test('recover the same reservation twice without side effects or off-turn disclosure in callable',async()=>{
  const before=await seed();
  const op={operation:'recoverBonus'};
  for(let i=0;i<2;i++)assert.deepEqual(await call(users[0],op),{status:'reserved',questionId:'Q1',hintUsed:true});
  assert.deepEqual(await call(users[1],{...op,seat:1}),{status:'none'});
  assert.equal((await call(users[1],op)).status,'blocked');
  assert.deepEqual((await read(path)).body,before);
});
test('concurrent appends and replay preserve links, scores, history and evidence',async()=>{
  const before=await seed();
  const op=(id,name)=>({operation:'appendMovie',requestId:'request-'+id,movie:{id:'movie-id-'+id,name,x:7,y:4}});
  const first=op(1,'C'), second=op(2,'City of Angles');
  assert.equal((await call(users[1],{...first,seat:1})).reason,'not-your-turn');
  assert.equal((await call(users[0],{...first,turnStartedAt:99})).reason,'turn-changed');
  const replies=await Promise.all([call(users[0],first),call(users[0],second)]);
  assert.ok(replies.every(r=>r.status==='saved'),JSON.stringify(replies));
  assert.equal((await call(users[0],first)).replay,true);
  assert.equal((await call(users[0],op(1,'A'))).reason,'request-reused');
  assert.equal((await call(users[0],op(3,'City of Angels'))).reason,'duplicate');
  const saved=(await read(path)).body;
  assert.deepEqual(saved.state.board.nodes.map(x=>x.name).sort(),['A','B','C','City of Angels']);
  assert.equal(Object.keys(saved.movieAddReceipts).length,2);
  delete saved.movieAddReceipts;
  delete saved.state.updatedAt;
  saved.state.board.nodes=saved.state.board.nodes.slice(0,2);
  assert.deepEqual(saved,before);
});
test('legacy V4 room still recognizes the existing owner without migration',async()=>{
  const room=await seed(2);room.schemaVersion=4;
  const legacy='secureGames/ABC234';
  assert.equal((await read(legacy,null,room)).status,200);
  assert.equal((await call(users[1],{roomRoot:'secureGames',seat:1})).status,'owned');
  assert.deepEqual((await read(legacy)).body,room);
});

test('all four can observe one resolution, only responder can answer, hints stay separate',async()=>{
  const room=await seed();
  room.members=users.slice(0,4).map((_,i)=>member(i));
  assert.equal((await read(path,null,room)).status,200);
  const hint='demoPrivateHints/ABC234/2';
  const secret={recipient:users[2].localId,text:'private clue'};
  assert.equal((await read(hint,null,secret)).status,200);
  const event='demoPrompts/ABC234/request1';
  const prompt={audience:room.members.map(m=>m.uid),responder:users[2].localId,
    responderSeat:'2',status:'open',kind:'strategicBreak',expiresAt:Date.now()+120000};
  assert.equal((await read(event,null,prompt)).status,200);
  const answer=(i,v)=>read(event+'/response',users[i],v);
  for(const [i,user] of users.entries()){
    const visible=await read(event,user);
    if(i<4) assert.deepEqual(visible.body,prompt);
    else assert.equal(visible.status,401);
    const clue=await read(hint,user);
    if(i===2)assert.deepEqual(clue.body,secret);
    else {
      assert.equal(clue.status,401);
      assert.equal((await answer(i,'confirm')).status,401);
    }
    assert.equal((await read(event,user,prompt)).status,401);
    assert.equal((await read(hint,user,secret)).status,401);
  }
  assert.equal((await answer(2,'other')).status,401);
  const race=await Promise.all([answer(2,'confirm'),answer(2,'cancel')]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,401]);
  const response=race.find(x=>x.status===200).body;
  assert.equal((await answer(2,null)).status,401);
  for(const user of users.slice(0,4))
    assert.deepEqual((await read(event,user)).body,{...prompt,response});
  assert.deepEqual((await read(path)).body,room);
  assert.deepEqual((await read(hint,users[2])).body,secret);
  for(const change of [{expiresAt:1},{status:'closed'}]){
    await read(event,null,{...prompt,...change});
    assert.equal((await answer(2,'confirm')).status,401);
  }
  await read(event,null,prompt);
  await read(path+'/members/2',null,member(4));
  for(const i of [2,4]){
    assert.equal((await read(hint,users[i])).status,401);
    assert.equal((await read(event,users[i])).status,401);
    assert.equal((await answer(i,'confirm')).status,401);
  }
});
