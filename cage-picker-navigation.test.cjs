const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const file=__dirname+'/public/cage-picker-navigation.js';
const source=fs.readFileSync(fs.existsSync(file)?file:__dirname+'/cage-picker-navigation.js','utf8');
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


function uiFixture({search='?resume=1',includeShared=true,wrongSeat=false}={}){
 const data=new Map([['cc-gauntlet-prototype-v1-advanced',JSON.stringify(old)],['cc-gauntlet-archive-v1-classic-1000-example',JSON.stringify({...old,game:{...old.game,difficulty:'classic'}})]]);
 const token='a'.repeat(64);
 if(includeShared)data.set('cc-gauntlet-shared-session-A1B2C3-1',JSON.stringify({seat:1,difficulty:'advanced',name:'Tester',token}));
 class E{
   constructor(tag,text=''){this.tagName=tag;this.textContent=text;this.children=[];this.hidden=false;this.value='';this.disabled=false;this.classList={add(){}};this.attrs={};}
   append(...els){for(const el of els){if(el.parent)el.parent.children=el.parent.children.filter(x=>x!==el);el.parent=this;this.children.push(el);}}
   prepend(...els){this.append(...els);this.children.unshift(...this.children.splice(-els.length));}
   replaceChildren(...els){this.children=[];this.append(...els);}
   focus(){}
   setAttribute(k,v){this.attrs[k]=v;}
   showModal(){this.open=true;}
   querySelector(q){return all(this).find(x=>q==='button'?x.tagName==='button':q==='h2'?x.tagName==='h2':q.startsWith('label[for=')?x.tagName==='label'&&x.attrs.for===q.match(/"([^"]+)"/)[1]:false)||null;}
 }
 function all(el){return el.children.flatMap(x=>[x,...all(x)]);}
 const root=new E('body'),head=new E('head'),brand=new E('div'),picker=new E('dialog');
 const make=(id,parent=picker,tag='div')=>{const x=new E(tag);x.id=id;parent.append(x);return x;};
 root.append(brand,picker);
 make('newGame',brand,'button');make('title',brand,'button');
 make('pickerHeading');
 const mode=make('modeStep'),level=make('difficultyStep'),join=make('joinStep');
 for(const id of ['missingChoice','joinShared'])make(id,mode,'button');
 for(const id of ['back','setupJoin','preview','startError'])make(id,level,'button');
 for(const id of ['savedRooms','resumeSeat','joinCode','joinName','resumeToken']){const l=new E('label');l.attrs.for=id;join.append(l);make(id,join,'input');}
 join.append(new E('h2'));for(const id of ['joinStart','resumeShared','joinBack','joinError'])make(id,join,'button');
 const document={head,createElement:tag=>new E(tag),querySelector:q=>q==='.brand'?brand:null,getElementById:id=>all(root).find(x=>x.id===id)||null};
 const requests=[],entered=[];
 const c={document,picker,location:{search,href:''},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),key:i=>[...data.keys()][i],get length(){return data.size;}},URLSearchParams,confirm:()=>true,crypto:{randomUUID:()=>String(data.size)},CageSharedNavigation:{mount(){}},openSetup(){},requestShared:async(action,input)=>{requests.push({action,input});return {state:{code:input.code},seat:wrongSeat?0:1};},enterShared:(r,t)=>entered.push({r,t})};c.window=c;vm.createContext(c);vm.runInContext(source,c);
 const $=id=>document.getElementById(id);
 const button=(id,name)=>all($(id)).find(x=>x.tagName==='button'&&(x.textContent===name||x.children[0]?.textContent===name));
 return {c,data,$,button,requests,entered,token};
}
test('entry is three clear choices with no recovery or join fields',()=>{
 const {$,button}=uiFixture();
 assert.equal($('pickerHeading').textContent,'Caged In');
 for(const name of ['Resume Game','New Game','Join Game'])assert(button('ccPickerHub',name));
 assert.equal($('joinStep').hidden,true);assert.equal($('difficultyStep').hidden,true);assert.equal($('ccPickerSaved').hidden,true);
});
test('resume lists active solo and shared separately from older games, no account fields',()=>{
 const {$,button}=uiFixture();button('ccPickerHub','Resume Game').onclick();
 assert.equal($('pickerHeading').textContent,'Resume Game');assert.equal($('joinStep').hidden,true);
 assert(button('ccPickerSaved','Advanced · Solo'));assert(button('ccPickerSaved','Advanced · Shared'));
 const disclosure=$('ccPickerSaved').children.find(x=>x.tagName==='details');
 assert(disclosure);assert.equal(disclosure.children[0].textContent,'Older saved games (1)');assert(!disclosure.open);
});
test('a saved shared card uses only its saved authorization and verifies the returned seat',async()=>{
 const f=uiFixture();f.button('ccPickerHub','Resume Game').onclick();
 await f.button('ccPickerSaved','Advanced · Shared').onclick();
 assert.equal(f.requests.length,1);assert.equal(f.requests[0].input.code,'A1B2C3');
 assert.equal(f.requests[0].input.sessionToken,f.token);assert.equal(f.entered.length,1);
 const bad=uiFixture({wrongSeat:true});bad.button('ccPickerHub','Resume Game').onclick();await bad.button('ccPickerSaved','Advanced · Shared').onclick();
 assert.equal(bad.entered.length,0);assert.match(bad.$('ccPickerSavedError').textContent,/could not be verified/);
});
test('join and recovery have mutually exclusive fields and actions',()=>{
 const {$,button}=uiFixture();button('ccPickerHub','Join Game').onclick();
 assert.equal($('pickerHeading').textContent,'Join Game');
 assert.equal($('joinName').hidden,false);assert.equal($('resumeToken').hidden,true);assert.equal($('savedRooms').hidden,true);assert.equal($('resumeSeat').hidden,true);assert.equal($('resumeShared').hidden,true);
 $('joinBack').onclick();button('ccPickerHub','Resume Game').onclick();button('ccPickerSaved','Recover a game from another device').onclick();
 assert.equal($('pickerHeading').textContent,'Recover Game');assert.equal($('joinName').hidden,true);assert.equal($('resumeToken').hidden,false);assert.equal($('joinStart').hidden,true);assert.equal($('resumeSeat').hidden,true);
});
test('invite retains its room code and does not ask for recovery by default',()=>{
 const {$}=uiFixture({search:'?join=ABCDEF',includeShared:false});
 assert.equal($('pickerHeading').textContent,'Join Game');assert.equal($('joinCode').value,'ABCDEF');assert.equal($('resumeToken').hidden,true);
});
test('starting new does not display saved or shared recovery controls',()=>{
 const {$,button}=uiFixture();button('ccPickerHub','New Game').onclick();
 assert.equal($('difficultyStep').hidden,false);assert.equal($('ccPickerHub').hidden,true);assert.equal($('joinStep').hidden,true);assert.equal($('ccPickerSaved').hidden,true);
});
