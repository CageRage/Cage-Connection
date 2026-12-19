'use strict';

// Limits apply per authenticated identity on each service instance. A public
// deployment also has a bounded instance count and a separate private bucket.
const defaultLimits={create:8,join:40,assignment:120,proof:240,play:180,skip:180,remove:180,state:4000,attempt:180,redraw:120,resume:240};

function createPublicAccess({verifyIdToken,verifyAppCheckToken,allowedAppId,limits=defaultLimits,now=Date.now}){
  if(typeof verifyIdToken!=='function'||typeof verifyAppCheckToken!=='function'||!allowedAppId)throw Error('Public Gauntlet requires Firebase Auth and a registered App Check application.');
  const counters=new Map();
  const fail=(status,message)=>{const error=Error(message);error.status=status;throw error;};
  function count(uid,action){
    if(!Object.hasOwn(limits,action))return;
    const maximum=limits[action];if(!maximum)return;
    const hour=Math.floor(now()/3600000),key=uid+'|'+action;
    let entry=counters.get(key);
    if(entry?.hour!==hour){
      if(counters.size>=20000){
        for(const [id,value] of counters)if(value.hour!==hour)counters.delete(id);
        if(counters.size>=20000)fail(429,'The service is busy. Try again shortly.');
      }
      entry={hour,count:0};counters.set(key,entry);
    }
    if(entry.count>=maximum)fail(429,'Too many requests. Please try again later.');
    entry.count++;
  }
  return async function authorize(request,url){
    const bearer=String(request.headers.authorization||'');
    const appCheck=String(request.headers['x-firebase-appcheck']||'');
    if(!/^Bearer [^ ]+$/.test(bearer)||!appCheck||bearer.length>8192||appCheck.length>8192)fail(401,'Player verification is required.');
    let identity,attestation;
    try{[identity,attestation]=await Promise.all([verifyIdToken(bearer.slice(7)),verifyAppCheckToken(appCheck)]);}
    catch{fail(401,'Could not verify this player or browser.');}
    if(!identity?.uid||attestation?.appId!==allowedAppId)fail(403,'This application is not authorized.');
    const action=url.pathname.startsWith('/gauntlet/shared/')?url.pathname.slice('/gauntlet/shared/'.length):url.pathname.split('/').at(-1);
    count(identity.uid,action);
    return identity.uid;
  };
}

module.exports={createPublicAccess};
