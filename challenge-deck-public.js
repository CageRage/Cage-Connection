'use strict';

const {createHmac}=require('node:crypto');
const {buildGauntletEdges}=require('./gauntlet-evidence');
const {createChallengeDeck}=require('./challenge-deck-session');

const prefix='/challenge-deck/api/';
const actions=new Set(['create','resume','attempt','redraw','remove']);

function createPublicChallengeDeckHandler({data,authorize,secret}){
  if(typeof authorize!=='function'||typeof secret!=='string'||secret.length<32){
    throw Error('Public Challenge Deck requires player verification and a private signing key.');
  }
  const edges=Array.isArray(data.verifiedEdges)?data.verifiedEdges:buildGauntletEdges(data);
  function json(response,status,value){
    response.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    response.end(JSON.stringify(value));
  }
  return async function handle(request,response,url){
    try{
      if(request.method!=='POST'){json(response,405,{error:'Method unavailable.'});return;}
      const action=url.pathname.slice(prefix.length);
      if(!actions.has(action)){json(response,404,{error:'Unknown Challenge Deck action.'});return;}
      const uid=await authorize(request,url);
      if(typeof uid!=='string'||!uid)throw Object.assign(Error('Player verification is required.'),{status:401});
      let body='';
      for await(const chunk of request){
        body+=chunk;
        if(body.length>64000){json(response,413,{error:'Request is too large.'});return;}
      }
      const input=JSON.parse(body||'{}');
      if(!input||typeof input!=='object'||Array.isArray(input)){json(response,400,{error:'Invalid game request.'});return;}
      const deck=createChallengeDeck({movies:data.movies,edges,publicCredits:data.publicCredits||data.credits||[],releaseYears:data.releaseYears||{},secret:createHmac('sha256',secret).update(JSON.stringify(['challenge-deck-player-v1',uid])).digest('hex')});
      let result;
      if(action==='create')result=deck.create();
      else if(action==='resume')result=deck.resume(input.token);
      else if(action==='attempt')result=deck.attempt(input.token,input);
      else if(action==='redraw')result=deck.redraw(input.token);
      else result=deck.remove(input.token,input.id);
      json(response,200,result);
    }catch(error){
      const status=error.status||(error instanceof SyntaxError?400:503);
      json(response,status,{error:error.status?error.message:status===400?'Invalid game request.':'The game service is unavailable. Try again.'});
    }
  };
}

function attachPublicChallengeDeck(server,options){
  const handle=createPublicChallengeDeckHandler(options);
  const listeners=server.listeners('request');
  if(listeners.length!==1)throw Error('Expected one existing game request handler.');
  const original= listeners[0];
  server.removeListener('request',original);
  server.on('request',(request,response)=>{
    const url=new URL(request.url,'http://localhost');
    if(url.pathname.startsWith(prefix))return handle(request,response,url);
    return original(request,response);
  });
  return server;
}

module.exports={createPublicChallengeDeckHandler,attachPublicChallengeDeck};
