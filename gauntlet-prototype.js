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
  document.querySelector(".brand-stack")?.append(label);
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
    const title="The Cage Gauntlet · "+difficulty[0].toUpperCase()+difficulty.slice(1);
    label.textContent="The Cage Gauntlet\n"+difficulty[0].toUpperCase()+difficulty.slice(1)+" · "+result.connections+"/"+result.target;
    if(result.complete)label.textContent+=" · Complete chain; verify cast credits";
    if(game.difficulty!=="classic")label.title="Required order: "+game.movieIds.join(" → ");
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
