'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const code=fs.readFileSync(__dirname+'/gauntlet-mode-launcher.js','utf8');
const created=[];
function el(tag){const x={tag,children:[],attributes:{},style:{},handlers:{},setAttribute(k,v){this.attributes[k]=v;},append(...v){this.children.push(...v);},after(v){this.sibling=v;},addEventListener(k,fn){this.handlers[k]=fn;},showModal(){this.open=true;},close(){this.open=false;}};created.push(x);return x;}
const title=el('span'),body=el('body'),window={location:{href:'https://cagerage.github.io/Cage-Connection/'}};
vm.runInNewContext(code,{URL,window,document:{currentScript:{dataset:{gauntletUrl:'https://gauntlet.invalid'}},querySelector:()=>title,createElement:el,body}});
assert.equal(title.attributes.role,'button');assert.equal(title.sibling.textContent,'The Page of Cage · Classic ▾');
title.handlers.keydown({key:'Enter',preventDefault(){}});const dialog=body.children[0];assert(dialog.open);const choices=dialog.children[1].children;assert.equal(choices.length,4);assert(choices[3].disabled);assert.match(choices[0].children[1].textContent,/does not display well on mobile phones/);choices[2].handlers.click();assert.equal(window.location.href,'https://cagerage.github.io/Cage-Connection/missing-cage-test.html?v=7');window.location.href='https://cagerage.github.io/Cage-Connection/';
choices[0].handlers.click();assert.equal(dialog.open,false);assert.equal(window.location.href,'https://cagerage.github.io/Cage-Connection/');
title.handlers.click();choices[1].handlers.click();assert.equal(window.location.href,'https://gauntlet.invalid/game-mode-preview.html?mode=gauntlet');
console.log('Production mode selector passed: Page default, keyboard access, challenge deck disabled, and explicit Gauntlet navigation.');

