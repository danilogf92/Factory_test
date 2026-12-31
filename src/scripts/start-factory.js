const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const net = require("node:net");
const {setTimeout:delay}=require("node:timers/promises");
const root=path.resolve(__dirname,"../..");
const children=new Set();
let stopping=false;
function ports(env=process.env){
  const api=Number(env.HARNESS_PORT||21000),ui=Number(env.FRONTEND_PORT||21001);
  if(![api,ui].every(n=>Number.isInteger(n)&&n>=1024&&n<=65535)||api===ui)throw Error("Puertos locales inválidos o repetidos.");
  return {api,ui};
}
function available(port){
  return new Promise((resolve,reject)=>{
    const server=net.createServer();
    server.on("error",()=>reject(Error("Puerto "+port+" ocupado o no disponible. No se detendrá otro proceso.")));
    server.listen({host:"127.0.0.1",port,exclusive:true},()=>server.close(resolve));
  });
}
function stop(code=0){
  if(stopping)return;
  stopping=true;process.exitCode=code;
  for(const child of children)if(child.exitCode===null)child.kill();
}
function start(args,cwd,service=false){
  const child=spawn(process.execPath,args,{cwd,stdio:"inherit",windowsHide:true});
  children.add(child);
  const finished=new Promise((resolve,reject)=>{
    child.once("error",reject);
    child.once("exit",(code,signal)=>{if(code===0)resolve();else reject(Error("Proceso terminado: "+(code??signal)));});
  });
  child.once("close",()=>children.delete(child));
  if(service)finished.then(()=>{if(!stopping){console.error("Un servicio se detuvo.");stop(1);}},error=>{if(!stopping){console.error(error.message);stop(1);}});
  return finished;
}
async function dependencies(dir,marker){
  if(fs.existsSync(path.join(dir,marker)))return;
  const npm=process.env.npm_execpath;
  if(!npm)throw Error("Ejecuta npm run dev para instalar dependencias faltantes.");
  console.log("Instalando dependencias de "+path.basename(dir)+" desde package-lock.json");
  await start([npm,"ci","--ignore-scripts","--prefer-offline","--no-audit","--no-fund"],dir);
}
async function ready(url,expected,deadline){
  while(!stopping&&Date.now()<deadline){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(1000)});
      if(response.ok&&await expected(response))return;
    }catch{}
    await delay(200);
  }
  throw Error("No se confirmó "+url+" dentro del plazo de arranque.");
}
async function main(){
  const {api,ui}=ports();
  await available(api);await available(ui);
  const apiDir=path.join(root,"src/api"),uiDir=path.join(root,"src/frontend");
  await dependencies(apiDir,"node_modules/express/package.json");
  if(stopping)return;
  await dependencies(uiDir,"node_modules/vite/bin/vite.js");
  if(stopping)return;
  const verifyCatalog=async response=>{
    const data=await response.json();
    return Array.isArray(data.templates)&&data.templates.some(t=>t.id==="rbac"&&t.version==="1.0.0");
  };
  const verifyRecipes=async response=>{
    const data=await response.json();
    return Array.isArray(data.recipes)&&data.recipes.some(r=>r.id==="customers-crud"&&r.version==="1.0.0");
  };
  void start(["server.js"],apiDir,true);
  await ready("http://127.0.0.1:"+api+"/api/templates",verifyCatalog,Date.now()+15000);
  await ready("http://127.0.0.1:"+api+"/api/recipes",verifyRecipes,Date.now()+5000);
  void start(["node_modules/vite/bin/vite.js"],uiDir,true);
  const base="http://127.0.0.1:"+ui;
  await ready(base,async r=>(await r.text()).includes('id="root"'),Date.now()+15000);
  await ready(base+"/api/templates",verifyCatalog,Date.now()+5000);
  await ready(base+"/api/recipes",verifyRecipes,Date.now()+5000);
  console.log("Learn IA Factory lista: "+base+" (API y frontend verificados).");
  console.log("Ctrl+C detiene únicamente los servicios iniciados por este comando.");
}
if(require.main===module){
  process.once("SIGINT",()=>stop(0));
  process.once("SIGTERM",()=>stop(0));
  main().catch(error=>{if(!stopping){console.error(error.message);stop(1);}});
}
module.exports={ports};
