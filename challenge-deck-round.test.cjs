'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRound,checkRoundAttempt}=require('./challenge-deck-round');

const route={a:'A',b:'B',aActor:'One',bActor:'Two',bridge:'Bridge',verified:true};
const releaseYear=id=>({A:2004,B:2006,Bridge:1999})[id];
const options={revision:2,verifiedEdges:[route],isLegal:()=>true,releaseYear,random:()=>0};
const attempt={revision:2,proposal:route,releaseYear,validateConnection:()=>({status:'confirmed'})};

test('round is serializable, resumes the same card and validates the existing referee',()=>{
  const round=JSON.parse(JSON.stringify(createRound(options)));
  assert.equal(round.card.id,'oldWay');
  assert.equal(checkRoundAttempt(round,attempt).status,'satisfied');
  assert.equal(checkRoundAttempt(round,{...attempt,validateConnection:()=>({status:'incorrect',reason:'Proven cast error'})}).reason,'Proven cast error');
  assert.equal(checkRoundAttempt(round,{...attempt,validateConnection:()=>({status:'inconclusive'})}).status,'inconclusive');
});

test('old cards cannot be used after the board changes and no impossible round is issued',()=>{
  const round=createRound(options);
  assert.equal(checkRoundAttempt(round,{...attempt,revision:3,validateConnection:()=>{throw Error('stale check should stop before validation');}}).status,'stale');
  assert.equal(createRound({...options,isLegal:()=>false}),null);
});

test('the server verifies the constraint even when cast credits are already confirmed',()=>{
  const round=createRound(options);
  assert.equal(checkRoundAttempt(round,{...attempt,proposal:{...route,bridge:null}}).status,'violated');
  assert.equal(checkRoundAttempt(round,{...attempt,releaseYear:()=>null}).status,'inconclusive');
});

