const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/public/cage-picker-navigation.js','utf8');
const old={game:{mode:'gauntlet',difficulty:'advanced',movieIds:Array.from({length:10},(_,i)=>'Movie '+i)},board:{nodes:[],connections:[{}]},score:7,shufflesUsed:1};
function fixture({accept=true,ok=true}={}){
 const key='cc-gauntlet-prototype-v1-advanced',data=new Map([[key,JSON.stringify(old)]]),elements=new Map();
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{hidden:false,disabled:false,addEventListener(){}});return elements.get(id);},querySelector(){return null;}};
 let requests=0,ids=0;
 const c={document,localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),key:i=>[...data.keys()][i],get length(){return data.size;}},location:{search:'',href:''},URLSearchParams,confirm:()=>accept,matchMedia:()=>({matches:false}),crypto:{randomUUID:()=>String(++ids)},CageGameConfig:{normalize:g=>g},CageSharedNavigation:{mount:()=>({})},ccGauntletFetch:async()=>{requests++;return {ok,json:async()=>ok?old.game:{error:'offline'}}}};
 c.window=c;vm.createContext(c);vm.runInContext(source,c);
 return {c,data,key,requests:()=>requests};
}
test('new game archives prior score and shuffle allowance before replacement',async()=>{
 const {c,data,key}=fixture();await c.ccStartNewSolo('advanced');
 const archive=[...data.entries()].find(([k])=>k.startsWith('cc-gauntlet-archive-v1-'));
 assert.deepEqual(JSON.parse(archive[1]),old);
 const fresh=JSON.parse(data.get(key));assert.equal(fresh.score,0);assert.equal(fresh.shufflesUsed,0);assert.equal(fresh.board.nodes.length,10);assert.equal(fresh.board.connections.length,0);
 assert.match(c.location.href,/difficulty=advanced/);
});
test('cancel leaves prior save and does not request another assignment',async()=>{
 const {c,data,key,requests}=fixture({accept:false});await c.ccStartNewSolo('advanced');assert.deepEqual(JSON.parse(data.get(key)),old);assert.equal(data.size,1);assert.equal(requests(),0);
});
test('assignment failure leaves prior save and does not navigate',async()=>{
 const {c,data,key}=fixture({ok:false});await c.ccStartNewSolo('advanced');assert.deepEqual(JSON.parse(data.get(key)),old);assert.equal(data.size,1);assert.equal(c.location.href,'');
});

