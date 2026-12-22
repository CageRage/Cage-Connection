/* Development-only single-player Gauntlet host, on the existing board. */
(function(){
  "use strict";
  const parameters=new URLSearchParams(location.search);
  if(parameters.get("gauntletPrototype")!=="1")return;
  window.ccGauntletActive=true;
  document.body.classList.add('cc-gauntlet-prototype');
  const compactStyle=document.createElement('style');
  compactStyle.textContent=`
  body.cc-gauntlet-prototype #toolbar .toolbar-title-row{height:auto!important;min-height:0!important;align-items:flex-start!important;padding-top:4px!important}
  body.cc-gauntlet-prototype #toolbar .brand-lockup{align-items:flex-start!important}
  body.cc-gauntlet-prototype #toolbar .brand-stack{justify-content:flex-start!important;gap:3px!important}
  body.cc-gauntlet-prototype #toolbar .brand-wordmark{margin:0!important;transform:none!important;line-height:1.02!important}
  body.cc-gauntlet-prototype .cc-gauntlet-name{display:block;color:#f5cb74;font:700 24px/1.1 Georgia,serif;text-align:center;letter-spacing:.06em}
  @media(max-width:600px){
   body.cc-gauntlet-prototype #toolbar .toolbar-title-row{width:100%!important;min-height:0!important;height:auto!important;border:0!important;padding:4px 0!important}
   body.cc-gauntlet-prototype #toolbar .brand-lockup{width:100%!important;justify-content:center!important;padding:0!important}
   body.cc-gauntlet-prototype #toolbar .brand-stack{display:grid!important;grid-template-columns:1fr 1fr!important;width:100%!important;max-width:none!important;gap:4px 8px!important;align-items:center!important}
   body.cc-gauntlet-prototype #toolbar .brand-wordmark{grid-column:1/-1;grid-row:2;text-align:center!important;font-size:18px!important}
   body.cc-gauntlet-prototype #toolbar .brand-tagline{display:none!important}
   body.cc-gauntlet-prototype .cc-gauntlet-name{grid-column:1/-1;grid-row:1;font-size:22px!important}
   body.cc-gauntlet-prototype .cc-gauntlet-label{grid-column:1/-1;grid-row:3;margin:0!important;font-size:16px!important;max-width:none!important}
   body.cc-gauntlet-prototype .cc-gauntlet-nav{margin:0!important;min-height:38px!important;font-size:15px!important}
   body.cc-gauntlet-prototype #toolbar .toolbar-actions-row{width:100%!important;height:auto!important;min-height:0!important;padding:0!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-template-rows:auto!important;gap:4px!important;height:auto!important;min-height:0!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid>button,body.cc-gauntlet-prototype #toolbar .top-action-grid>details{grid-column:auto!important;grid-row:auto!important;min-height:62px!important;height:auto!important}
   body.cc-gauntlet-prototype #toolbar .toolbar-actions-row .top-utility-row,body.cc-gauntlet-prototype #toolbar .top-utility-row{display:none!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid>.toolbar-menu.tools-menu>summary{height:62px!important;min-height:62px!important;padding:3px!important;gap:2px!important;justify-content:center!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid>.toolbar-menu.tools-menu>summary .top-symbol.top-image-symbol,
   body.cc-gauntlet-prototype #toolbar .top-action-grid>.toolbar-menu.tools-menu>summary .top-symbol.top-image-symbol img{width:28px!important;height:28px!important;max-width:28px!important;max-height:28px!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid>.toolbar-menu.tools-menu>summary>span:last-of-type{line-height:1.1!important}
   body.cc-gauntlet-prototype .cc-gauntlet-mobile-arrange{display:block!important}
   body.cc-gauntlet-prototype #toolbar .utility-text-field{display:none!important}
  }`;
  document.head.append(compactStyle);
  const quoteStyle=document.createElement('style');
  quoteStyle.textContent=`
    body.cc-gauntlet-prototype .cc-caged-in-top-quote{display:flex!important;position:relative!important;align-items:center!important;gap:12px!important;width:calc(100% - 18px)!important;margin:6px 9px!important;padding:8px 10px!important;border:1px solid #9b7339!important;border-radius:7px!important;background:#211513!important;box-sizing:border-box!important;max-width:none!important;height:auto!important;min-height:0!important}
    body.cc-gauntlet-prototype .cc-caged-in-top-quote .cage-photo-wrap{flex:0 0 65px!important;width:65px!important;height:65px!important;overflow:hidden!important;min-width:65px!important}
    body.cc-gauntlet-prototype .cc-caged-in-top-quote #cageRandomPhoto{width:100%!important;height:100%!important;object-fit:cover!important}
    body.cc-gauntlet-prototype .cc-caged-in-top-quote blockquote{font-size:clamp(14px,3.6vw,18px)!important;line-height:1.25!important;margin:3px 0!important}
    body.cc-gauntlet-prototype .cc-caged-in-top-quote .cage-quote-kicker,
    body.cc-gauntlet-prototype .cc-caged-in-top-quote .cage-quote-credit{font-size:10px!important}
    body.cc-gauntlet-prototype #cageSmallQuoteToggle{display:none!important}
  `;
  document.head.append(quoteStyle);
  function positionQuote(){
    const quote=document.querySelector('.cage-quote-panel'),toolbar=document.getElementById('toolbar');
    if(!quote||!toolbar||document.body.classList.contains('ci-theater-active'))return;
    if(window.innerWidth<=1359){
      if(toolbar.nextElementSibling!==quote)toolbar.after(quote);
      quote.classList.remove('cc-below-board');quote.classList.add('cc-caged-in-top-quote');
    }else quote.classList.remove('cc-caged-in-top-quote');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',positionQuote,{once:true});
  else positionQuote();
  window.addEventListener('resize',()=>requestAnimationFrame(positionQuote));
  new MutationObserver(()=>positionQuote()).observe(document.body,{childList:true,subtree:true});
  const rulesLink=document.createElement('button');
  rulesLink.type='button';rulesLink.textContent='Caged In Rules — Classic, Advanced, and Expert';
  rulesLink.onclick=()=>window.open('/caged-in-rules.html','_blank','noopener');
  const toolsMenu=document.querySelector('.tools-menu-panel');toolsMenu?.prepend(rulesLink);
  const phoneArrange=document.createElement('button');
  phoneArrange.type='button';phoneArrange.className='cc-gauntlet-nav cc-gauntlet-mobile-arrange';
  phoneArrange.textContent='Arrange board';phoneArrange.style.display='none';
  phoneArrange.onclick=()=>document.getElementById('arrangeExistingBoardBtn')?.click();
  window.ccGauntletProgress=()=>true;
  const sharedCode=parameters.get("shared")?.toUpperCase()||"";
  let difficulty=parameters.get("difficulty")||"classic";
  let sharedSession=null,sharedState=null,sharedPending=false;
  const storageKey="cc-gauntlet-prototype-v1-"+difficulty;
  let game=null;
  const localProofs=new Map();
  const label=document.createElement("div");
  label.style.cssText="font:600 14px/1.35 Arial,sans-serif;color:#f5cb74;margin:7px auto 0;text-align:center;white-space:pre-line;max-width:175px;letter-spacing:normal;text-transform:none";
  label.className='cc-gauntlet-label';
  label.setAttribute("role","status");
  label.textContent="Loading…";
  const brand=document.querySelector(".brand-stack");
  const modeName=document.createElement("span");
  modeName.className="cc-gauntlet-name";
  modeName.textContent="Caged In";
  brand?.prepend(modeName);
  brand?.append(label);
  const modePicker=document.createElement("button");
  modePicker.type="button";
  modePicker.className='cc-gauntlet-nav';
  modePicker.textContent="Game modes";
  modePicker.style.cssText="display:block;margin:7px auto;padding:6px 10px;border:1px solid #a17a37;border-radius:5px;background:#201912;color:#f5cb74;font:600 15px Arial,sans-serif";
  modePicker.onclick=()=>location.href="/game-mode-preview.html?mode=gauntlet";
  brand?.append(modePicker);
  const orderButton=modePicker.cloneNode(false);
  orderButton.textContent="Assigned order";
  orderButton.hidden=true;
  brand?.append(orderButton);
  const orderDialog=document.createElement("dialog");
  orderDialog.style.cssText="width:min(460px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;background:#251a11;color:#fff3df;border:1px solid #a17a37;border-radius:12px;padding:20px;font:20px/1.4 Arial,sans-serif";
  orderDialog.setAttribute("aria-label","Assigned movie order");
  const heading=document.createElement("h2");
  heading.textContent="Assigned movie order";
  heading.style.cssText="font:700 24px Georgia,serif;color:#f5cb74";
  const list=document.createElement("ol");
  const close=document.createElement("button");
  close.textContent="Close";
  close.type="button";
  close.style.cssText=modePicker.style.cssText;
  close.onclick=()=>orderDialog.close();
  orderDialog.append(heading,list,close);
  document.body.append(orderDialog);
  orderButton.onclick=()=>{
    if(!game)return;
    list.replaceChildren(...game.movieIds.map(name=>{const li=document.createElement("li");li.textContent=name;return li;}));
    orderDialog.showModal();
  };
  for(const selector of ['button[onclick="openMoviePicker()"]','#onlineButton','#ccExitGameButton','#mainChallengeButton','button[onclick="openSkipModal()"]','button[onclick="openSkipConfirm()"]','button[onclick="startRemoveMovie()"]','button[onclick="resetBoard()"]']){
    const button=document.querySelector(selector);
    if(button)button.style.setProperty('display','none','important');
  }
  for(const button of document.querySelectorAll('.top-action-grid button')){
    if(button.textContent.trim()==='Skip'){
      if(!sharedCode)button.style.setProperty('display','none','important');
      else button.onclick=()=>void sharedAction('skip',{});
    }
    if(sharedCode&&button.textContent.trim()==='Bonus')button.style.setProperty('display','none','important');
  }
  if(sharedCode){
    const invite=modePicker.cloneNode(false);invite.textContent='Copy invite';
    invite.onclick=async()=>{const url=new URL('/game-mode-preview.html?join='+encodeURIComponent(sharedCode),location.origin);try{await navigator.clipboard.writeText(url.href);setStatus('Shared game invite copied.');}catch{setStatus('Shared game room '+sharedCode);}};
    brand?.append(invite);
  }
  if(sharedCode){
    const recoveryButton=document.createElement('button');recoveryButton.type='button';recoveryButton.textContent='Save recovery code';
    document.querySelector('.tools-menu-panel')?.append(recoveryButton);
    const recoveryDialog=document.createElement('dialog');
    recoveryDialog.style.cssText="width:min(540px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;background:#251a11;color:#fff3df;border:1px solid #a17a37;border-radius:12px;padding:20px;font:20px/1.4 Arial,sans-serif";
    recoveryDialog.setAttribute('aria-label','Save your private recovery code');
    const heading=document.createElement('h2');heading.textContent='Save your shared game';heading.style.color='#f5cb74';
    const note=document.createElement('p');note.textContent='Room '+sharedCode+'. Keep your recovery code private. Use it with this room code to resume your own seat on another device.';
    const field=document.createElement('input');field.type='password';field.readOnly=true;field.setAttribute('aria-label','Private recovery code');field.style.cssText='box-sizing:border-box;width:100%;padding:10px;font:18px Arial,sans-serif;background:#18120e;color:#fff3df;border:1px solid #a17a37';
    const message=document.createElement('p');message.setAttribute('role','status');
    const copy=modePicker.cloneNode(false);copy.textContent='Copy recovery code';copy.onclick=async()=>{try{await navigator.clipboard.writeText(field.value);message.textContent='Recovery code copied.';}catch{field.type='text';field.select();message.textContent='Select and copy the code.';}};
    const reveal=modePicker.cloneNode(false);reveal.textContent='Show code';reveal.onclick=()=>{field.type=field.type==='password'?'text':'password';reveal.textContent=field.type==='password'?'Show code':'Hide code';};
    const closeRecovery=modePicker.cloneNode(false);closeRecovery.textContent='Close';closeRecovery.onclick=()=>recoveryDialog.close();
    recoveryDialog.append(heading,note,field,copy,reveal,message,closeRecovery);document.body.append(recoveryDialog);
    recoveryDialog.addEventListener('close',()=>{field.value='';field.type='password';reveal.textContent='Show code';message.textContent='';});
    recoveryButton.onclick=()=>{if(!sharedSession?.token){setStatus('Wait for the saved game to load.');return;}document.querySelector('details.tools-menu')?.removeAttribute('open');field.value=sharedSession.token;recoveryDialog.showModal();};
  }
  brand?.append(phoneArrange);
  const reset=document.getElementById("mainStartFreshButton");
  if(reset){
    reset.textContent=sharedCode?'Game modes':'New Puzzle';
    reset.onclick=()=>{
      if(sharedCode){location.href='/game-mode-preview.html';return;}
      if(getBoardData().connections.length&&!confirm("Start a new Caged In puzzle? This replaces your current single-player puzzle."))return;
      localStorage.removeItem(storageKey);
      location.reload();
    };
  }
  const boardForRules=(board=getBoardData())=>{
    const names=new Map(board.nodes.map(node=>[String(node.id),node.name]));
    return {nodes:board.nodes.map(node=>({id:node.name})),connections:board.connections.map(link=>({
      aId:names.get(String(link.aId)),bId:names.get(String(link.bId))
    }))};
  };
  const actorKey=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  window.ccGauntletServerCredit=(link,slot,title,actor)=>{
    const proof=sharedState?.board.connections.find(c=>c.id===link.id)?.verifiedCreditProofs||localProofs.get(String(link.id));
    const credit=proof?.[slot];
    if(!credit||actorKey(credit.production)!==actorKey(title)||actorKey(credit.actor)!==actorKey(actor)||!credit.source)return null;
    if(link.type!=='shared'&&(slot===1||slot===2)&&(link.bridgeYear||link.bridgeMediaType||link.bridgeProductionId))return null;
    return credit;
  };
  window.ccGauntletStoreProof=async link=>{
    if(sharedCode||!link?.id)return;
    try{
      const response=await (window.ccGauntletFetch||fetch)('/gauntlet/proof',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(3000),body:JSON.stringify({a:link.a.name,b:link.b.name,type:link.type,sharedActor:link.sharedActor,bridgeTitle:link.bridgeTitle,leftActor:link.leftActor,rightActor:link.rightActor})});
      if(!response.ok)return;
      const result=await response.json();if(Array.isArray(result.credits)&&result.credits.length){localProofs.set(String(link.id),result.credits);save();progress();}
    }catch{}
  };
  function structure(){
    return game?CageGauntletRules.assessGauntlet(game,boardForRules()):null;
  }
  function progress(){
    if(!game)return true;
    const result=structure();
    label.textContent=difficulty[0].toUpperCase()+difficulty.slice(1)+"\n"+result.connections+"/"+result.target;
    if(sharedState)label.textContent+='\nRoom '+sharedCode+' · '+(sharedState.players.length<2?'Waiting for player 2':sharedState.players[sharedState.turn]?.name+"'s turn");
    if(result.complete)label.textContent+=" · Complete chain; verify cast credits";
    window.CagedInTheater?.render({game,board:getBoardData(),assessment:result,players,turn:currentPlayerIndex,sharedCode});
    orderButton.hidden=game.difficulty==="classic";
    if(orderButton.hidden)orderButton.style.display="none";else orderButton.style.display="block";
    return true;
  }
  window.ccGauntletProgress=progress;
  window.ccGauntletStructuralAssessment=structure;
  window.ccGauntletCheckBeforeSave=(first,second)=>{
    if(!game)return "Wait for the assigned movies to load.";
    if(sharedCode&&(sharedPending||!sharedState||sharedState.players.length<2||sharedState.turn!==sharedSession.seat))return "Wait for your turn in the shared game.";
    const proposed=boardForRules();
    const next=CageGauntletRules.nextRequiredPair(game,proposed);
    if(next&&(!next.includes(first.name)||!next.includes(second.name)))return 'Connect '+next.join(' and ')+' next in the assigned order.';
    proposed.connections.push({aId:first.name,bId:second.name});
    const result=CageGauntletRules.assessGauntlet(game,proposed);
    return result.valid?"":result.problems[0];
  };
  const layoutKey=()=> 'cc-gauntlet-layout-'+sharedCode+'-'+sharedSession?.seat;
  const save=()=>{
    if(!game)return;
    if(sharedCode&&sharedSession){localStorage.setItem(layoutKey(),JSON.stringify(getBoardData().nodes.map(({id,x,y})=>({id,x,y}))));return;}
    localStorage.setItem(storageKey,JSON.stringify({game,board:getBoardData(),score:Number(players[0]?.score||0),proofs:[...localProofs]}));
  };
  window.saveBoard=save;
  window.saveTwoPlayerState=save;
  async function sharedRequest(action,input){
    const headers={'Content-Type':'application/json'};
    const options={method:'POST',headers,body:JSON.stringify({code:sharedCode,sessionToken:sharedSession.token,revision:sharedState?.revision,...(input||{})}),cache:'no-store'};
    const endpoint='/gauntlet/shared/'+action;
    let response;
    try{response=await (window.ccGauntletFetch||fetch)(endpoint,options);}catch(error){if(action==='state')throw error;response=await (window.ccGauntletFetch||fetch)(endpoint,options);}
    const payload=await response.json();
    if(!response.ok)throw Error(payload.error||'Shared test action failed.');
    return payload;
  }
  function applyShared(result){
    if(sharedState&&result.state.revision<=sharedState.revision)return;
    const priorPositions=new Map(getBoardData().nodes.map(node=>[String(node.id),{x:node.x,y:node.y}]));
    if(!priorPositions.size)try{for(const node of JSON.parse(localStorage.getItem(layoutKey())||'[]'))if(Number.isFinite(node.x)&&Number.isFinite(node.y))priorPositions.set(String(node.id),{x:node.x,y:node.y});}catch{}
    sharedState=result.state;game=CageGameConfig.normalize(sharedState.game);difficulty=game.difficulty;
    players=sharedState.players.map(p=>({name:p.name,score:p.score}));
    currentPlayerIndex=sharedState.turn;
    const phone=window.matchMedia('(max-width:600px)').matches;
    const localBoard={...sharedState.board,nodes:sharedState.board.nodes.map((node,i)=>({...node,...(priorPositions.get(String(node.id))||(phone?{x:12+(i%3)*118,y:12+Math.floor(i/3)*118}:{}))}))};
    loadBoardFromData(localBoard);
    updateScoreDisplay();progress();
    const badge=document.getElementById('onlineStatusBadge');if(badge)badge.textContent=sharedCode;
  }
  async function refreshShared(){
    if(sharedPending||document.hidden)return;
    try{applyShared(await sharedRequest('state'));}
    catch(error){setStatus(error.message);}
  }
  async function sharedAction(action,input){
    if(sharedPending)return false;
    sharedPending=true;
    try{const result=await sharedRequest(action,{...input,requestId:crypto.randomUUID()});applyShared(result);setStatus('Shared board saved.');return true;}
    catch(error){setStatus(error.message);return false;}
    finally{sharedPending=false;void refreshShared();}
  }
  if(sharedCode){
    window.ccGauntletSharedRevision=()=>sharedState?.revision;
    window.ccGauntletCommitShared=async(first,second,result,revision)=>{
      const type=result.type==='SHARED'?'shared':'bridge';
      return sharedAction('play',{revision,aId:first.id,bId:second.id,type,sharedActor:result.sharedActor,bridgeTitle:result.bridgeTitle,leftActor:result.leftActor,rightActor:result.rightActor});
    };
    window.ccGauntletRemoveShared=(connectionId,wrong)=>sharedAction('remove',{connectionId,wrong:!!wrong});
  }
  async function begin(){
    loadBoardFromData({nodes:[],connections:[]});
    if(sharedCode){
      try{sharedSession=JSON.parse(sessionStorage.getItem('cc-gauntlet-shared-session-'+sharedCode)||'null');}catch{}
      if(!sharedSession?.token){location.href='/game-mode-preview.html?join='+encodeURIComponent(sharedCode);return;}
      applyShared(await sharedRequest('state'));
      setStatus('Shared game '+sharedCode+' is saved. Invite another player using the room code.');
      setInterval(refreshShared,2000);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshShared();});
      return;
    }
    let saved,savedAssessment;
    const savedText=localStorage.getItem(storageKey);
    if(savedText){
      try{
        saved=JSON.parse(savedText);
        game=CageGameConfig.normalize(saved.game);
        if(game.difficulty!==difficulty||!Array.isArray(saved.board?.nodes)||!Array.isArray(saved.board?.connections))throw Error("Invalid saved puzzle.");
        savedAssessment=CageGauntletRules.assessGauntlet(game,boardForRules(saved.board));
        const assigned=new Set(game.movieIds);
        const savedNames=saved.board.nodes.map(node=>node.name);
        if(savedNames.length!==assigned.size||new Set(savedNames).size!==assigned.size||savedNames.some(name=>!assigned.has(name)))throw Error("The saved assignment does not match its movies.");
        for(const [id,proof] of Array.isArray(saved.proofs)?saved.proofs:[])localProofs.set(String(id),proof);
      }catch{throw Error("Your saved puzzle could not be loaded safely. Open Game modes or explicitly start a new puzzle if you want to replace it.");}
    }
    if(!saved){
      const response=await (window.ccGauntletFetch||fetch)("/gauntlet/assignment?difficulty="+encodeURIComponent(difficulty),{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok)throw Error(payload.error||"No playable puzzle is available.");
      game=CageGameConfig.normalize(payload);
      const phone=window.matchMedia('(max-width:600px)').matches;
      saved={game,score:0,board:{nodes:game.movieIds.map((name,index)=>({id:crypto.randomUUID(),name,x:phone?12+(index%3)*118:100+(index%5)*180,y:phone?12+Math.floor(index/3)*118:100+Math.floor(index/5)*180})),connections:[]}};
    }
    players=[{name:"You",score:Number(saved.score||0)}];
    currentPlayerIndex=0;
    loadBoardFromData(saved.board);
    save();
    progress();
    setStatus(savedAssessment&&!savedAssessment.valid?"Your saved puzzle was restored. Verify the board to review existing rule findings.":"Connect the assigned films to complete Caged In.");
  }
  begin().catch(error=>{
    label.textContent="Caged In unavailable\n"+(error.message||"Could not start Caged In.");
    setStatus(error.message||"Could not start Caged In.");
  });
})();
