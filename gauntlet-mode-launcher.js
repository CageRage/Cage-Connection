/* The original game remains the default. Open modes through its existing title. */
(function(){
  'use strict';
  const source=document.currentScript;
  const title=document.querySelector('#toolbar .brand-wordmark');
  const target=source?.dataset.gauntletUrl;
  if(!title||!target)return;
  let gauntlet;
  try{gauntlet=new URL('/game-mode-preview.html?mode=gauntlet',target);if(gauntlet.protocol!=='https:')return;}catch{return;}
  const nav=document.createElement('span');nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Cage Connection games');nav.style.cssText='display:flex;flex-direction:column;align-items:center;gap:3px;margin-top:7px;width:100%;max-width:220px;letter-spacing:normal;text-transform:none';
  const missingUrl=()=>new URL('missing-cage-test.html?v=8.6',window.location.href).href;
  function modeLink(name,description,action,current=false){
    const b=document.createElement('button');b.type='button';b.textContent=name;b.title=description;b.style.cssText='display:block;width:100%;min-height:28px;padding:4px 6px;border:1px solid '+(current?'#cba355':'#756348')+';border-radius:4px;background:'+(current?'#49341d':'#1d1813')+';color:#f5dfb7;font:700 11px/1.3 Arial,sans-serif;letter-spacing:.065em;text-align:center;cursor:pointer;letter-spacing:normal;text-transform:none';
    if(current)b.setAttribute('aria-current','page');
    b.addEventListener('click',action);return b;
  }
  nav.append(modeLink('The Page of Cage','Play solo or compete with fellow fans. Best on a computer or large tablet; the full board does not display well on phones.',()=>{if(typeof window.openOnlinePanel==='function')window.openOnlinePanel();else open();},true),modeLink('Caged In','Connect ten assigned Nicolas Cage movies in a single chain.',()=>{window.location.href=gauntlet.href;}),modeLink('The Missing Cage','Phone friendly. Endless solo movie connections, perfect for a commute.',()=>{window.location.href=missingUrl();}));
  if(!document.querySelector("#ccVisibleGameNav"))title.after(nav);
  title.setAttribute('role','button');title.tabIndex=0;title.setAttribute('aria-haspopup','dialog');title.setAttribute('aria-label','Cage Connection — choose game mode');title.style.cursor='pointer';
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Choose your game');
  dialog.style.cssText='width:min(620px,calc(100% - 24px));max-height:calc(100% - 24px);box-sizing:border-box;overflow:auto;margin:auto;border:1px solid #cba355;border-radius:14px;background:linear-gradient(135deg,#372719,#18110d);color:#fff3df;padding:16px;font:16px/1.4 Arial,sans-serif';
  const heading=document.createElement('h2');heading.textContent='Choose your game';heading.style.cssText='font:700 21px Georgia,serif;color:#f5cb74;margin:0 0 18px';
  dialog.append(heading);
  const choices=document.createElement('div');choices.style.cssText='display:grid;gap:12px';
  function choice(name,description,action,warning){
    const button=document.createElement('button');button.type='button';button.style.cssText='display:block;width:100%;text-align:left;padding:10px;border:1px solid #a17a37;border-radius:6px;background:#201912;color:#fff3df;font:inherit';
    const label=document.createElement('strong');label.textContent=name;label.style.cssText='display:block;font:700 11px/1.3 Arial,sans-serif;letter-spacing:.065em;text-transform:uppercase;color:#d8b96f';
    const text=document.createElement('span');text.textContent=description;text.style.cssText='display:block;font-size:15px;margin-top:4px';
    button.append(label,text);
    if(warning){const note=document.createElement('span');note.textContent=warning;note.style.cssText='display:block;margin-top:10px;color:#f5cb74;font:600 16px/1.4 Arial,sans-serif';button.append(note);}
    if(action)button.addEventListener('click',action);else{button.disabled=true;button.style.opacity='.6';}
    return button;
  }
  choices.append(choice('The Page of Cage','Connect Nicolas Cage movies through shared actors and other productions. Play on your own or compete with fellow Cage fans as you work toward completing the entire board.',()=>{dialog.close();if(typeof window.openOnlinePanel==='function')window.openOnlinePanel();},'Best on a computer or large tablet. The full game board does not display well on mobile phones.'),choice('Caged In','Ten Nicolas Cage movies. Your challenge is to connect them all in a single chain. Choose Classic, Advanced, or Expert and see if you can find your way out.',()=>{window.location.href=gauntlet.href;}),choice('The Missing Cage','Two movies. Two connecting actors. One missing Nicolas Cage movie. An endless solo game, perfect for your commute or a few spare minutes. Play, leave, and resume whenever you like.',()=>{window.location.href=missingUrl();},'Phone Friendly — play on your phone, tablet, or computer.'));
  const close=document.createElement('button');close.type='button';close.textContent='Close';close.style.cssText='display:block;margin:18px 0 0 auto;padding:10px 16px;border:1px solid #a17a37;border-radius:6px;background:#201912;color:#fff3df;font:inherit';close.onclick=()=>dialog.close();
  dialog.append(choices,close);document.body.append(dialog);
  const open=()=>{if(!dialog.open)dialog.showModal();};
  title.addEventListener('click',open);
  title.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
})();

