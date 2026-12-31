const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {createTemplateManager}=require("../src/templates/manager");
const {createRecipeManager}=require("../src/recipes/manager");
const {createHash}=require("node:crypto");
const sha=p=>createHash("sha256").update(fs.readFileSync(p)).digest("hex");
function fixture(t){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"learn-recipe-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const templates=createTemplateManager({workspace:path.join(tmp,"workspace")});
  const project=templates.create({name:"maintenance-rbac",template:"rbac",version:"1.0.0"});
  const manager=createRecipeManager({templates});
  return {tmp,project,templates,manager,input:{project:project.name,recipe:"customers-crud",version:"1.0.0"}};
}
test("Recetas: catálogo versionado y plan sin escribir, no consulta Ollama",t=>{
  const {manager,input,project}=fixture(t);
  assert.equal(manager.catalog()[0].template,"rbac");
  const p=manager.plan(input);assert.equal(p.status,"READY");assert.ok(p.files.some(x=>x.action==="CREATE"));assert.ok(p.files.some(x=>x.action==="REPLACE"));
  assert.ok(p.checks.every(c=>c.status==="MATCH"));assert.ok(!fs.existsSync(path.join(project.path,".factory-recipes")));
  assert.equal(manager.plan(input).planId,p.planId);
});
test("Recetas: aplicar, respaldar, verificar hashes y bloquear repetición",t=>{
  const {manager,input,project}=fixture(t);const p=manager.plan(input);
  fs.writeFileSync(path.join(project.path,".env.development"),"local-data");
  const receipt=manager.apply({...input,planId:p.planId});
  assert.equal(receipt.status,"APPLIED_PENDING_VERIFICATION");
  for(const f of p.files){assert.equal(sha(path.join(project.path,f.path)),f.after);if(f.before)assert.equal(sha(path.join(project.path,".factory-recipes",receipt.transaction,"backup",f.path)),f.before);}
  assert.equal(fs.readFileSync(path.join(project.path,".env.development"),"utf8"),"local-data");
  assert.equal(manager.plan(input).status,"APPLIED_PENDING_VERIFICATION");
  assert.throws(()=>manager.apply({...input,planId:p.planId}),e=>e.code==="RECIPE_PLAN_STALE");
  fs.appendFileSync(path.join(project.path,"frontend/src/CustomersPanel.tsx"),"\n// user change");
  assert.equal(manager.plan(input).status,"APPLIED_MODIFIED");
});
test("Recetas: cambios del usuario y precondiciones de seguridad producen conflicto",t=>{
  const {manager,input,project}=fixture(t);const old=manager.plan(input);
  const file=path.join(project.path,"backend/src/rbac/permission.guard.ts");fs.appendFileSync(file,"\n// changed");
  const plan=manager.plan(input);assert.equal(plan.status,"CONFLICT");
  assert.ok(plan.checks.some(c=>c.path.endsWith("permission.guard.ts")&&c.status==="CONFLICT"));
  assert.throws(()=>manager.apply({...input,planId:old.planId}),e=>e.code==="RECIPE_PLAN_STALE");
  assert.ok(fs.readFileSync(file,"utf8").endsWith("// changed"));assert.ok(!fs.existsSync(path.join(project.path,"backend/src/customers")));
});
test("Recetas: protege archivos existentes y proyectos incompatibles",t=>{
  const {manager,input,project,templates}=fixture(t);
  const dir=path.join(project.path,"backend/src/customers");fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,"contracts.ts"),"user code");
  assert.equal(manager.plan(input).status,"CONFLICT");
  assert.equal(fs.readFileSync(path.join(dir,"contracts.ts"),"utf8"),"user code");
  templates.create({name:"other",template:"base",version:"1.0.0"});
  assert.throws(()=>manager.plan({...input,project:"other"}),e=>e.code==="RECIPE_INCOMPATIBLE");
  for(const bad of [{project:"../other"},{recipe:"../../arbitrary"},{file:"x"}])assert.throws(()=>manager.plan({...input,...bad}),e=>e.status===400);
});
test("Recetas: bloqueo de aplicación y rollback conservador ante error",t=>{
  const {manager,input,project}=fixture(t);const plan=manager.plan(input);
  const link=fs.linkSync;
  fs.linkSync=(source,target)=>{if(target.endsWith(path.join("frontend","src","CustomersPanel.tsx")))throw new Error("Simulated publish failure");return link(source,target);};
  try{assert.throws(()=>manager.apply({...input,planId:plan.planId}),e=>e.code==="RECIPE_APPLY_FAILED");}
  finally{fs.linkSync=link;}
  for(const f of plan.files){const dest=path.join(project.path,f.path);if(f.before)assert.equal(sha(dest),f.before);else assert.ok(!fs.existsSync(dest));}
  assert.equal(manager.plan(input).status,"READY");
  const state=path.join(project.path,".factory-recipes");
  fs.writeFileSync(path.join(state,"write.lock"),"interrupted");
  assert.throws(()=>manager.plan(input),e=>e.code==="RECIPE_LOCKED");
});
test("Recetas: detecta cambios del catálogo antes de escribir",t=>{
  const {tmp,templates,project,input}=fixture(t);
  const recipeDir=path.join(tmp,"catalog");fs.cpSync(path.join(__dirname,"../src/recipes/customers-crud"),path.join(recipeDir,"customers-crud"),{recursive:true});
  fs.appendFileSync(path.join(recipeDir,"customers-crud/1.0.0/files/backend/src/customers/contracts.ts"),"tamper");
  const manager=createRecipeManager({templates,recipeDir});
  assert.throws(()=>manager.plan(input),e=>e.code==="RECIPE_INVALID");
  assert.ok(!fs.existsSync(path.join(project.path,".factory-recipes")));
});
test("Recetas: rechaza enlaces en el área de escritura",t=>{
  const {manager,input,project,tmp}=fixture(t);const dest=path.join(project.path,"backend/src/customers");
  const outside=path.join(tmp,"outside");fs.mkdirSync(outside);
  fs.symlinkSync(outside,dest,process.platform==="win32"?"junction":"dir");
  assert.throws(()=>manager.plan(input),e=>e.code==="UNSAFE_RECIPE_PATH");
  assert.deepEqual(fs.readdirSync(outside),[]);
});
