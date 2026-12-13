// Run only against the disposable demo-cage RTDB emulator on port 9100.
const assert=require('node:assert/strict');
const host='127.0.0.1:9100';
process.env.FIREBASE_DATABASE_EMULATOR_HOST=host;
process.env.FIREBASE_CONFIG=JSON.stringify({projectId:'demo-cage',databaseURL:'https://demo-cage-default-rtdb.firebaseio.com'});
const {cageMultiplayer}=require('../multiplayer');
const {getDatabase}=require('node:module').createRequire(require.resolve('../multiplayer'))('firebase-admin/database');
const root='secureGamesV5', code='ABC123';
const db=getDatabase(), ref=db.ref(root+'/'+code);
const data={roomRoot:root,roomCode:code,gameId:'demo',seat:0,id:crypto.randomUUID(),
  connectionId:'link',expectedVersion:0,owner:1,aId:'a',bId:'b',turnStartedAt:123};
const call=(action,uid='u0')=>cageMultiplayer.run({auth:{uid},data:{...data,action}});
async function run(){
  const state={scores:[44,31],currentPlayerIndex:0,bonusGameId:'demo',turnStartedAt:123,
    board:{nodes:[{id:'a'},{id:'b'}],connections:[{id:'link',owner:1,aId:'a',bId:'b'}]}};
  await ref.set({schemaVersion:5,maxPlayers:2,members:[{uid:'u0',occupied:true},{uid:'u1',occupied:true}],state});
  await call('expand');
  await call('pending');
  await assert.rejects(call('confirm','u1'));
  await Promise.all([call('confirm'),call('confirm')]);
  const saved=(await ref.get()).val();
  assert.deepEqual(saved.state.scores,[44,31,0,0]);
  assert.deepEqual(saved.state.board.nodes,state.board.nodes);
  assert.equal(saved.state.board.connections,undefined);
  assert.equal(saved.breakEvents[data.id].phase,'confirm');
  console.log('RTDB transaction checks passed');
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.goOffline());
