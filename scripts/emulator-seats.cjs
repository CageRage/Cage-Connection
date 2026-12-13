// Isolated rules for the emulator only. Do not replace live room rules with this fixture.
const assert=require('node:assert/strict');
const url='http://127.0.0.1:9100';
const project='demo-cage', ns=project+'-default-rtdb';
const path='/secureGamesV5/ABC123';
const seats=[0,1,2,3];
const member=seats.map(i=>"data.child('members/"+i+"/uid').val() === auth.uid").join(' || ');
const vacant=seats.map(i=>"data.parent().child('"+i+"/uid').val() !== auth.uid").join(' && ');
const slots=[1,2,3].map(i=>"($seat === '"+i+"' && data.parent().parent().child('maxPlayers').val() > "+i+")").join(' || ');
const rules={rules:{secureGamesV5:{$code:{
  '.read':"auth != null && ("+member+")",
  members:{$seat:{
    '.write':"auth != null && ("+slots+") && "+vacant+" && data.child('occupied').val() === false && !data.child('uid').exists() && newData.child('uid').val() === auth.uid && newData.child('occupied').val() === true",
    '.validate':"newData.hasChildren(['name','uid','occupied']) && newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 24",
    name:{'.validate':true},uid:{'.validate':true},occupied:{'.validate':true},'$other':{'.validate':false}
  }}
}}}};
function token(uid){
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  return encode({alg:'none',typ:'JWT'})+'.'+encode({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,aud:project,iss:'https://securetoken.google.com/'+project})+'.';
}
async function request(target,uid,value){
  const res=await fetch(url+target+'.json?ns='+ns+(uid?'&auth='+token(uid):''),{method:value?'PUT':'GET',
    headers:{...(uid?{}:{Authorization:'Bearer owner'}),'Content-Type':'application/json'},body:JSON.stringify(value)});
  return {status:res.status,body:await res.json()};
}
async function run(){
  const activeRules=process.argv[2]?JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')):rules;
  const setup=await request('/.settings/rules',null,activeRules);
  assert.equal(setup.status,200,JSON.stringify(setup.body));
  const state={scores:[15,27,0,0],currentPlayerIndex:1,board:{nodes:[{id:'a'}],connections:[{id:'x'}]}};
  await request(path,null,{state,maxPlayers:2,members:[{uid:'a',occupied:true},{uid:'b',occupied:true},{occupied:false},{occupied:false}]});
  const join=(seat,uid)=>request(path+'/members/'+seat,uid,{name:uid,uid,occupied:true});
  assert.equal((await join(2,'c')).status,401);
  await request(path+'/maxPlayers',null,3);
  assert.equal((await join(3,'e')).status,401);
  await request(path+'/maxPlayers',null,4);
  assert.equal((await join(2,'a')).status,401);
  const race=await Promise.all([join(2,'c'),join(2,'d')]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,401]);
  assert.equal((await join(3,'e')).status,200);
  assert.equal((await join(4,'f')).status,401);
  assert.equal((await request(path,'f')).status,401);
  await request(path+'/breakEvents',null,{sample:{phase:'pending'}});
  for(const uid of ['a','b',race[0].status===200?'c':'d','e']){
    const read=await request(path,uid);
    assert.deepEqual(read.body.state,state);
    assert.equal(read.body.breakEvents.sample.phase,'pending');
    assert.equal((await request(path+'/breakEvents/sample',uid,{phase:'confirm'})).status,401);
  }
  console.log('Emulator seat and spectator rules passed');
}
run();
