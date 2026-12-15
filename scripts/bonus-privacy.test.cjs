const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const page = require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
test('spectator updates strip both old and new hints without losing queued changes',async()=>{
  let state={currentPlayerIndex:0,bonusLive:{seat:0,phase:'question',question:'Q',hintText:'old',hintImage:'old.png'}};
  const snapshots=[];
  const env={remoteRoomRef:{child:()=>({transaction:async update=>{
    state=update(state);snapshots.push(state);return {committed:true};
  }})},players:[{name:'Player'}],remotePlayerIndex:0,currentPlayerIndex:0,
  remoteBonusCommitPending:false,liveBonusRoundEpoch:1,liveBonusWriteQueue:Promise.resolve(),
  firebase:{database:{ServerValue:{TIMESTAMP:1}}}};
  vm.runInNewContext(page.slice(page.indexOf('function publicBonusFields'),page.indexOf('function bonusLiveSelection')),env);
  const hint={hintUsed:true,hintText:'secret',hintImage:'private.png'};
  await Promise.all([env.publishBonusLive(hint),env.publishBonusLive({selection:'2'})]);
  assert.equal(snapshots.length,2);
  for(const {bonusLive:b} of snapshots){
    assert.equal(b.question,'Q');assert.equal(b.hintUsed,true);
    assert.ok(!('hintText' in b)&&!('hintImage' in b));
  }
  assert.equal(state.bonusLive.selection,'2');assert.equal(hint.hintText,'secret');
  assert.doesNotMatch(page,/live\.hint(Text|Image)/);
});
