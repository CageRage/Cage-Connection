const test=require('node:test'), assert=require('node:assert/strict');
const {inspectConnection,createObserver,checkBeforeSave}=require('../board-referee-trial.js');
const board={nodes:[{id:1,name:'A',year:2001},{id:2,name:'B',year:2002}],connections:[]};
const link={id:'x',aId:'1',bId:2,type:'bridge',bridgeTitle:'Bridge',bridgeYear:2003,leftActor:'Left',rightActor:'Right'};
test('all four credits and endpoint years are checked',()=>{const calls=[];const v=inspectConnection(board,link,(...args)=>{calls.push(args);return 'https://example.com'});assert.equal(v.status,'confirmed');assert.deepEqual(calls.map(x=>x.slice(0,3)),[['A','Left',2001],['Bridge','Left',2003],['Bridge','Right',2003],['B','Right',2002]])});
test('missing credit is inconclusive, not incorrect',()=>assert.equal(inspectConnection(board,link,()=>null).status,'inconclusive'));
test('Cage is prohibited',()=>assert.equal(inspectConnection(board,{...link,leftActor:'Nicolas Cage'},()=>null).status,'incorrect'));
test('existing, edited and new links researched once; room change backfills',async()=>{const seen=[];const records=[];const observe=createObserver({check:(b,l)=>{seen.push(l.leftActor);return {status:'inconclusive',credits:[l.leftActor]}},notify:()=>{},defer:f=>f(),research:async c=>c,record:(scope,l,r)=>records.push([scope,l.id,r])});const flush=()=>new Promise(r=>setImmediate(r));observe('A',{...board,connections:[link]});await flush();observe('A',{...board,connections:[link]});await flush();const edited={...link,leftActor:'Changed',editVersion:1};observe('A',{...board,connections:[edited,{...link,id:'y'}]});await flush();observe('B',{...board,connections:[link]});await flush();assert.deepEqual(seen,['Left','Changed','Left','Left']);assert.equal(records.length,4)});
test('stale results not recorded after link deletion or edit',async()=>{let resolve;const records=[];const observe=createObserver({check:()=>({status:'inconclusive',credits:[]}),notify:()=>{},defer:f=>f(),research:()=>new Promise(r=>resolve=r),record:(...r)=>records.push(r)});observe('A',{...board,connections:[link]});await new Promise(r=>setImmediate(r));observe('A',board);resolve([]);await new Promise(r=>setImmediate(r));assert.equal(records.length,0)});

const vm=require('node:vm'),fs=require('node:fs'),{webcrypto}=require('node:crypto');
const read=path=>fs.readFileSync(require('node:path').join(__dirname,'..',path),'utf8');
test('private evidence imports only exact, unresolved appearances into room confirmations',async()=>{
 const writes=[], uid='player';
 const room={child:path=>({child:owner=>({update:async records=>writes.push({path,owner,records})})})};
 const saved={...board,connections:[link]};
 const before=JSON.stringify(saved);
 const c=context({getBoardData:()=>saved,remoteRoomRef:room,firebase:{auth:()=>({currentUser:{uid}})},withFirebaseTimeout:p=>p});
 vm.runInContext(read('board-qc.js'),c);
 const [first,second]=c.window.ccBoardQcVerifyConnections().results[0].checks;
 const source='https://example.com/cast';
 const imported=await c.window.ccBoardQcImportRoomEvidence({confirmations:[
  {key:first.key,source},{key:first.key,source},
  {key:second.key,source:'javascript:alert(1)'},{key:'other board',source}
 ]});
 assert.equal(imported,1);
 assert.equal(writes.length,1);
 assert.equal(writes[0].path,'qcCreditConfirmations');
 assert.equal(writes[0].owner,uid);
 assert.equal(Object.values(writes[0].records)[0].key,first.key);
 assert.equal(JSON.stringify(saved),before);
});
function fakeDocument(){
  const element=()=>({style:{},appendChild(){},append(){},prepend(){},insertBefore(){},setAttribute(){},addEventListener(){},querySelector(){return null}});
  const menu=element();
  return {querySelector:()=>menu,getElementById:()=>null,createElement:element,head:element(),addEventListener(){}};
}
function context(extra={}){const data=new Map();return vm.createContext({window:{},document:fakeDocument(),URL,URLSearchParams,TextEncoder,AbortSignal,crypto:webcrypto,localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},setTimeout,clearTimeout,location:{search:'',href:'https://example.com'},history:{},...extra});}
test('board dialog shows unresolved routes and reasons before collapsed confirmations',async()=>{
 const buttons=[];
 let render;
 const document=fakeDocument();
 document.querySelector().closest=()=>null;
 const create=document.createElement;
 document.createElement=tag=>{
  const el=create(tag);
  if(tag==='button')el.addEventListener=(_,callback)=>buttons.push(callback);
  if(tag==='div')el.querySelector=()=>({focus(){}});
  return el;
 };
 document.body={appendChild:overlay=>{render=overlay.innerHTML}};
 const saved={
  nodes:[{id:1,name:'The Old Way'},{id:2,name:'Reagan'},{id:3,name:'Unlisted Film'}],
  connections:[
   {id:'confirmed',type:'shared',aId:1,bId:2,sharedActor:'Nick Searcy'},
   {id:'flagged',type:'shared',aId:2,bId:3,sharedActor:'Mena Suvari'}
  ]
 };
 const c=context({document,getBoardData:()=>saved,editConnection(){}});
 vm.runInContext(read('board-qc.js'),c);
 buttons[0]();
 await new Promise(resolve=>setImmediate(resolve));
 const flagged=render.indexOf('Connections to review (1)');
 const evidence=render.indexOf('Unlisted Film / Mena Suvari');
 const collapsed=render.indexOf('<details><summary>Source-confirmed links (1)');
 assert.ok(flagged>=0&&evidence>flagged&&collapsed>evidence);
 assert.ok(render.indexOf('Review warnings (')<collapsed);
 assert.match(render,/data-qc-edit="flagged"/);
});
test('125-link saved board backfills without editing saved connections',async()=>{
 const links=Array.from({length:125},(_,i)=>({...link,id:String(i)}));
 const saved={...board,connections:links},before=JSON.stringify(saved),records=[];
 const observe=createObserver({check:()=>({status:'inconclusive',credits:[1,2,3,4]}),notify:()=>{},defer:f=>f(),research:async c=>c,record:(scope,l,r)=>records.push([l.id,r])});
 observe('synthetic-board-test',saved);await new Promise(r=>setImmediate(r));
 assert.equal(records.length,125);assert.equal(records.flatMap(x=>x[1]).length,500);assert.equal(JSON.stringify(saved),before);
});
test('shared automatic results use only room confirmation path and persist across independent browser contexts',async()=>{
 const writes=[],records={};const uid='u1';
 const room={child:p=>({once:async()=>({val:()=>records}),child:u=>({child:id=>({set:async value=>{writes.push([p,u,id,value]);(records[u]??={})[id]=value}})})})};
 const make=()=>{const c=context({remoteRoomRef:room,firebase:{auth:()=>({currentUser:{uid}})},withFirebaseTimeout:p=>p});vm.runInContext(read('board-qc.js'),c);return c.window};
 const credit={title:'A',actor:'Actor',year:2001,type:'film'},source='https://example.com/cast';
 const first=make();assert.equal(await first.ccRefereeReadSharedCredit(credit,link,0),null);
 assert.equal(await first.ccRefereeSaveSharedCredit(credit,source,()=>true,link,0),true);
 assert.equal(writes.length,1);assert.equal(writes[0][0],'qcCreditConfirmations');assert.equal(writes[0][1],uid);assert.match(writes[0][2],/^[a-f0-9]{64}$/);
 const second=make();assert.equal(await second.ccRefereeReadSharedCredit(credit,link,0),source);
 assert.equal(await second.ccRefereeReadSharedCredit({...credit,year:2002},link,0),null);
 assert.equal(await second.ccRefereeSaveSharedCredit({...credit,actor:'Other'},source,()=>false,link,0),false);assert.equal(writes.length,1);
 const undated={title:'Same title',actor:'Actor'};
 await first.ccRefereeSaveSharedCredit(undated,source,()=>true,link,1);
 assert.equal(await first.ccRefereeReadSharedCredit(undated,{...link,id:'different'},1),null);
});
test('audit evidence handles multiple sources and title-specific stunt credits',()=>{
 const c=context();vm.runInContext(read('board-qc.js'),c);const lookup=c.window.ccPublishedCreditSource;
 assert.ok(lookup('Swing Vote','Nathan Lane',2008));assert.ok(lookup('Swing Vote','Amber Midthunder',2008));
 assert.ok(lookup('Suicide Squad','Alain Moussi',2016));assert.ok(lookup('Suicide Squad','Alain Moussi'));assert.equal(lookup('The Suicide Squad','Alain Moussi'),null);assert.equal(lookup('Suicide Squad','Alain Moussi',2021),null);
 assert.ok(lookup('The Old Way','Nick Searcy',2023));assert.ok(lookup('Sonny','Mena Suvari',2002));
 assert.equal(lookup('The Old Way','Mena Suvari',2023),null);assert.equal(lookup('Sonny','Nick Searcy',2002),null);
 assert.equal(lookup('Ghost Rider: Spirit of Vengeance','Michael Pennington',2011),null);
});
test('guest credits require an identified person and an aired episode of the exact show',async()=>{
 const c=context({fetch:async raw=>{
  const url=new URL(raw);
  const replies={
   '/search/shows':[{show:{id:1,name:'Example Show',premiered:'2000-01-01'}},{show:{id:2,name:'Example Show',premiered:'2020-01-01'}}],
   '/shows/1/cast':[],
   '/search/people':[{person:{id:23,name:'Guest Actor'}}],
   '/people/23/guestcastcredits':[{_embedded:{episode:{id:20}}},{_embedded:{episode:{id:21}}},{_embedded:{episode:{id:22}}}],
   '/shows/1/episodes':[{id:21,airdate:'2099-01-01'},{id:22,airdate:null},{id:20,airdate:'2000-02-01'}],
  };
  return {ok:Object.hasOwn(replies,url.pathname),json:async()=>replies[url.pathname]};
 }});
 vm.runInContext(read('board-qc-online.js'),c);
 const lookup=c.window.ccLookupLiveCastCredit;
 const credit={title:'Example Show',type:'series',actor:'Guest Actor'};
 assert.equal(await lookup({...credit,year:2000}),'https://api.tvmaze.com/episodes/20/guestcast');
 assert.equal(await lookup(credit),null);
 assert.equal(await lookup({...credit,year:2020}),null);
 assert.equal(await lookup({...credit,year:2000,actor:'Another Actor'}),null);
});
test('TVmaze exact title and explicit cast only',async()=>{
 const calls=[];const c=context({fetch:async url=>{calls.push(String(url));return {ok:true,json:async()=>String(url).includes('/search/')?[{show:{id:123,name:'Sample Show',premiered:'2020-01-01'}}]:[{person:{name:'Test Actor'}}]}}});
 vm.runInContext(read('board-qc-online.js'),c);const lookup=c.window.ccLookupLiveCastCredit;
 assert.equal(await lookup({title:'Sample Show',actor:'Test Actor',year:2020,type:'tv'}),'https://www.tvmaze.com/shows/123/cast');
 assert.equal(await lookup({title:'Sample Show',actor:'Not Cast',year:2020,type:'tv'}),null);
 assert.equal(calls.filter(url=>url.includes('/shows')).length,2);
 assert.equal(calls.filter(url=>url.includes('/search/people')).length,1);
 assert.equal(await lookup({title:'Sample Show',actor:'Test Actor',year:2021,type:'tv'}),null);
});
test('Wikidata film fallback requires referenced cast and correct production',async()=>{
 const claim=(value,extra={})=>({mainsnak:{datavalue:{value}},...extra});
 const film={id:'Q100',labels:{en:{value:'Sample Film'}},claims:{P31:[claim({id:'Q11424'})],P577:[claim({time:'+2020-01-01T00:00:00Z'})],P161:[claim({id:'Q200'},{id:'Q100$abc',references:[{snaks:{P854:[{}]}}]}),claim({id:'Q300'})]}};
 const c=context({fetch:async url=>{const u=new URL(String(url));let data;if(u.hostname==='en.wikipedia.org')data={query:{search:[]}};else if(u.searchParams.get('action')==='wbsearchentities')data={search:[{id:'Q100'}]};else if(u.searchParams.get('ids')==='Q100')data={entities:{Q100:film}};else data={entities:{Q200:{id:'Q200',labels:{en:{value:'Credited Actor'}}}}};return {ok:true,json:async()=>data}}});
 vm.runInContext(read('board-qc-online.js'),c);const lookup=c.window.ccLookupLiveCastCredit;
 assert.equal(await lookup({title:'Sample Film',actor:'Credited Actor',year:2020,type:'film'}),'https://www.wikidata.org/wiki/Q100#Q100%24abc');
 assert.equal(await lookup({title:'Sample Film',actor:'Unknown Actor',year:2020,type:'film'}),null);
 assert.equal(await lookup({title:'Sample Film',actor:'Credited Actor',year:2021,type:'film'}),null);
});

test('unavailable room confirmation storage is nonblocking and does not repeatedly call Firebase',async()=>{
 let reads=0,writes=0;
 const room={child:()=>({once:async()=>{reads++;throw Error('permission denied')},child:()=>({child:()=>({set:async()=>{writes++}})})})};
 const c=context({remoteRoomRef:room,firebase:{auth:()=>({currentUser:{uid:'u1'}})},withFirebaseTimeout:p=>p});
 vm.runInContext(read('board-qc.js'),c);const w=c.window;
 for(let i=0;i<10;i++){const credit={title:'Test',actor:'Actor '+i};assert.equal(await w.ccRefereeReadSharedCredit(credit,link,0),null);assert.equal(await w.ccRefereeSaveSharedCredit(credit,'https://example.com/cast',()=>true,link,0),false);}
 assert.equal(reads,1);assert.equal(writes,0);
});

test('audit aliases resolve without changing saved spelling and inconclusive credits remain flagged',()=>{
 const c=context();vm.runInContext(read('board-qc.js'),c);const w=c.window;
 assert.ok(w.ccPublishedCreditSource('Longlegs','Makia Monroe',2024));
 assert.equal(w.ccCanonicalActorName('Jessica Beil'),'Jessica Biel');
 assert.equal(w.ccRefereeCreditNeedsReview('Tangled Up in Blue','Quinten Tarantino'),null);
 assert.match(w.ccPublishedCreditSource('Tangled Up in Blue','Quinten Tarantino'),/screendaily/);
 assert.match(w.ccPublishedCreditSource('Lords of War','Laura Harrier',2027,'film'),/snd-films/);
 assert.equal(w.ccPublishedCreditSource('Lords of War','Laura Harrier',2020,'film'),null);
 assert.equal(w.ccPublishedCreditSource('Lords of War','Laura Harrier',2027,'series'),null);
 assert.ok(w.ccRefereeCreditNeedsReview('Spider-Man: Beyond the Spider-Verse','Andy Samberg'));
 assert.ok(w.ccRefereeCreditNeedsReview('Ghost Rider: Spirit of Vengeance','Michael Pennington'));
 assert.equal(w.ccRefereeCreditNeedsReview('The Iron Lady','Michael Pennington'),null);
});
test('manual evidence respects exact slot, edit, room and failed refresh',async()=>{
 const key=JSON.stringify(['x','1',2,'A','B','bridge',0,1,'Bridge','Left',null,null,2003]);
 let records={},offline=false;
 const room={child:()=>({once:async()=>{if(offline)throw Error();return {val:()=>records}}})};
 const c=context({getBoardData:()=>board,remoteRoomRef:room,firebase:{auth:()=>({currentUser:{uid:'u'}})},withFirebaseTimeout:p=>p});
 vm.runInContext(read('board-qc.js'),c);
 const w=c.window,credit={title:'Bridge',actor:'Left'};
 assert.ok(await w.ccRefreshRoomEvidence());
 assert.equal(w.ccExactManualCredit(link,1,credit),false);
 records={other:{k:{key,source:'https://example.org/cast'}}};
 assert.ok(await w.ccRefreshRoomEvidence());
 assert.ok(w.ccExactManualCredit(link,1,credit));
 assert.equal(w.ccExactManualCredit(link,2,credit),false);
 assert.equal(w.ccExactManualCredit({...link,editVersion:1},1,credit),false);
 offline=true;assert.equal(await w.ccRefreshRoomEvidence(),false);
 c.remoteRoomRef={};assert.equal(w.ccExactManualCredit(link,1,credit),false);
});
test('failed movie batch leaves later cards queued across refresh and rejects stale turns',async()=>{
 const html=read('index.html'),requests=[];
 let cards=[],turn=10;
 const remoteRoomRef={child:()=>({transaction:(update,finish)=>requests.push({update,finish})})};
 const c=context({remoteRoomRef,remoteRoomCode:'ABC234',remotePlayerIndex:0,applyingRemoteState:false,
  wholeCageContext:()=>({turnStartedAt:turn,gameId:'g'}),wholeCageContextCurrent:x=>!!x,skipTurnStartMs:turn,
  getBoardData:()=>({nodes:cards}),structuredClone,movieCardKey:x=>x,setOnlineMessage:()=>{},
  refreshConnectionState:async()=>{cards=[]}});
 vm.runInContext(html.slice(html.indexOf('let movieAddCommittedIds'),html.indexOf('function centerOnNode(nodeObj)')),c);
 function add(id){cards.push({id,name:id});c.rememberPendingMovie(id);c.syncAddedMovieBoardNow()}
 add('A');add('B');assert.equal(requests.length,1);
 requests[0].finish(Error('offline'),false);await new Promise(r=>setImmediate(r));
 const state={turnStartedAt:10,currentPlayerIndex:0,bonusGameId:'g',board:{nodes:[{id:'C',name:'C'}]}};
 assert.equal(requests.length,2);
 assert.deepEqual(Array.from(requests[1].update(state).board.nodes,n=>n.id),['C','B']);
 assert.equal(requests[1].update({...state,turnStartedAt:11}),undefined);
 assert.equal(requests[1].update({...state,bonusGameId:'another'}),undefined);
});
test('extended search refreshes before checking and pauses when offline',async()=>{
 const holder={isConnected:true},button={isConnected:true};
 let click,reads=0,checks=0,offline=true;
 const c=context({document:{getElementById:()=>holder,addEventListener:(name,fn)=>{if(name==='click')click=fn}}});
 c.window.ccRefreshRoomEvidence=async()=>{reads++;return !offline};
 c.window.ccBoardQcVerifyConnections=()=>{checks++;return {results:[{checks:[{status:'confirmed'}]}]}};
 vm.runInContext(read('board-qc-online.js'),c);
 const start=async()=>{click({target:{closest:()=>button}});await new Promise(r=>setImmediate(r));assert.equal(button.disabled,false)};
 await start();assert.equal(checks,0);assert.match(holder.textContent,/unavailable/);
 offline=false;await start();assert.equal(reads,2);assert.equal(checks,1);assert.match(holder.textContent,/No unresolved/);
});


test('pre-save referee blocks proven errors only, including independently documented individual credits',()=>{
 const finding=(title,actor,year,type,endpoint)=>title==='A'&&actor==='Left'&&year===2001&&endpoint?{status:'incorrect',detail:'Documented missing appearance',source:'https://example.com/full-cast'}:null;
 assert.equal(checkBeforeSave(board,link,()=>null,()=>null,finding),'Documented missing appearance');
 assert.equal(checkBeforeSave(board,link,()=>null,()=>null,()=>null),'');
 assert.equal(checkBeforeSave(board,{...link,leftActor:'Nicolas Cage'},()=>null,()=>null,()=>null),'Nicolas Cage cannot be the connecting actor.');
});
test('referee researches a new link while another cast lookup is slow, then retains both',async()=>{
 let releaseSlow;const started=[],finished=[];
 const observe=createObserver({check:()=>({status:'inconclusive',credits:[]}),notify:()=>{},defer:work=>work(),research:async (credits,current,scope,entry)=>{started.push(entry.id);if(entry.id==='slow')await new Promise(resolve=>releaseSlow=resolve);return [];},record:(scope,entry)=>finished.push(entry.id)});
 observe('qa',{...board,connections:[{...link,id:'slow'},{...link,id:'fast'}]});
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(started,['slow','fast']);assert.deepEqual(finished,['fast']);releaseSlow();
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(finished,['fast','slow']);
});
