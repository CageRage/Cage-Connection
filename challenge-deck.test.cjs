'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {CARDS,evaluateChallenge,drawChallenge}=require('./challenge-deck');

const route={a:'A',b:'B',bridge:'Bridge',aActor:'Actor One',bActor:'Actor Two',verified:true};
const years={A:2004,B:2006,Bridge:1998,NewBridge:2005};
const releaseYear=id=>years[id]??null;

test('The Old Way requires a bridge strictly earlier than both Cage movies',()=>{
  assert.equal(evaluateChallenge(CARDS.oldWay,route,{releaseYear}).status,'satisfied');
  assert.equal(evaluateChallenge(CARDS.oldWay,{...route,bridge:'NewBridge'},{releaseYear}).status,'violated');
  assert.equal(evaluateChallenge(CARDS.oldWay,{...route,bridge:null},{releaseYear}).status,'violated');
  assert.equal(evaluateChallenge(CARDS.oldWay,{...route,bridge:'Unknown'},{releaseYear}).status,'inconclusive');
});

test('The Unbearable Weight recognizes spelling case, spacing and accents and permits a fresh direct actor',()=>{
  assert.equal(evaluateChallenge(CARDS.unbearableWeight,route,{usedActors:['  ÁCTOR   ONE  ']}).status,'violated');
  assert.equal(evaluateChallenge(CARDS.unbearableWeight,{...route,bridge:null,aActor:'Fresh',bActor:'Fresh'}).status,'satisfied');
  assert.equal(evaluateChallenge(CARDS.unbearableWeight,{...route,aActor:''}).status,'inconclusive');
});

test('Next accepts either endpoint of the selected movie',()=>{
  const card={...CARDS.next,targetMovie:'B'};
  assert.equal(evaluateChallenge(card,route).status,'satisfied');
  assert.equal(evaluateChallenge(card,{...route,a:'B',b:'A'}).status,'satisfied');
  assert.equal(evaluateChallenge(card,{...route,b:'Other'}).status,'violated');
});

test('draw excludes unverified and board-illegal routes and omits every private solution detail',()=>{
  const options={verifiedEdges:[{...route,verified:false},{...route,a:'Illegal'},route],isLegal:edge=>edge.a!=='Illegal',releaseYear,random:()=>0};
  const card=drawChallenge(options);
  assert.deepEqual(card,CARDS.oldWay);
  assert.ok(!Object.hasOwn(card,'aActor')&&!Object.hasOwn(card,'bridge'));
  assert.equal(drawChallenge({...options,isLegal:()=>false}),null);
  assert.equal(drawChallenge({...options,verifiedEdges:[{...route,verified:false}]}),null);
});

test('draw skips unavailable restrictions rather than issuing impossible cards',()=>{
  const card=drawChallenge({verifiedEdges:[route],isLegal:()=>true,usedActors:['Actor One'],releaseYear:()=>null,random:()=>0});
  assert.equal(card.id,'next');
  assert.equal(card.targetMovie,'A');
  assert.deepEqual(Object.keys(card).sort(),['description','id','name','targetMovie']);
});

