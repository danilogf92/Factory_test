const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {createTemplateManager,validName}=require("../src/templates/manager");
const original=path.resolve(__dirname,"../src/templates/base/1.0.0");
function fixture(t){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"learn-template-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  return {tmp,workspace:path.join(tmp,"workspace"),manager:createTemplateManager({workspace:path.join(tmp,"workspace")})};
}
const input=name=>({name,template:"base",version:"1.0.0"});
test("Catálogo BASE tiene versión independiente y contrato fijo",t=>{
 const {manager}=fixture(t);assert.equal(manager.catalog()[0].version,"1.0.0");assert.deepEqual(manager.catalog().map(t=>[t.id,t.version]),[["base","1.0.0"],["auth","1.0.1"],["rbac","1.0.0"]]);
});
test("Copiar todos los archivos y verificar hashes de destino",t=>{
 const {manager}=fixture(t);const project=manager.create(input("maintenance-base"));
 assert.equal(project.status,"SCAFFOLDED");assert.ok(project.fileCount>=30);
 const marker=JSON.parse(fs.readFileSync(path.join(project.path,"factory-project.json")));
 assert.equal(marker.files.length,project.fileCount);
 for(const f of marker.files)assert.equal(createHash("sha256").update(fs.readFileSync(path.join(project.path,f.path))).digest("hex"),f.sha256);
 for(const f of [".gitignore",".env.development.example",".env.test.example",".env.production.example","backend/.dockerignore","frontend/.dockerignore","backend/package-lock.json","frontend/package-lock.json","infrastructure/compose.yml"])assert.ok(fs.existsSync(path.join(project.path,f)),f);
 assert.ok(!fs.existsSync(path.join(project.path,"backend/node_modules")));
 assert.equal(manager.list()[0].name,"maintenance-base");
});
test("Copia independiente y duplicado no modifica archivos del usuario",t=>{
 const {manager}=fixture(t);const a=manager.create(input("first")),b=manager.create(input("second"));
 const relative="backend/src/app.module.ts";const old=fs.readFileSync(path.join(b.path,relative),"utf8");
 fs.writeFileSync(path.join(a.path,relative),"user change");
 assert.throws(()=>manager.create(input("first")),e=>e.code==="PROJECT_EXISTS"&&e.status===409);
 assert.equal(fs.readFileSync(path.join(a.path,relative),"utf8"),"user change");
 assert.equal(fs.readFileSync(path.join(b.path,relative),"utf8"),old);
});
test("Rechazar traversal, nombres reservados, ruta arbitraria y versión desconocida",t=>{
 const {manager,workspace}=fixture(t);
 for(const name of ["../outside","CON","con","aux","a/b","a\\b","x.","a-","A","c:","", "x".repeat(49)])assert.throws(()=>manager.create(input(name)),e=>e.code==="INVALID_PROJECT");
 assert.ok(validName("a"));assert.ok(validName("my-project-2"));
 assert.throws(()=>manager.create({...input("ok"),version:"2.0.0"}),e=>e.status===400);
 assert.throws(()=>manager.create({...input("ok"),destination:"C:/"}),e=>e.status===400);
 assert.ok(!fs.existsSync(workspace));
});
test("Integridad fallida impide reservar el destino",t=>{
 const {tmp,workspace}=fixture(t);
 const source=path.join(tmp,"template");fs.cpSync(original,source,{recursive:true,filter:p=>!p.split(path.sep).some(x=>["node_modules","dist"].includes(x))});
 fs.appendFileSync(path.join(source,"files","README.md"),"tampered");
 const manager=createTemplateManager({workspace,templateDir:source});
 assert.throws(()=>manager.create(input("safe")),e=>e.code==="TEMPLATE_INVALID");
 assert.ok(!fs.existsSync(workspace));
});
test("No seguir junction o enlace simbólico en raíz de proyectos",t=>{
 const {tmp,workspace,manager}=fixture(t);fs.mkdirSync(workspace);const external=path.join(tmp,"external");fs.mkdirSync(external);
 fs.symlinkSync(external,path.join(workspace,"projects"),process.platform==="win32"?"junction":"dir");
 assert.throws(()=>manager.create(input("safe")),e=>e.code==="UNSAFE_DIRECTORY");
 assert.deepEqual(fs.readdirSync(external),[]);
});
test("Inventario muestra carpeta sin registro sin certificarla",t=>{
 const {workspace,manager}=fixture(t);fs.mkdirSync(path.join(workspace,"projects","incomplete"),{recursive:true});
 assert.deepEqual(manager.list().map(p=>[p.name,p.status]),[["incomplete","UNREGISTERED"]]);
});
test("AUTH es una plantilla independiente con manifest, autenticación y scripts",t=>{
 const {manager}=fixture(t);
 const source=manager.create(input("still-base"));
 const auth=manager.create({name:"maintenance-auth",template:"auth",version:"1.0.1"});
 assert.equal(auth.template,"auth");assert.equal(auth.status,"SCAFFOLDED");assert.ok(auth.fileCount>source.fileCount);
 const marker=JSON.parse(fs.readFileSync(path.join(auth.path,"factory-project.json")));
 for(const f of marker.files)assert.equal(createHash("sha256").update(fs.readFileSync(path.join(auth.path,f.path))).digest("hex"),f.sha256);
 assert.ok(fs.existsSync(path.join(auth.path,"backend/src/auth/auth.module.ts")));
 assert.ok(fs.existsSync(path.join(auth.path,"frontend/src/AuthPanel.tsx")));
 assert.ok(fs.existsSync(path.join(auth.path,"start.cmd")));
 assert.ok(!fs.existsSync(path.join(source.path,"backend/src/auth/auth.module.ts")));
 assert.deepEqual(manager.list().map(p=>[p.name,p.template]),[["maintenance-auth","auth"],["still-base","base"]]);
 assert.throws(()=>manager.create({name:"maintenance-auth",template:"base",version:"1.0.0"}),e=>e.code==="PROJECT_EXISTS");
 assert.throws(()=>manager.create({name:"bad",template:"../auth",version:"1.0.0"}),e=>e.code==="INVALID_PROJECT");
});
test("Compose AUTH nuevo tiene un único bloque de cookies bien formado y la versión defectuosa deja de copiarse",t=>{
 const {manager}=fixture(t);
 const project=manager.create({name:"auth-fixed",template:"auth",version:"1.0.1"});
 const compose=fs.readFileSync(path.join(project.path,"infrastructure/compose.yml"),"utf8");
 assert.equal(compose.split(/\r?\n/).filter(l=>l.includes("AUTH_COOKIE_SECURE:")).length,1);
 assert.ok(compose.includes('      AUTH_COOKIE_NAMESPACE: "${BACKEND_PORT:-21200}"\n      AUTH_COOKIE_SECURE: "${AUTH_COOKIE_SECURE:-false}"'));
 assert.ok(!compose.includes('AUTH_COOKIE_SECURE:-false}\n'));
 assert.throws(()=>manager.create({name:"auth-old",template:"auth",version:"1.0.0"}),e=>e.code==="INVALID_PROJECT");
});
test("Reparar copia antigua conserva cambios ajenos, versión original, respaldo y es idempotente",t=>{
 const {manager,workspace}=fixture(t);
 const dir=path.join(workspace,"projects","legacy-auth");
 const file=path.join(dir,"infrastructure","compose.yml");
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(path.join(dir,"factory-project.json"),JSON.stringify({name:"legacy-auth",template:"auth",version:"1.0.0",status:"SCAFFOLDED"}));
 const original=fs.readFileSync(path.resolve(__dirname,"../src/templates/auth/1.0.0/files/infrastructure/compose.yml"),"utf8").replace("21201","22001").replace(/\n/g,"\r\n");
 fs.writeFileSync(file,original);
 assert.equal(manager.list()[0].version,"1.0.0");
 const result=manager.repairAuth("legacy-auth");
 assert.equal(result.status,"REPAIRED");assert.equal(fs.readFileSync(result.backup,"utf8"),original);
 const fixed=fs.readFileSync(file,"utf8");
 assert.ok(fixed.includes('AUTH_COOKIE_SECURE: "${AUTH_COOKIE_SECURE:-false}"\r\n'));
 assert.ok(fixed.includes("22001"));assert.equal(manager.repairAuth("legacy-auth").status,"ALREADY_FIXED");
 assert.equal(manager.list()[0].version,"1.0.0");
 assert.throws(()=>manager.repairAuth("../outside"),e=>e.code==="INVALID_PROJECT");
});
test("Reparación se niega a escribir un Compose que no coincide con el fallo conocido",t=>{
 const {manager,workspace}=fixture(t);
 const dir=path.join(workspace,"projects","legacy-auth"),file=path.join(dir,"infrastructure","compose.yml");
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(path.join(dir,"factory-project.json"),JSON.stringify({name:"legacy-auth",template:"auth",version:"1.0.0",status:"SCAFFOLDED"}));
 fs.writeFileSync(file,"# custom\n");
 assert.throws(()=>manager.repairAuth("legacy-auth"),e=>e.code==="REPAIR_UNAVAILABLE");
 assert.equal(fs.readFileSync(file,"utf8"),"# custom\n");
 assert.ok(!fs.existsSync(file+".v0.6.0.bak"));
});
test("RBAC independiente, manifiesto íntegro, puertos distintos y bootstrap explícito",t=>{
 const {manager}=fixture(t);
 const p=manager.create({name:"maintenance-rbac",template:"rbac",version:"1.0.0"});
 const marker=JSON.parse(fs.readFileSync(path.join(p.path,"factory-project.json")));
 assert.equal(marker.template,"rbac");assert.ok(p.fileCount>46);
 for(const f of marker.files)assert.equal(createHash("sha256").update(fs.readFileSync(path.join(p.path,f.path))).digest("hex"),f.sha256);
 for(const file of ["backend/src/rbac/permission.guard.ts","backend/src/rbac/bootstrap-admin.ts","frontend/src/AdminPanel.tsx","bootstrap-admin.cmd"])assert.ok(fs.existsSync(path.join(p.path,file)));
 const yaml=fs.readFileSync(path.join(p.path,"infrastructure/compose.yml"),"utf8");
 assert.ok(yaml.includes('AUTH_COOKIE_NAMESPACE: "${BACKEND_PORT:-21300}"\n      AUTH_COOKIE_SECURE: "${AUTH_COOKIE_SECURE:-false}"'));
 assert.ok(yaml.includes('127.0.0.1:${FRONTEND_PORT:-21301}:80'));
 assert.equal(manager.list()[0].template,"rbac");
});
