/* Private test release wrapper. Game rooms and evidence remain separate from production. */
"use strict";

const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {createServer}=require('./gauntlet-dev-server');

function createPreviewServer(data,publicRoot,accessCode,{store,authorize,clientConfig}={}){
  if(typeof accessCode!=='string'||accessCode.length<20)throw Error('A private preview access code is required.');
  const expected=crypto.createHmac('sha256',accessCode).update('cage-gauntlet-preview-v1').digest('hex');
  const equal=(a,b)=>{const A=Buffer.from(a),B=Buffer.from(b);return A.length===B.length&&crypto.timingSafeEqual(A,B);};
  const cookieName='cage_gauntlet_preview';
  const inner=createServer(data,publicRoot,{store,authorize,clientConfig}).listeners('request')[0];
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function nextPath(value){
    try{const url=new URL(String(value||''),'https://preview.invalid');if(url.origin==='https://preview.invalid'&&(url.pathname==='/'||url.pathname==='/game-mode-preview.html'))return url.pathname+url.search;}catch{}
    return '/game-mode-preview.html';
  }
  function login(response,next,message=''){
    response.writeHead(401,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
    response.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cage Gauntlet private preview</title><style>body{margin:0;background:#15100d;color:#fff3df;font:20px/1.5 Arial,sans-serif;display:grid;min-height:100vh;place-items:center}main{max-width:440px;width:calc(100% - 60px);padding:25px;border:1px solid #bd984c;border-radius:14px;background:#21170f}h1{font:700 28px Georgia,serif;color:#f5cb74}input,button{box-sizing:border-box;display:block;width:100%;padding:12px;margin-top:12px;font:inherit;border:1px solid #a17a37;border-radius:5px;color:#fff3df;background:#130f0b}button{cursor:pointer;color:#20140a;background:#f5cb74;font-weight:bold}p[role=status]{color:#ffcb9e}</style><main><h1>The Cage Gauntlet</h1><p>Enter your private preview access code.</p><form action="/preview/signin" method="post"><input type="hidden" name="next" value="${esc(nextPath(next))}"><label for="code">Access code</label><input id="code" type="password" name="code" required autocomplete="current-password" maxlength="128"><button type="submit">Enter preview</button><p role="status">${esc(message)}</p></form></main></html>`);
  }
  return http.createServer(async(request,response)=>{
    const url=new URL(request.url,'http://preview.invalid');
    if(url.pathname==='/preview/signin'&&request.method==='POST'){
      let body='';
      for await(const chunk of request){body+=chunk;if(body.length>2048){response.writeHead(413);response.end();return;}}
      const form=new URLSearchParams(body),next=nextPath(form.get('next'));
      if(!equal(form.get('code')||'',accessCode)){login(response,next,'Access code was not accepted.');return;}
      response.writeHead(303,{Location:next,'Set-Cookie':`${cookieName}=${expected}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,'Cache-Control':'no-store'});response.end();return;
    }
    const cookie=String(request.headers.cookie||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='));
    if(!cookie||!equal(cookie.slice(cookieName.length+1),expected)){login(response,url.pathname+url.search);return;}
    return inner(request,response);
  });
}

if(require.main===module){
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,'private-verified-edges.json'),'utf8'));
  let store;
  if(process.env.GAUNTLET_ROOM_BUCKET){
    const {Storage}=require('@google-cloud/storage');
    const {createCloudRoomStore}=require('./gauntlet-room-store');
    store=createCloudRoomStore(new Storage().bucket(process.env.GAUNTLET_ROOM_BUCKET));
  }
  let authorize,clientConfig;
  if(process.env.GAUNTLET_TEST_PUBLIC_AUTH==='1'){
    const {publicConfiguration}=require('./gauntlet-public-release');
    const {createPublicAccess}=require('./gauntlet-public-access');
    const {initializeApp}=require('firebase-admin/app');
    const {getAuth}=require('firebase-admin/auth');
    const {getAppCheck}=require('firebase-admin/app-check');
    clientConfig=publicConfiguration(process.env);
    const app=initializeApp({projectId:clientConfig.firebaseConfig.projectId});
    authorize=createPublicAccess({allowedAppId:clientConfig.firebaseConfig.appId,verifyIdToken:token=>getAuth(app).verifyIdToken(token),verifyAppCheckToken:token=>getAppCheck(app).verifyToken(token)});
  }
  createPreviewServer(data,path.join(__dirname,'public'),process.env.PREVIEW_ACCESS_CODE,{store,authorize,clientConfig}).listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Private Gauntlet preview ready'));
}
module.exports={createPreviewServer};

