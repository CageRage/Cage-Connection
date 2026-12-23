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
  function addSoloGames(){
    const joinStep=$('joinStep');
    if(!joinStep)return;
    let section=$('ccSoloSavedGames');
    if(!section){section=document.createElement('section');section.id='ccSoloSavedGames';joinStep.prepend(section);}
    section.replaceChildren();
    const heading=document.createElement('h2');heading.textContent='Saved solo games';section.append(heading);
    const keys=[];
    for(const d of difficulties)if(valid(read(prefix+d),d))keys.push({key:prefix+d,d,archived:false});
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i),m=key?.match(/^cc-gauntlet-archive-v1-(classic|advanced|expert)-(\d+)-/);
      if(m&&valid(read(key),m[1]))keys.push({key,d:m[1],archived:true,date:Number(m[2])});
    }
    for(const entry of keys){
      const s=read(entry.key),button=document.createElement('button');
      button.type='button';button.textContent=label(entry.d)+' · '+(entry.archived?'Saved '+new Date(entry.date).toLocaleString():'Current')+' · '+s.board.connections.length+' connections · '+Number(s.score||0)+' points';
      button.style.cssText='display:block;width:100%;margin:5px 0;text-align:left';
      button.onclick=()=>{
        try{
          if(entry.archived){
            const key=prefix+entry.d,raw=localStorage.getItem(entry.key);
            if(!valid(read(entry.key),entry.d))throw Error('Saved puzzle unavailable.');
            if(!confirm('Resume this archived puzzle? Your current puzzle will be archived first.'))return;
            archive(entry.d,localStorage.getItem(key));
            localStorage.setItem(key,raw);
          }
          location.href=route(entry.d);
        }catch(e){$('joinError').textContent=e.message;}
      };
      section.append(button);
    }
    if(!keys.length){const p=document.createElement('p');p.textContent='No saved solo games on this device.';section.append(p);}
    const note=document.createElement('p');note.textContent='Shared games: select your saved room and seat below, then Resume saved game. A recovery code is needed only if no saved authorization is available.';section.append(note);
  }
  function showSaved(){
    if(!picker.open)picker.showModal();
    showJoin();addSoloGames();
    $('pickerHeading').textContent='Resume or select a saved game';
  }
  $('missingChoice').onclick=()=>location.href='https://cagerage.github.io/Cage-Connection/missing-cage-test.html?v=8.6';
  const brand=document.querySelector('.brand');
  if(brand){
    const side=document.createElement('div');side.className='ccSharedSide';
    brand.classList.add('ccSharedPicker');brand.prepend(side);
    window.CageSharedNavigation.mount({mode:'gauntlet',host:side,actions:{resume:showSaved}});
    const manage=$('newGame');manage.hidden=false;manage.classList.add('ccSharedUtility');
    manage.textContent='New / Join Game';side.append(manage);
  }
  for(const id of ['joinShared','setupJoin']){
    $(id).addEventListener('click',addSoloGames);
  }
  if(new URLSearchParams(location.search).has('resume')||new URLSearchParams(location.search).has('join'))addSoloGames();
})();

