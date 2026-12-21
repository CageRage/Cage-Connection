/* The original game remains the default. Open modes through its existing title. */
(function(){
  'use strict';
  const source=document.currentScript;
  const title=document.querySelector('#toolbar .brand-wordmark');
  const target=source?.dataset.gauntletUrl;
  if(!title||!target)return;
  let gauntlet;
  try{gauntlet=new URL('/game-mode-preview.html?mode=gauntlet',target);if(gauntlet.protocol!=='https:')return;}catch{return;}
  const label=document.createElement('span');label.textContent='The Page of Cage · Classic ▾';
  label.style.cssText='display:block;color:#f5cb74;font:600 14px/1.3 Arial,sans-serif;text-align:center;letter-spacing:normal;text-transform:none;margin-top:5px';
  title.after(label);
  title.setAttribute('role','button');title.tabIndex=0;title.setAttribute('aria-haspopup','dialog');title.setAttribute('aria-label','Cage Connection — choose game mode');title.style.cursor='pointer';
  const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Choose your game');
  dialog.style.cssText='width:min(620px,calc(100% - 24px));max-height:calc(100% - 24px);box-sizing:border-box;overflow:auto;margin:auto;border:1px solid #cba355;border-radius:14px;background:linear-gradient(135deg,#372719,#18110d);color:#fff3df;padding:22px;font:20px/1.45 Arial,sans-serif';
  const heading=document.createElement('h2');heading.textContent='Choose your game';heading.style.cssText='font:700 27px Georgia,serif;color:#f5cb74;margin:0 0 18px';
  dialog.append(heading);
  const choices=document.createElement('div');choices.style.cssText='display:grid;gap:12px';
  function choice(name,description,action,warning){
    const button=document.createElement('button');button.type='button';button.style.cssText='display:block;width:100%;text-align:left;padding:14px;border:1px solid #a17a37;border-radius:6px;background:#201912;color:#fff3df;font:inherit';
    const label=document.createElement('strong');label.textContent=name;label.style.cssText='display:block;font:700 23px Georgia,serif;color:#f5cb74';
    const text=document.createElement('span');text.textContent=description;text.style.cssText='display:block;font-size:18px;margin-top:6px';
    button.append(label,text);
    if(warning){const note=document.createElement('span');note.textContent=warning;note.style.cssText='display:block;margin-top:10px;color:#f5cb74;font:600 16px/1.4 Arial,sans-serif';button.append(note);}
    if(action)button.addEventListener('click',action);else{button.disabled=true;button.style.opacity='.6';}
    return button;
  }
  choices.append(choice('The Page of Cage','Connect Nicolas Cage movies through shared actors and other productions. Play on your own or compete with fellow Cage fans as you work toward completing the entire board.',()=>dialog.close(),'Best on a computer or large tablet. The full game board does not display well on mobile phones.'),choice('Caged In','Ten Nicolas Cage movies. Your challenge is to connect them all in a single chain. Choose Classic, Advanced, or Expert and see if you can find your way out.',()=>{window.location.href=gauntlet.href;}),choice('The Missing Cage','Two movies. Two connecting actors. One missing Nicolas Cage movie. An endless solo game, perfect for your commute or a few spare minutes. Play, leave, and resume whenever you like.',()=>{window.location.href=new URL('missing-cage-test.html?v=8',window.location.href).href;}));
  const close=document.createElement('button');close.type='button';close.textContent='Close';close.style.cssText='display:block;margin:18px 0 0 auto;padding:10px 16px;border:1px solid #a17a37;border-radius:6px;background:#201912;color:#fff3df;font:inherit';close.onclick=()=>dialog.close();
  dialog.append(choices,close);document.body.append(dialog);
  const open=()=>{if(!dialog.open)dialog.showModal();};
  title.addEventListener('click',open);
  title.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
})();

