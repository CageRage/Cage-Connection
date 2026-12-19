/* Private development server. Never sends the verified edge graph to clients. */
"use strict";
const http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const {generateGauntlet}=require("./gauntlet-generator");
const {buildGauntletEdges}=require("./gauntlet-evidence");
const {rules}=require("./game-config");
const {createSharedGauntlet}=require("./gauntlet-shared");
const TYPES={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".gif":"image/gif",".svg":"image/svg+xml",".json":"application/json",".txt":"text/plain; charset=utf-8",".webmanifest":"application/manifest+json"};
function createServer(data,root=__dirname,{store,authorize,clientConfig={public:false}}={}){
  const {movies}=data;
  const edges=Array.isArray(data.verifiedEdges)?data.verifiedEdges:buildGauntletEdges(data);
  const shared=createSharedGauntlet({movies,edges,publicCredits:data.publicCredits||[],store});
  const directory=fs.realpathSync(root);
  function json(response,status,value){
    response.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
    response.end(JSON.stringify(value));
  }
  return http.createServer(async (request,response)=>{
    const url=new URL(request.url,"http://localhost");
    if(url.pathname==="/gauntlet/client-config"&&request.method==="GET"){json(response,200,clientConfig);return;}
    if(authorize&&url.pathname.startsWith("/gauntlet/")){
      try{await authorize(request,url);}catch(error){json(response,error.status||401,{error:error.status?error.message:"Player verification failed."});return;}
    }
    if(url.pathname==="/gauntlet/proof"){
      if(request.method!=="POST"){json(response,405,{error:"Method unavailable."});return;}
      try{let body="";for await(const chunk of request){body+=chunk;if(body.length>8192){json(response,413,{error:"Request too large."});return;}}
        const input=JSON.parse(body||"{}");json(response,200,{credits:shared.proofFor(input)});
      }catch{json(response,400,{error:"Invalid cast proof request."});}return;
    }
    if(url.pathname.startsWith("/gauntlet/shared/")){
      try{
        const action=url.pathname.slice("/gauntlet/shared/".length);
        let token=String(request.headers.authorization||"").replace(/^Bearer /,"");
        if(action==="state"&&request.method==="GET"){json(response,200,await shared.get(url.searchParams.get("code"),token));return;}
        if(request.method!=="POST"){json(response,405,{error:"Method unavailable."});return;}
        let body="";for await(const chunk of request){body+=chunk;if(body.length>8192){json(response,413,{error:"Request too large."});return;}}
        const input=JSON.parse(body||"{}");
        if(typeof input.sessionToken==="string")token=input.sessionToken;
        let result;
        if(action==="create"){if(!Object.hasOwn(rules.gauntlet,input.difficulty))throw Object.assign(Error("Choose a difficulty."),{status:400});result=await shared.create(input.difficulty,input.name,input.seatToken);}
        else if(action==="join")result=await shared.join(input.code,input.name,input.seatToken);
        else if(action==="state")result=await shared.get(input.code,token);
        else if(action==="play")result=await shared.play(input.code,token,input);
        else if(action==="skip")result=await shared.skip(input.code,token,input);
        else if(action==="remove")result=await shared.remove(input.code,token,input);
        else throw Object.assign(Error("Unknown shared game action."),{status:404});
        json(response,200,result);
      }catch(error){const status=error.status||(error instanceof SyntaxError?400:503);if(status===503)console.error("Shared room storage unavailable",error.code||error.name);json(response,status,{error:error.status?error.message:status===400?"Invalid game request.":"Could not confirm the saved game. Retry or resume before making another move."});}
      return;
    }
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
      if(relative.split("/").some(part=>part.startsWith("."))||relative.includes("private-source")||relative.includes("gauntlet-generator")||relative.includes("gauntlet-evidence")||relative.includes("gauntlet-dev-server")||relative.includes("gauntlet-shared")||relative.includes("gauntlet-room-store")||relative.includes("update-"))throw Error("private");
      file=fs.realpathSync(path.join(directory,relative));
      if(!file.startsWith(directory+path.sep)||!fs.statSync(file).isFile()||!TYPES[path.extname(file)])throw Error("not found");
    }catch{
      // The prototype reuses the public production artwork if the checkout is sparse.
      if(relative && /^\/(?:images|reactions|posters)\//.test(relative) && !relative.includes("\\") && !relative.split("/").some(part=>part.startsWith(".")) && /\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(relative)){
        const assetPath=relative.split("/").map(encodeURIComponent).join("/");
        response.writeHead(302,{Location:"https://cagerage.github.io/Cage-Connection"+assetPath});response.end();return;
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
