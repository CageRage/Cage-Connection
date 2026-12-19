'use strict';
const assert=require('node:assert/strict');
const {publicConfiguration}=require('./gauntlet-public-release');
const env={GAUNTLET_FIREBASE_PROJECT:'test',GAUNTLET_APP_CHECK_SITE_KEY:'public-site-key',GAUNTLET_ROOM_BUCKET:'private-room-bucket',GAUNTLET_FIREBASE_WEB_CONFIG:JSON.stringify({apiKey:'public-key',authDomain:'test.firebaseapp.com',projectId:'test',appId:'1:123:web:test',messagingSenderId:'123',databaseURL:'https://test.firebaseio.com',irrelevant:'private-value'})};
assert.throws(()=>publicConfiguration({}),/Missing public Firebase configuration/);
assert.throws(()=>publicConfiguration({...env,GAUNTLET_FIREBASE_PROJECT:'wrong'}),/explicit Firebase/);
assert.throws(()=>publicConfiguration({...env,GAUNTLET_APP_CHECK_SITE_KEY:''}),/explicit Firebase/);
const config=publicConfiguration(env);
assert.equal(config.public,true);assert(!config.firebaseConfig.databaseURL);assert(!config.firebaseConfig.irrelevant);
assert.equal(config.firebaseConfig.appId,'1:123:web:test');
console.log('Public release configuration fails closed without a matching Firebase app, App Check key, and private bucket.');

