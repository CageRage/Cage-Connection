'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createChallengeDeck}=require('./challenge-deck-session');
const movies=Array.from({length:10},(_,i)=>'Film '+i);
const edges=movies.slice(1).map((b,i)=>({a:movies[i],b,aActor:'Actor '+i,bActor:'Actor '+i,verified:true}));
const credits=edges.flatMap(e=>[e.a,e.b].map(productionId=>({productionId,actor:e.aActor,source:'https://example.com/credits'})));
const make=()=>createChallengeDeck({movies,edges,publicCredits:credits,secret:'private-preview-test-key-1234',random:()=>0});
test('playtest initializes ten movies, accepts a matching legal challenge and resumes signed state',()=>{
 const game=make(),started=game.create();assert.equal(started.state.game.movieIds.length,10);assert.ok(started.state.card);
 assert.ok(!JSON.stringify(started.state.card).includes('Actor '));
 const card=started.state.card;const edge=card.id==='next'?edges.find(e=>[e.a,e.b].includes(card.targetMovie)):edges[0];
 const played=game.attempt(started.token,{a:edge.a,b:edge.b,type:'shared',actor:edge.aActor});
 assert.equal(played.outcome.status,'satisfied');assert.equal(played.state.score,1);assert.equal(played.state.connections.length,1);
 const resumed=make().resume(played.token);assert.deepEqual(resumed.state,played.state);
 assert.equal(resumed.state.connections[0].verifiedCreditProofs.length,2);
 const removed=game.remove(resumed.token,resumed.state.connections[0].id);assert.equal(removed.state.score,0);assert.equal(removed.state.connections.length,0);
});
test('unknown actor does not alter score or card; known prohibited actor is rejected; token changes fail',()=>{
 const game=make(),started=game.create(),card=started.state.card;const edge=card.id==='next'?edges.find(e=>[e.a,e.b].includes(card.targetMovie)):edges[0];
 const unknown=game.attempt(started.token,{a:edge.a,b:edge.b,type:'shared',actor:'Unlisted actor'});assert.equal(unknown.outcome.status,'inconclusive');assert.deepEqual(unknown.state,started.state);
 const wrong=game.attempt(started.token,{a:edge.a,b:edge.b,type:'shared',actor:'Nicolas Cage'});assert.equal(wrong.outcome.status,'violated');assert.equal(wrong.state.score,0);
 assert.throws(()=>game.resume(started.token.replace(/^[A-Za-z]/,'Z')),/could not be verified/);
});
test('correcting a documented actor misspelling preserves source evidence and actor identity',()=>{
 const aliasEdges=edges.map((edge,index)=>index===0?{...edge,aActor:'Jeremy Previn',bActor:'Jeremy Previn'}:edge);
 const aliasCredits=credits.map(credit=>credit.actor==='Actor 0'?{...credit,actor:'Jeremy Previn'}:credit);
 const game=createChallengeDeck({movies,edges:aliasEdges,publicCredits:aliasCredits,secret:'verified-preview-test-key-1234',random:()=>0});
 const started=game.create();assert.equal(started.state.card.id,'unbearableWeight');
 const played=game.attempt(started.token,{a:movies[0],b:movies[1],type:'shared',actor:'Jeremy Piven'});
 assert.equal(played.outcome.status,'satisfied');
 assert.equal(played.state.connections[0].verifiedCreditProofs.length,2);
 const {evaluateChallenge}=require('./challenge-deck');
 assert.equal(evaluateChallenge({id:'unbearableWeight'},{a:movies[2],b:movies[3],aActor:'Jeremy Previn',bActor:'Jeremy Previn'},{usedActors:['Jeremy Piven']}).status,'violated');
});
