'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {createPublicAccess}=require('./gauntlet-public-access');
const {createPublicChallengeDeckHandler}=require('./challenge-deck-public');

const movies=Array.from({length:10},(_,i)=>'Film '+i);
const verifiedEdges=movies.slice(1).map((b,i)=>({a:movies[i],b,aActor:'Actor '+i,bActor:'Actor '+i,verified:true}));
const publicCredits=verifiedEdges.flatMap(edge=>[edge.a,edge.b].map(productionId=>({productionId,actor:edge.aActor,source:'https://example.com/credits'})));
const data={movies,verifiedEdges,publicCredits};
const secret='local-test-signing-key-123456789012345';
function authorize(){return createPublicAccess({allowedAppId:'game-web',verifyIdToken:async value=>({uid:value}),verifyAppCheckToken:async value=>({appId:value}),limits:{create:2,resume:3,redraw:2}});}
function handler(){return createPublicChallengeDeckHandler({data,secret,authorize:authorize()});}
async function request(handle,action,input={},uid='player-a',app='game-web',method='POST'){
  const req=Readable.from([JSON.stringify(input)]);
  req.headers=uid?{authorization:'Bearer '+uid,'x-firebase-appcheck':app}:{};
  req.method=method;
  let result;
  const res={writeHead(status,headers){result={status,headers};},end(body){result.body=JSON.parse(body);}};
  await handle(req,res,new URL('https://example.com/challenge-deck/api/'+action));
  return result;
}

test('public Challenge Deck fails closed and binds saved sessions to the verified player',async()=>{
  assert.throws(()=>createPublicChallengeDeckHandler({data,authorize:authorize(),secret:'short'}),/private signing key/);
  const handle=handler();
  assert.equal((await request(handle,'create',{},null)).status,401);
  assert.equal((await request(handle,'create',{},'player-a','wrong-app')).status,403);
  const started=await request(handle,'create');
  assert.equal(started.status,200);
  assert.equal(started.headers['Cache-Control'],'no-store');
  assert.equal(started.body.state.game.movieIds.length,10);
  assert.ok(!JSON.stringify(started.body).includes(secret));
  const saved={token:started.body.token};
  assert.equal((await request(handle,'resume',saved,'player-b')).status,403);
  const resumed=await request(handler(),'resume',saved);
  assert.equal(resumed.status,200);
  assert.deepEqual(resumed.body.state,started.body.state);
  assert.equal((await request(handle,'resume',{token:'invalid'})).status,400);
  assert.equal((await request(handle,'create',{},'player-a','game-web','GET')).status,405);
  assert.equal((await request(handle,'create')).status,200);
  assert.equal((await request(handle,'create')).status,429);
});

test('public redraw retains score and limits excessive requests',async()=>{
  const handle=handler();
  const started=(await request(handle,'create')).body;
  const first=await request(handle,'redraw',{token:started.token});
  assert.equal(first.status,200);
  assert.equal(first.body.state.score,started.state.score);
  assert.equal(first.body.state.revision,started.state.revision+1);
  assert.equal((await request(handle,'redraw',{token:first.body.token})).status,200);
  assert.equal((await request(handle,'redraw',{token:first.body.token})).status,429);
});
