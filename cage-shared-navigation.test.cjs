const test=require('node:test');
const assert=require('node:assert/strict');
const {mount,destinations,css}=require('./cage-shared-navigation.js');
function fixture(){
  class E {
    constructor(tag,doc){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.attrs={};this.events={};}
    append(...els){this.children.push(...els);}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(k,fn){this.events[k]=fn;}
  }
  const doc={createElement(tag){return new E(tag,this);},getElementById(id){return [...this.head.children,...host.children].find(x=>x.id===id);}};
  doc.head=doc.createElement('head');const host=doc.createElement('header');return {doc,host};
}
test('exactly three original game destinations, no abandoned game',()=>{
  assert.deepEqual(destinations.map(d=>d.name),['The Page of Cage','Caged In','The Missing Cage']);
  assert.equal(new URL(destinations[0].href).origin,new URL(destinations[2].href).origin);
  assert.notEqual(new URL(destinations[0].href).origin,new URL(destinations[1].href).origin);
});
for(const mode of ['page','gauntlet','missing'])test(mode+' gets consistent menu and action wiring',()=>{
  const {host}=fixture(),calls=[];
  const actions=Object.fromEntries(['newGame','resume','saved','rules'].map(k=>[k,()=>calls.push(k)]));
  const nav=mount({mode,host,actions,urls:{gauntlet:'https://example.test/preview'}});
  assert.equal(nav.children[0].children.length,3);
  assert.equal(nav.children[0].children.filter(x=>x.attrs['aria-current']==='page').length,1);
  assert.equal(nav.children[0].children[1].href,'https://example.test/preview');
  assert.equal(nav.children.length,1,'no duplicate management row');
  nav.children[0].children.find(x=>x.attrs['aria-current']).events.click({preventDefault(){}});
  assert.equal(calls.at(-1),'resume');
  assert.equal(mount({mode,host,actions}),null);
});


test('navigation stays vertical and left-aligned at desktop and mobile widths',()=>{
  assert.match(css,/#ccSharedGameControls nav\{[^}]*flex-direction:column/);
  assert.doesNotMatch(css,/flex-direction:row/);
  assert.match(css,/\.ccSharedTop\{display:grid/);
});
