/* Caged In theater presentation. Uses the existing board, connection dialog, referee and save hooks. */
(function(){
  'use strict';
  if(new URLSearchParams(location.search).get('gauntletPrototype')!=='1')return;
  let theater,selected='',slots=[],gameKey='',lastContext,selectedPair='',lastSignature='';
  const titleFor=(name)=>name||'Empty movie slot';
  const element=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
  const button=(text,fn,cls='')=>{const el=element('button',cls,text);el.type='button';el.addEventListener('click',fn);return el;};
  const pairKey=(a,b)=>JSON.stringify([a,b].sort());
  function movieCard(name,compact=false){
    const card=element('span','ci-movie');
    if(name){const image=element('img');image.alt='';image.loading='lazy';image.src=posterSrcForMovie(name);image.addEventListener('error',()=>{image.hidden=true;},{once:true});card.append(image);}
    card.append(element('span',compact?'ci-card-title ci-compact':'ci-card-title',titleFor(name)));
    return card;
  }
  function status(text){theater.message.textContent=text;}
  function persist(){try{localStorage.setItem('caged-in-slots-v1:'+gameKey,JSON.stringify(slots));}catch{}}
  function selectMovie(name){selected=selected===name?'':name;status(selected?'Selected '+selected+'. Choose an empty or unconnected numbered slot.':'Choose a movie, then a slot.');renderBoard();}
  function place(name,index){
    try{slots=CagedInSlots.placeMovie(lastContext.game,lastContext.board,slots,name,index);selected='';persist();status(name+' placed. Choose a connector to report a connection.');renderBoard();}
    catch(error){status(error.message);}
  }
  function openPair(a,b){
    if(!a||!b){status('Place both neighboring movies first.');return;}
    const first=nodes.find(n=>n.name===a),second=nodes.find(n=>n.name===b);
    if(!first||!second)return;
    selectedPair=pairKey(a,b);renderBoard();
    connectModeActive=true;connectFirstNode=null;
    Promise.resolve(handleConnectClick(first)).then(()=>handleConnectClick(second)).catch(error=>status(error.message));
    theater.report.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function showSaved(link,first,second,qc){
    const dialog=theater.details;dialog.replaceChildren(element('h2','',first+' ↔ '+second));
    const label=link.type==='shared'?link.sharedActor:link.bridgeTitle+' · '+link.leftActor+' / '+link.rightActor;
    dialog.append(element('p','',label));
    for(const check of qc?.checks||[]){const row=element('p','',check.production+' — '+check.actor+' · '+check.status);if(check.source){const a=element('a','',' Source');a.href=check.source;a.target='_blank';a.rel='noopener';row.append(a);}dialog.append(row);}
    dialog.append(button('Break this connection',async()=>{dialog.close();await breakConnectionFromBoard(link.id);renderBoard();}),button('Close',()=>dialog.close()));dialog.showModal();
  }
  function connector(index,next,loop=false,requiredPair=null){
    const {board}=lastContext,first=slots[index],second=slots[next];
    const byId=new Map(board.nodes.map(n=>[String(n.id),n.name]));
    const link=first&&second?board.connections.find(c=>pairKey(byId.get(String(c.aId)),byId.get(String(c.bId)))===pairKey(first,second)):null;
    const qc=link?window.ccBoardQcVerifyConnections?.().results.find(result=>String(result.id)===String(link.id)):null;
    const review=qc&&['review','unverified'].includes(qc.status);
    const invalid=qc?.checks?.some(check=>check.documented===true);
    const text=link?(link.type==='shared'?link.sharedActor:link.bridgeTitle):'Report link';
    const required=!!(requiredPair&&first&&second&&pairKey(first,second)===pairKey(...requiredPair));
    const item=button('',()=>link?showSaved(link,first,second,qc):openPair(first,second),'ci-connector'+(link?' ci-saved':'')+(review?' ci-review':'')+(invalid?' ci-invalid':'')+(loop?' ci-loop':'')+(required?' ci-next-required':'')+(first&&second&&selectedPair===pairKey(first,second)?' ci-selected-link':''));
    item.setAttribute('aria-label',(link?'Saved connection ': 'Report connection ')+'Movie '+(index+1)+' to Movie '+(next+1)+(link?' — '+text:''));
    item.append(element('span','ci-connector-num',(index+1)+' ↔ '+(next+1)),element('span','ci-connector-text',text));
    if(review)item.append(element('span','ci-connector-status',invalid?'Incorrect':'Review'));
    if(required){item.setAttribute('aria-current','step');item.append(element('span','ci-next-label','Next required'));}
    if(!first||!second||lastContext.game.difficulty==='advanced'&&!link&&!required)item.disabled=true;
    return item;
  }
  function renderBoard(){
    if(!theater||!lastContext)return;
    const {game,board,assessment}=lastContext,connected=CagedInSlots.connectedMovies(board);
    const byId=new Map(board.nodes.map(node=>[String(node.id),node.name]));
    const requiredPair=CageGauntletRules.nextRequiredPair(game,{connections:board.connections.map(link=>({aId:byId.get(String(link.aId)),bId:byId.get(String(link.bId))}))});
    const fixed=game.difficulty!=='classic';
    theater.nextStep.hidden=game.difficulty!=='advanced';
    theater.nextStep.textContent=requiredPair?'Next connection: '+(game.movieIds.indexOf(requiredPair[0])+1)+' → '+(game.movieIds.indexOf(requiredPair[1])+1)+' · '+requiredPair.join(' ↔ '):'All nine assigned connections are present. Verify the board.';
    theater.roster.replaceChildren(...game.movieIds.map((name,index)=>{
      const placed=slots.includes(name),card=button('',()=>game.difficulty==='classic'&&selectMovie(name),'ci-roster-card'+(placed?' ci-placed':'')+(selected===name?' ci-chosen':''));
      if(requiredPair?.includes(name))card.classList.add('ci-next-movie');
      card.disabled=game.difficulty!=='classic'||connected.has(name);card.draggable=game.difficulty==='classic'&&!connected.has(name);
      card.setAttribute('aria-label',(fixed?'Movie '+(index+1)+' — ':'')+name+(placed?' · placed':' · available'));card.setAttribute('aria-pressed',String(selected===name));
      if(fixed)card.append(element('span','ci-roster-number',String(index+1)));
      card.append(movieCard(name,true));
      card.addEventListener('dragstart',event=>event.dataTransfer.setData('text/plain',name));return card;
    }));
    const chain=theater.chain;chain.replaceChildren();
    for(let start=0;start<10;start+=5){
      const row=element('div','ci-chain-row');
      for(let i=start;i<Math.min(10,start+5);i++){
        const name=slots[i],slot=button('',()=>{if(selected)place(selected,i);else if(name&&game.difficulty==='classic'&&!connected.has(name))selectMovie(name);else status(name?'Select a connector to report a connection.':'Select an assigned movie first.');},'ci-slot'+(name?' ci-filled':'')+(selected&&name===selected?' ci-chosen':''));
        slot.setAttribute('aria-label','Movie slot '+(i+1)+(name?' — '+name:' — empty'));slot.append(element('span','ci-slot-number',String(i+1)),movieCard(name));
        slot.addEventListener('dragover',event=>{if(game.difficulty==='classic')event.preventDefault();});slot.addEventListener('drop',event=>{event.preventDefault();place(event.dataTransfer.getData('text/plain'),i);});row.append(slot);
        if(i<Math.min(10,start+5)-1)row.append(connector(i,i+1,false,requiredPair));
      }
      chain.append(row);
      if(start===0){const mid=element('div','ci-row-join');mid.append(connector(4,5,false,requiredPair));chain.append(mid);}
    }
    if(game.difficulty==='expert'){const closure=element('div','ci-closure');closure.append(element('span','','Close the loop'),connector(9,0,true));chain.append(closure);}
    const placedCount=slots.filter(Boolean).length;
    theater.movies.textContent=placedCount+' / 10 movies placed';theater.links.textContent=(assessment?.connections||0)+' / '+(game.difficulty==='expert'?10:9)+' connections';
    theater.progress.value=assessment?.connections||0;theater.progress.max=game.difficulty==='expert'?10:9;
    theater.difficulty.textContent=game.difficulty[0].toUpperCase()+game.difficulty.slice(1);
    theater.score.textContent=(lastContext.players||[]).map(p=>p.name+' '+p.score).join('  ·  ')+(lastContext.sharedCode?'  ·  Room '+lastContext.sharedCode+'  ·  '+(lastContext.players[lastContext.turn]?.name||'Waiting')+'’s turn':'');
    theater.remove.disabled=!selected||!slots.includes(selected)||connected.has(selected)||game.difficulty!=='classic';
    if(assessment?.complete)status('The board is structurally complete. Verify the entire board to confirm the win.');
  }
  function mount(){
    const main=element('main','ci-theater');main.id='cagedInTheater';
    const header=element('header','ci-marquee');
    header.append(element('div','ci-title','CAGED IN'),element('p','ci-tagline','Ten movies. No escape.'),element('small','ci-umbrella','CAGE CONNECTION'));
    const quote=element('div','ci-quote-holder');const control=element('nav','ci-controls');
    const difficulty=element('span','ci-difficulty');
    control.append(difficulty,button('Game modes',()=>location.href='/game-mode-preview.html'),button('Rules',()=>window.open('/caged-in-rules.html','_blank','noopener')),button('Verify board',()=>document.getElementById('ccBoardQcOpen')?.click()));
    if(new URLSearchParams(location.search).has('shared')){
      control.append(button('Copy invite',()=>[...document.querySelectorAll('.cc-gauntlet-nav')].find(b=>b.textContent==='Copy invite')?.click()),button('Skip turn',()=>[...document.querySelectorAll('#toolbar .top-action-grid button')].find(b=>b.textContent.trim()==='Skip')?.click()));
    }else control.append(button('New puzzle',()=>document.getElementById('mainStartFreshButton')?.click()),button('Bonus',()=>[...document.querySelectorAll('#toolbar .top-action-grid button')].find(b=>b.textContent.trim()==='Bonus')?.click()));
    const score=element('p','ci-score');const assigned=element('section','ci-section');assigned.append(element('h2','','Assigned movies'));const roster=element('div','ci-roster');const nextStep=element('p','ci-next-step');nextStep.setAttribute('aria-live','polite');assigned.append(nextStep,roster);
    const chainSection=element('section','ci-section');const heading=element('div','ci-section-heading');heading.append(element('h2','','Build the chain'));
    const remove=button('Remove selected placement',()=>{const index=slots.indexOf(selected);if(index>=0){try{slots=CagedInSlots.removeMovie(lastContext.game,lastContext.board,slots,index);selected='';persist();renderBoard();}catch(error){status(error.message);}}});heading.append(remove);chainSection.append(heading);
    const message=element('p','ci-message','Choose a movie, then a numbered slot. Select a connector when both movies are placed.');message.setAttribute('role','status');chainSection.append(message);
    const chain=element('div','ci-chain');chainSection.append(chain);
    const report=element('section','ci-section ci-report');report.append(element('h2','','Report Connection'),element('p','ci-hint','Select a connection indicator between neighboring movies. The existing cast referee checks each submission.'));
    const overlay=document.getElementById('connectionOverlay');if(overlay){report.append(overlay);document.getElementById('connectionDialog')?.setAttribute('aria-modal','false');}
    const footer=element('footer','ci-progress');const movies=element('span'),links=element('span'),progress=element('progress');footer.append(movies,progress,links);
    const details=element('dialog','ci-details');main.append(header,quote,control,score,assigned,chainSection,report,footer,details);
    const toolbar=document.getElementById('toolbar');toolbar.before(main);document.body.classList.add('ci-theater-active');
    function moveQuote(){const existing=document.querySelector('.cage-quote-panel');if(existing&&existing.parentElement!==quote){quote.append(existing);existing.classList.remove('cc-below-board');existing.classList.add('ci-theater-quote');}}
    moveQuote();document.addEventListener('DOMContentLoaded',moveQuote,{once:true});window.addEventListener('resize',()=>requestAnimationFrame(moveQuote));
    // Keep the original tools menu, including its evidence export and recovery dialog, available.
    const tools=document.querySelector('details.tools-menu');if(tools)control.append(tools);
    return {main,roster,chain,report,details,message,movies,links,progress,difficulty,score,remove,nextStep};
  }
  window.CagedInTheater={render(context){
    lastContext=context;
    if(!theater)theater=mount();
    const key=context.sharedCode||JSON.stringify([context.game.difficulty,context.game.movieIds]);
    if(gameKey!==key){gameKey=key;let saved;try{saved=JSON.parse(localStorage.getItem('caged-in-slots-v1:'+key)||'null');}catch{}slots=CagedInSlots.restoreSlots(context.game,context.board,saved);selected='';persist();}
    else {const restored=CagedInSlots.restoreSlots(context.game,context.board,slots);if(JSON.stringify(restored)!==JSON.stringify(slots)){slots=restored;persist();}}
    const creditStates=window.ccBoardQcVerifyConnections?.().results.map(result=>[result.id,result.status])||[];
    const signature=JSON.stringify([context.game,context.board.connections,context.players,context.turn,creditStates]);
    if(lastSignature!==signature){lastSignature=signature;renderBoard();}
  }};
})();
