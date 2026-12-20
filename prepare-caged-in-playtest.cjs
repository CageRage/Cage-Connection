/* Assemble the theater UI into a separate copy of the original game for private testing. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const directory=process.argv[2];
if(!directory)throw Error('Pass the private playtest public directory.');
const target=path.resolve(directory,'index.html');
const marker='<script src="gauntlet-prototype.js" defer>';
let html=fs.readFileSync(target,'utf8');
if(!html.includes(marker))throw Error('The copied game does not contain the Caged In entry point.');
for(const asset of ['caged-in-slots.js','caged-in-theater.js','caged-in-theater.css','caged-in-rules.html','gauntlet-prototype.js','game-mode-preview.html']){
  const source=path.join(__dirname,asset),destination=path.resolve(directory,asset);
  if(source!==destination)fs.copyFileSync(source,destination);
}
if(!html.includes('caged-in-theater.js')){
  html=html.replace(marker,'<link rel="stylesheet" href="caged-in-theater.css"><script src="caged-in-slots.js" defer></script><script src="caged-in-theater.js" defer></script>'+marker);
  fs.writeFileSync(target,html);
}
console.log('Theater playtest assets installed in the isolated directory.');

