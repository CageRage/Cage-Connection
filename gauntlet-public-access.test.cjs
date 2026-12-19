'use strict';
const assert=require('node:assert/strict');
const {createPublicAccess}=require('./gauntlet-public-access');
async function main(){
  let hour=0;
  const authorize=createPublicAccess({allowedAppId:'gauntlet-web',now:()=>hour*3600000,limits:{create:2},verifyIdToken:async token=>{if(token==='bad')throw Error('bad');return {uid:token};},verifyAppCheckToken:async token=>{if(token==='bad')throw Error('bad');return {appId:token};}});
  const path=new URL('https://preview.invalid/gauntlet/shared/create');
  const request=(uid,app)=>({headers:{authorization:'Bearer '+uid,'x-firebase-appcheck':app}});
  await assert.rejects(authorize({headers:{}},path),error=>error.status===401);
  await assert.rejects(authorize(request('bad','gauntlet-web'),path),error=>error.status===401);
  await assert.rejects(authorize(request('alice','bad'),path),error=>error.status===401);
  await assert.rejects(authorize(request('alice','other-web'),path),error=>error.status===403);
  assert.equal(await authorize(request('alice','gauntlet-web'),path),'alice');
  await authorize(request('alice','gauntlet-web'),path);
  await assert.rejects(authorize(request('alice','gauntlet-web'),path),error=>error.status===429);
  assert.equal(await authorize(request('bob','gauntlet-web'),path),'bob');
  hour++;assert.equal(await authorize(request('alice','gauntlet-web'),path),'alice');
  console.log('Public access tests passed: missing/invalid identity and App Check rejected, other application denied, identity-scoped rate limits and reset verified.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});

