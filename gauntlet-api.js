/* Private previews keep their existing gate; public requests use Firebase Auth and App Check. */
(function(){
  'use strict';
  let configurationPromise,identityPromise,appCheckActivated=false;
  function configuration(){
    if(!configurationPromise)configurationPromise=fetch('/gauntlet/client-config',{cache:'no-store'}).then(async response=>{
      if(!response.ok)throw Error('Could not load the game service configuration.');
      return response.json();
    }).catch(error=>{configurationPromise=null;throw error;});
    return configurationPromise;
  }
  function loadScript(file){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://www.gstatic.com/firebasejs/12.18.0/'+file;script.onload=resolve;script.onerror=()=>reject(Error('Could not load browser verification.'));document.head.append(script);});}
  async function identity(config){
    if(!identityPromise)identityPromise=(async()=>{
      if(!window.firebase)await loadScript('firebase-app-compat.js');
      if(!window.firebase.auth)await loadScript('firebase-auth-compat.js');
      if(!window.firebase.appCheck)await loadScript('firebase-app-check-compat.js');
      const sdk=window.firebase;
      const app=sdk.apps.find(item=>item.name==='gauntlet-public')||sdk.initializeApp(config.firebaseConfig,'gauntlet-public');
      const auth=app.auth(),appCheck=app.appCheck();
      if(!appCheckActivated){appCheck.activate(new sdk.appCheck.ReCaptchaEnterpriseProvider(config.appCheckSiteKey),true);appCheckActivated=true;}
      const existing=await new Promise((resolve,reject)=>{let stop=()=>{};stop=auth.onAuthStateChanged(user=>{stop();resolve(user);},reject);});
      const user=existing||(await auth.signInAnonymously()).user;
      return {user,appCheck};
    })().catch(error=>{identityPromise=null;throw error;});
    return identityPromise;
  }
  window.ccGauntletFetch=async function(url,options={}){
    const config=await configuration();
    if(!config.public)return fetch(url,options);
    const {user,appCheck}=await identity(config),tokens=await Promise.all([user.getIdToken(),appCheck.getToken(false)]);
    const headers=new Headers(options.headers||{});
    headers.set('Authorization','Bearer '+tokens[0]);headers.set('X-Firebase-AppCheck',tokens[1].token);
    const target=new URL(url,location.origin);
    if(target.origin!==location.origin)throw Error('The requested game service is unavailable.');
    return fetch(target.pathname+target.search,{...options,headers});
  };
})();

