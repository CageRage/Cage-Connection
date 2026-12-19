/* Development-only single-player Gauntlet host, on the existing board. */
(function(){
  "use strict";
  const parameters=new URLSearchParams(location.search);
  if(parameters.get("gauntletPrototype")!=="1")return;
  window.ccGauntletActive=true;
  document.body.classList.add('cc-gauntlet-prototype');
  const compactStyle=document.createElement('style');
  compactStyle.textContent=`@media(max-width:600px){
   body.cc-gauntlet-prototype #toolbar .toolbar-title-row{width:100%!important;min-height:0!important;height:auto!important;border:0!important;padding:4px 0!important}
   body.cc-gauntlet-prototype #toolbar .brand-lockup{width:100%!important;justify-content:center!important;padding:0!important}
   body.cc-gauntlet-prototype #toolbar .brand-stack{display:grid!important;grid-template-columns:1fr 1fr!important;width:100%!important;max-width:none!important;gap:4px 8px!important;align-items:center!important}
   body.cc-gauntlet-prototype #toolbar .brand-wordmark{grid-column:1;grid-row:1;text-align:center!important;font-size:18px!important}
   body.cc-gauntlet-prototype #toolbar .brand-tagline{display:none!important}
   body.cc-gauntlet-prototype .cc-gauntlet-label{grid-column:2;grid-row:1;margin:0!important;font-size:16px!important;max-width:none!important}
   body.cc-gauntlet-prototype .cc-gauntlet-nav{margin:0!important;min-height:38px!important;font-size:15px!important}
   body.cc-gauntlet-prototype #toolbar .toolbar-actions-row{width:100%!important;height:auto!important;min-height:0!important;padding:0!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-template-rows:auto!important;gap:4px!important;height:auto!important;min-height:0!important}
   body.cc-gauntlet-prototype #toolbar .top-action-grid>button,body.cc-gauntlet-prototype #toolbar .top-action-grid>details{grid-column:auto!important;grid-row:auto!important;min-height:50px!important;height:auto!important}
   body.cc-gauntlet-prototype #toolbar .toolbar-actions-row .top-utility-row,body.cc-gauntlet-prototype #toolbar .top-utility-row{display:none!important}
   body.cc-gauntlet-prototype .cc-gauntlet-mobile-arrange{display:block!important}
   body.cc-gauntlet-prototype #toolbar .utility-text-field{display:none!important}
  }`;
  document.head.append(compactStyle);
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
  label.textContent="The Cage Gauntlet · Loading…";
  const brand=document.querySelector(".brand-stack");
  brand?.append(label);
  const modePicker=document.createElement("button");
  modePicker.type="button";
  modePicker.className='cc-gauntlet-nav';
  modePicker.textContent="Game modes";
  modePicker.style.cssText="display:block;margin:7px auto;padding:6px 10px;border:1px solid #a17a37;border-radius:5px;background:#201912;color:#f5cb74;font:600 15px Arial,sans-serif";
  modePicker.onclick=()=>location.href="/game-mode-preview.html";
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
    invite.onclick=async()=>{const url=new URL('/game-mode-preview.html?join='+encodeURIComponent(sharedCode),location.origin);try{await navigator.clipboard.writeText(url.href);setStatus('Shared test invite copied.');}catch{setStatus('Shared test room '+sharedCode);}};
    brand?.append(invite);
  }
  brand?.append(phoneArrange);
  const reset=document.getElementById("mainStartFreshButton");
  if(reset){
    reset.textContent=sharedCode?'Game modes':'New Puzzle';
    reset.onclick=()=>{
      if(sharedCode){location.href='/game-mode-preview.html';return;}
      if(getBoardData().connections.length&&!confirm("Start a new Gauntlet? Your current prototype puzzle will be replaced."))return;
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
      const response=await fetch('/gauntlet/proof',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(3000),body:JSON.stringify({a:link.a.name,b:link.b.name,type:link.type,sharedActor:link.sharedActor,bridgeTitle:link.bridgeTitle,leftActor:link.leftActor,rightActor:link.rightActor})});
      if(!response.ok)return;
      const result=await response.json();if(Array.isArray(result.credits)&&result.credits.length)localProofs.set(String(link.id),result.credits);
    }catch{}
  };
  function structure(){
    return game?CageGauntletRules.assessGauntlet(game,boardForRules()):null;
  }
  function progress(){
    if(!game)return true;
    const result=structure();
    label.textContent="The Cage Gauntlet\n"+difficulty[0].toUpperCase()+difficulty.slice(1)+" · "+result.connections+"/"+result.target;
    if(sharedState)label.textContent+='\nRoom '+sharedCode+' · '+(sharedState.players.length<2?'Waiting for player 2':sharedState.players[sharedState.turn]?.name+"'s turn");
    if(result.complete)label.textContent+=" · Complete chain; verify cast credits";
    orderButton.hidden=game.difficulty==="classic";
    if(orderButton.hidden)orderButton.style.display="none";else orderButton.style.display="block";
    return true;
  }
  window.ccGauntletProgress=progress;
  window.ccGauntletStructuralAssessment=structure;
  window.ccGauntletCheckBeforeSave=(first,second)=>{
    if(!game)return "Wait for the assigned movies to load.";
    if(sharedCode&&(sharedPending||!sharedState||sharedState.players.length<2||sharedState.turn!==sharedSession.seat))return "Wait for your turn in the shared test.";
    const proposed=boardForRules();
    proposed.connections.push({aId:first.name,bId:second.name});
    const result=CageGauntletRules.assessGauntlet(game,proposed);
    return result.valid?"":result.problems[0];
  };
  const save=()=>{
    if(game&&!sharedCode)localStorage.setItem(storageKey,JSON.stringify({game,board:getBoardData(),score:Number(players[0]?.score||0),proofs:[...localProofs]}));
  };
  window.saveBoard=save;
  window.saveTwoPlayerState=save;
  async function sharedRequest(action,input){
    const headers={'Content-Type':'application/json'};
    const options={method:'POST',headers,body:JSON.stringify({code:sharedCode,sessionToken:sharedSession.token,revision:sharedState?.revision,...(input||{})}),cache:'no-store'};
    const endpoint='/gauntlet/shared/'+action;
    const response=await fetch(endpoint,options);
    const payload=await response.json();
    if(!response.ok)throw Error(payload.error||'Shared test action failed.');
    return payload;
  }
  function applyShared(result){
    if(sharedState&&result.state.revision<=sharedState.revision)return;
    const priorPositions=new Map(getBoardData().nodes.map(node=>[String(node.id),{x:node.x,y:node.y}]));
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
    if(sharedPending)return;
    try{applyShared(await sharedRequest('state'));}
    catch(error){setStatus(error.message);}
  }
  async function sharedAction(action,input){
    if(sharedPending)return false;
    sharedPending=true;
    try{const result=await sharedRequest(action,input);applyShared(result);setStatus('Shared board saved.');return true;}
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
      setStatus('Shared test room '+sharedCode+'. Invite another player using the room code.');
      setInterval(refreshShared,1500);
      return;
    }
    let saved;
    try{saved=JSON.parse(localStorage.getItem(storageKey)||"null");}catch{}
    if(saved){
      try{
        game=CageGameConfig.normalize(saved.game);
        if(game.difficulty!==difficulty||!CageGauntletRules.assessGauntlet(game,boardForRules(saved.board)).valid)throw Error("Invalid saved puzzle.");
        for(const [id,proof] of Array.isArray(saved.proofs)?saved.proofs:[])localProofs.set(String(id),proof);
      }catch{saved=null;game=null;}
    }
    if(!saved){
      const response=await fetch("/gauntlet/assignment?difficulty="+encodeURIComponent(difficulty),{cache:"no-store"});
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
    setStatus("Connect the assigned films to complete your Gauntlet.");
  }
  begin().catch(error=>{
    label.textContent="Gauntlet unavailable\n"+(error.message||"Could not start the Gauntlet.");
    setStatus(error.message||"Could not start the Gauntlet.");
  });
})();
