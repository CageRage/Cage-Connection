/* Private development server. Never sends the verified edge graph to clients. */
"use strict";
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const {generateGauntlet}=require("./gauntlet-generator");
const {buildGauntletEdges}=require("./gauntlet-evidence");
const {rules}=require("./game-config");
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".svg":"image/svg+xml",".json":"application/json",".txt":"text/plain; charset=utf-8",".webmanifest":"application/manifest+json"};
function createServer(data,root=__dirname){
  const {movies,credits}=data;
  const edges=buildGauntletEdges(data);
  const directory=fs.realpathSync(root);
  function json(response,status,value){
    response.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
    response.end(JSON.stringify(value));
  }
  return http.createServer((request,response)=>{
    const url=new URL(request.url,"http://localhost");
    if(request.method!=="GET"){json(response,405,{error:"Method unavailable."});return;}
    if(url.pathname==="/gauntlet/assignment"){
      const difficulty=url.searchParams.get("difficulty")||"classic";
      if(!Object.hasOwn(rules.gauntlet,difficulty)){json(response,400,{error:"Unsupported difficulty."});return;}
      try{json(response,200,generateGauntlet({movies,edges,difficulty,maxAttempts:250000}));}
      catch{json(response,503,{error:"No verified playable assignment was found. Try another difficulty."});}
      return;
    }
    if((url.pathname==="/"||url.pathname==="/index.html")&&url.searchParams.get("gauntletPrototype")!=="1"){
      response.writeHead(302,{Location:"/game-mode-preview.html"});response.end();return;
    }
    let file,relative;
    try{
      relative=decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname);
      if(relative.split("/").some(part=>part.startsWith("."))||relative.includes("private-source")||relative.includes("gauntlet-generator")||relative.includes("gauntlet-evidence")||relative.includes("gauntlet-dev-server"))throw Error("private");
      file=fs.realpathSync(path.join(directory,relative));
      if(!file.startsWith(directory+path.sep)||!fs.statSync(file).isFile()||!TYPES[path.extname(file)])throw Error("not found");
    }catch{
      // The prototype reuses the public production artwork if the checkout is sparse.
      if(relative && !relative.includes("..") && !relative.split("/").some(part=>part.startsWith(".")) && /\\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(relative)){
        response.writeHead(302,{Location:"https://cagerage.github.io/Cage-Connection"+relative});response.end();return;
      }
      json(response,404,{error:"Unavailable."});return;
    }
    response.writeHead(200,{"Content-Type":TYPES[path.extname(file)],"Cache-Control":"no-store"});
    fs.createReadStream(file).pipe(response);
  });
}
if(require.main===module){
  const evidencePath=process.argv[2];
  if(!evidencePath)throw Error("Pass a private source-confirmed credit inventory path.");
  const data=JSON.parse(fs.readFileSync(evidencePath,"utf8"));
  createServer(data).listen(Number(process.env.PORT||8080),"127.0.0.1",()=>console.log("Gauntlet prototype ready on loopback port "+(process.env.PORT||8080)));
}
module.exports={createServer};
