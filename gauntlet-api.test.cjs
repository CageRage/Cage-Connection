'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(__dirname+'/gauntlet-api.js','utf8');

async function main(){
  const calls=[],window={};
  const run=(config,sdk)=>{
    window.firebase=sdk;
    const fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>config};};
    vm.runInNewContext(code,{window,fetch,Headers,URL,location:{origin:'https://gauntlet.invalid'},document:{head:{append(){throw Error('SDK should already be present');}}}});
  };
  run({public:false});
  await window.ccGauntletFetch('/gauntlet/shared/state',{method:'POST',headers:{'Content-Type':'application/json'}});
  assert.equal(calls.at(-1).options.headers.Authorization,undefined);
  let signedIn=0,activated=0;
  const user={getIdToken:async()=> 'test-auth-id'};
  const auth={onAuthStateChanged(callback){queueMicrotask(()=>callback(null));return ()=>{};},signInAnonymously:async()=>{signedIn++;return {user};}};
  const appCheck={activate(){activated++;},getToken:async()=>({token:'test-app-check'})};
  const app={name:'gauntlet-public',auth:()=>auth,appCheck:()=>appCheck};
  const sdk={apps:[],auth:()=>auth,appCheck:Object.assign(()=>appCheck,{ReCaptchaEnterpriseProvider:class{}}),initializeApp:()=>app};
  run({public:true,firebaseConfig:{projectId:'test'},appCheckSiteKey:'public-site-key'},sdk);
  await window.ccGauntletFetch('/gauntlet/shared/create',{method:'POST'});
  await window.ccGauntletFetch('/gauntlet/shared/state',{method:'POST'});
  assert.equal(signedIn,1);assert.equal(activated,1);
  assert.equal(calls.at(-1).options.headers.get('Authorization'),'Bearer test-auth-id');
  assert.equal(calls.at(-1).options.headers.get('X-Firebase-AppCheck'),'test-app-check');
  await assert.rejects(window.ccGauntletFetch('https://other.invalid/steal'),/unavailable/);
  console.log('Public client tests passed: private preview unchanged, anonymous identity reused, App Check headers attached, off-origin token forwarding denied.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});

