/* Caged In launcher: archive explicit replacements, list local solo saves,
   reuse the existing authenticated shared-room recovery flow. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const prefix='cc-gauntlet-prototype-v1-';
  const archivePrefix='cc-gauntlet-archive-v1-';
  const difficulties=['classic','advanced','expert'];
  const route=d=>'/?gauntletPrototype=1&difficulty='+encodeURIComponent(d);
  const label=d=>d[0].toUpperCase()+d.slice(1);
  function read(key){
    try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}
  }
  function valid(s,d){
    return !!(s&&s.game?.difficulty===d&&Array.isArray(s.game.movieIds)&&
      s.game.movieIds.length===10&&Array.isArray(s.board?.nodes)&&
      Array.isArray(s.board?.connections));
  }
  function archive(d,raw){
    if(!raw)return;
    const key=archivePrefix+d+'-'+Date.now()+'-'+crypto.randomUUID();
    localStorage.setItem(key,raw);
    if(localStorage.getItem(key)!==raw)throw Error('Previous puzzle could not be archived.');
  }
  window.ccStartNewSolo=async d=>{
    if(!difficulties.includes(d))return;
    const btn=$('preview'),error=$('startError'),key=prefix+d;
    if(btn.disabled)return;
    btn.disabled=true;error.textContent='';
    try{
      const previous=localStorage.getItem(key);
      if(previous&&!confirm('Start a new '+label(d)+' puzzle? Your current puzzle will be saved in Saved Games.'))return;
      const response=await (window.ccGauntletFetch||fetch)('/gauntlet/assignment?difficulty='+encodeURIComponent(d),{cache:'no-store'});
      const payload=await response.json();
      if(!response.ok)throw Error(payload.error||'Could not create a playable assignment.');
      const game=CageGameConfig.normalize(payload);
      if(game.mode!=='gauntlet'||game.difficulty!==d||game.movieIds.length!==10||new Set(game.movieIds).size!==10)throw Error('Invalid assignment.');
      const phone=matchMedia('(max-width:600px)').matches;
      const saved={game,score:0,proofs:[],shufflesUsed:0,board:{
        nodes:game.movieIds.map((name,i)=>({id:crypto.randomUUID(),name,x:phone?12+(i%3)*118:100+(i%5)*180,y:phone?12+Math.floor(i/3)*118:100+Math.floor(i/5)*180})),
        connections:[]
      }};
      if(localStorage.getItem(key)!==previous)throw Error('Your saved game changed in another tab. Try again.');
      archive(d,previous);
      localStorage.setItem(key,JSON.stringify(saved));
      location.href=route(d);
    }catch(e){error.textContent=e.message||'New puzzle unavailable. Your previous game has not been intentionally cleared.';}
    finally{btn.disabled=false;}
  };
  // The landing view is a decision, not a combined resume/join/recovery form.
  function soloGames(){
    const current=[],older=[];
    for(const d of difficulties)if(valid(read(prefix+d),d))current.push({key:prefix+d,d,archived:false});
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i),m=key?.match(/^cc-gauntlet-archive-v1-(classic|advanced|expert)-(\d+)-/);
      if(m&&valid(read(key),m[1]))older.push({key,d:m[1],archived:true,date:Number(m[2])});
    }
    return {current,older:older.sort((a,b)=>b.date-a.date)};
  }
  function sharedGames(){
    const entries=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i),m=key?.match(/^cc-gauntlet-shared-session-([A-F0-9]{6})-([01])$/);
      if(!m)continue;
      const s=read(key);
      if(!s||Number(s.seat)!==Number(m[2])||! /^[a-f0-9]{48,64}$/.test(s.token||''))continue;
      entries.push({key,code:m[1],seat:Number(m[2]),difficulty:difficulties.includes(s.difficulty)?s.difficulty:null,name:s.name||('Player '+(Number(m[2])+1))});
    }
    return entries;
  }
  function resumeSolo(entry){
    const key=prefix+entry.d,raw=localStorage.getItem(entry.key);
    if(!valid(read(entry.key),entry.d))throw Error('Saved puzzle unavailable.');
    if(entry.archived){
      if(!confirm('Resume this older game? Your current game will be saved first.'))return;
      archive(entry.d,localStorage.getItem(key));
      localStorage.setItem(key,raw);
    }
    location.href=route(entry.d);
  }
  async function resumeSharedEntry(entry){
    const s=read(entry.key);
    if(!s||Number(s.seat)!==entry.seat||! /^[a-f0-9]{48,64}$/.test(s.token||''))throw Error('This saved game is no longer available on this device.');
    const result=await requestShared('state',{code:entry.code,sessionToken:s.token});
    if(result.state?.code!==entry.code||Number(result.seat)!==entry.seat)throw Error('The saved player could not be verified.');
    enterShared(result,s.token);
  }
  // Keep these data helpers testable without depending on the DOM.
  if(typeof module==='object'&&module.exports)module.exports={soloGames,sharedGames,resumeSolo,resumeSharedEntry};

  const brand=document.querySelector('.brand');
  if(!brand)return;
  const element=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const action=(text,fn,detail)=>{
    const button=element('button');button.type='button';button.className='choice ccPickerAction';
    button.append(element('strong',text));
    if(detail)button.append(element('span',detail));
    button.onclick=fn;return button;
  };
  const heading=$('pickerHeading');
  const sections=['modeStep','difficultyStep','joinStep'];
  const hub=element('section');hub.id='ccPickerHub';
  const saved=element('section');saved.id='ccPickerSaved';
  picker.append(hub,saved);
  const style=element('style');
  style.textContent='#ccPickerHub,#ccPickerSaved{display:grid;gap:10px}#picker .ccPickerAction{display:block;width:100%;text-align:left;padding:12px}#picker .ccPickerAction strong{font:700 17px Arial,sans-serif}#picker .ccPickerAction span{font:400 14px/1.35 Arial,sans-serif;color:#dcc7a7;margin-top:4px}#ccPickerSaved details{border-top:1px solid #795927;padding-top:10px}#ccPickerSaved summary{cursor:pointer;color:#f5cb74;font-weight:600}#ccPickerSaved details button{margin-top:7px}#picker .ccPickerBack{justify-self:start}';
  document.head.append(style);
  function screen(id,title){
    for(const name of [...sections,'ccPickerHub','ccPickerSaved'])$(name).hidden=name!==id;
    heading.textContent=title;
    if(!picker.open)picker.showModal();
  }
  function backButton(){
    const b=element('button','Back');b.type='button';b.className='ccPickerBack';b.onclick=showHome;return b;
  }
  function showHome(){
    screen('ccPickerHub','Caged In');
    const {current,older}=soloGames(),shared=sharedGames();
    const total=current.length+older.length+shared.length;
    hub.replaceChildren(
      action('Resume Game',showSaved,total?total+' saved '+(total===1?'game':'games')+' on this device':'Find a saved game'),
      action('New Game',showNew,'Play solo or start a shared game'),
      action('Join Game',()=>showJoinForm('join'),'Enter a friend’s room code')
    );
    hub.querySelector('button')?.focus();
  }
  function showNew(){
    screen('difficultyStep','New Caged In game');
    openSetup();
    $('back').textContent='Back';$('back').onclick=showHome;
    $('setupJoin').hidden=true;
  }
  function soloCard(entry){
    const s=read(entry.key),count=s.board.connections.length;
    const description=(entry.archived?new Date(entry.date).toLocaleDateString()+' · ':'')+count+' / '+(entry.d==='expert'?10:9)+' connections · '+Number(s.score||0)+' points';
    return action(label(entry.d)+' · Solo',()=>{try{resumeSolo(entry);}catch(e){$('ccPickerSavedError').textContent=e.message;}},description);
  }
  function sharedCard(entry){
    const b=action((entry.difficulty?label(entry.difficulty):'Caged In')+' · Shared',async()=>{
      b.disabled=true;$('ccPickerSavedError').textContent='';
      try{await resumeSharedEntry(entry);}catch(e){$('ccPickerSavedError').textContent=e.message||'Unable to resume this game.';b.disabled=false;}
    },entry.name+' · Room '+entry.code);
    return b;
  }
  function showSaved(){
    screen('ccPickerSaved','Resume Game');
    const {current,older}=soloGames(),shared=sharedGames();
    saved.replaceChildren();
    for(const entry of current)saved.append(soloCard(entry));
    for(const entry of shared)saved.append(sharedCard(entry));
    if(!current.length&&!shared.length&&!older.length)saved.append(element('p','No saved games on this device.'));
    if(older.length){
      const disclosure=element('details');
      disclosure.append(element('summary','Older saved games ('+older.length+')'));
      for(const entry of older)disclosure.append(soloCard(entry));
      saved.append(disclosure);
    }
    const error=element('p');error.id='ccPickerSavedError';error.setAttribute('role','status');saved.append(error);
    const recover=element('button','Recover a game from another device');recover.type='button';recover.onclick=()=>showJoinForm('recover');
    saved.append(recover,backButton());
    saved.querySelector('button')?.focus();
  }
  function field(id,visible){
    $(id).hidden=!visible;
    const label=picker.querySelector('label[for="'+id+'"]');if(label)label.hidden=!visible;
  }
  function showJoinForm(kind,code){
    screen('joinStep',kind==='recover'?'Recover Game':'Join Game');
    $('joinStep').querySelector('h2').hidden=true;
    field('savedRooms',false);field('resumeSeat',false);
    field('joinCode',true);field('joinName',kind==='join');field('resumeToken',kind==='recover');
    $('joinStart').hidden=kind!=='join';$('resumeShared').hidden=kind!=='recover';
    $('joinBack').onclick=kind==='recover'?showSaved:showHome;
    $('joinError').textContent='';
    $('resumeToken').value='';
    const tokenLabel=picker.querySelector('label[for="resumeToken"]');if(tokenLabel)tokenLabel.textContent='Recovery code';
    $('resumeShared').textContent='Recover Game';
    if(code)$('joinCode').value=code;
    $('joinCode').focus();
  }
  // Recovery is only explicit. The server determines the seat from its private token.
  $('resumeShared').onclick=async()=>{
    const b=$('resumeShared'),code=$('joinCode').value.trim().toUpperCase(),token=$('resumeToken').value.trim();
    if(!/^[A-F0-9]{6}$/.test(code)||!token){$('joinError').textContent='Enter your room code and recovery code.';return;}
    b.disabled=true;$('joinError').textContent='';
    try{const result=await requestShared('state',{code,sessionToken:token});enterShared(result,token);}
    catch(e){$('joinError').textContent=e.message||'Unable to recover this game.';}finally{b.disabled=false;}
  };
  $('missingChoice').onclick=()=>location.href='https://cagerage.github.io/Cage-Connection/missing-cage-test.html?v=8.6';
  const side=document.createElement('div');side.className='ccSharedSide';
  brand.classList.add('ccSharedPicker');brand.prepend(side);
  window.CageSharedNavigation.mount({mode:'gauntlet',host:side,actions:{resume:showHome}});
  const manage=$('newGame');manage.hidden=false;manage.classList.add('ccSharedUtility');
  manage.textContent='New / Join Game';manage.onclick=showHome;side.append(manage);
  $('title').onclick=showHome;
  $('joinShared').onclick=()=>showJoinForm('join');
  $('setupJoin').onclick=()=>showJoinForm('join');
  const query=new URLSearchParams(location.search),invite=query.get('join')?.trim().toUpperCase();
  if(invite){
    if(sharedGames().some(g=>g.code===invite))showSaved();
    else showJoinForm('join',invite);
  }else if(query.has('resume')||query.get('mode')==='gauntlet')showHome();
})();
