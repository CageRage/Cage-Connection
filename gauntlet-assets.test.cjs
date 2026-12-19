'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createServer}=require('./gauntlet-dev-server');

test('missing artwork redirects only to the existing public Cage Connection asset folders',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'caged-in-assets-'));
  const server=createServer({movies:[],verifiedEdges:[]},dir);
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+server.address().port;
    for(const asset of ['/images/cage-quotes/Cage_014.png','/reactions/cage_check/cage_check_failed_01.gif']){
      const r=await fetch(base+asset,{redirect:'manual'});
      assert.equal(r.status,302);
      assert.equal(r.headers.get('location'),'https://cagerage.github.io/Cage-Connection'+asset);
    }
    for(const asset of ['/private-verified-edges.json','/private-source.png','/images/%2e%2e/private-source.png','/gauntlet-generator.js']){
      const r=await fetch(base+asset,{redirect:'manual'});
      assert.equal(r.status,404);
    }
  }finally{
    await new Promise(resolve=>server.close(resolve));
    await fs.rm(dir,{recursive:true,force:true});
  }
});
