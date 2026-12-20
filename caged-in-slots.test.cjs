'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {restoreSlots,placeMovie,removeMovie}=require('./caged-in-slots');
const classic={difficulty:'classic',movieIds:Array.from({length:10},(_,i)=>'Movie '+(i+1))};
const board={nodes:classic.movieIds.map((name,i)=>({id:String(i),name})),connections:[]};
test('Classic starts empty, remembers placements and allows moving or swapping without any connection',()=>{
 let slots=restoreSlots(classic,board);assert.equal(slots.filter(Boolean).length,0);
 slots=placeMovie(classic,board,slots,'Movie 1',0);slots=placeMovie(classic,board,slots,'Movie 2',1);
 slots=placeMovie(classic,board,slots,'Movie 1',1);assert.deepEqual(slots.slice(0,2),['Movie 2','Movie 1']);
 assert.deepEqual(restoreSlots(classic,board,slots),slots);assert.equal(removeMovie(classic,board,slots,1)[1],null);
 assert.equal(board.connections.length,0);
});
test('loading a previously connected Classic board reconstructs its neighboring slots and disallows moving linked movies',()=>{
 const linked={...board,connections:[{aId:'4',bId:'2'},{aId:'2',bId:'8'}]};
 const slots=restoreSlots(classic,linked,Array(10).fill(null));
 for(const [a,b] of [['Movie 5','Movie 3'],['Movie 3','Movie 9']])assert.equal(Math.abs(slots.indexOf(a)-slots.indexOf(b)),1);
 assert.throws(()=>placeMovie(classic,linked,slots,'Movie 3',9),/Break the existing/);
});
test('Advanced and Expert restore the exact assigned order',()=>{
 for(const difficulty of ['advanced','expert']){const g={...classic,difficulty};assert.deepEqual(restoreSlots(g,board),classic.movieIds);assert.throws(()=>placeMovie(g,board,classic.movieIds,'Movie 2',0),/fixed/);}
});

