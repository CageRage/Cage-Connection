/* Development-only single-player Gauntlet host, on the existing board. */
(function(){
  "use strict";
  const parameters=new URLSearchParams(location.search);
  if(parameters.get("gauntletPrototype")!=="1")return;
  window.ccGauntletActive=true;
  window.ccGauntletProgress=()=>true;
  const difficulty=parameters.get("difficulty")||"classic";
  const storageKey="cc-gauntlet-prototype-v1-"+difficulty;
  let game=null;
  const label=document.createElement("div");
  label.style.cssText="font:600 14px/1.35 Arial,sans-serif;color:#f5cb74;margin:7px auto 0;text-align:center;white-space:pre-line;max-width:175px;letter-spacing:normal;text-transform:none";
  label.setAttribute("role","status");
  label.textContent="The Cage Gauntlet · Loading…";
  const brand=document.querySelector(".brand-stack");
  brand?.append(label);
  const modePicker=document.createElement("button");
  modePicker.type="button";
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
  for(const selector of ['button[onclick="openMoviePicker()"]','#onlineButton','#ccExitGameButton','#mainChallengeButton','button[onclick="startRemoveMovie()"]','button[onclick="resetBoard()"]']){
    const button=document.querySelector(selector);
    if(button)button.style.setProperty('display','none','important');
  }
  const reset=document.getElementById("mainStartFreshButton");
  if(reset){
    reset.textContent="New Puzzle";
    reset.onclick=()=>{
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
  function structure(){
    return game?CageGauntletRules.assessGauntlet(game,boardForRules()):null;
  }
  function progress(){
    if(!game)return true;
    const result=structure();
    label.textContent="The Cage Gauntlet\n"+difficulty[0].toUpperCase()+difficulty.slice(1)+" · "+result.connections+"/"+result.target;
    if(result.complete)label.textContent+=" · Complete chain; verify cast credits";
    orderButton.hidden=game.difficulty==="classic";
    if(orderButton.hidden)orderButton.style.display="none";else orderButton.style.display="block";
    return true;
  }
  window.ccGauntletProgress=progress;
  window.ccGauntletStructuralAssessment=structure;
  window.ccGauntletCheckBeforeSave=(first,second)=>{
    if(!game)return "Wait for the assigned movies to load.";
    const proposed=boardForRules();
    proposed.connections.push({aId:first.name,bId:second.name});
    const result=CageGauntletRules.assessGauntlet(game,proposed);
    return result.valid?"":result.problems[0];
  };
  const save=()=>{
    if(game)localStorage.setItem(storageKey,JSON.stringify({game,board:getBoardData(),score:Number(players[0]?.score||0)}));
  };
  window.saveBoard=save;
  window.saveTwoPlayerState=save;
  async function begin(){
    loadBoardFromData({nodes:[],connections:[]});
    let saved;
    try{saved=JSON.parse(localStorage.getItem(storageKey)||"null");}catch{}
    if(saved){
      try{
        game=CageGameConfig.normalize(saved.game);
        if(game.difficulty!==difficulty||!CageGauntletRules.assessGauntlet(game,boardForRules(saved.board)).valid)throw Error("Invalid saved puzzle.");
      }catch{saved=null;game=null;}
    }
    if(!saved){
      const response=await fetch("/gauntlet/assignment?difficulty="+encodeURIComponent(difficulty),{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok)throw Error(payload.error||"No playable puzzle is available.");
      game=CageGameConfig.normalize(payload);
      saved={game,score:0,board:{nodes:game.movieIds.map((name,index)=>({id:crypto.randomUUID(),name,x:100+(index%5)*180,y:100+Math.floor(index/5)*180})),connections:[]}};
    }
    players=[{name:"You",score:Number(saved.score||0)}];
    currentPlayerIndex=0;
    loadBoardFromData(saved.board);
    save();
    progress();
    setStatus("Connect the assigned films to complete your Gauntlet.");
  }
  begin().catch(error=>{
    label.textContent="Gauntlet unavailable";
    setStatus(error.message||"Could not start the Gauntlet.");
  });
})();
