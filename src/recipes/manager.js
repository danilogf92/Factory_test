// Only catalog-owned, versioned recipes may write. No model-supplied paths or commands.
const fs=require("node:fs"),path=require("node:path");
const {createHash,randomUUID}=require("node:crypto");
const {TemplateError,validName,createTemplateManager}=require("../templates/manager");
const {applyFiles}=require("./transaction");
const CATALOG=[{id:"customers-crud",version:"1.0.0"}];
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const digest=value=>/^[0-9a-f]{64}$/.test(value??"");
const fail=(status,code,message)=>{throw new TemplateError(status,code,message);};
const allowed=p=>typeof p==="string"&&/^(?:(?:backend|frontend)\/(?:package(?:-lock)?\.json|[a-z0-9-]+\.check\.(?:cjs|mjs)|src\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:ts|tsx|mjs|mts))|documentation\/[a-z0-9-]+\.md)$/.test(p);
function stat(p){try{return fs.lstatSync(p);}catch(e){if(e.code==="ENOENT")return null;throw e;}}
function inspect(root,relative){
  let p=root;
  const rootStat=stat(root);
  if(!rootStat?.isDirectory()||rootStat.isSymbolicLink())fail(409,"UNSAFE_RECIPE_PATH","Directorio no seguro.");
  const parts=relative.split("/");
  for(let i=0;i<parts.length;i++){
    const parent=p;p=path.join(p,parts[i]);const entry=stat(p);
    if(!entry){
      if(stat(parent)?.isDirectory()&&fs.readdirSync(parent).some(n=>n.toLowerCase()===parts[i].toLowerCase()))fail(409,"UNSAFE_RECIPE_PATH","Conflicto de mayúsculas/minúsculas.");
      return {path:path.join(root,...parts),exists:false};
    }
    if(entry.isSymbolicLink()||(i===parts.length-1?!entry.isFile():!entry.isDirectory()))fail(409,"UNSAFE_RECIPE_PATH","Archivo o directorio no seguro: "+relative);
  }
  if(fs.statSync(p).size>2*1024*1024)fail(409,"RECIPE_FILE_TOO_LARGE","Archivo excede el tamaño permitido.");
  const bytes=fs.readFileSync(p);return {path:p,exists:true,bytes,sha256:hash(bytes)};
}
function stateDir(project){
  const p=path.join(project,".factory-recipes"),s=stat(p);
  if(s&&(!s.isDirectory()||s.isSymbolicLink()))fail(409,"UNSAFE_RECIPE_PATH","Estado de recetas no seguro.");
  return p;
}
function loadRecipe(spec,root){
  const dir=path.join(root,spec.id,spec.version);
  try {
    const manifest=JSON.parse(inspect(dir,"manifest.json").bytes);
    if(manifest.id!==spec.id||manifest.version!==spec.version||typeof manifest.name!=="string"||typeof manifest.description!=="string"||!validName(manifest.template)||!/^\d+\.\d+\.\d+$/.test(manifest.templateVersion)||!Array.isArray(manifest.files)||!manifest.files.length||manifest.files.length>100||
       !Array.isArray(manifest.permissions)||!Array.isArray(manifest.verification)||!Array.isArray(manifest.requiresFiles)||manifest.requiresFiles.length>100)throw Error("Manifest");
    const seen=new Set();let total=0;
    const files=manifest.files.map(f=>{
      if(!allowed(f.path)||seen.has(f.path.toLowerCase())||!digest(f.sha256)||(f.beforeSha256!==null&&!digest(f.beforeSha256)))throw Error("Entry");
      seen.add(f.path.toLowerCase());const file=inspect(dir,"files/"+f.path);total+=file.bytes?.length||0;
      if(!file.exists||file.sha256!==f.sha256||total>2*1024*1024)throw Error("Integrity");
      return {...f,bytes:file.bytes};
    });
    const requiresFiles=manifest.requiresFiles.map(f=>{
      if(!allowed(f.path)||!digest(f.sha256)||seen.has(f.path.toLowerCase()))throw Error("Dependency");
      seen.add(f.path.toLowerCase());return f;
    });
    const {files:unused,requiresFiles:unusedDeps,...meta}=manifest;return {meta,files,requiresFiles};
  }catch{fail(500,"RECIPE_INVALID","La receta no superó su comprobación de integridad.");}
}
function createRecipeManager({templates=createTemplateManager(),recipeDir=__dirname}={}){
  function catalog(){return CATALOG.map(spec=>loadRecipe(spec,recipeDir).meta);}
  function resolve(input,apply=false){
    const keys=apply?["project","recipe","version","planId"]:["project","recipe","version"];
    if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k))||!validName(input.project)||apply&&!digest(input.planId))fail(400,"INVALID_RECIPE_REQUEST","Solicitud de receta inválida.");
    const spec=CATALOG.find(r=>r.id===input.recipe&&r.version===input.version);
    if(!spec)fail(400,"UNKNOWN_RECIPE","Receta o versión no disponible.");
    const recipe=loadRecipe(spec,recipeDir),project=templates.list().find(p=>p.name===input.project);
    if(!project||project.status!=="SCAFFOLDED"||project.template!==recipe.meta.template||project.version!==recipe.meta.templateVersion)fail(409,"RECIPE_INCOMPATIBLE","El proyecto no es compatible con esta receta.");
    return {recipe,project};
  }
  function build(recipe,project,{ignoreLock=false}={}){
    const state=stateDir(project.path),receiptName=recipe.meta.id+"-"+recipe.meta.version+".json";
    let receipt=null;
    if(stat(state)){
      if(!ignoreLock&&stat(path.join(state,"write.lock")))fail(409,"RECIPE_LOCKED","Existe una aplicación activa o interrumpida; revisa los respaldos antes de continuar.");
      const existed=inspect(state,receiptName);
      if(existed.exists){
        try{receipt=JSON.parse(existed.bytes);if(receipt.recipe!==recipe.meta.id||receipt.version!==recipe.meta.version||receipt.project!==project.name||receipt.status!=="APPLIED_PENDING_VERIFICATION")throw Error();}
        catch{fail(409,"RECIPE_STATE_INVALID","Registro de receta inválido.");}
      }
    }
    const entries=recipe.files.map(f=>{
      const actual=inspect(project.path,f.path);
      let action;
      if(receipt)action=actual.sha256===f.sha256?"APPLIED":"MODIFIED";
      else if(f.beforeSha256===null)action=actual.exists?"CONFLICT":"CREATE";
      else action=actual.sha256===f.beforeSha256?"REPLACE":"CONFLICT";
      return {...f,actual,action};
    });
    const checks=recipe.requiresFiles.map(f=>({path:f.path,expected:f.sha256,actual:inspect(project.path,f.path).sha256??null})).map(f=>({...f,status:f.actual===f.expected?"MATCH":"CONFLICT"}));
    const incompatible=checks.some(c=>c.status==="CONFLICT");
    const status=receipt?((incompatible||entries.some(e=>e.action==="MODIFIED"))?"APPLIED_MODIFIED":"APPLIED_PENDING_VERIFICATION"):(incompatible||entries.some(e=>e.action==="CONFLICT"))?"CONFLICT":"READY";
    const files=entries.map(e=>({path:e.path,action:e.action,before:e.actual.sha256??null,after:e.sha256}));
    const planId=hash(JSON.stringify({project:project.name,recipe:recipe.meta.id,version:recipe.meta.version,status,files,checks}));
    return {entries,state,receiptName,result:{project:project.name,recipe:recipe.meta.id,version:recipe.meta.version,status,planId,files,checks,verification:recipe.meta.verification,...(receipt?{receipt}:{})}};
  }
  function plan(input){const {recipe,project}=resolve(input);return build(recipe,project).result;}
  function apply(input){
    const {recipe,project}=resolve(input,true);
    const initial=build(recipe,project);
    if(initial.result.status!=="READY"||initial.result.planId!==input.planId)fail(409,"RECIPE_PLAN_STALE","El plan cambió o tiene conflictos. Genera una nueva vista previa.");
    const state=initial.state;
    try{fs.mkdirSync(state);fs.writeFileSync(path.join(state,".gitignore"),"*\n",{flag:"wx"});}catch(e){if(e.code!=="EEXIST")throw e;}
    stateDir(project.path);
    const lock=path.join(state,"write.lock");
    let fd;
    try{fd=fs.openSync(lock,"wx",0o600);}catch(e){if(e.code==="EEXIST")fail(409,"RECIPE_LOCKED","Otra aplicación está activa o requiere revisión.");throw e;}
    let release=true;
    try{
      fs.writeFileSync(fd,JSON.stringify({recipe:recipe.meta.id,project:project.name,startedAt:new Date().toISOString()}),{flush:true});
      const current=build(recipe,project,{ignoreLock:true});
      if(current.result.status!=="READY"||current.result.planId!==input.planId)fail(409,"RECIPE_PLAN_STALE","Los archivos cambiaron; no se aplicó la receta.");
      const receipt={project:project.name,recipe:recipe.meta.id,version:recipe.meta.version,status:"APPLIED_PENDING_VERIFICATION",appliedAt:new Date().toISOString(),transaction:"tx-"+randomUUID(),files:current.result.files};
      try{applyFiles({project:project.path,state,receiptName:current.receiptName,receipt,entries:current.entries,checks:current.result.checks,inspect,hash});}
      catch(e){if(e.rollbackIncomplete){release=false;fail(500,"RECIPE_RECOVERY_REQUIRED","Recuperación incompleta. Bloqueo y respaldos conservados.");}fail(500,"RECIPE_APPLY_FAILED","No se pudo aplicar la receta. Cambios revertidos; consulta los respaldos.");}
      return receipt;
    }finally{fs.closeSync(fd);if(release)fs.unlinkSync(lock);}
  }
  return {catalog,plan,apply};
}
module.exports={createRecipeManager};
