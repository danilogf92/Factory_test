// Copia determinista. El modelo no decide destinos, contenido ni comandos.
const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

const ROOT = path.resolve(__dirname, "../../workspace");
const CATALOG = [
  {id:"base",version:"1.0.0",name:"BASE",stack:["NestJS","React","TypeScript","MongoDB","Redis","Docker"],description:"Estructura inicial con salud y readiness; sin autenticación ni permisos."},
  {id:"auth",version:"1.0.1",name:"AUTH",stack:["NestJS","React","TypeScript","MongoDB","Redis","Docker"],description:"BASE + registro, inicio/cierre de sesión y perfil protegido; sin roles ni permisos."},
  {id:"rbac",version:"1.0.0",name:"RBAC",stack:["NestJS","React","TypeScript","MongoDB","Redis","Docker"],description:"AUTH + dashboard, administración de usuarios, roles del sistema y permisos personalizados."}
];
const SHA = data => createHash("sha256").update(data).digest("hex");
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
const DOTFILES = new Map([
  ["gitignore.template", ".gitignore"],
  ["backend/dockerignore.template", "backend/.dockerignore"],
  ["frontend/dockerignore.template", "frontend/.dockerignore"],
  ["env.development.example", ".env.development.example"],
  ["env.test.example", ".env.test.example"],
  ["env.production.example", ".env.production.example"],
]);
class TemplateError extends Error {
  constructor(status, code, message) { super(message); this.status=status; this.code=code; }
}
function validName(name) {
  return typeof name === "string" && /^[a-z][a-z0-9-]{0,47}$/.test(name) && !name.endsWith("-") && !RESERVED.test(name);
}
function safeRelative(value) {
  return typeof value==="string" && value.split("/").every(p=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(p) && !p.endsWith(".") && !RESERVED.test(p.split(".")[0]) && !["node_modules","dist"].includes(p.toLowerCase()));
}
function existingRegular(root,relative) {
  let current=root;
  for(const part of relative.split("/")){
    current=path.join(current,part);
    const stat=fs.lstatSync(current);
    if(stat.isSymbolicLink())throw Error("Enlace no permitido");
  }
  if(!fs.lstatSync(current).isFile())throw Error("Archivo no regular");
  return current;
}
function directory(p) {
  try { fs.mkdirSync(p); } catch(e){ if(e.code!=="EEXIST")throw e; }
  const stat=fs.lstatSync(p);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw new TemplateError(409,"UNSAFE_DIRECTORY","Directorio de proyectos no seguro.");
}
function createTemplateManager({workspace=ROOT, templateDir}={}) {
  const find=(id,version)=>CATALOG.find(t=>t.id===id&&t.version===version);
  function catalog(){
    return CATALOG.map(t=>({...t,stack:[...t.stack]}));
  }
  function root(){
    directory(workspace);
    const projects=path.join(workspace,"projects");
    directory(projects);return projects;
  }
  function readTemplate(spec){
    const source=spec.id==="base"&&templateDir?templateDir:path.join(__dirname,spec.id,spec.version);
    try {
      if(!fs.lstatSync(source).isDirectory()||fs.lstatSync(source).isSymbolicLink())throw Error("Plantilla no regular");
      const manifest=JSON.parse(fs.readFileSync(existingRegular(source,"manifest.json"),"utf8"));
      if(manifest.id!==spec.id||manifest.version!==spec.version||!Array.isArray(manifest.files)||!manifest.files.length||manifest.files.length>200)throw Error("Manifiesto inválido");
      const seen=new Set();let total=0;
      return manifest.files.map(entry=>{
        if(!safeRelative(entry.source)||!/^[0-9a-f]{64}$/.test(entry.sha256))throw Error("Ruta o hash inválido");
        const target=DOTFILES.get(entry.source)||entry.source;
        if(target==="factory-project.json"||seen.has(target.toLowerCase()))throw Error("Destino duplicado");
        seen.add(target.toLowerCase());
        const full=existingRegular(source,"files/"+entry.source);
        total+=fs.statSync(full).size;
        if(total>5*1024*1024)throw Error("Plantilla excesiva");
        const data=fs.readFileSync(full);
        if(SHA(data)!==entry.sha256)throw Error("Hash incorrecto");
        return {target,data,sha256:entry.sha256};
      });
    } catch {throw new TemplateError(500,"TEMPLATE_INVALID","La plantilla no superó la comprobación de integridad.");}
  }
  function list(){
    const base=root();
    return fs.readdirSync(base,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.isSymbolicLink()&&validName(d.name)).map(d=>{
      const dest=path.join(base,d.name);
      let record;
      try{
        const marker=existingRegular(dest,"factory-project.json");
        if(fs.statSync(marker).size>128*1024)throw Error("Registro excesivo");
        record=JSON.parse(fs.readFileSync(marker,"utf8"));
      }catch{}
      const known=record?.name===d.name&&(Boolean(find(record?.template,record?.version))||(record?.template==="auth"&&record?.version==="1.0.0"))&&record?.status==="SCAFFOLDED";
      return {name:d.name,status:known?"SCAFFOLDED":"UNREGISTERED",template:known?record.template:null,version:known?record.version:null,path:dest};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  }
  function create(input){
    if(!input || typeof input!=="object" || Array.isArray(input) || Object.keys(input).some(k=>!["name","template","version"].includes(k)) || !validName(input.name) || !find(input.template,input.version)){
      throw new TemplateError(400,"INVALID_PROJECT","Usa nombre en minúsculas, letras, números y guiones (máximo 48), plantilla y versión disponibles en el catálogo.");
    }
    const files=readTemplate(find(input.template,input.version)); // validar todos los bytes antes de reservar destino
    const dest=path.join(root(),input.name);
    try { fs.mkdirSync(dest); }
    catch(e){if(e.code==="EEXIST")throw new TemplateError(409,"PROJECT_EXISTS","El destino ya existe. No se sobrescribió.");throw e;}
    try{
      for(const entry of files){
        const target=path.join(dest,...entry.target.split("/"));
        fs.mkdirSync(path.dirname(target),{recursive:true});
        fs.writeFileSync(target,entry.data,{flag:"wx"});
      }
      const record={name:input.name,template:input.template,version:input.version,status:"SCAFFOLDED",createdAt:new Date().toISOString(),files:files.map(({target,sha256})=>({path:target,sha256}))};
      fs.writeFileSync(path.join(dest,"factory-project.json"),JSON.stringify(record,null,2)+"\n",{flag:"wx"});
      return {name:record.name,template:record.template,version:record.version,status:record.status,path:dest,fileCount:files.length};
    }catch{
      // No borrar automáticamente un destino que podría haber sido modificado.
      throw new TemplateError(500,"COPY_INCOMPLETE","Copia incompleta; se conservó el directorio para revisión. No reintentar sobre él.");
    }
  }
  // Narrow migration for the known 0.6.0 Compose defect. Never regenerates a project.
  function repairAuth(name){
    if(!validName(name))throw new TemplateError(400,"INVALID_PROJECT","Nombre de proyecto inválido.");
    const project=list().find(p=>p.name===name);
    if(!project||project.template!=="auth"||project.status!=="SCAFFOLDED")throw new TemplateError(409,"REPAIR_UNAVAILABLE","No es una copia AUTH registrada.");
    const target=existingRegular(project.path,"infrastructure/compose.yml");
    const bytes=fs.readFileSync(target),text=bytes.toString("utf8");
    if(!Buffer.from(text).equals(bytes))throw new TemplateError(409,"REPAIR_UNAVAILABLE","Compose no es UTF-8; no se modificó.");
    const fixed='      AUTH_COOKIE_SECURE: "${AUTH_COOKIE_SECURE:-false}"';
    const bad='      AUTH_COOKIE_SECURE: ${AUTH_COOKIE_NAMESPACE: "${BACKEND_PORT:-21200}"';
    const tail='      AUTH_COOKIE_SECURE:-false}';
    const lines=text.split(/(\r?\n)/);
    const positions=lines.flatMap((line,i)=>line===bad&&lines[i+2]===tail?[i]:[]);
    if(positions.length===0&&lines.filter(line=>line===fixed).length===1)return {name,status:"ALREADY_FIXED"};
    if(project.version!=="1.0.0"||positions.length!==1||lines.filter(line=>line===bad).length!==1||lines.includes(fixed))throw new TemplateError(409,"REPAIR_UNAVAILABLE","No coincide con el fallo conocido; no se modificó.");
    lines.splice(positions[0],3,fixed);
    const backup=target+".v0.6.0.bak";
    const temp=target+"."+randomUUID()+".tmp";
    const mode=fs.statSync(target).mode;
    fs.writeFileSync(backup,bytes,{flag:"wx",mode});
    try {
      fs.writeFileSync(temp,lines.join(""),{flag:"wx",mode});
      fs.renameSync(temp,target);
    }finally{fs.rmSync(temp,{force:true});}
    return {name,status:"REPAIRED",backup};
  }
  return {catalog,list,create,repairAuth};
}
module.exports={createTemplateManager,TemplateError,validName};
