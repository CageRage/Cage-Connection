const assert=require("node:assert/strict");
const {buildGauntletEdges}=require("./gauntlet-evidence");
const credit=(productionId,actor,verified=true)=>({productionId,actor,verified,source:"https://example.com/credit"});
const edges=buildGauntletEdges({movies:["a","b","c"],credits:[
credit("a","Emma Stone"),credit("b","Emma Stone"),credit("c","Actor B"),credit("bridge","Emma Stone"),credit("bridge","Actor B"),
credit("a","Nicolas Cage"),credit("c","Nicolas Cage"),credit("a","Unverified Actor",false),credit("c","Unverified Actor")
]});
assert.ok(edges.some(e=>e.a==="a"&&e.b==="b"&&!e.bridge));
assert.ok(edges.some(e=>e.a==="a"&&e.b==="c"&&e.bridge==="bridge"));
assert.ok(edges.every(e=>!e.aActor.includes("nicolas cage")&&!e.bActor.includes("unverified")));
assert.ok(edges.every(e=>!["a","b","c"].includes(e.bridge)));
console.log("Verified-credit graph checks passed.");
