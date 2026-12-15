const test = require('node:test');
const assert = require('node:assert/strict');
const {pendingBonus, appendMovie, readSettings} = require('./recovery.cjs');
function fixture(seat) {
  return {schemaVersion:5,maxPlayers:4,
    members:[0,1,2,3].map(i=>({uid:'u'+i,occupied:true})),
    state:{scores:[4,2,7,8],currentPlayerIndex:seat,turnStartedAt:32,bonusUsedThisTurn:true},
    bonusReservation:{uid:'u'+seat,seat,gameId:'g',turnStartedAt:32,questionId:'q',hintUsed:true,answered:false}};
}
test('lost acknowledgement restores one question only to its owner in any seat',()=>{
  for(let i=0;i<4;i++){
    const room=fixture(i), before=structuredClone(room);
    for(let j=0;j<4;j++){
      const result=pendingBonus(room,'u'+j,j,'g','g');
      if(i===j)assert.deepEqual(result,{status:'reserved',questionId:'q',hintUsed:true});
      else assert.deepEqual(result,{status:'none'});
    }
    assert.deepEqual(room,before);
  }
});
test('seat impersonation, changed game, later turn and settled question never disclose a question',()=>{
  const room=fixture(2);
  assert.equal(pendingBonus(room,'u1',2,'g','g').status,'blocked');
  assert.equal(pendingBonus(room,'u2',2,'g','old').status,'blocked');
  for(const change of [{answered:true},{turnStartedAt:31},{gameId:'previous'},{seat:0}]){
    const r=fixture(2); Object.assign(r.bonusReservation,change);
    assert.deepEqual(pendingBonus(r,'u2',2,'g','g'),{status:'none'});
  }
});
test('append against latest board retains concurrent cards, links and metadata',()=>{
  const key=s=>s.trim().toLowerCase();
  const a={id:'a',name:'A',x:1,y:2}, b={...a,id:'b',name:'B'};
  const old={nodes:[a],connections:[{id:1}],extra:4};
  const {board}=appendMovie(old,b,key);
  assert.deepEqual(board,{...old,nodes:[a,b]});
  assert.equal(old.nodes.length,1);
  assert.equal(appendMovie(board,b,key).status,'present');
  assert.equal(appendMovie(board,{...b,name:'C'},key).status,'id-conflict');
  assert.equal(appendMovie(board,{...b,id:'c',name:' b '},key).status,'duplicate');
  assert.equal(appendMovie({nodes:{a}},b,key).status,'invalid');
});
test('legacy settings are derived without migration and unknown configurations fail closed',()=>{
  for(const schemaVersion of [4,5]){
    const r={schemaVersion};
    assert.deepEqual(readSettings(r,[]),{mode:'page',difficulty:null,legacy:true});
    assert.deepEqual(r,{schemaVersion});
  }
  assert.throws(()=>readSettings({schemaVersion:6},[]));
  const rule={mode:'gauntlet',difficulty:'fixture-only',version:1};
  const r={schemaVersion:6,settings:{...rule,catalogVersion:'test',movieIds:Array.from({length:10},(_,i)=>String(i))}};
  assert.throws(()=>readSettings(r,[]));
  readSettings(r,[rule]).movieIds.pop();
  assert.equal(r.settings.movieIds.length,10);
  r.settings.movieIds[1]='0';
  assert.throws(()=>readSettings(r,[rule]));
});
