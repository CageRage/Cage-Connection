const assert=require('node:assert/strict');
const {createSharedGauntlet}=require('./gauntlet-shared');
const movies=Array.from({length:10},(_,i)=>'Film '+i);
const edges=movies.map((a,i)=>({a,b:movies[(i+1)%10],aActor:'Actor '+i,bActor:'Actor '+i,verified:true}));
const publicCredits=edges.flatMap(edge=>[{productionId:edge.a,actor:edge.aActor,source:'https://example.com/a'},{productionId:edge.b,actor:edge.bActor,source:'https://example.com/b'}]);
const api=createSharedGauntlet({movies,edges,publicCredits});
assert.equal(api.proofFor({a:movies[0],b:movies[1],type:'shared',sharedActor:'Actor 0'}).length,2);
assert.equal(api.proofFor({a:movies[0],b:movies[1],type:'shared',sharedActor:'Wrong actor'}).length,0);
async function main(){
const alice=await api.create('expert','Alice');
const code=alice.state.code;
const bob=await api.join(code,'Bob');
assert.equal(bob.state.game.difficulty,'expert');
assert.deepEqual(bob.state.game.movieIds,alice.state.game.movieIds);
assert.equal((await api.get(code,alice.token)).state.players.length,2);
await assert.rejects(()=>api.get(code,'invalid'),/player recovery code/);
await assert.rejects(()=>api.join(code,'Third'),/occupied/);
let state=bob.state;
const id=name=>state.board.nodes.find(n=>n.name===name).id;
const [a,b,c]=state.game.movieIds;
const wrong={revision:state.revision,aId:id(a),bId:id(c),type:'shared',sharedActor:'Unrelated'};
await assert.rejects(()=>api.play(code,alice.token,wrong),/assigned order/);
const move={revision:state.revision,aId:id(a),bId:id(b),type:'shared',sharedActor:'Actor 20'};
await assert.rejects(()=>api.play(code,bob.token,move),/turn changed/);
await assert.rejects(()=>api.play(code,alice.token,{...move,sharedActor:'Nicolas Cage'}),/other than Nicolas Cage/);
state=(await api.play(code,alice.token,move)).state;
assert.equal(state.turn,1);
assert.equal(state.players[0].score,1);
assert.equal((await api.get(code,bob.token)).state.board.connections.length,1);
await assert.rejects(()=>api.play(code,bob.token,move),/turn changed/);
await assert.rejects(()=>api.remove(code,bob.token,{revision:state.revision,connectionId:state.board.connections[0].id}),/owner/);
const next={revision:state.revision,aId:id(b),bId:id(c),type:'shared',sharedActor:'Actor 21'};
state=(await api.play(code,bob.token,next)).state;
assert.equal(state.turn,0);assert.equal(state.players[1].score,1);
assert.equal((await api.get(code,alice.token)).state.board.connections.length,2);
await assert.rejects(()=>api.play(code,alice.token,{revision:state.revision,aId:id(c),bId:id(state.game.movieIds[3]),type:'shared',sharedActor:'Actor 21'}),/already used/);
state=(await api.remove(code,alice.token,{revision:state.revision,connectionId:state.board.connections[0].id})).state;
assert.equal(state.board.connections.length,1);assert.equal(state.board.nodes.length,10);
console.log('Shared Expert test passed: assignment inheritance, access, turn order, rule guards, scores, peer synchronization, and owner-only break.');


}
main().catch(error=>{console.error(error);process.exitCode=1;});
