/* Shared game switcher: original landing-page appearance, always left-stacked.
   Game management stays in each game's existing setup and tools controls. */
(function(root){
  'use strict';
  const PAGE='https://cagerage.github.io/Cage-Connection/';
  const CAGED='https://cage-gauntlet-durable-preview-1090463742722.us-central1.run.app/game-mode-preview.html?resume=1';
  const MISSING=PAGE+'missing-cage-test.html?v=8.6';
  const destinations=[
    {id:'page',name:'The Page of Cage',href:PAGE},
    {id:'gauntlet',name:'Caged In',href:CAGED},
    {id:'missing',name:'The Missing Cage',href:MISSING}
  ];
  const css=`
#ccSharedGameControls,#toolbar #ccVisibleGameNav{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;width:100%!important;max-width:220px!important;margin:0!important;visibility:visible!important;opacity:1!important;flex-shrink:0!important}
#ccSharedGameControls nav{display:flex!important;flex-direction:column!important;gap:4px!important;width:100%!important}
#ccSharedGameControls a,#toolbar #ccVisibleGameNav a,.ccSharedUtility{display:block!important;flex:none!important;width:100%!important;text-align:center!important;white-space:normal!important;text-decoration:none!important;font:600 13px/1.3 Arial,sans-serif!important;color:#f5dfb7!important;background:#1d1813!important;border:1px solid #756348!important;border-radius:4px!important;padding:5px 6px!important;min-height:28px!important;box-sizing:border-box!important;cursor:pointer!important;box-shadow:none!important;letter-spacing:normal!important;text-transform:none!important;margin:0!important}
#ccSharedGameControls a[aria-current],#toolbar #ccVisibleGameNav a[aria-current]{background:#49341d!important;border-color:#cba355!important}
#ccSharedGameControls a:focus-visible,#toolbar #ccVisibleGameNav a:focus-visible,.ccSharedUtility:focus-visible{outline:2px solid #f5cb74!important;outline-offset:2px!important}
#ccSharedGameControls .ccPhoneFriendly,#toolbar #ccVisibleGameNav .ccPhoneFriendly{display:block!important;color:#c6e4ff!important;font:500 11px/1.3 Arial,sans-serif!important;margin-top:2px!important}
#toolbar #ccVisibleGameNav{margin:8px 0 0!important}
.ccSharedTop{display:grid!important;grid-template-columns:minmax(140px,220px) minmax(0,1fr);align-items:start;gap:12px;margin-bottom:6px}
.ccSharedSide{min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:8px;text-align:left}
.ccSharedTop .ci-marquee{width:100%;max-width:none!important;margin:0!important;padding:23px 10px!important;align-self:stretch;display:flex;flex-direction:column;justify-content:center}
.ccSharedTop .ci-difficulty{display:block;border:0;padding:0;font:600 13px/1.3 Arial,sans-serif;color:#f5dfb7;margin:5px 0 0}
.ccSharedTop .ci-score{margin:4px 0 0}
.ccSharedSide .tools-menu{width:100%!important;min-width:0!important;margin:0!important}
.ccSharedSide .tools-menu-panel{left:0!important;right:auto!important}
.ccSharedSide .tools-menu summary{list-style:none!important}
.ccSharedPicker{display:flex!important;flex-wrap:nowrap!important;align-items:flex-start!important;justify-content:flex-start!important;gap:12px!important}
.ccSharedPicker .ccSharedSide{flex:0 0 min(220px,47%)}
.ccSharedPicker > div:not(.ccSharedSide){min-width:0}
.ccMissingHeader{align-items:flex-start!important;justify-content:flex-start!important;gap:12px!important}
.ccMissingHeader #ccSharedGameControls{flex:0 1 220px!important}
.ccMissingHeader .ccMissingActions{display:flex;flex-direction:column;gap:4px;min-width:0}
@media(max-width:600px){
.ccSharedTop{grid-template-columns:minmax(118px,42%) minmax(0,1fr);gap:8px}
.ccSharedTop .ci-title{font-size:clamp(22px,5.5vw,36px)!important;letter-spacing:.035em}
.ccSharedTop .ci-tagline{font-size:13px!important}
.ccSharedTop .ci-umbrella{font-size:9px!important}
#ccSharedGameControls a,#toolbar #ccVisibleGameNav a,.ccSharedUtility{min-height:44px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center}
}
@media(max-width:340px){.ccSharedTop{grid-template-columns:1fr}.ccSharedTop .ci-marquee{padding:23px 10px!important}}
`;
  function install(doc){
    if(doc.getElementById('ccSharedNavigationStyle'))return;
    const style=doc.createElement('style');style.id='ccSharedNavigationStyle';style.textContent=css;doc.head.append(style);
  }
  function mount({mode,host,actions={},urls={}}){
    if(!host||!destinations.some(d=>d.id===mode))return null;
    const doc=host.ownerDocument;
    if(doc.getElementById('ccSharedGameControls'))return null;
    install(doc);
    const wrapper=doc.createElement('div');wrapper.id='ccSharedGameControls';
    const games=doc.createElement('nav');games.setAttribute('aria-label','Cage Connection games');
    for(const d of destinations){
      const a=doc.createElement('a');a.textContent=d.name;a.href=urls[d.id]||d.href;
      if(d.id===mode){a.setAttribute('aria-current','page');if(actions.resume)a.addEventListener('click',e=>{e.preventDefault();actions.resume();});}
      if(d.id==='missing'){const note=doc.createElement('span');note.className='ccPhoneFriendly';note.textContent='Phone Friendly';a.append(note);}
      games.append(a);
    }
    wrapper.append(games);host.append(wrapper);return wrapper;
  }
  const api={destinations,mount,install,css};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  root.CageSharedNavigation=api;
  const mode=document.currentScript?.dataset.mode;
  if(mode==='page'){
    // Preserve the real landing-page markup and native New / Join Game button.
    const original=document.getElementById('ccVisibleGameNav');
    if(original){
      install(document);
      const caged=Array.from(original.querySelectorAll('a')).find(a=>a.textContent.trim()==='Caged In');
      if(caged)caged.href=CAGED;
    }
  }
  if(mode==='missing'){
    const header=document.querySelector('main > header');
    if(!header)return;
    const home=header.querySelector('a'),newGame=document.getElementById('newGame'),rules=document.getElementById('howTo');
    if(!newGame||!rules)return;
    const nav=mount({mode,host:header,actions:{resume:()=>document.getElementById('answer')?.scrollIntoView({block:'nearest'})}});
    if(nav){
      header.classList.add('ccMissingHeader');
      header.prepend(nav);
      if(home)home.hidden=true;
      const actions=document.createElement('div');actions.className='ccMissingActions';
      for(const el of [newGame,rules]){el.classList.add('ccSharedUtility');actions.append(el);}
      header.append(actions);
    }
  }
})(typeof globalThis!=='undefined'?globalThis:this);
