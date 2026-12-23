const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const src=fs.readFileSync(path.join(__dirname,'caged-in-visual-standard.css'),'utf8');
test('Caged In visual tokens match the established Cage Connection palette and typography',()=>{
  for(const [key,value] of Object.entries({title:'#FFDB8C',gold:'#D8B96F',white:'#F8FBFF',button:'#29394E',border:'#8BACCF',ink:'#1A2430',radius:'6px'}))
    assert(src.includes('--ci-ui-'+key+':'+value+';'));
  assert.match(src,/font:700 34px\/1\.15 Georgia/);
  assert.match(src,/font-size:clamp\(22px,5vw,34px\)/);
  assert.match(src,/font:700 11px\/1\.3 Arial/);
  assert.match(src,/#connectionSaveBtn,[\s\S]*#preview,#joinStart,#resumeShared[\s\S]*?background:var\(--ci-ui-gold\)!important;[\s\S]*?color:var\(--ci-ui-ink\)/);
  assert.match(src,/\.ci-chosen,\.ci-next-movie,\.ci-next-required/);
  assert.match(src,/\.ci-invalid \{border-color:#EE665D/);
});
test('each selector is scoped to Caged In board, picker or rules only',()=>{
  const css=src.replace(/\/\*[\s\S]*?\*\//g,'');
  for(const block of css.matchAll(/(?:^|[{}])\s*([^{}]+)\{/g)){
    const selectors=block[1].trim();
    if(selectors.startsWith('@media'))continue;
    // Split only at top-level commas (not commas within :is or :not).
    let depth=0,part='';
    for(const c of selectors+','){
      if(c==='(')depth++;
      if(c===')')depth--;
      if(c===','&&depth===0){
        assert(/body\.ci-theater-active|html\[data-cc-caged-ui/.test(part),part);
        part='';
      }else part+=c;
    }
  }
});
test('staging injects only stylesheet links and scoped page markers, leaves all scripts and saves untouched',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'caged-style-'));
  try{
    const pub=path.join(root,'public');fs.mkdirSync(pub);
    fs.copyFileSync(path.join(__dirname,'caged-in-visual-standard.css'),path.join(root,'caged-in-visual-standard.css'));
    const original='<!doctype html><html lang="en"><head><title>Cage</title></head><body><script>localStorage.setItem("ignored-fixture", "unused")</script></body></html>';
    const names=['index.html','game-mode-preview.html','caged-in-rules.html'];
    for(const name of names)fs.writeFileSync(path.join(pub,name),original);
    const js=path.join(pub,'gauntlet-prototype.js');fs.writeFileSync(js,'// unchanged game engine');
    execFileSync('python3',[path.join(__dirname,'stage-caged-visual-standard.py'),root]);
    for(const name of names){
      const result=fs.readFileSync(path.join(pub,name),'utf8');
      assert.equal(result.replace(/ data-cc-caged-ui="(?:picker|rules)"/,'').replace('<link rel="stylesheet" href="/caged-in-visual-standard.css?v=1">\n',''),original);
      assert.equal(result.includes('data-cc-caged-ui'),name!=='index.html');
    }
    assert.equal(fs.readFileSync(js,'utf8'),'// unchanged game engine');
    assert.equal(fs.readFileSync(path.join(pub,'caged-in-visual-standard.css'),'utf8'),src);
    assert.throws(()=>execFileSync('python3',[path.join(__dirname,'stage-caged-visual-standard.py'),root],{stdio:'pipe'}));
  }finally{fs.rmSync(root,{recursive:true,force:true})}
});
