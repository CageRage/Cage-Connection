'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {createServer}=require('./gauntlet-dev-server');
const {createCloudRoomStore}=require('./gauntlet-room-store');
const {createPublicAccess}=require('./gauntlet-public-access');
const {attachPublicChallengeDeck}=require('./challenge-deck-public');

function publicConfiguration(env){
  const supplied=JSON.parse(env.GAUNTLET_FIREBASE_WEB_CONFIG||'{}');
  const firebaseConfig={};
  for(const key of ['apiKey','authDomain','projectId','appId','messagingSenderId']){
    if(typeof supplied[key]!=='string'||!supplied[key])throw Error('Missing public Firebase configuration: '+key);
    firebaseConfig[key]=supplied[key];
  }
  if(firebaseConfig.projectId!==env.GAUNTLET_FIREBASE_PROJECT||!env.GAUNTLET_APP_CHECK_SITE_KEY||!env.GAUNTLET_ROOM_BUCKET)throw Error('Public Gauntlet requires explicit Firebase, App Check, and saved-game bucket configuration.');
  if(env.CHALLENGE_DECK_ENABLED==='1'&&(!env.CHALLENGE_DECK_SIGNING_KEY||env.CHALLENGE_DECK_SIGNING_KEY.length<32))throw Error('Public Challenge Deck requires a private signing key.');
  return {public:true,firebaseConfig,appCheckSiteKey:env.GAUNTLET_APP_CHECK_SITE_KEY};
}

if(require.main===module){
  const {Storage}=require('@google-cloud/storage');
  const {initializeApp}=require('firebase-admin/app');
  const {getAuth}=require('firebase-admin/auth');
  const {getAppCheck}=require('firebase-admin/app-check');
  const config=publicConfiguration(process.env);
  const app=initializeApp({projectId:config.firebaseConfig.projectId});
  const authorize=createPublicAccess({allowedAppId:config.firebaseConfig.appId,verifyIdToken:token=>getAuth(app).verifyIdToken(token),verifyAppCheckToken:token=>getAppCheck(app).verifyToken(token)});
  const store=createCloudRoomStore(new Storage().bucket(process.env.GAUNTLET_ROOM_BUCKET));
  const graph=JSON.parse(fs.readFileSync(path.join(__dirname,'private-verified-edges.json'),'utf8'));
  const server=createServer(graph,path.join(__dirname,'public'),{store,authorize,clientConfig:config});
  if(process.env.CHALLENGE_DECK_ENABLED==='1')attachPublicChallengeDeck(server,{data:graph,authorize,secret:process.env.CHALLENGE_DECK_SIGNING_KEY});
  server.listen(Number(process.env.PORT||8080),'0.0.0.0');
}
module.exports={publicConfiguration};
