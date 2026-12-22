/* Shared Cage Connection navigation. Uses the original landing-page palette,
   typography, borders and responsive arrangement. Game saves stay on their
   original origins; this component never reads or transfers recovery tokens. */
(function(root){
  'use strict';
  const PAGE='https://cagerage.github.io/Cage-Connection/';
  const CAGED='https://cage-gauntlet-durable-preview-1090463742722.us-central1.run.app/game-mode-preview.html?mode=gauntlet';
  const MISSING=PAGE+'missing-cage-test.html?v=8.6';
  const destinations=[
    {id:'page',name:'The Page of Cage',href:PAGE},
    {id:'gauntlet',name:'Caged In',href:CAGED},
    {id:'missing',name:'The Missing Cage',href:MISSING}
  ];
  const css=`
#ccSharedGameControls{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;width:100%!important;max-width:220px!important;margin:8px auto 0!important;visibility:visible!important;opacity:1!important;flex-shrink:0!important}
#ccSharedGameControls nav{display:flex!important;flex-direction:column!important;gap:4px!important;width:100%!important}
#ccSharedGameControls a,#ccSharedGameControls button{display:block!important;flex:1!important;text-align:center!important;white-space:normal!important;text-decoration:none!important;font:600 13px/1.3 Arial,sans-serif!important;color:#f5dfb7!important;background:#1d1813!important;border:1px solid #756348!important;border-radius:4px!important;padding:5px 6px!important;min-height:28px!important;box-sizing:border-box!important;cursor:pointer!important;box-shadow:none!important;letter-spacing:normal!important;text-transform:none!important;margin:0!important}
#ccSharedGameControls a[aria-current]{background:#49341d!important;border-color:#cba355!important}
#ccSharedGameControls a:focus-visible,#ccSharedGameControls button:focus-visible{outline:2px solid #f5cb74!important;outline-offset:2px!important}
#ccSharedGameControls .ccPhoneFriendly{display:block!important;color:#c6e4ff!important;font:500 11px/1.3 Arial,sans-serif!important;margin-top:2px!important}
@media(max-width:1359px){#ccSharedGameControls{max-width:420px!important}#ccSharedGameControls nav{flex-direction:row!important}}
@media(max-width:480px){#ccSharedGameControls a,#ccSharedGameControls button{min-height:44px!important}}
`;
  function mount({mode,host,actions,urls={}}){
    if(!host||!destinations.some(d=>d.id===mode)||!actions)return null;
    const doc=host.ownerDocument;
    if(doc.getElementById('ccSharedGameControls'))return null;
    if(!doc.getElementById('ccSharedNavigationStyle')){
      const style=doc.createElement('style');style.id='ccSharedNavigationStyle';style.textContent=css;doc.head.append(style);
    }
    const wrapper=doc.createElement('div');wrapper.id='ccSharedGameControls';
    const games=doc.createElement('nav');games.setAttribute('aria-label','Cage Connection games');
    for(const d of destinations){
      const a=doc.createElement('a');a.textContent=d.name;a.href=urls[d.id]||d.href;
      if(d.id===mode){a.setAttribute('aria-current','page');a.addEventListener('click',e=>{e.preventDefault();actions.resume();});}
      if(d.id==='missing'){const note=doc.createElement('span');note.className='ccPhoneFriendly';note.textContent='Phone Friendly';a.append(note);}
      games.append(a);
    }
    const bar=doc.createElement('nav');bar.setAttribute('aria-label','Current game actions');
    for(const [id,label] of [['newGame','New Game'],['resume','Resume Game'],['saved','Saved Games'],['rules','Rules']]){
      const b=doc.createElement('button');b.type='button';b.textContent=label;
      if(typeof actions[id]!=='function') b.disabled=true;
      else b.addEventListener('click',()=>actions[id]());
      bar.append(b);
    }
    wrapper.append(games,bar);host.append(wrapper);return wrapper;
  }
  const api={destinations,mount};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  root.CageSharedNavigation=api;
  const mode=document.currentScript?.dataset.mode;
  if(mode==='page'){
    const original=document.getElementById('ccVisibleGameNav');
    if(!original)return;
    const gamePanel=()=>{if(typeof openOnlinePanel==='function')openOnlinePanel();};
    const resume=()=>{
      if(typeof remoteRoomCode!=='undefined'&&remoteRoomCode){
        if(typeof closeOnlinePanel==='function')closeOnlinePanel();
      }else if(typeof getRemoteSession==='function'&&getRemoteSession()){
        if(typeof resumeLastRemoteGame==='function')resumeLastRemoteGame();
      }else if(typeof closeOnlinePanel==='function')closeOnlinePanel();
      document.getElementById('toolbar')?.scrollIntoView({block:'start'});
    };
    const host=original.parentElement;
    const nav=mount({mode,host,actions:{
      newGame:()=>{gamePanel();document.getElementById('startFreshButton')?.scrollIntoView({block:'center'});},
      resume,
      saved:()=>{gamePanel();document.getElementById('ccSavedRooms')?.scrollIntoView({block:'center'});},
      rules:()=>{if(typeof openCageRules==='function')openCageRules();}
    }});
    if(nav){original.replaceWith(nav);}
  }
  if(mode==='missing'){
    const header=document.querySelector('main > header');
    const newGame=document.getElementById('newGame'),rules=document.getElementById('howTo');
    if(!header||!newGame||!rules)return;
    const resume=()=>{document.getElementById('answer')?.scrollIntoView({block:'nearest'});};
    const saved=()=>{
      const dialog=document.createElement('dialog');
      dialog.setAttribute('aria-label','Saved Games');
      const heading=document.createElement('h2');heading.textContent='Saved Games';
      const p=document.createElement('p');let stored=false;try{stored=!!JSON.parse(localStorage.getItem('missing-cage-dev-v1')||'null')?.current;}catch{}p.textContent=stored?'Your current Missing Cage puzzle and score are saved on this device.':'No saved puzzle was found on this device.';
      const button=document.createElement('button');button.type='button';button.textContent='Resume Game';button.onclick=()=>{dialog.close();resume();};
      const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();
      dialog.append(heading,p,button,close);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
    };
    const nav=mount({mode,host:header,actions:{newGame:()=>newGame.click(),resume,saved,rules:()=>rules.click()}});
    if(nav){for(const el of [header.querySelector('a'),newGame,rules])if(el)el.hidden=true;}
  }
})(typeof globalThis!=='undefined'?globalThis:this);
