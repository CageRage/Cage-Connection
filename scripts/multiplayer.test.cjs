const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {move}=require('../multiplayer/move');
const html=require('node:fs').readFileSync('index.html','utf8');
const roomRoot='secureGamesV5', gameId='demo', id=crypto.randomUUID();
const link={id:'target',owner:1,aId:'a',bId:'b',editVersion:2};
const request={roomRoot,roomCode:'ABC123',gameId,id,action:'pending',seat:0,connectionId:link.id,
  expectedVersion:2,owner:1,aId:'a',bId:'b',turnStartedAt:42};
function fixture(n=4){
  return {maxPlayers:n,members:Array.from({length:n},(_,i)=>({uid:'u'+i,occupied:true})),
    notifications:['first','second'],state:{scores:[15,22,17,9].slice(0,n),bonusGameId:gameId,
      turnStartedAt:42,currentPlayerIndex:0,board:{nodes:[{id:'a',x:10}],connections:[{...link},{id:'other'}]}}};
}
test('all scripts parse',()=>{
  for(const [,attrs,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))
    if(!attrs.includes('application/json')&&body.trim())new vm.Script(body);
});
test('host opens seats without changing the existing board, scores, turn or messages',()=>{
  for(const n of [2,3]){
    const r=fixture(n), before=structuredClone(r);
    assert.equal(move(r,'u1',{...request,seat:1,action:'expand'},1),undefined);
    assert.deepEqual(r,before);
    move(r,'u0',{...request,action:'expand'},1);
    assert.equal(r.maxPlayers,4);
    assert.deepEqual(r.state.scores,before.state.scores.concat(Array(4-n).fill(0)));
    assert.deepEqual(r.state.board,before.state.board);
    assert.equal(r.members[3].occupied,false);
    assert.deepEqual(r.notifications,before.notifications);
  }
});
test('every seat can break another seat’s link on its turn, with no score change',()=>{
  for(let seat=0;seat<4;seat++){
    const r=fixture(),owner=(seat+1)%4;
    r.state.currentPlayerIndex=seat;
    r.state.board.connections[0].owner=owner;
    const p={...request,seat,owner,hintText:'secret',draft:'private'};
    const before=structuredClone(r);
    assert.ok(move(r,'u'+seat,p,1));
    assert.doesNotMatch(JSON.stringify(r.breakEvents),/secret|private/);
    p.action='confirm';
    for(let i=0;i<4;i++)if(i!==seat)assert.equal(move(r,'u'+i,p,2),undefined);
    assert.ok(move(r,'u'+seat,p,3));
    assert.ok(move(r,'u'+seat,p,4));
    before.state.board.connections.shift();
    before.state.updatedAt=3;
    delete r.breakEvents;
    assert.deepEqual(r,before);
  }
});
test('cancel, expiry, changed link, turn, game or challenge cannot remove an edge',()=>{
  for(const change of [r=>r.state.board.connections[0].editVersion++,r=>r.state.turnStartedAt++,
    r=>r.state.bonusGameId='other',r=>r.challenge={id:'active'},r=>move(r,'u0',{...request,action:'cancel'},2),()=>{}]){
    const r=fixture();
    move(r,'u0',request,1);
    change(r);
    assert.equal(move(r,'u0',{...request,action:'confirm'},change.length?3:99999),undefined);
    assert.equal(r.state.board.connections.length,2);
  }
});
function source(start,end){return html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));}
test('three passive spectators auto-close and actor sees reaction',()=>{
  for(let seat=0;seat<4;seat++){
    let render;
    const cards=new Set(),timers=new Set();
    const room={child:()=>({on:(_,fn)=>render=fn,off(){}})};
    const ctx={remoteRoomRef:room,remoteRoomRoot:'legacy',SECURE_ROOM_ROOT:roomRoot,remotePlayerIndex:seat,
      wholeCageGameId:gameId,nodes:[],players:[],skipServerTimeOffsetMs:0,
      setTimeout:f=>timers.add(f)&&f,clearTimeout:f=>timers.delete(f),
      document:{body:{append(){}},getElementById:()=>({}),createElement:tag=>({style:{},setAttribute(){},
        append(node){assert.equal(tag,'aside');cards.add(node)},remove(){cards.delete(this)}})}};
    vm.runInNewContext(source('let stopBreakEvents','async function ccConfirmOwnBreak')+'listenForBreaks()',ctx);
    const r=fixture();
    move(r,'u0',request,Date.now());
    render({val:()=>r.breakEvents});
    assert.equal(cards.size,seat===0?0:1);
    move(r,'u0',{...request,action:'confirm'},Date.now());
    render({val:()=>r.breakEvents});
    assert.equal(cards.size,1);
    for(const f of timers)f();
    assert.equal(cards.size,0);
  }
});
test('bonus updates preserve queue order without copying old or new hints',async()=>{
  let current={currentPlayerIndex:0,bonusLive:{hintImage:'secret',hintText:'secret'}};
  const seen=[];
  const ctx={remoteRoomRef:{child:()=>({transaction:async f=>{current=f(current);seen.push(current);return {committed:true}}})},
    remotePlayerIndex:0,currentPlayerIndex:0,remoteBonusCommitPending:false,players:[],liveBonusRoundEpoch:1,
    liveBonusWriteQueue:Promise.resolve(),firebase:{database:{ServerValue:{TIMESTAMP:1}}}};
  vm.runInNewContext(source('function publishBonusLive','function bonusLiveSelection'),ctx);
  await Promise.all([ctx.publishBonusLive({phase:'question',hintText:'secret'}),ctx.publishBonusLive({selection:'2'})]);
  assert.equal(seen.length,2);
  assert.equal(current.bonusLive.selection,'2');
  assert.doesNotMatch(JSON.stringify(seen),/secret/);
});
test('a saved draft only reopens for its original room, game, player, turn and intact endpoints',()=>{
  let context={scope:'room',room:true,uid:'u0',gameId,seat:0,turnStartedAt:12};
  const storage=new Map(),opened=[];
  const ctx={sessionStorage:{getItem:key=>storage.get(key)||null},currentPlayerIndex:0,
    connectionOverlay:{classList:{contains:()=>true}},wholeCageContext:()=>context,
    nodes:[{id:'a'},{id:'b'}],connectionExists:()=>false,handleConnectClick:(node,draft)=>opened.push(draft)};
  vm.runInNewContext(source('function draftKey','function showConnectionDialog'),ctx);
  const saved={firstId:'a',secondId:'b',draft:{type:'SHARED',sharedActor:'Private'}};
  storage.set(ctx.draftKey(context),JSON.stringify(saved));
  for(const key of ['scope','uid','gameId','seat','turnStartedAt']){
    const old=context;
    context={...old,[key]:'different'};
    ctx.restoreConnectionDraft();
    context=old;
  }
  assert.equal(opened.length,0);
  ctx.restoreConnectionDraft();
  assert.equal(opened[0].sharedActor,'Private');
  ctx.nodes.pop();
  ctx.restoreConnectionDraft();
  assert.equal(opened.length,1);
});
