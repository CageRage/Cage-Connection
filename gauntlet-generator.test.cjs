const assert=require("node:assert/strict");
const {generateGauntlet}=require("./gauntlet-generator");
const {normalize}=require("./game-config");
const movies=Array.from({length:12},(_,i)=>"movie-"+i);
const edges=movies.slice(0,10).map((a,i)=>({a,b:movies[(i+1)%10],aActor:"actor-"+i,bActor:"actor-"+i,verified:true}));
for(const difficulty of ["classic","advanced","expert"]) {
 const created=normalize(generateGauntlet({movies,edges,difficulty,random:()=>0.5}));
 assert.equal(new Set(created.movieIds).size,10);
 assert.ok(!created.movieIds.includes("movie-11"));
 assert.deepEqual(Object.keys(created).sort(),["difficulty","format","mode","movieIds","version"]);
 if(difficulty!=="classic")for(let i=1;i<10;i++)assert.ok(edges.some(e=>[e.a,e.b].includes(created.movieIds[i-1])&&[e.a,e.b].includes(created.movieIds[i])));
 if(difficulty==="expert") assert.ok(edges.some(e=>[e.a,e.b].includes(created.movieIds[0])&&[e.a,e.b].includes(created.movieIds[9])));
}
assert.throws(()=>generateGauntlet({movies,edges:edges.slice(0,9),difficulty:"expert",random:()=>0.5}),/No verified playable assignment/);
assert.throws(()=>generateGauntlet({movies,edges:edges.map(e=>({...e,verified:false})),difficulty:"classic",random:()=>0.5}),/No verified playable assignment/);
assert.throws(()=>generateGauntlet({movies,edges:edges.map(e=>({...e,aActor:"Same Actor",bActor:"Same Actor"})),difficulty:"classic",random:()=>0.5}),/No verified playable assignment/);
const bridgeConflict=edges.map((edge,i)=>[0,3,6].includes(i)?{...edge,bridge:"same-bridge",aActor:"shared-bridge-credit",bActor:"unique-"+i}:edge);
assert.throws(()=>generateGauntlet({movies,edges:bridgeConflict,difficulty:"classic",random:()=>0.5}),/No verified playable assignment/);
console.log("Gauntlet assignment and hidden-solvability tests passed.");
