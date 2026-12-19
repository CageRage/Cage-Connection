/* Isolated theater and Challenge Deck playtest. Production rooms and services are untouched. */
'use strict';
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {createServer}=require('./gauntlet-dev-server');
const {buildGauntletEdges}=require('./gauntlet-evidence');
const {createChallengeDeck}=require('./challenge-deck-session');

function createPlaytestServer(data,publicRoot,accessCode,{store}={}){
  if(typeof accessCode!=='string'||accessCode.length<20)throw Error('Private playtest access code is required.');
  const expected=crypto.createHmac('sha256',accessCode).update('cage-playtest-v1').digest('hex');
  const same=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y);};
  const cookieName='cage_private_playtest';
  const edges=Array.isArray(data.verifiedEdges)?data.verifiedEdges:buildGauntletEdges(data);
  const deck=createChallengeDeck({movies:data.movies,edges,publicCredits:data.publicCredits||data.credits||[],releaseYears:data.releaseYears||{},secret:crypto.createHmac('sha256',accessCode).update('challenge-deck-session-v1').digest('hex')});
  const inner=createServer(data,publicRoot,{store}).listeners('request')[0];
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function nextPath(value){try{const u=new URL(String(value||''),'https://playtest.invalid');if(u.origin==='https://playtest.invalid'&&['/','/game-mode-preview.html','/challenge-deck.html','/caged-in-rules.html'].includes(u.pathname))return u.pathname+u.search;}catch{}return '/game-mode-preview.html';}
  function json(response,status,value){response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});response.end(JSON.stringify(value));}
  async function read(request,limit){let body='';for await(const chunk of request){body+=chunk;if(body.length>limit)throw Object.assign(Error('Request is too large.'),{status:413});}return body;}
  function login(response,next,message=''){
    response.writeHead(401,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});
    response.end(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cage Connection private playtest</title><style>body{margin:0;display:grid;min-height:100vh;place-items:center;background:radial-gradient(ellipse at top,#672634,#190d15);color:#fff1da;font:19px/1.5 Arial}main{max-width:460px;width:calc(100% - 52px);padding:24px;border:2px solid #c79755;border-radius:13px;background:#27141a;box-sizing:border-box}h1{font:700 30px Georgia;color:#f4c97a}input,button{width:100%;box-sizing:border-box;padding:12px;margin-top:10px;font:inherit;border:1px solid #b08750;border-radius:5px;background:#1c1118;color:#fff1dc}button{background:#e4bd77;color:#23151b;font-weight:bold;cursor:pointer}</style><main><h1>Cage Connection</h1><p>Private playtest for Caged In and The Challenge Deck.</p><form action="/preview/signin" method="post"><input type="hidden" name="next" value="${esc(nextPath(next))}"><label for="code">Preview access code</label><input id="code" type="password" name="code" required autocomplete="current-password" maxlength="128"><button type="submit">Enter playtest</button><p role="status">${esc(message)}</p></form></main></html>`);
  }
  return http.createServer(async(request,response)=>{
    const url=new URL(request.url,'http://playtest.invalid');
    try{
      if(url.pathname==='/preview/signin'&&request.method==='POST'){
        const form=new URLSearchParams(await read(request,2048)),next=nextPath(form.get('next'));
        if(!same(form.get('code')||'',accessCode)){login(response,next,'Access code was not accepted.');return;}
        response.writeHead(303,{Location:next,'Set-Cookie':`${cookieName}=${expected}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,'Cache-Control':'no-store'});response.end();return;
      }
      const cookie=String(request.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='));
      if(!cookie||!same(cookie.slice(cookieName.length+1),expected)){login(response,url.pathname+url.search);return;}
      if(url.pathname.startsWith('/challenge-deck/api/')){
        if(request.method!=='POST'){json(response,405,{error:'Method unavailable.'});return;}
        const input=JSON.parse(await read(request,64000)||'{}'),action=url.pathname.split('/').at(-1);let result;
        if(action==='create')result=deck.create();
        else if(action==='resume')result=deck.resume(input.token);
        else if(action==='attempt')result=deck.attempt(input.token,input);
        else if(action==='redraw')result=deck.redraw(input.token);
        else if(action==='remove')result=deck.remove(input.token,input.id);
        else{json(response,404,{error:'Unknown playtest action.'});return;}
        json(response,200,result);return;
      }
      return inner(request,response);
    }catch(error){const status=error.status||(error instanceof SyntaxError?400:503);json(response,status,{error:error.status?error.message:status===400?'Invalid playtest request.':'Playtest unavailable. Try again.'});}
  });
}
if(require.main===module){
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,'private-verified-edges.json'),'utf8'));
  const {Storage}=require('@google-cloud/storage'),{createCloudRoomStore}=require('./gauntlet-room-store');
  if(!process.env.GAUNTLET_ROOM_BUCKET)throw Error('A private playtest saved-game bucket is required.');
  const store=createCloudRoomStore(new Storage().bucket(process.env.GAUNTLET_ROOM_BUCKET));
  createPlaytestServer(data,path.join(__dirname,'public'),process.env.PREVIEW_ACCESS_CODE,{store}).listen(Number(process.env.PORT||8080),'0.0.0.0');
}
module.exports={createPlaytestServer};

