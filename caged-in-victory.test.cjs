'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('./board-qc.js'),'utf8');
const start=source.indexOf('  function boardVerdict('),end=source.indexOf('  function boardProofReport(',start);
const structure={issues:[],movies:[1,2,3],components:[{}],ends:[],links:[1,2,3]};
const cast=(review=0,unverified=0,provisional=false)=>({review,unverified,results:[{checks:[{provisional}]}]});
test('Caged In verified and provisional wins remain eligible, and incomplete or uncertain boards do not',()=>{
  const assessment={valid:true,complete:true,connections:10,target:10,problems:[]};
  const assess=vm.runInNewContext(source.slice(start,end)+'\nboardWinAssessment',{window:{ccGauntletStructuralAssessment:()=>assessment}});
  let result=assess(structure,cast());assert.equal(result.eligible,true);assert.match(result.verdict,/Caged In — verified win/);
  result=assess(structure,cast(0,0,true));assert.equal(result.eligible,true);assert.equal(result.provisional,true);assert.match(result.verdict,/Caged In — provisional win/);
  result=assess(structure,cast(0,1));assert.equal(result.eligible,false);assert.match(result.verdict,/Win unverified/);
  assessment.complete=false;result=assess(structure,cast());assert.equal(result.eligible,false);assert.match(result.verdict,/Caged In incomplete/);
  assessment.valid=false;result=assess(structure,cast());assert.equal(result.eligible,false);assert.match(result.verdict,/Caged In rule findings/);
});
test('Page of Cage verdict is unchanged',()=>{
  const assess=vm.runInNewContext(source.slice(start,end)+'\nboardWinAssessment',{window:{}});
  const result=assess(structure,cast());assert.equal(result.eligible,true);assert.equal(result.verdict,'Full loop found. All saved links pass the available cast and rule checks.');
});
