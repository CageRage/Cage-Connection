(function(){
  'use strict';
  const $=id=>document.getElementById(id),storage='cc-challenge-deck-playtest-v1';let token=null,state=null,busy=false;
  const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
  const poster=name=>'https://cagerage.github.io/Cage-Connection/posters/'+name.trim().toLowerCase().replace(/&/g,'and').replace(/[':!?.]/g,'').replace(/\//g,'-').replace(/\s+/g,'-')+'.jpeg?v=manual1';
  function message(text,type=''){const box=$('message');box.textContent=text;box.className='status '+type;}
  function renderMovies(){
    const first=$('first').value,second=$('second').value,names=state.game.movieIds;
    for(const id of ['first','second']){const select=$(id),val=select.value;select.replaceChildren(new Option('Choose a movie',''),...names.map(name=>new Option(name,name)));if(names.includes(val))select.value=val;}
    $('movies').replaceChildren(...names.map(name=>{const b=el('button',null,'ci-roster-card'+(name===first||name===second?' selected':'')+(state.connections.some(c=>c.a===name||c.b===name)?' connected':''));b.type='button';b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(name===first||name===second));const image=el('img');image.alt='';image.loading='lazy';image.src=poster(name);image.addEventListener('error',()=>image.hidden=true,{once:true});const box=el('span',null,'ci-movie');box.append(image,el('span',name,'ci-card-title ci-compact'));b.append(box);b.onclick=()=>{if(!$('first').value||$('second').value){$('first').value=name;$('second').value='';}else if($('first').value!==name)$('second').value=name;renderMovies();};return b;}));
  }
  function renderChain(){
    const chain=$('chain'),section=$('chainSection');chain.replaceChildren();
    section.hidden=!state.connections.length;
    const neighbors=new Map(state.game.movieIds.map(name=>[name,[]]));
    for(const link of state.connections){neighbors.get(link.a)?.push({other:link.b,link});neighbors.get(link.b)?.push({other:link.a,link});}
    const visited=new Set();
    const film=name=>{const box=el('span',null,'deck-chain-film'),image=el('img');image.alt='';image.loading='lazy';image.src=poster(name);image.addEventListener('error',()=>image.hidden=true,{once:true});box.append(image,el('span',name));return box;};
    for(const start of state.game.movieIds){
      if(neighbors.get(start)?.length!==1||visited.has(start))continue;
      const row=el('div',null,'deck-chain-row');let cursor=start;
      while(cursor&&!visited.has(cursor)){
        visited.add(cursor);row.append(film(cursor));
        const next=neighbors.get(cursor).find(entry=>!visited.has(entry.other));
        if(!next)break;
        const link=next.link,label=link.bridge?link.bridge.replace(/^film:\d+:/,''):link.aActor;
        const control=el('button',label,'deck-chain-link');control.type='button';control.setAttribute('aria-label','View saved connection '+cursor+' to '+next.other+' — '+label);
        control.onclick=()=>{document.querySelector('.deck-evidence').open=true;document.getElementById('deck-link-'+link.id)?.scrollIntoView({behavior:'smooth',block:'nearest'});};
        row.append(control);cursor=next.other;
      }
      chain.append(row);
    }
  }
  function render(){
    $('game').hidden=false;$('resumeGame').disabled=false;
    $('cardName').textContent=state.complete?'Chain complete':state.card?.name||'No playable card remains';$('cardDescription').textContent=state.complete?'All nine connections are confirmed.':state.card?.description||'Break a connection or start another puzzle.';$('cardTarget').textContent=state.card?.targetMovie||'';
    $('draw').disabled=!state.card||state.complete;$('report').querySelector('button[type="submit"]').disabled=!state.card||state.complete;
    $('progressText').textContent=state.connections.length+' / 9 links';$('scoreText').textContent=state.score+(state.score===1?' point':' points');renderMovies();renderChain();
    const feed=$('saved');feed.replaceChildren();if(!state.connections.length)feed.append(el('p','No saved connections yet.'));
    for(const link of state.connections){const item=el('article');item.id='deck-link-'+link.id;item.append(el('h3',link.a+' ↔ '+link.b),el('p',link.card+' · '+(link.bridge?link.aActor+' → '+link.bridge.replace(/^film:\d+:/,'')+' → '+link.bActor:link.aActor)));
      for(const proof of link.verifiedCreditProofs||[]){const p=el('p',proof.production+' — '+proof.actor+' ');if(proof.source){const a=el('a','Source');a.href=proof.source;a.target='_blank';a.rel='noopener';p.append(a);}item.append(p);}
      const cut=el('button','Break connection');cut.type='button';cut.addEventListener('click',()=>{if(confirm('Break this saved connection?'))request('remove',{id:link.id});});item.append(cut);feed.append(item);}
  }
  async function request(action,input={}){
    if(busy)return;busy=true;for(const button of document.querySelectorAll('button'))button.disabled=true;
    message('Checking the challenge…');
    try{const response=await window.ccGauntletFetch('/challenge-deck/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...input})});const data=await response.json();if(!response.ok)throw Error(data.error||'The game service is unavailable.');token=data.token;state=data.state;localStorage.setItem(storage,token);message(data.outcome?.reason||'Puzzle ready.',data.outcome?.status||'');render();if(data.outcome?.status==='satisfied'){$('first').value='';$('second').value='';for(const id of ['actor','left','right','bridge'])$(id).value='';renderMovies();}}
    catch(error){message(error.message,'inconclusive');}
    finally{busy=false;for(const button of document.querySelectorAll('button'))button.disabled=false;if(state)render();else $('resumeGame').disabled=!token;}
  }
  $('type').addEventListener('change',()=>{$('direct').hidden=$('type').value!=='shared';$('bridgeFields').hidden=$('type').value!=='bridge';});
  for(const id of ['first','second'])$(id).addEventListener('change',renderMovies);
  $('report').addEventListener('submit',event=>{event.preventDefault();if(!$('first').value||!$('second').value||$('first').value===$('second').value){message('Choose two different assigned movies.','violated');return;}request('attempt',{a:$('first').value,b:$('second').value,type:$('type').value,actor:$('actor').value,leftActor:$('left').value,bridge:$('bridge').value,rightActor:$('right').value});});
  $('draw').onclick=()=>request('redraw');$('newGame').onclick=()=>{if(state&&!confirm('Start a new Challenge Deck puzzle?'))return;request('create');};$('resumeGame').onclick=()=>request('resume');
  try{token=localStorage.getItem(storage);}catch{}$('resumeGame').disabled=!token;if(token)request('resume');
})();
