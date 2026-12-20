/* Cage Connection Board QC and shared cast confirmations. No board or score writes. */
(function () {
  'use strict';
  const menu = document.querySelector('.tools-menu-panel');
  if (!menu || document.getElementById('ccBoardQcOpen')) return;
  const btn = document.createElement('button');
  btn.id = 'ccBoardQcOpen';
  btn.type = 'button';
  btn.textContent = 'Verify the Entire Board';
  const separator = menu.querySelector('.tools-submenu-divider');
  if (separator) menu.insertBefore(btn, separator);
  else menu.prepend(btn);

  const css = document.createElement('style');
  css.textContent = [
    '#ccBoardQcOverlay{position:fixed;inset:0;z-index:30000;background:rgba(0,0,0,.78);display:flex;justify-content:center;align-items:center;padding:16px}',
    '#ccBoardQcDialog{width:min(680px,100%);max-height:min(84vh,840px);overflow:auto;color:#fff5e8;background:linear-gradient(130deg,#3b2919,#120e0a 82%);border:1px solid #cba355;border-radius:12px;padding:20px;box-shadow:0 15px 60px #000c;font:22px/1.4 system-ui,sans-serif}',
    '#ccBoardQcDialog *{font-size:inherit}',
    '#ccBoardQcDialog input,#ccBoardQcDialog input::file-selector-button{font:inherit}',
    '#ccBoardQcDialog h2{font-family:Georgia,serif;font-weight:bold;letter-spacing:.03em;color:#eac06e;margin:0}',
    '#ccBoardQcDialog h3{font-family:Georgia,serif;font-weight:600;color:#f0c776;margin:12px 0 5px}',
    '#ccBoardQcDialog p,#ccBoardQcDialog li{color:#fff3df;margin:6px 0}',
    '#ccBoardQcDialog .ccqc-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid #997744;padding-bottom:12px}',
    '#ccBoardQcDialog button{background:#302116;border:1px solid #cba355;color:#fff;border-radius:5px;padding:7px 10px;font:inherit;cursor:pointer;text-align:left}',
    '#ccBoardQcDialog button:hover{background:#58402b}',
    '#ccBoardQcDialog button:focus-visible{outline:2px solid #ffe5a8}',
    '#ccBoardQcDialog .ccqc-stats{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}',
    '#ccBoardQcDialog .ccqc-stat{flex:1 1 100px;border:1px solid #795d38;border-radius:7px;text-align:center;padding:8px}',
    '#ccBoardQcDialog .ccqc-stat strong{display:block;color:#f0c776}',
    '#ccBoardQcDialog .ccqc-issue{background:#1c150f;border:1px solid #695236;border-radius:6px;padding:10px;margin:7px 0}',
    '#ccBoardQcDialog .ccqc-issue button{margin:6px 5px 0 0}',
    '#ccBoardQcDialog .ccqc-muted{color:#e1d0b4}',
    '#ccBoardQcDialog .ccqc-credit{border-top:1px solid #695236;margin-top:8px;padding-top:8px;overflow-wrap:anywhere}',
    '#ccBoardQcDialog .ccqc-credit a{color:#ffe5a8}',
    '#ccBoardQcDialog .ccqc-credit summary{cursor:pointer}',
    '#ccBoardQcDialog .ccqc-credit input{box-sizing:border-box;display:block;width:100%;max-width:28rem;margin:4px 0;padding:6px;font:inherit}',
    '#ccBoardQcDialog .ccqc-ok{color:#a9dc9e}',
    '#ccBoardQcDialog .ccqc-warning{color:#f3ce7e}',
    '#ccBoardQcDialog .ccqc-verdict{line-height:1.35}',
    '@media(max-width:600px){#ccBoardQcDialog{padding:13px}#ccBoardQcDialog h2{flex-basis:100%}}'
  ].join('\n');
  document.head.appendChild(css);

  const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function dist(a,b,max) {
    if (Math.abs(a.length-b.length)>max) return max+1;
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      let curr=[i],rowMin=i;
      for(let j=1;j<=b.length;j++){
        curr[j]=Math.min(curr[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
        rowMin=Math.min(rowMin,curr[j]);
      }
      if(rowMin>max)return max+1;
      prev=curr;
    }
    return prev[b.length];
  }
  function scan() {
    const board=typeof getBoardData==='function' ? getBoardData() : {nodes:[],connections:[]};
    const movies=Array.isArray(board.nodes)?board.nodes:[];
    const links=Array.isArray(board.connections)?board.connections:[];
    const byId=new Map(movies.map(n=>[String(n.id),n]));
    const issues=[], warnings=[], appearances=new Map(), ids=new Map(), pairs=new Map(), endpointsByLink=new Map();
    const degrees=new Map(movies.map(n=>[String(n.id),0]));
    const neighbor=new Map(movies.map(n=>[String(n.id),[]]));
    const addIssue=(title,detail,targets)=>issues.push({title,detail,targets:targets||[]});
    function recordActor(production,actor,linkId) {
      if(!production || !String(actor||'').trim()) return;
      const p=norm(production),a=norm(actor),key=p+'|'+a;
      if(!appearances.has(key))appearances.set(key,{production,actor,links:new Set()});
      appearances.get(key).links.add(linkId);
    }
    links.forEach((c,i)=>{
      const lid=String(c.id||'');
      const a=byId.get(String(c.aId)),b=byId.get(String(c.bId));
      if (!lid) addIssue('Missing stored connection ID','Connection #'+(i+1)+' has no stable ID.',[a?.name,b?.name]);
      else if(ids.has(lid))addIssue('Duplicate stored connection ID','Connections #'+(ids.get(lid)+1)+' and #'+(i+1)+' share an ID.',[a?.name,b?.name]);
      else ids.set(lid,i);
      if(!a||!b){addIssue('Connection references a missing movie','Connection #'+(i+1)+' has a missing endpoint.',[a?.name,b?.name]);return;}
      if(String(a.id)===String(b.id))addIssue('Self-connection',a.name+' connects to itself.',[a.name]);
      const key=[String(a.id),String(b.id)].sort().join('|');
      if(pairs.has(key))addIssue('Duplicate movie pair',a.name+' ↔ '+b.name+' is stored more than once.',[a.name,b.name]);
      else pairs.set(key,i);
      degrees.set(String(a.id),(degrees.get(String(a.id))||0)+1);
      degrees.set(String(b.id),(degrees.get(String(b.id))||0)+1);
      neighbor.get(String(a.id)).push(String(b.id));
      neighbor.get(String(b.id)).push(String(a.id));
      const linkKey=lid||'#'+i;
      endpointsByLink.set(linkKey,[a.name,b.name]);
      if(c.type==='shared'){
        if(typeof window.ccSequelMatch==='function' && window.ccSequelMatch(a.name,b.name,c)){
          warnings.push({title:'Tsk, tsk! Sequel match',detail:c.sharedActor+' connects '+a.name+' and '+b.name+'. Perfectly legal, of course.',targets:[a.name,b.name]});
        }
        recordActor(a.name,c.sharedActor,linkKey);recordActor(b.name,c.sharedActor,linkKey);
        if(!norm(c.sharedActor))addIssue('Missing shared actor',a.name+' ↔ '+b.name+' has an empty actor field.',[a.name,b.name]);
      }else{
        if(!norm(c.bridgeTitle)||!norm(c.leftActor)||!norm(c.rightActor))
          addIssue('Incomplete bridge',a.name+' ↔ '+b.name+' is missing a bridge title or actor.',[a.name,b.name]);
        recordActor(a.name,c.leftActor,linkKey);
        recordActor(b.name,c.rightActor,linkKey);
      }
    });
    const repeated=[];
    for (const v of appearances.values())if(v.links.size>1){
      repeated.push(v);addIssue('Actor reused from one production',v.actor+' appears in '+v.production+' on '+v.links.size+' connections.',[...v.links].flatMap(id=>endpointsByLink.get(id)||[]));
    }
    // Cage-film reuse is prohibited; non-Cage production reuse is etiquette only.
    // Count a board node once even when several connections meet there.
    const cageTitles=new Set((typeof BUILT_IN_TITLES!=='undefined'?BUILT_IN_TITLES:[])
      .concat(typeof extraKnownMovieTitles!=='undefined'?extraKnownMovieTitles:[])
      .map(norm));
    const boardTitles=new Set(movies.map(n=>norm(n.name)).filter(Boolean));
    const usesByTitle=new Map();
    function recordUse(title,kind,connectionId,productionId) {
      const key=norm(title);
      if(!key)return;
      if(!usesByTitle.has(key))usesByTitle.set(key,{title,uses:[]});
      usesByTitle.get(key).uses.push({kind,connectionId,productionId:productionId||''});
    }
    for(const movie of movies)recordUse(movie.name,'board',String(movie.id),'');
    for(const link of links)if(link.type==='bridge') {
      // One bridge production per link, regardless of its two actors.
      const identity=[link.bridgeProductionId,link.bridgeMediaType,link.bridgeYear]
        .map(x=>String(x||'').trim()).filter(Boolean).join('|');
      recordUse(link.bridgeTitle,'bridge',String(link.id||''),identity);
    }
    for(const item of usesByTitle.values()) {
      const total=item.uses.length;
      if(total<2)continue;
      const bridges=item.uses.filter(x=>x.kind==='bridge');
      const boards=item.uses.filter(x=>x.kind==='board');
      const cageFilm=cageTitles.has(norm(item.title))||boardTitles.has(norm(item.title));
      // Titles alone are not enough to distinguish, for example, the
      // Entourage television series from the 2015 theatrical film.
      const distinctIds=new Set(item.uses.map(x=>x.productionId).filter(Boolean));
      const ambiguous=distinctIds.size>1 || (distinctIds.size>0&&item.uses.some(x=>!x.productionId));
      if(ambiguous) {
        warnings.push({title:'Production identity needs review',detail:item.title+
          ' appears '+total+' times under a shared title, but production identifiers differ or are missing. Confirm whether these refer to the same film or television program.',targets:[...new Set(item.uses.flatMap(use=>use.kind==='board'?[item.title]:(endpointsByLink.get(use.connectionId)||[])))]});
        continue;
      }
      if(boards.length>1) {
        warnings.push({title:'Tsk, tsk! Repeated board movie',
          detail:item.title+' is on the board '+boards.length+' times. Duplicate movie cards are not allowed.',
          targets:[...new Set(item.uses.flatMap(use=>use.kind==='board'?[item.title]:(endpointsByLink.get(use.connectionId)||[])))]});
      }
      if(cageFilm && bridges.length) {
        addIssue('Prohibited Cage movie reuse',item.title+' appears '+total+
          ' times as a board movie or bridge. A Nicolas Cage movie may not also be reused as a bridge.',[...new Set(item.uses.flatMap(use=>use.kind==='board'?[item.title]:(endpointsByLink.get(use.connectionId)||[])))]);
      } else if(bridges.length>1) {
        warnings.push({title:'Questionable Etiquette — repeated production',
          detail:item.title+' has been used '+bridges.length+
          ' times. Perfectly legal, of course. One does wonder whether you have seen any other films.'+
          (!distinctIds.size?' Confirm that these refer to the same production, not different works sharing a title.':''),
          targets:[...new Set(item.uses.flatMap(use=>use.kind==='board'?[item.title]:(endpointsByLink.get(use.connectionId)||[])))]});
      }
    }
    const groups=new Map();
    for (const v of appearances.values()){
      const p=norm(v.production);if(!groups.has(p))groups.set(p,[]);
      groups.get(p).push(v);
    }
    const warned=new Set();
    for(const g of groups.values())for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){
      const a=norm(g[i].actor),b=norm(g[j].actor);
      if(a===b||a.length<7||b.length<7)continue;
      const as=a.split(' '),bs=b.split(' ');
      if(as.length<2||bs.length<2||as[0]!==bs[0]||dist(a,b,2)>2)continue;
      const key=[a,b].sort().join('|')+'|'+norm(g[i].production);
      if(warned.has(key))continue;
      warned.add(key);
      warnings.push({title:'Possible spelling variant',detail:g[i].production+': '+g[i].actor+' / '+g[j].actor+'. Check whether these are the same person.',targets:[...g[i].links,...g[j].links].flatMap(id=>endpointsByLink.get(id)||[])});
    }
    const isolated=movies.filter(n=>!degrees.get(String(n.id)));
    const branches=movies.filter(n=>(degrees.get(String(n.id))||0)>2);
    if(branches.length)addIssue('Branching movies',branches.map(n=>n.name+' ('+degrees.get(String(n.id))+' links)').join('; '),branches.map(n=>n.name));
    const visited=new Set(), components=[];
    for(const movie of movies){
      const id=String(movie.id);if(visited.has(id))continue;
      const pending=[id],part=[];visited.add(id);
      while(pending.length){
        const current=pending.pop();part.push(current);
        for(const other of neighbor.get(current)||[])if(!visited.has(other)){visited.add(other);pending.push(other);}
      }
      components.push(part);
    }
    const cyclic=[];
    for(const part of components){
      const edgeCount=part.reduce((sum,id)=>sum+(degrees.get(id)||0),0)/2;
      if(edgeCount>=part.length && part.length>0)cyclic.push(part);
    }
    if(cyclic.length)addIssue('Circular connection(s)',cyclic.length+' component(s) contain a loop. This is a layout warning, not necessarily an invalid play.',cyclic.flatMap(part=>part.slice(0,2).map(id=>byId.get(id)?.name)));
    if(isolated.length)warnings.push({title:'Unconnected movies',detail:isolated.length+' board movie(s) have no links.',targets:isolated.map(n=>n.name)});
    const connectedParts=components.filter(part=>part.some(id=>(degrees.get(id)||0)>0));
    if(connectedParts.length>1){
      const chains=connectedParts.map((part,index)=>{
        const endpoints=part.filter(id=>degrees.get(id)===1)
          .map(id=>byId.get(id)?.name).filter(Boolean).sort((a,b)=>a.localeCompare(b));
        return {number:index+1,size:part.length,endpoints};
      });
      warnings.push({
        title:'Separate movie chains',
        detail:connectedParts.length+' independent connected chains are present. The movies listed below are actual endpoints (not arbitrary representatives). This is informational, not an error.',
        chains,
        targets:chains.flatMap(chain=>chain.endpoints)
      });
    }
    const ends=movies.filter(n=>degrees.get(String(n.id))===1);
    return {movies,links,components,ends,issues,warnings,repeated};
  }
  // Cast checks use the same in-game combined cast lookup as Cage Check.
  // Missing records are UNVERIFIED; absent actors in a list are REVIEW, not
  // conclusive proof of an invalid play (credits can be incomplete).
  const confirmationStorageKey='cage-connection-qc-credit-confirmations-v1';
  function readConfirmations() {
    try {
      return new Map(JSON.parse(localStorage.getItem(confirmationStorageKey)||'[]'));
    } catch {
      return new Map();
    }
  }
  function creditSource(value) {
    try {
      const url=new URL(value);
      if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)return url.href;
    } catch {
      // The form describes the accepted URL formats.
    }
    return '';
  }
  function confirmationRoom() {
    if(typeof remoteRoomRef==='undefined'||!remoteRoomRef||typeof firebase==='undefined')return null;
    const uid=firebase.auth().currentUser?.uid;
    return uid ? {ref:remoteRoomRef,uid} : null;
  }
  // A cast appearance belongs to a production, independently of the board link.
  // Legacy bridge records without a production identifier or a year/type stay exact.
  function permanentCreditKey(title,actor,endpoint,productionId,mediaType,year) {
    if(!norm(title)||!creditActorNorm(actor)||norm(actor)==='nicolas cage')return null;
    const type=String(mediaType||'').toLowerCase();
    const kind=['film','movie'].includes(type)?'film':['tv','series','tv series','television','tvseries','show'].includes(type)?'tv':'';
    const identity=endpoint?['cage-catalog',norm(title)]:
      productionId?['production-id',String(productionId),norm(title)]:
      kind&&Number.isInteger(Number(year))&&Number(year)>=1800?['dated',norm(title),kind,Number(year)]:null;
    return identity?JSON.stringify(['permanent-cast-v1',...identity,creditActorNorm(actor)]):null;
  }
  function legacyPermanentKey(key) {
    try {
      const p=JSON.parse(key);
      if(!Array.isArray(p))return null;
      if(p[0]==='permanent-cast-v1'&&['cage-catalog','production-id','dated'].includes(p[1]))return key;
      if(p[0]==='legacy-cast-v1'&&p.length===3)return key;
      if(p[0]==='automatic-permanent-v1'||(p[0]==='confirmed-bridge-pair-v1'&&p.length===5))return key;
      if(p[0]==='auto-cast-v2'){
        const tuple=p[5];
        const link=Array.isArray(tuple)&&typeof getBoardData==='function'?getBoardData().connections?.find(c=>String(c.id)===String(tuple[0])):null;
        const endpoint=link&&(link.type==='shared'||tuple[4]===0||tuple[4]===3);
        const stable=permanentCreditKey(p[1],p[2],endpoint,tuple?.[5],p[4],p[3]);
        return stable?stable.replace('permanent-cast-v1','automatic-permanent-v1'):JSON.stringify(['legacy-cast-v1',norm(p[1]),creditActorNorm(p[2])]);
      }
      if(p.length!==13||!['shared','bridge'].includes(p[5]))return null;
      const bridge=p[5]!=='shared'&&(p[7]===1||p[7]===2);
      return permanentCreditKey(p[8],p[9],!bridge,p[10],p[11],p[12]) || (bridge&&norm(p[8])&&creditActorNorm(p[9]) ? JSON.stringify(['legacy-cast-v1',norm(p[8]),creditActorNorm(p[9])]) : null);
    }catch{return null;}
  }
  function bridgePairCreditKey(title,leftActor,rightActor,actor){
    const left=creditActorNorm(leftActor),right=creditActorNorm(rightActor),who=creditActorNorm(actor);
    if(!norm(title)||!left||!right||left===right||![left,right].includes(who))return null;
    return JSON.stringify(['confirmed-bridge-pair-v1',norm(title),...[left,right].sort(),who]);
  }
  function collectLegacyBridgePairs(records){
    const groups=new Map(),result=new Map();
    for(const [key,value] of records){
      try{
        const p=JSON.parse(key),source=creditSource(typeof value==='string'?value:value?.source);
        if(!source||!Array.isArray(p))continue;
        const auto=p[0]==='auto-cast-v2'&&Array.isArray(p[5]);
        if(!auto&&(p.length!==13||p[5]!=='bridge'))continue;
        const [id,version,slot,title,actor]=auto?
          [p[5][0],p[5][3],p[5][4],p[1],p[2]]:[p[0],p[6],p[7],p[8],p[9]];
        if(!id||![1,2].includes(slot)||!norm(title)||!creditActorNorm(actor))continue;
        const groupKey=JSON.stringify([id,version,norm(title)]);
        if(!groups.has(groupKey))groups.set(groupKey,new Map());
        const group=groups.get(groupKey);
        if(!group.has(slot))group.set(slot,{title,actor,source});
      }catch{}
    }
    for(const group of groups.values()){
      const left=group.get(1),right=group.get(2);
      if(!left||!right)continue;
      const lk=bridgePairCreditKey(left.title,left.actor,right.actor,left.actor);
      const rk=bridgePairCreditKey(left.title,left.actor,right.actor,right.actor);
      if(lk&&rk){result.set(lk,left.source);result.set(rk,right.source);}
    }
    return result;
  }
  const permanentStorageKey='cage-connection-permanent-credit-confirmations-v1';
  function permanentStorageForUser(){return permanentStorageKey+'-'+(confirmationRoom()?.uid||'offline');}
  function readPermanentCredits(){
    try{return new Map(JSON.parse(localStorage.getItem(permanentStorageForUser())||'[]'));}
    catch{return new Map();}
  }
  function retainPermanentCredits(records){
    const permanent=readPermanentCredits();
    const combined=new Map([...records,...collectLegacyBridgePairs(records)]);
    for(const [key,value] of combined){
      const stable=legacyPermanentKey(key),source=creditSource(typeof value==='string'?value:value?.source);
      if(stable&&source&&!permanent.has(stable))permanent.set(stable,source);
    }
    try{localStorage.setItem(permanentStorageForUser(),JSON.stringify([...permanent]));}catch{}
    permanentCache=permanent;permanentCacheScope=permanentStorageForUser();
    return permanent;
  }
  function forgetPermanentCredit(key){
    const stable=legacyPermanentKey(key);
    if(!stable)return;
    const permanent=readPermanentCredits();
    permanent.delete(stable);
    permanentCache=permanent;permanentCacheScope=permanentStorageForUser();
    try{localStorage.setItem(permanentStorageForUser(),JSON.stringify([...permanent]));}catch{}
  }
  let permanentCache=null, permanentCacheScope=null;
  let libraryUid=null, libraryCredits=new Map(), libraryLoaded=false;
  function libraryRef(uid){return firebase.database().ref('castCreditLibrary').child(uid);}
  async function loadCreditLibrary(room,records){
    if(libraryUid!==room.uid){libraryUid=room.uid;libraryCredits=new Map();libraryLoaded=false;}
    const uid=room.uid;
    try{
      const snapshot=await withFirebaseTimeout(libraryRef(uid).once('value'));
      if(confirmationRoom()?.uid!==uid)return;
      const saved=new Map(Object.values(snapshot.val()||{}).filter(r=>r?.key&&creditSource(r.source)).map(r=>[r.key,r.source]));
      const retained=retainPermanentCredits(records);
      const updates={};
      for(const [key,source] of retained){
        if(saved.has(key))continue;
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
        const id=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
        updates[id]={key,source};
      }
      if(confirmationRoom()?.uid!==uid)return;
      if(Object.keys(updates).length)await withFirebaseTimeout(libraryRef(uid).update(updates));
      if(confirmationRoom()?.uid!==uid)return;
      for(const record of Object.values(updates))saved.set(record.key,record.source);
      libraryCredits=saved;libraryLoaded=true;
    }catch{libraryLoaded=false;}
  }
  async function saveLibraryCredit(room,key,source){
    const stable=legacyPermanentKey(key);
    if(!stable)return;
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable));
    const id=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    if(confirmationRoom()?.uid!==room.uid)return;
    if(source){await withFirebaseTimeout(libraryRef(room.uid).child(id).set({key:stable,source}));libraryCredits.set(stable,source);}
    else {await withFirebaseTimeout(libraryRef(room.uid).child(id).remove());libraryCredits.delete(stable);}
  }
  function permanentSource(key){
    if(!key)return '';
    if(!permanentCache||permanentCacheScope!==permanentStorageForUser())permanentCache=retainPermanentCredits(readConfirmations());
    return creditSource((libraryUid===confirmationRoom()?.uid&&libraryCredits.get(key))||permanentCache.get(key));
  }
  let sharedRoom=null,sharedCredits=new Map(),openRequest=0,sharedStatus='';
  function sharedFor(key) {
    const room=confirmationRoom();
    return room?.ref===sharedRoom?.ref ? sharedCredits.get(key) : null;
  }
  async function loadSharedCredits(room) {
    const snapshot=await withFirebaseTimeout(room.ref.child('qcCreditConfirmations').once('value'));
    const credits=new Map();
    for(const [uid,records] of Object.entries(snapshot.val()||{})){
      for(const [entryId,record] of Object.entries(records||{})){
        const source=creditSource(record?.source);
        if(typeof record?.key!=='string'||!source)continue;
        const own=uid===room.uid;
        if(own||!credits.has(record.key))credits.set(record.key,{source,entryId,own});
      }
    }
    const ownCredits=new Map([...credits].filter(([,record])=>record.own));
    retainPermanentCredits(ownCredits);
    await loadCreditLibrary(room,ownCredits);
    return credits;
  }
  // Reuse the existing room confirmation schema and membership rules.
  // Automatic evidence uses its own key namespace, never overwrites a manual attestation.
  let autoRoomRef=null, autoRoomCredits=null;
  function automaticCreditKey(credit,link,slot) {
    // Do not reuse an undated or untyped production across different links.
    return JSON.stringify(['auto-cast-v2',credit.title,credit.actor,credit.year??null,credit.type??null,
      credit.year&&credit.type ? null : [link?.id,link?.aId,link?.bId,link?.editVersion??0,slot,link?.bridgeProductionId??null]]);
  }
  function automaticRoomContext() {
    const room=confirmationRoom();
    if (!room) { autoRoomRef=null; autoRoomCredits=null; return null; }
    if (autoRoomRef!==room.ref || !autoRoomCredits) {
      autoRoomRef=room.ref;
      // An unavailable room must not cause hundreds of repeated reads or writes.
      autoRoomCredits=loadSharedCredits(room).then(credits=>{
        const current=confirmationRoom();
        if(current?.ref!==room.ref||current.uid!==room.uid)return null;
        if(autoRoomCredits===pending){sharedRoom=room;sharedCredits=credits;}
        return credits;
      }).catch(()=>null);
      const pending=autoRoomCredits;
    }
    return {room,credits:autoRoomCredits};
  }
  window.ccRefereeReadSharedCredit=async (credit,link,slot)=>{
    const context=automaticRoomContext();
    if(!context)return null;
    const credits=await context.credits;
    if(confirmationRoom()?.ref!==context.room.ref)return null;
    const stable=permanentCreditKey(credit.title,credit.actor,link?.type==='shared'||slot===0||slot===3,link?.bridgeProductionId,credit.type,credit.year);
    return credits?.get(automaticCreditKey(credit,link,slot))?.source||permanentSource(stable?.replace('permanent-cast-v1','automatic-permanent-v1'))||null;
  };
  window.ccRefereeSaveSharedCredit=async (credit,source,isCurrent,link,slot)=>{
    const context=automaticRoomContext();
    source=creditSource(source);
    if(!context||!source||!isCurrent())return false;
    const key=automaticCreditKey(credit,link,slot),credits=await context.credits;
    if(!credits||confirmationRoom()?.ref!==context.room.ref||!isCurrent())return false;
    if(credits.has(key))return true;
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
    const entryId=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
    if(confirmationRoom()?.ref!==context.room.ref||!isCurrent())return false;
    await withFirebaseTimeout(context.room.ref.child('qcCreditConfirmations').child(context.room.uid).child(entryId).set({key,source}));
    credits.set(key,{source,entryId,own:true});
    const stable=permanentCreditKey(credit.title,credit.actor,link?.type==='shared'||slot===0||slot===3,link?.bridgeProductionId,credit.type,credit.year);
    const libraryKey=stable?stable.replace('permanent-cast-v1','automatic-permanent-v1'):key;
    retainPermanentCredits([[libraryKey,source]]);
    try{await saveLibraryCredit(context.room,libraryKey,source);}catch{libraryLoaded=false;}
    return true;
  };
  window.ccRefreshRoomEvidence=async ()=>{
    const room=confirmationRoom(), request=openRequest;
    if(!room)return typeof remoteRoomRef==='undefined'||!remoteRoomRef;
    let credits;
    try { credits=await loadSharedCredits(room); } catch { return false; }
    const current=confirmationRoom();
    if(request!==openRequest||current?.ref!==room.ref||current.uid!==room.uid)return false;
    sharedRoom=room;
    sharedCredits=credits;
    if(autoRoomRef===room.ref)autoRoomCredits=Promise.resolve(credits);
    sharedStatus='';
    return true;
  };
  window.ccExactManualCredit=(link,slot,credit)=>{
    if(!link?.id||typeof getBoardData!=='function'||creditNeedsReview(credit.title,credit.actor))return false;
    const nodes=getBoardData().nodes;
    const name=id=>nodes.find(n=>String(n.id)===String(id))?.name;
    const a=name(link.aId),b=name(link.bId);
    if(!a||!b)return false;
    const key=JSON.stringify([link.id,link.aId,link.bId,a,b,link.type,link.editVersion??0,slot,
      credit.title,credit.actor,link.bridgeProductionId??null,link.bridgeMediaType??null,link.bridgeYear??null]);
    const stable=legacyPermanentKey(key);
    return !!(sharedFor(key)?.source||creditSource(readConfirmations().get(key))||(stable?.startsWith('["permanent-cast-v1"')&&permanentSource(stable)));
  };
  async function shareSavedLibraryCredits(room){
    try{
      const credits=verifyConnections().results.flatMap(link=>link.checks).filter(check=>check.status==='confirmed'&&!check.shared&&check.source&&check.detail.includes('Saved credit library'));
      const updates={};
      for(const check of credits){
        const key=check.libraryRoomKey||check.key;
        if(!key||sharedFor(key))continue;
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
        const id=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
        updates[id]={key,source:check.source};
      }
      if(confirmationRoom()?.ref!==room.ref||confirmationRoom()?.uid!==room.uid||!Object.keys(updates).length)return;
      const currentKeys=new Set(verifyConnections().results.flatMap(link=>link.checks).filter(check=>check.status==='confirmed'&&check.detail.includes('Saved credit library')).map(check=>check.libraryRoomKey||check.key));
      const current=Object.fromEntries(Object.entries(updates).filter(([,record])=>currentKeys.has(record.key)));
      if(Object.keys(current).length)await withFirebaseTimeout(room.ref.child('qcCreditConfirmations').child(room.uid).update(current));
    }catch{}
  }
  async function openQc() {
    window.ccRefereeObserveBoard?.();
    const request=++openRequest,room=confirmationRoom();
    let credits=new Map(),status='';
    if(room){
      try { credits=await loadSharedCredits(room); }
      catch { status='Room confirmations could not be loaded. Reopen Verify the Entire Board to try again.'; }
    }
    if(request!==openRequest||(room?.ref!==confirmationRoom()?.ref))return;
    sharedRoom=room;
    sharedCredits=credits;
    if(room&&autoRoomRef===room.ref&&!status)autoRoomCredits=Promise.resolve(credits);
    sharedStatus=status;
    show();
    if(room&&!status)void shareSavedLibraryCredits(room);
  }
  // Title-specific evidence from distributors and film archives.
  const publishedCastEvidence = [
    { title:'Pulp Fiction', year:1994, actors:['John Travolta','Steve Buscemi'],
      source:'https://www.paramountplus.com/movies/video/z4Wcy_zue5VXNhCs_oVCqmxQtiz4SMc3/' },
    { title:'The Catcher Was a Spy', year:2018, actors:['Giancarlo Giannini','Guy Pearce'],
      source:'https://www.paramount.com/movies/the-catcher-was-a-spy' },
    { title:'Little Bone Lodge', year:2023, actors:['Sadie Soverall','Joely Richardson'],
      source:'https://scfilmsinternational.com/current-films-live-action-titles/little-bone-lodge/' },
    { title:'Longlegs', year:2024, actors:['Maika Monroe'],
      source:'https://www.neonrated.com/film/longlegs' },
    { title:'Between Worlds', year:2018, actors:['Penelope Mitchell','Franka Potente'],
      source:'https://watch.afi.com/movie/between-worlds-1' },
    { title:'R.I.P.D. 2: Rise of the Damned', year:2022, actors:['Penelope Mitchell','Richard Brake'],
      source:'https://www.universalpicturesathome.com/movies/ripd-2-rise-of-the-damned' },
    { title:'Never on Tuesday', year:1989, actors:['Emilio Estevez','Charlie Sheen','Judd Nelson'],
      source:'https://fest.afi.com/1989/u-s-independent-cinema-1989/never-on-tuesday/' },
    { title:'Wild at Heart', year:1990, actors:['Laura Dern','Sherilyn Fenn','Willem Dafoe','J. E. Freeman'],
      source:'https://www.criterion.com/films/35257-wild-at-heart' },
    { title:'Windtalkers', year:2002, actors:['Mark Ruffalo'],
      source:'https://catalog.afi.com/Film/62640-WINDTALKERS' },
    { title:'Brawl in Cell Block 99', year:2017, actors:['Jennifer Carpenter','Marc Blucas'],
      source:'https://www.netflix.com/title/80208328' },
    { title:'Avatar: The Way of Water', year:2022, actors:['Kate Winslet'],
      source:'https://www.avatar.com/movies/avatar-the-way-of-water' }
  ];

  // Source-backed evidence imported from the December board audit. No room data is changed.
  publishedCastEvidence.push(...[
  {
    "title": "Swing Vote",
    "year": 2008,
    "actors": [
      "Nathan Lane"
    ],
    "source": "https://d23.com/a-to-z/swing-vote-film/",
    "requireYear": false
  },
  {
    "title": "Swing Vote",
    "year": 2008,
    "actors": [
      "Amber Midthunder"
    ],
    "source": "https://www.moviefone.com/movie/swing-vote/30067/credits/",
    "requireYear": false
  },
  {
    "title": "Dream Scenario",
    "year": 2023,
    "actors": [
      "Amber Midthunder"
    ],
    "source": "https://frenetic.ch/media/films/1263/pro/DREAM-SCENARIO-presskit-de.pdf#page=15",
    "requireYear": false
  },
  {
    "title": "Django Unchained",
    "year": 2012,
    "actors": [
      "Michael Parks"
    ],
    "source": "https://digitalcollections.oscars.org/digital/api/collection/p15759coll9/id/6759/download#page=1",
    "requireYear": false
  },
  {
    "title": "Astronaut",
    "year": 2019,
    "actors": [
      "Colm Feore",
      "Lyriq Bent"
    ],
    "source": "https://tv.apple.com/us/movie/astronaut/umc.cmc.44ydyzwu382uo228mclq73795",
    "requireYear": false
  },
  {
    "title": "The Iron Lady",
    "year": 2011,
    "actors": [
      "Michael Pennington"
    ],
    "source": "https://digitalcollections.oscars.org/digital/api/collection/p15759coll9/id/6744/download#page=35",
    "requireYear": false
  },
  {
    "title": "The Iron Lady",
    "year": 2011,
    "actors": [
      "Meryl Streep"
    ],
    "source": "https://www.bfi.org.uk/film/bd4e01d3-8956-5f47-a84c-54ad01a7a554/the-iron-lady",
    "requireYear": false
  },
  {
    "title": "Cafe Society",
    "year": 1995,
    "actors": [
      "Lara Flynn Boyle",
      "John Spencer"
    ],
    "source": "https://www.quinzaine-cineastes.fr/en/film/cafe-society",
    "requireYear": true
  },
  {
    "title": "Corner Gas: The Movie",
    "year": 2014,
    "actors": [
      "Will Sasso"
    ],
    "source": "https://www.primevideo.com/detail/0O7269EPRFJ4U38LOJ9DP0RWLR",
    "requireYear": false
  },
  {
    "title": "Suicide Squad",
    "year": 2016,
    "actors": [
      "Alain Moussi"
    ],
    "source": "https://www.femalefirst.co.uk/movies/alain-moussi-exclusive-interview-fitness-career-new-movie-jiu-jitsu-1272498.html",
    "requireYear": false
  },
  {
    "title": "They All Laughed",
    "year": 1981,
    "actors": [
      "Tzi Ma"
    ],
    "source": "https://watch.plex.tv/en-GB/movie/they-all-laughed/credits",
    "requireYear": false
  },
  {
    "title": "Wrestling Ernest Hemingway",
    "year": 1993,
    "actors": [
      "Adam Arkin"
    ],
    "source": "https://pro.imdb.com/title/tt0108596/",
    "requireYear": false
  },
  {
    "title": "World Trade Center",
    "year": 2006,
    "actors": [
      "Jay Acovone"
    ],
    "source": "https://www.vollfilm.com/jay-acovone",
    "requireYear": false
  },
  {
    "title": "Hot Shots! Part Deux",
    "year": 1993,
    "actors": [
      "Aaron Eckhart"
    ],
    "source": "https://en.wikipedia.org/wiki/Aaron_Eckhart#Film",
    "requireYear": false
  },
  {
    "title": "The Dark Knight Rises",
    "year": 2012,
    "actors": [
      "Ronnie Gene Blevins"
    ],
    "source": "https://www.imdb.com/title/tt1345836/characters/nm1237235/",
    "requireYear": false
  },
  {
    "title": "Distorted",
    "year": 2018,
    "actors": [
      "Vicellous Shannon",
      "Vicellous Reon Shannon"
    ],
    "source": "https://entities.oclc.org/worldcat/entity/E39PBJppGh3qw7Cgx9HVyhbcfq.html",
    "requireYear": false
  },
  {
    "title": "Ocean's 12",
    "year": 2004,
    "actors": [
      "Mini Andén"
    ],
    "source": "https://www.imdb.com/title/tt0349903/characters/nm1068565/",
    "requireYear": false
  },
  {
    "title": "Ocean's Twelve",
    "year": 2004,
    "actors": [
      "Mini Andén"
    ],
    "source": "https://www.imdb.com/title/tt0349903/characters/nm1068565/",
    "requireYear": false
  },
  {
    "title": "Miracle Mile",
    "year": 1988,
    "actors": [
      "Diane Delano"
    ],
    "source": "https://www.imdb.com/title/tt0097889/fullcredits",
    "requireYear": false
  },
  {
    "title": "Rage",
    "year": 2014,
    "actors": [
      "Pasha D. Lychnikoff"
    ],
    "source": "https://www.cinema.com/film/13380/rage/cast.phtml",
    "requireYear": true
  },
  {
    "title": "Dr. T & the Women",
    "year": 2000,
    "actors": [
      "Tina Parker"
    ],
    "source": "https://cinema.com/film/4356/dr-t-and-the-women/cast.phtml",
    "requireYear": false
  },
  {
    "title": "Local Color",
    "year": 2006,
    "actors": [
      "Ron Perlman",
      "Ron Pearlman"
    ],
    "source": "https://pro.imdb.com/title/tt0472126/",
    "requireYear": true
  },
  {
    "title": "Kick-Ass",
    "year": 2010,
    "actors": [
      "Aaron Taylor Johnson"
    ],
    "source": "https://lionsgatelimited.com/products/kick-ass-4k-steelbook?variant=42900244234351",
    "requireYear": false
  },
  {
    "title": "Anna Karenina",
    "year": 2012,
    "actors": [
      "Bill Skarsgård"
    ],
    "source": "https://www.imdb.com/title/tt1781769/fullcredits/",
    "requireYear": true
  },
  {
    "title": "Sympathy for the Devil",
    "year": 2023,
    "actors": [
      "Kaiwi Lyman",
      "Kaiwi Lyman-Mersereau"
    ],
    "source": "https://fmdb.mov/en/people/968742-kaiwi-lyman",
    "requireYear": false
  },
  {
    "title": "Bullet to the Head",
    "year": 2012,
    "actors": [
      "Dana Gourrier"
    ],
    "source": "https://www.tvguide.com/movies/bullet-to-the-head/cast/2000161753/",
    "requireYear": false
  },
  {
    "title": "Funny People",
    "year": 2009,
    "actors": [
      "Sarah Silverman"
    ],
    "source": "https://www.metacritic.com/movie/funny-people/credits/",
    "requireYear": false
  },
  {
    "title": "The Girl with the Dragon Tattoo",
    "year": 2011,
    "actors": [
      "Julian Sands"
    ],
    "source": "https://www.rottentomatoes.com/m/the_girl_with_the_dragon_tattoo/cast-and-crew",
    "requireYear": true
  },
  {
    "title": "The Sorcerer's Apprentice",
    "year": 2010,
    "actors": [
      "Joe Lisi"
    ],
    "source": "https://www.moviefone.com/movie/the-sorcerers-apprentice/37197/credits/",
    "requireYear": false
  },
  {
    "title": "Two Jacks",
    "year": 2012,
    "actors": [
      "David Lipper"
    ],
    "source": "https://davidlipper.com/about-david/resume/",
    "requireYear": false
  },
  {
    "title": "Beverly Hills Cop: Axel F",
    "year": 2024,
    "actors": [
      "Christopher Matthew Cook"
    ],
    "source": "https://filmlovr.com/films/beverly-hills-cop-axel-f",
    "requireYear": false
  },
  {
    "title": "Adaptation",
    "year": 2002,
    "actors": [
      "John Malkovich"
    ],
    "source": "https://bfidatadigipres.github.io/big%20screen%20classics/2024/02/02/adaptation/",
    "requireYear": false
  },
  {
    "title": "Honeymoon in Vegas",
    "year": 1992,
    "actors": [
      "James Caan"
    ],
    "source": "https://catalog.afi.com/Film/59271-HONEYMOON-IN-VEGAS",
    "requireYear": false
  },
  {
    "title": "Mickey Blue Eyes",
    "year": 1999,
    "actors": [
      "James Caan",
      "Mark Margolis"
    ],
    "source": "https://www.tvguide.com/movies/mickey-blue-eyes/cast/2030134348/",
    "requireYear": false
  },
  {
    "title": "The Cotton Club",
    "year": 1984,
    "actors": [
      "Mark Margolis"
    ],
    "source": "https://www.imdb.com/title/tt0087089/fullcredits/",
    "requireYear": false
  },
  {
    "title": "Red Rock West",
    "year": 1993,
    "actors": [
      "Lara Flynn Boyle"
    ],
    "source": "https://www.fandango.com/red-rock-west-56576/cast-and-crew",
    "requireYear": false
  },
  {
    "title": "The Rock",
    "year": 1996,
    "actors": [
      "John Spencer"
    ],
    "source": "https://www.metacritic.com/movie/the-rock/credits/",
    "requireYear": false
  },
  {
    "title": "Reagan",
    "year": 2024,
    "actors": [
      "Mena Suvari",
      "Nick Searcy"
    ],
    "source": "https://cinema.com/film/22524/reagan/cast.phtml",
    "requireYear": false
  },
  {
    "title": "The Old Way",
    "year": 2023,
    "actors": [
      "Nick Searcy"
    ],
    "source": "https://www.fandango.com/the-old-way-2023-230506/cast-and-crew",
    "requireYear": false
  },
  {
    "title": "Sonny",
    "year": 2002,
    "actors": [
      "Mena Suvari"
    ],
    "source": "https://catalog.afi.com/Catalog/MovieDetails/62571",
    "requireYear": false
  },
  {
    "title": "Dog Eat Dog",
    "year": 2016,
    "actors": [
      "Omar Dorsey"
    ],
    "source": "https://www.tvguide.com/movies/dog-eat-dog/cast/2030162698/",
    "requireYear": false
  },
  {
    "title": "Django Unchained",
    "year": 2012,
    "actors": [
      "Omar Dorsey"
    ],
    "source": "https://wiki.tarantino.info/index.php/Django_Unchained/CastCredits",
    "requireYear": false
  },
  {
    "title": "Grindhouse",
    "year": 2007,
    "actors": [
      "Michael Parks"
    ],
    "source": "https://www.theguardian.com/film/2017/may/19/michael-park-obituary",
    "requireYear": false
  },
  {
    "title": "Snake Eyes",
    "year": 1998,
    "actors": [
      "Kevin Dunn"
    ],
    "source": "https://www.paramountmovies.com/movies/snake-eyes",
    "requireYear": true
  },
  {
    "title": "Mississippi Burning",
    "year": 1988,
    "actors": [
      "Kevin Dunn",
      "Willem Dafoe"
    ],
    "source": "https://catalog.afi.com/Film/58849-MISSISSIPPI-BURNING",
    "requireYear": false
  },
  {
    "title": "Astro Boy",
    "year": 2009,
    "actors": [
      "Nathan Lane"
    ],
    "source": "https://www.hkexnews.hk/listedco/listconews/sehk/2008/0728/ltn20080728204.pdf#page=18",
    "requireYear": true
  },
  {
    "title": "Grindhouse",
    "year": 2007,
    "actors": [
      "Quentin Tarantino",
      "Quinten Tarantino"
    ],
    "source": "https://www.imdb.com/title/tt0462322/characters/nm0000233/",
    "requireYear": false
  }
]);

  publishedCastEvidence.push({title:'Girl, Interrupted',year:1999,actors:['KaDee Strickland'],source:'https://www.imdb.com/title/tt0172493/characters/nm0834380/'});
  publishedCastEvidence.push(
    {title:'Bringing Out the Dead',year:1999,actors:['Ving Rhames','Mary Beth Hurt'],source:'https://watch.afi.com/movie/bringing-out-the-dead'},
    {title:'The Family Man',year:2000,actors:['Don Cheadle','Mary Beth Hurt'],source:'https://www.universalpicturesathome.com/movies/the-family-man'},
    {title:'Out of Sight',year:1998,actors:['Ving Rhames','Don Cheadle'],source:'https://www.universalpicturesathome.com/movies/out-of-sight'}
  );
  // Television evidence is kept separate from same-named films.
  const televisionCastEvidence = [
    {title:'Twin Peaks',years:[1990],actors:['Sherilyn Fenn','Julee Cruise','Julee Cruz'],source:'https://www.tvencyclopedia.org/tv-encyclopedia-17/twin-peaks'},
    {title:'Westworld',years:[2016],actors:['Kaiwi Lyman','Kaiwi Lyman-Mersereau'],source:'https://www.tvguide.com/celebrities/kaiwi-lyman/credits/3030533888/'}
  ];
  // Explicit name aliases only; do not automatically accept fuzzy matches.
  const creditActorAliases = new Map([
    ['makia monroe','Maika Monroe'],['jessica beil','Jessica Biel'],['emillio estevez','Emilio Estevez'],
    ['wes bently','Wes Bentley'],['shirley macclaine','Shirley MacLaine'],['lilli tomlin','Lily Tomlin'],
    ['ron pearlman','Ron Perlman'],['danny aliello','Danny Aiello'],['faye dunnaway','Faye Dunaway'],
    ['jeremy previn','Jeremy Piven'],['andy garica','Andy Garcia'],['oscar issac','Oscar Isaac'],
    ['christain bale','Christian Bale'],['brenden gleeson','Brendan Gleeson'],
    ['quinten tarantino','Quentin Tarantino'],['penelope mitchel','Penelope Mitchell'],['julee cruz','Julee Cruise']
  ]);
  const canonicalCreditActor=actor=>creditActorAliases.get(norm(actor))||actor;
  const creditActorNorm=actor=>norm(canonicalCreditActor(actor));
  window.ccCanonicalActorName=canonicalCreditActor;

  // Announced casting qualifies provisionally while a production is unreleased.
  const announcedCastEvidence = [
    {title:'Tangled Up in Blue',actors:['Quentin Tarantino','Sofia Boutella'],source:'https://www.screendaily.com/news/tangled-up-in-blue-starring-quentin-tarantino-and-kylie-minogue-starts-filming-in-wales/5218033.article'},
    {title:'Lords of War',year:2027,actors:['Laura Harrier'],source:'https://www2.snd-films.aws.m6.fr/lineup.pdf#page=3'}
  ];
  function announcedCastSource(title,actor,year,mediaType) {
    if (mediaType && !['film','movie'].includes(String(mediaType).toLowerCase())) return null;
    return announcedCastEvidence.find(item=>norm(item.title)===norm(title) &&
      (!item.year || !year || Number(year)===item.year) &&
      item.actors.some(name=>creditActorNorm(name)===creditActorNorm(actor)))?.source || null;
  }

  // These specific audit findings are inconclusive, not negative cast proofs.
  const creditReviewEvidence = [
    {title:'Homicide: Life on the Street',actors:['Clearance Giddens','Clarence Giddens'],source:'https://en.wikipedia.org/wiki/Clearance_Giddens#Filmography',detail:'A general filmography lists the series, but the specific appearance is not established.'},
    {title:'Spider-Man: Beyond the Spider-Verse',actors:['Andy Samberg'],source:'https://www.sonypicturesanimation.com/index.php/projects/films/spider-man-beyond-spider-verse',detail:'The appearance in the sequel has not been established by the audit.'},
    {title:'Ghost Rider: Spirit of Vengeance',actors:['Michael Pennington'],source:'https://www.imdb.com/title/tt1071875/fullcredits/',detail:'The cast record checked in the audit does not establish this appearance.'}
  ];
  const creditNeedsReview=(title,actor)=>creditReviewEvidence.find(item=>norm(item.title)===norm(title)&&item.actors.some(name=>creditActorNorm(name)===creditActorNorm(actor)))||null;
  window.ccRefereeCreditNeedsReview=creditNeedsReview;
  function publishedCreditSource(title, actor, year, mediaType) {
    if(creditNeedsReview(title,actor))return null;
    const announced=announcedCastSource(title,actor,year,mediaType);
    if(announced)return announced;
    if (mediaType && !['film','movie'].includes(String(mediaType).toLowerCase())) {
      if (!['tv','series','tv series','television','tvseries','show'].includes(String(mediaType).toLowerCase())) return null;
      return televisionCastEvidence.find(item=>norm(item.title)===norm(title) && (!year||item.years.includes(Number(year))) && item.actors.some(name=>creditActorNorm(name)===creditActorNorm(actor)))?.source || null;
    }
    const production = publishedCastEvidence.find(item => norm(item.title) === norm(title) &&
      (!year ? !item.requireYear : Number(year) === item.year) &&
      item.actors.some(name => creditActorNorm(name) === creditActorNorm(actor)));
    return production?.source || null;
  }

  window.ccPublishedCreditSource = publishedCreditSource;

  const documentedBridgeFindings = [
    { title:'The Godfather', year:1972, actor:'Tilda Swinton', counterpart:'James Caan',
      status:'incorrect', detail:'Tilda Swinton’s first film role was in Caravaggio (1986), fourteen years after The Godfather.',
      source:'https://www.eyefilm.nl/en/whats-on/caravaggio/1468204' },
    { title:'Titanic', year:1997, actor:'Suzanne Somers', alias:'Suzanne Sommers', counterpart:'Kate Winslet',
      status:'review', detail:'The full Titanic (1997) cast listing does not identify Suzanne Somers. An acting appearance still needs evidence.',
      source:'https://www.imdb.com/title/tt0120338/fullcredits/cast' },
    { title:'The Truman Show', year:1998, actor:'Chris Cooper', counterpart:'Matthew Modine',
      affectedActors:['Chris Cooper','Matthew Modine'], status:'incorrect',
      detail:'The full cast credits for The Truman Show (1998) list neither Chris Cooper nor Matthew Modine.',
      source:'https://www.imdb.com/title/tt0120382/fullcredits/cast' }
  ];

  function matchesDocumentedActor(finding, actor) {
    return (finding.affectedActors || [finding.actor,finding.alias])
      .some(name => name && norm(name) === norm(actor));
  }

  function documentedBridgeFinding(link) {
    if (link.type !== 'bridge' || (link.bridgeMediaType &&
        !['film','movie'].includes(String(link.bridgeMediaType).toLowerCase()))) return null;
    const actors = [norm(link.leftActor),norm(link.rightActor)];
    return documentedBridgeFindings.find(finding =>
      norm(finding.title) === norm(link.bridgeTitle) &&
      (link.bridgeYear ? Number(link.bridgeYear) === finding.year : actors.includes(norm(finding.counterpart))) &&
      actors.some(actor => matchesDocumentedActor(finding,actor))) || null;
  }
  // Independently researched negative findings for exact Cage productions.
  function documentedCreditFinding(title,actor,year,type,endpoint) {
    if (norm(actor)!=='tom hanks' || (!endpoint && !year)) return null;
    if (type && !['film','movie'].includes(norm(type))) return null;
    const entries = [
      ['The Rock',1996,'https://www.imdb.com/title/tt0117500/fullcredits/'],
      ['The Frozen Ground',2013,'https://www.imdb.com/title/tt2005374/fullcredits/']
    ];
    const entry=entries.find(([name,release])=>norm(title)===norm(name) &&
      (year?String(year)===String(release):endpoint));
    return entry ? {status:'incorrect',source:entry[2],
      detail:'Tom Hanks has no acting or stunt credit in '+entry[0]+' ('+entry[1]+') in the researched full credits and actor filmography.'} : null;
  }
  window.ccDocumentedCreditFinding=documentedCreditFinding;
  window.ccDocumentedBridgeFinding = documentedBridgeFinding;

  function verifyConnections() {
    const board=typeof getBoardData==='function' ? getBoardData() : {nodes:[],connections:[]};
    const movies=Array.isArray(board.nodes)?board.nodes:[];
    const links=Array.isArray(board.connections)?board.connections:[];
    const byId=new Map(movies.map(n=>[String(n.id),n]));
    const castLookup=typeof getCombinedCast==='function' ? getCombinedCast : null;
    const results=[];
    const confirmations=readConfirmations();
    function appearance(movie,actor) {
      if(!String(movie||'').trim()||!String(actor||'').trim())
        return {status:'unverified',detail:'Missing production title or actor'};
      if(!castLookup)return {status:'unverified',detail:'Cast records unavailable in this test'};
      let cast;
      try { cast=castLookup(movie); }
      catch(e){return {status:'unverified',detail:'Cast lookup failed'};}
      if(!Array.isArray(cast)||!cast.length)
        return {status:'unverified',detail:'No cast listing available'};
      const found=cast.some(name=>creditActorNorm(name)===creditActorNorm(actor));
      return {status:found?'matched':'review',detail:found?'Actor listed in cast data':'Actor not found in available cast list'};
    }
    links.forEach((c,index)=>{
      const a=byId.get(String(c.aId))?.name,b=byId.get(String(c.bId))?.name;
      const label=[a||'(missing movie)',c.type==='shared'?null:c.bridgeTitle,b||'(missing movie)'].filter(Boolean).join(' → ');
      const checks=c.type==='shared'?
        [{production:a,actor:c.sharedActor},{production:b,actor:c.sharedActor}]:
        [{production:a,actor:c.leftActor},{production:c.bridgeTitle,actor:c.leftActor},
         {production:c.bridgeTitle,actor:c.rightActor},{production:b,actor:c.rightActor}];
      const documented = documentedBridgeFinding(c);
      const inspected=checks.map((x,slot)=>{
        const isBridgeCredit=c.type!=='shared'&&(slot===1||slot===2);
        const qualifiers=isBridgeCredit?[c.bridgeMediaType,c.bridgeYear].filter(Boolean):[];
        const result={...x,qualifiers,...appearance(x.production,x.actor)};
        if (isBridgeCredit && documented && matchesDocumentedActor(documented,x.actor)) {
          return {...result,status:'review',source:documented.source,detail:documented.detail,documented:true};
        }
        if(!c.id||!norm(x.production)||!norm(x.actor)||norm(x.actor)==='nicolas cage')return result;
        // Legacy links can lack a year or media type. Keep each attestation tied
        // to its exact saved appearance so ambiguous titles cannot share one.
        const key=JSON.stringify([c.id,c.aId,c.bId,a,b,c.type,c.editVersion??0,slot,
          x.production,x.actor,c.bridgeProductionId??null,c.bridgeMediaType??null,c.bridgeYear??null]);
        const stable=legacyPermanentKey(key);
        const retained=stable?.startsWith('["permanent-cast-v1"')?permanentSource(stable):'';
        const pairKey=isBridgeCredit&&!c.bridgeYear&&!c.bridgeMediaType&&!c.bridgeProductionId?bridgePairCreditKey(x.production,c.leftActor,c.rightActor,x.actor):null;
        const otherActor=slot===1?c.rightActor:c.leftActor;
        const pairedSource=pairKey&&permanentSource(pairKey)&&permanentSource(bridgePairCreditKey(x.production,c.leftActor,c.rightActor,otherActor))?permanentSource(pairKey):'';
        const previousSource=permanentSource(JSON.stringify(['legacy-cast-v1',norm(x.production),creditActorNorm(x.actor)]));
        if(previousSource)result.previousSource=previousSource;
        const hold=creditNeedsReview(x.production,x.actor);
        if(hold){
          const shared=sharedFor(key);
          const source=shared?.source||creditSource(confirmations.get(key))||retained;
          if(source && source!==hold.source)return {...result,key,source,shared,status:'confirmed',
            detail:shared?'Manually confirmed · Shared in this room':retained===source?'Manually confirmed · Saved credit library':'Manually confirmed · This browser'};
          return {...result,key,status:'review',detail:hold.detail,reviewSource:hold.source};
        }
        const year=isBridgeCredit ? c.bridgeYear : byId.get(String(slot === 0 ? c.aId : c.bId))?.year;
        const mediaType=isBridgeCredit ? c.bridgeMediaType : null;
        const negative = documentedCreditFinding(x.production,x.actor,year,mediaType,!isBridgeCredit);
        if (negative) return {...result,status:'review',source:negative.source,detail:negative.detail,documented:true};
        const gauntletCredit=window.ccGauntletServerCredit?.(c,slot,x.production,x.actor);
        if(gauntletCredit?.source)return {...result,status:'confirmed',source:gauntletCredit.source,published:true,detail:'Confirmed by the Gauntlet cast evidence'};
        const publishedSource = publishedCreditSource(x.production,x.actor,year,mediaType);
        if (publishedSource) {
          const provisional=Boolean(announcedCastSource(x.production,x.actor,year,mediaType));
          return {...result,status:'confirmed',source:publishedSource,published:true,provisional,
            detail:provisional?'Provisional · Announced cast. Review if casting changes.':'Confirmed by a published cast source'};
        }
        const credit={title:x.production,actor:x.actor,
          year:isBridgeCredit?c.bridgeYear:byId.get(String(slot===0?c.aId:c.bId))?.year,
          type:isBridgeCredit?c.bridgeMediaType:undefined};
        const automatic=sharedFor(automaticCreditKey(credit,c,slot));
        const savedAutomatic=stable?.startsWith('["permanent-cast-v1"')?permanentSource(stable.replace('permanent-cast-v1','automatic-permanent-v1')):'';
        if(automatic?.source||savedAutomatic)return {...result,status:'confirmed',source:automatic?.source||savedAutomatic,published:true,libraryRoomKey:!automatic?.source?automaticCreditKey(credit,c,slot):null,detail:automatic?.source?'Automatically confirmed · Shared in this room':'Automatically confirmed · Saved credit library'};
        const live = window.ccRefereeLiveCredit?.(c,slot,x.production,x.actor);
        if (live?.source) return {...result,status:'confirmed',source:live.source,
          published:true,detail:'Matched by the referee’s live cast lookup'};
        if (live && result.status !== 'matched') {
          result.detail += ' · The live lookup could not confirm this credit.';
        }
        const shared=sharedFor(key);
        const source=shared?.source||creditSource(confirmations.get(key))||retained;
        if(source)return {...result,key,source,shared,status:'confirmed',detail:shared?'Manually confirmed · Shared in this room':retained===source?'Manually confirmed · Saved credit library':'Manually confirmed · This browser'};
        if(pairedSource)return {...result,key,source:pairedSource,status:'confirmed',detail:'Previously confirmed bridge cast · Saved credit library'};
        return {...result,key};
      });
      if(inspected.some(x=>norm(x.actor)==='nicolas cage'))
        inspected.push({production:'Game rule',actor:'Nicolas Cage',status:'review',detail:'Cage cannot be used as the connector actor'});
      const status=inspected.some(x=>x.status==='review')?'review':
        inspected.some(x=>x.status==='unverified')?'unverified':
        inspected.some(x=>x.status==='confirmed')?'confirmed':'matched';
      results.push({id:c.id||String(index),label,status,checks:inspected,targets:[a,b].filter(Boolean)});
    });
    return {
      results,
      matched:results.filter(x=>x.status==='matched').length,
      confirmed:results.filter(x=>x.status==='confirmed').length,
      review:results.filter(x=>x.status==='review').length,
      unverified:results.filter(x=>x.status==='unverified').length
    };
  }
  let overlay=null;
  function issueHtml(issue,level){
    const chainRows=Array.isArray(issue.chains)
      ? issue.chains.map(chain=>{
          const endpoints=chain.endpoints||[];
          const label=endpoints.length ? endpoints.map(esc).join(' ↔ ') : 'No endpoints (loop)';
          return '<div class="ccqc-chain"><strong>Chain '+chain.number+' — '+chain.size+' movies</strong><p>'+label+'</p>'+
            endpoints.map(t=>'<button type="button" data-qc-find="'+esc(t)+'">Locate '+esc(t)+' on board</button>').join('')+'</div>';
        }).join('')
      : [...new Set(issue.targets||[])] .filter(Boolean).map(t=>'<button type="button" data-qc-find="'+esc(t)+'">Locate '+esc(t)+' on board</button>').join('');
    return '<div class="ccqc-issue"><strong class="'+(level==='warn'?'ccqc-warning':'')+'">'+esc(issue.title)+'</strong><p>'+esc(issue.detail)+'</p>'+chainRows+(issue.credits||'')+'</div>';
  }
  function creditHtml(check) {
    const qualifiers=check.qualifiers?.length?' ('+check.qualifiers.map(esc).join(', ')+')':'';
    const label=esc(check.production||'(missing title)')+qualifiers+' / '+esc(check.actor||'(missing actor)');
    const detail='<p>'+label+' — '+esc(check.detail)+'</p>';
    if(check.documented)return '<div class="ccqc-credit">'+detail+
      '<a href="'+esc(check.source)+'" target="_blank" rel="noopener noreferrer">Cast evidence</a></div>';
    if(check.published)return '<div class="ccqc-credit">'+detail+
      '<a href="'+esc(check.source)+'" target="_blank" rel="noopener noreferrer">Published cast source</a></div>';
    if(check.status==='confirmed'&&check.detail.includes('Saved credit library'))return '<div class="ccqc-credit">'+detail+
      '<a href="'+esc(check.source)+'" target="_blank" rel="noopener noreferrer">Saved source</a></div>';
    if(check.status==='confirmed')return '<div class="ccqc-credit">'+detail+
      '<a href="'+esc(check.source)+'" target="_blank" rel="noopener noreferrer">Source</a> '+
      (check.shared&&!check.shared.own?'':'<button type="button" data-qc-unconfirm="'+esc(check.key)+'">Remove confirmation</button>')+
      (!check.shared&&confirmationRoom()?'<button type="button" data-qc-share="'+esc(check.key)+'">Share with room</button>':'')+
      '<p role="status"></p></div>';
    if(!check.key)return '<div class="ccqc-credit">'+detail+'</div>';
    return '<div class="ccqc-credit">'+detail+
      (check.reviewSource?'<p><a href="'+esc(check.reviewSource)+'" target="_blank" rel="noopener noreferrer">Audit evidence</a></p>':'')+
      (check.previousSource?'<p>Previously saved source: <a href="'+esc(check.previousSource)+'" target="_blank" rel="noopener noreferrer">Review the previous evidence</a>. Confirm that it refers to this production.</p>':'')+
      '<details><summary>Confirm credit</summary><form data-qc-confirm="'+esc(check.key)+'">'+
      '<label>Source URL<input type="url" name="source" required maxlength="2048" placeholder="https://" value="'+esc(check.previousSource||'')+'"></label>'+
      '<button type="submit">'+(confirmationRoom()?'Save to room':'Save confirmation')+'</button><p role="status"></p></form></details></div>';
  }
  async function importRoomEvidence(payload) {
    const room=confirmationRoom();
    if(!room)throw Error('Join the room before importing evidence.');
    if(!Array.isArray(payload?.confirmations)||payload.confirmations.length>5000)
      throw Error('This file is not a valid board evidence file.');
    const eligible=()=>new Set(verifyConnections().results.flatMap(link=>link.checks)
      .filter(check=>check.key&&!check.documented&&!check.reviewSource&&
        ['review','unverified'].includes(check.status)).map(check=>check.key));
    const keys=eligible(), entries=new Map();
    for(const record of payload.confirmations){
      if(!keys.has(record?.key))continue;
      const source=creditSource(record.source);
      if(source&&source.length<=2048)entries.set(record.key,source);
    }
    const records=await Promise.all([...entries].map(async ([key,source])=>{
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
      const id=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
      return [id,{key,source}];
    }));
    const current=confirmationRoom();
    if(current?.ref!==room.ref||current.uid!==room.uid)throw Error('The room changed. Open verification again.');
    const currentKeys=eligible();
    const updates=Object.fromEntries(records.filter(([,record])=>currentKeys.has(record.key)));
    if(!Object.keys(updates).length)return 0;
    await withFirebaseTimeout(room.ref.child('qcCreditConfirmations').child(room.uid).update(updates));
    retainPermanentCredits(Object.values(updates).map(r=>[r.key,r.source]));
    await loadCreditLibrary(room,new Map(Object.values(updates).map(r=>[r.key,r.source])));
    return Object.keys(updates).length;
  }
  async function importEvidenceFile(input) {
    const file=input.files?.[0];
    if(!file)return;
    const status=overlay.querySelector('[data-qc-import-status]');
    const room=confirmationRoom();
    input.disabled=true;
    status.textContent='Matching evidence to saved connections…';
    try{
      if(file.size>4*1024*1024)throw Error('This evidence file is too large.');
      const payload=JSON.parse(await file.text());
      if(confirmationRoom()?.ref!==room?.ref)throw Error('The room changed. Open verification again.');
      const count=await importRoomEvidence(payload);
      if(!overlay?.contains(status))return;
      await openQc();
      const updatedStatus=overlay?.querySelector('[data-qc-import-status]');
      if(updatedStatus)updatedStatus.textContent=count?
        count+' cast confirmations saved to the room.':'No open credits matched this evidence file.';
    }catch(error){
      status.textContent=error.message||'The evidence could not be saved.';
    }finally{
      input.value='';
      input.disabled=false;
    }
  }
  async function changeSharedCredit(room,key,source,entryId,status,button){
    button.disabled=true;
    status.textContent=source?'Saving to room…':'Removing from room…';
    try {
      if(!entryId){
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
        entryId=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
      }
      if(confirmationRoom()?.ref!==room.ref)throw Error('Room changed');
      const ref=room.ref.child('qcCreditConfirmations').child(room.uid).child(entryId);
      await withFirebaseTimeout(ref.set(source?{key,source}:null));
      if(source)retainPermanentCredits([[key,source]]);
      else forgetPermanentCredit(key);
      try{await saveLibraryCredit(room,key,source);}catch{libraryLoaded=false;}
    }catch{
      status.textContent='The room did not confirm the change. Reopen Verify the Entire Board to check.';
      button.disabled=false;
      return;
    }
    if(!overlay?.contains(status)||confirmationRoom()?.ref!==room.ref)return;
    let credits;
    try { credits=await loadSharedCredits(room); }
    catch {
      status.textContent='Change saved. Reopen Verify the Entire Board to reload the room confirmations.';
      return;
    }
    if(!overlay?.contains(status)||confirmationRoom()?.ref!==room.ref)return;
    sharedCredits=credits;
    if(autoRoomRef===room.ref)autoRoomCredits=Promise.resolve(credits);
    sharedStatus='';
    show(overlay.querySelector('#ccBoardQcDialog').scrollTop);
  }
  function saveConfirmation(key,source,status,button,shareLocal=false) {
    const check=verifyConnections().results.flatMap(link=>link.checks).find(credit=>credit.key===key);
    const room=confirmationRoom();
    const canShareLocal=shareLocal&&room&&check?.status==='confirmed'&&!check.shared;
    if(!check||(!canShareLocal&&(source ? !['review','unverified'].includes(check.status) : check.status!=='confirmed'))) {
      status.textContent='This credit changed. Reopen Verify the Entire Board and try again.';
      return;
    }
    if(room&&(source||canShareLocal||check.shared)){
      if(room.ref!==sharedRoom?.ref||(!source&&!canShareLocal&&!check.shared?.own)){
        status.textContent='Reopen Verify the Entire Board to refresh room confirmations.';
        return;
      }
      changeSharedCredit(room,key,canShareLocal?check.source:source,check.shared?.entryId,status,button);
      return;
    }
    const confirmations=readConfirmations();
    if(source)retainPermanentCredits([[key,source]]);
    else forgetPermanentCredit(key);
    if(source)confirmations.set(key,source);
    else confirmations.delete(key);
    try {
      localStorage.setItem(confirmationStorageKey,JSON.stringify([...confirmations]));
    } catch {
      status.textContent='This browser could not save the confirmation.';
      return;
    }
    show(overlay.querySelector('#ccBoardQcDialog').scrollTop);
  }
  function exportIndependentVerification() {
    const board = getBoardData();
    const report = verifyConnections();
    const payload = {
      format: 'cage-connection-independent-verification',
      version: 1,
      exportedAt: new Date().toISOString(),
      board: {
        nodes: board.nodes.map(({id,name}) => ({id,name})),
        connections: board.connections.map(({id,aId,bId,type,bridgeTitle,leftActor,rightActor,
          sharedActor,bridgeProductionId,bridgeMediaType,bridgeYear,editVersion}) => ({
          id,aId,bId,type,bridgeTitle,leftActor,rightActor,sharedActor,
          bridgeProductionId,bridgeMediaType,bridgeYear,editVersion
        }))
      },
      castReview: report.results.map(({id,label,checks}) => ({
        id,label,checks:checks.map(({production,actor,status,source,qualifiers}) => ({
          production,actor,status,source,qualifiers
        }))
      }))
    };
    downloadVerificationFile('cage-connection-independent-verification.json',JSON.stringify(payload,null,2),'application/json');
  }

  function downloadVerificationFile(filename,contents,mime) {
    const url = URL.createObjectURL(new Blob([contents],{type:mime}));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  function boardVerdict(structure, cast) {
    const gauntlet=window.ccGauntletStructuralAssessment?.();
    if(gauntlet){
      if(!gauntlet.valid)return 'Caged In rule findings need attention: '+gauntlet.problems.join(' ');
      if(!gauntlet.complete)return 'Caged In incomplete: '+gauntlet.connections+' of '+gauntlet.target+' connections.';
      const otherIssues=structure.issues.filter(issue=>issue.title!=='Circular connection(s)');
      const badConnector=cast.results.some(link=>link.checks.some(check=>check.production==='Game rule'));
      if(otherIssues.length||badConnector)return 'Caged In structure complete. Resolve the rule findings before claiming a win.';
      if(cast.review||cast.unverified)return 'Caged In structure complete. Win unverified: cast credits still need review.';
      if(cast.results.some(link=>link.checks.some(check=>check.provisional)))return 'Caged In — provisional win with announced cast credits for unreleased films.';
      return 'Caged In — verified win! All connections pass the cast and game rules.';
    }
    const count = structure.movies.length;
    if (!count) return 'No board to verify.';
    const fullLoop = count >= 3 && structure.components.length === 1 &&
      structure.ends.length === 0 && structure.links.length === count &&
      !structure.issues.some(issue => issue.title === 'Branching movies');
    if (!fullLoop) return 'Win conditions not met: the board is not one complete loop.';
    const otherIssues = structure.issues.filter(issue => issue.title !== 'Circular connection(s)');
    const badConnector = cast.results.some(link => link.checks.some(check => check.production === 'Game rule'));
    if (otherIssues.length || badConnector) return 'Full loop found. Resolve the rule findings before claiming a win.';
    if (cast.review || cast.unverified) return 'Full loop found. Win unverified: cast credits still need review.';
    if (cast.results.some(link=>link.checks.some(check=>check.provisional)))
      return 'Full loop found. The board meets the rules with provisional cast credits for unreleased films.';
    return 'Full loop found. All saved links pass the available cast and rule checks.';
  }

  function boardWinAssessment(structure, cast) {
    const verdict = boardVerdict(structure, cast);
    const eligible = verdict === 'Full loop found. All saved links pass the available cast and rule checks.' ||
      verdict === 'Full loop found. The board meets the rules with provisional cast credits for unreleased films.' ||
      verdict === 'Caged In — verified win! All connections pass the cast and game rules.' ||
      verdict === 'Caged In — provisional win with announced cast credits for unreleased films.';
    return {eligible, verdict, provisional:eligible && cast.results.some(link=>link.checks.some(check=>check.provisional))};
  }

  function boardProofReport(structure, cast, generatedAt) {
    const credits = cast.results.flatMap(link => link.checks);
    const unresolved = credits.filter(check => ['review','unverified'].includes(check.status)).length;
    const sourceMatches = credits.filter(check => check.published && check.source).length;
    const playerSources = credits.filter(check => check.status === 'confirmed' && !check.published && check.source).length;
    const gameMatches = credits.filter(check => check.status === 'matched').length;
    const evidence = check => {
      const source = creditSource(check.source);
      if (!source) return '';
      return ' <a href="'+esc(source)+'" rel="noreferrer">Source</a>';
    };
    const connections = cast.results.map((link,index) =>
      '<section><h3>'+(index+1)+'. '+esc(link.label)+'</h3><ul>'+
      link.checks.map(check => '<li><strong>'+esc(check.actor || '(missing actor)')+'</strong> in '+
        esc(check.production || '(missing title)')+' · '+esc(check.detail)+evidence(check)+'</li>').join('')+
      '</ul></section>').join('');
    const findings = [...structure.issues.filter(issue => issue.title !== 'Circular connection(s)'),...structure.warnings];
    const findingList = findings.length ? '<ul>'+findings.map(finding =>
      '<li><strong>'+esc(finding.title)+'</strong> · '+esc(finding.detail)+'</li>').join('')+'</ul>'
      : '<p>No additional findings from the board checks.</p>';
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<title>Cage Connection Board Proof</title><style>'+
      'body{max-width:840px;margin:2rem auto;padding:0 1rem;font:16px/1.5 system-ui;color:#2d2117;background:#fffdf7}'+
      'h1,h2,h3{font-family:Georgia,serif;line-height:1.2}h1{color:#4e331a}a{color:#72511f}'+
      'header,section{border:1px solid #d6bf91;padding:0.8rem 1rem;margin:0 0 0.7rem;border-radius:6px}'+
      'p,ul{margin:.45rem 0}li{overflow-wrap:anywhere}@media print{body{max-width:none;margin:0;background:white}'+
      'section{break-inside:avoid}}</style><main><header><h1>Cage Connection Board Proof</h1>'+
      '<p>Saved board snapshot · '+esc(generatedAt)+'</p><p><strong>'+esc(boardVerdict(structure,cast))+'</strong></p>'+
      '<p>'+structure.movies.length+' movies · '+structure.links.length+' connections · '+
      structure.components.length+' groups · '+structure.ends.length+' endpoints</p>'+
      '<p>'+sourceMatches+' published-source matches · '+playerSources+' player confirmations · '+
      gameMatches+' game cast matches · '+unresolved+' credits needing review</p>'+
      '<p>Game cast matches and player confirmations are shown alongside published evidence so the reader can assess each link.</p></header>'+
      '<h2>Board findings</h2>'+findingList+'<h2>Connection evidence</h2>'+
      (connections || '<p>No saved connections.</p>')+'</main></html>';
  }

  function downloadBoardProof() {
    const generatedAt = new Date().toISOString();
    const report = boardProofReport(scan(),verifyConnections(),generatedAt);
    downloadVerificationFile('cage-connection-board-proof.html',report,'text/html;charset=utf-8');
  }

  function connectionReviewHtml(link, flagged) {
    const labels={review:'Needs review',unverified:'Unverified',confirmed:'Source-confirmed'};
    const checks=link.checks.filter(check=>flagged
      ? ['review','unverified'].includes(check.status) : check.status==='confirmed');
    const canEdit=typeof editConnection==='function' &&
      (flagged || checks.some(check=>check.provisional));
    return issueHtml({
      title:labels[link.status]+': '+link.label,
      detail:'',
      targets:link.targets,
      credits:checks.map(creditHtml).join('')+
        (canEdit?'<button type="button" data-qc-edit="'+esc(link.id)+'">Edit connection</button>':'')
    },link.status==='unverified'?'warn':'issue');
  }

  function show(scrollTop=0){
    const r=scan();
    const v=verifyConnections();
    const flagged=v.results.filter(link=>['review','unverified'].includes(link.status));
    const confirmed=v.results.filter(link=>link.status==='confirmed');
    if(overlay)overlay.remove();
    overlay=document.createElement('div');overlay.id='ccBoardQcOverlay';
    overlay.innerHTML='<section id="ccBoardQcDialog" role="dialog" aria-modal="true" aria-label="Verify the Entire Board">'+
    '<div class="ccqc-top"><h2>Verify the Entire Board</h2><button type="button" data-qc-export>Export for Independent Verification</button><button type="button" data-qc-proof>Download Board Proof</button><button type="button" data-qc-close>Close</button></div>'+
    '<div class="ccqc-stats">'+[['Connections',r.links.length],['Board movies',r.movies.length],['Chains / components',r.components.length],['Endpoints',r.ends.length]].map(a=>'<div class="ccqc-stat"><strong>'+a[1]+'</strong>'+a[0]+'</div>').join('')+'</div>'+
    '<p class="ccqc-muted">'+(confirmationRoom()?'New confirmations are shared with players in this room. Identified production credits are retained for future games. '+(libraryLoaded?'Your saved credit library is synchronized.':'Your saved credit library is currently available in this browser.')+'':'Identified production confirmations are retained in this browser for future games.')+'</p>'+
    '<p class="ccqc-verdict" role="status"><strong>'+esc(boardVerdict(r,v))+'</strong></p>'+
    (sharedStatus?'<p role="status">'+esc(sharedStatus)+'</p>':'')+
    (confirmationRoom()?'<details><summary>Import researched evidence</summary><label>Board evidence file <input type="file" accept=".json,application/json" data-qc-import></label><p role="status" data-qc-import-status></p></details>':'')+
    '<h3>Cast verification (game cast records)</h3>'+
    '<p class="ccqc-muted">Checks each saved actor against both relevant productions (four cast appearances for bridge connections). For credits that need review, save a source link after you verify the specific movie or show.</p>'+
    '<div class="ccqc-stats">'+[['Cast data matches',v.matched],['Source-confirmed links',v.confirmed],['Needs review',v.review],['Unverified',v.unverified]].map(a=>'<div class="ccqc-stat"><strong>'+a[1]+'</strong>'+esc(a[0])+'</div>').join('')+'</div>'+
    '<h3>Connections to review ('+flagged.length+')</h3>'+
    (flagged.length?flagged.map(link=>connectionReviewHtml(link,true)).join(''):
      v.results.length?'<p class="ccqc-ok">No saved connections need cast review.</p>':'<p>No saved connections to check.</p>')+
    '<div class="ccqc-issue"><strong>Online cast lookup</strong><div id="ccQcInternetResults" aria-live="polite"></div><button type="button" id="ccQcInternetButton">Start extended Wikipedia lookup</button></div>'+
    '<h3>Findings ('+r.issues.length+')</h3>'+(r.issues.length?r.issues.map(x=>issueHtml(x,'issue')).join(''):'<p class="ccqc-ok">No structural or exact-actor reuse findings. </p>')+
    '<h3>Review warnings ('+r.warnings.length+')</h3>'+(r.warnings.length?r.warnings.map(x=>issueHtml(x,'warn')).join(''):'<p class="ccqc-ok">No additional rule warnings. </p>')+
    (confirmed.length?'<details><summary>Source-confirmed links ('+confirmed.length+')</summary>'+
      confirmed.map(link=>connectionReviewHtml(link,false)).join('')+'</details>':'')+
    '<p class="ccqc-muted">Actor reuse is checked against the Cage movie endpoints only. Repeated non-Cage bridges are etiquette warnings. Similar spellings are flagged only when plausible. Cast verification uses the existing game cast records. The optional extended lookup queries public Wikipedia cast sections for missing or questionable credits; it cannot certify every film credit. No connection is changed. Multiple chains or a loop can be legitimate; they are reported for awareness.</p>'+
    '<div style="text-align:right;margin-top:12px"><button type="button" data-qc-close>Close QC Review</button></div></section>';
    document.body.appendChild(overlay);
    overlay.querySelector('[data-qc-close]').focus({preventScroll:true});
    overlay.querySelector('#ccBoardQcDialog').scrollTop=scrollTop;
  }
  function findTitle(title){
    if(!title)return;
    const n=(typeof nodes!=='undefined'?nodes:[]).find(x=>norm(x.name)===norm(title));
    if(!n){show();return;}
    if(typeof clearMovieSearchHighlight==='function')clearMovieSearchHighlight();
    if(n.el){n.el.classList.add('cc-search-match','cc-search-pulse');setTimeout(()=>n.el?.classList.remove('cc-search-pulse'),1400);}
    if(typeof bringToFront==='function'&&n.el)bringToFront(n.el);
    if(typeof centerOnNode==='function')centerOnNode(n);
    if(typeof setStatus==='function')setStatus('QC found: '+n.name);
  }
  btn.addEventListener('click',()=>{menu.closest('details.tools-menu')?.removeAttribute('open');void openQc();});
  document.addEventListener('submit',e=>{
    const form=e.target.closest('[data-qc-confirm]');
    if(!overlay?.contains(form))return;
    e.preventDefault();
    const status=form.querySelector('[role="status"]');
    const source=creditSource(new FormData(form).get('source'));
    if(!source){status.textContent='Enter an HTTP or HTTPS source URL.';return;}
    saveConfirmation(form.dataset.qcConfirm,source,status,form.querySelector('[type="submit"]'));
  });
  document.addEventListener('click',e=>{
    if(!overlay)return;
    if(e.target.closest('[data-qc-export]')){exportIndependentVerification();return;}
    if(e.target.closest('[data-qc-proof]')){downloadBoardProof();return;}
    const edit=e.target.closest('[data-qc-edit]');
    if(edit&&overlay.contains(edit)&&typeof editConnection==='function'){
      const id=edit.dataset.qcEdit;
      overlay.remove();overlay=null;
      void editConnection(id);
      return;
    }
    const x=e.target.closest('[data-qc-close]'),f=e.target.closest('[data-qc-find]');
    const remove=e.target.closest('[data-qc-unconfirm]');
    const share=e.target.closest('[data-qc-share]');
    if(remove||share){
      const button=remove||share;
      saveConfirmation(remove?remove.dataset.qcUnconfirm:share.dataset.qcShare,'',
        button.parentElement.querySelector('[role="status"]'),button,Boolean(share));
      return;
    }
    if(x||e.target===overlay){overlay.remove();overlay=null;return;}
    if(f){const title=f.getAttribute('data-qc-find');overlay.remove();overlay=null;findTitle(title);}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){overlay.remove();overlay=null;}});
  document.addEventListener('change',e=>{
    if(overlay?.contains(e.target)&&e.target.matches('[data-qc-import]'))void importEvidenceFile(e.target);
  });
  window.ccBoardQcImportRoomEvidence=importRoomEvidence;
  window.ccBoardQcWinAssessment=()=>boardWinAssessment(scan(),verifyConnections());
  window.ccOpenBoardQc=openQc;
  window.ccBoardQcScan=scan; // Pure diagnostic helper for regression testing.
  window.ccBoardQcVerifyConnections=verifyConnections; // Diagnostic helper; no writes.
})();
