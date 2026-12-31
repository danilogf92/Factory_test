// Gate HTTP independiente: requiere npm ci --prefix src/api.
const test=require("node:test");
const assert=require("node:assert/strict");
const http=require("node:http");
const {createApp}=require("./app");
const {createTaskService}=require("./services/task-service");
const {createOllamaService}=require("./services/ollama-service");
const input={type:"text",prompt:"¿Cuánto es 2+2?",expected:"4",model:"qwen2.5-coder:7b"};
async function fixture(t,options={}) {
  const service=options.service||createTaskService({execute:async()=>({status:"PASSED",response:"4"})});
  const ollama=options.ollama||{health:async()=>({ready:true,provider:"windows"}),models:async()=>[{name:input.model,size:42}]};
  const server=createApp({service,ollama,templates:options.templates}).listen(0,"127.0.0.1");
  await new Promise((resolve,reject)=>{server.once("listening",resolve);server.once("error",reject);});
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,options={}) {const res=await fetch(base+path,options);return {status:res.status,location:res.headers.get("location"),body:await res.json()};}
  const post=(path,body)=>request(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  return {request,post,service,base};
}
async function waitFor(request,id,status) {
  for(let i=0;i<100;i++){const r=await request("/api/tasks/"+id);if(r.body.status===status)return r.body;await new Promise(r=>setTimeout(r,10));}
  throw Error("Estado esperado no alcanzado");
}
test("HTTP real: salud y listado de modelos",async t=>{
  const {request}=await fixture(t);
  const health=await request("/api/health");assert.equal(health.status,200);assert.equal(health.body.version,"0.8.1");
  const models=await request("/api/models");assert.deepEqual(models.body.models,[{name:input.model,size:42}]);
});
test("HTTP real: crear, ejecutar 202, consultar y evitar duplicación",async t=>{
  const {post,request}=await fixture(t);
  const created=await post("/api/tasks",input);
  assert.equal(created.status,201);assert.equal(created.body.status,"PENDING");
  const id=created.body.id;assert.equal(created.location,"/api/tasks/"+id);
  const accepted=await post(created.location+"/execute",{});
  assert.equal(accepted.status,202);assert.equal(accepted.body.status,"QUEUED");
  assert.equal((await waitFor(request,id,"PASSED")).result.response,"4");
  assert.equal((await post(created.location+"/execute",{})).status,409);
  assert.equal((await request("/api/tasks")).body.tasks.length,1);
});
test("HTTP real: tarea bloqueada pausa cola y reanudación no repite",async t=>{
  let calls=0;
  const service=createTaskService({execute:async()=>({status:++calls===1?"BLOCKED":"PASSED"})});
  const {post,request}=await fixture(t,{service});
  const a=await post("/api/tasks",input),b=await post("/api/tasks",{type:"factorial"});
  await post(a.location+"/execute",{});await post(b.location+"/execute",{});
  await waitFor(request,a.body.id,"BLOCKED");
  assert.equal((await request(b.location)).body.status,"QUEUED");
  assert.equal((await post("/api/queue/resume",{})).status,202);
  await waitFor(request,b.body.id,"PASSED");assert.equal(calls,2);
});
test("HTTP real: cuerpo inválido, no autorizado, desconocido y demasiado grande",async t=>{
  const {post,request}=await fixture(t);
  assert.equal((await post("/api/tasks",{type:"factorial",filename:"evil.js"})).status,400);
  assert.equal((await request("/api/tasks/unknown")).status,404);
  assert.equal((await request("/api/bogus")).status,404);
  assert.equal((await request("/api/tasks",{method:"POST",headers:{"Content-Type":"text/plain"},body:"x"})).status,415);
  assert.equal((await request("/api/tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"})).status,400);
  assert.equal((await post("/api/tasks",{...input,prompt:"x".repeat(20000)})).status,413);
});
test("HTTP real: bloquear Host y Origin externos",async t=>{
  const {request,base}=await fixture(t);
  assert.equal((await request("/api/tasks",{method:"POST",headers:{Origin:"https://foreign.invalid","Content-Type":"application/json"},body:JSON.stringify(input)})).status,403);
  const status=await new Promise((resolve,reject)=>{
    const req=http.get(base+"/api/health",{headers:{Host:"foreign.invalid"}},res=>{res.resume();resolve(res.statusCode);});req.on("error",reject);
  });
  assert.equal(status,403);
});
test("HTTP real: Ollama no disponible devuelve 503 sin catálogo inventado",async t=>{
  const ollama=createOllamaService({resolve:()=>({baseUrl:"http://127.0.0.1:20007"}),request:async()=>new Response(null,{status:401})});
  const {request}=await fixture(t,{ollama});
  assert.equal((await request("/api/health")).status,503);
  const models=await request("/api/models");assert.equal(models.status,503);assert.equal(models.body.error.code,"MODEL_LIST_UNAVAILABLE");
});
test("HTTP extremo a extremo: Express, motor real y adaptador con Ollama HTTP simulado",async t=>{
  let posts=0;
  const provider=http.createServer((req,res)=>{
    if(req.method==="HEAD"){res.end();return;}
    if(req.url==="/api/tags"){res.setHeader("Content-Type","application/json");res.end(JSON.stringify({models:[{name:input.model,size:42}]}));return;}
    if(req.method==="POST"&&req.url==="/api/generate"){
      posts++;req.resume();res.setHeader("Content-Type","application/json");
      res.end(JSON.stringify({model:input.model,response:"4",done:true,done_reason:"stop",eval_count:2,eval_duration:1000000}));return;
    }
    res.statusCode=404;res.end();
  }).listen(0,"127.0.0.1");
  await new Promise((resolve,reject)=>{provider.once("listening",resolve);provider.once("error",reject);});
  t.after(async()=>{provider.closeAllConnections();await new Promise(resolve=>provider.close(resolve));});
  const previous=process.env.OLLAMA_URL;
  process.env.OLLAMA_URL="http://127.0.0.1:"+provider.address().port;
  try {
    const {request,post}=await fixture(t,{service:createTaskService(),ollama:createOllamaService()});
    assert.equal((await request("/api/health")).status,200);
    const created=await post("/api/tasks",input);
    assert.equal((await post(created.location+"/execute",{})).status,202);
    const result=await waitFor(request,created.body.id,"PASSED");
    assert.equal(result.result.response,"4");assert.equal(result.result.attempts,1);assert.equal(posts,1);
  } finally {
    if(previous===undefined)delete process.env.OLLAMA_URL;else process.env.OLLAMA_URL=previous;
  }
});
test("HTTP plantilla: catálogo, copia local sin Ollama, inventario y conflicto",async t=>{
  const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
  const {createTemplateManager}=require("../templates/manager");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"factory-api-template-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const templates=createTemplateManager({workspace:path.join(tmp,"workspace")});
  const ollama={health:async()=>{throw Error("No debe consultar Ollama");},models:async()=>{throw Error("No debe consultar Ollama");}};
  const {request,post}=await fixture(t,{templates,ollama});
  assert.equal((await request("/api/templates")).body.templates[0].version,"1.0.0");
  const input={name:"project-api",template:"base",version:"1.0.0"};
  const created=await post("/api/projects",input);assert.equal(created.status,201);assert.equal(created.body.status,"SCAFFOLDED");
  assert.equal((await request("/api/projects")).body.projects[0].name,input.name);
  assert.equal((await post("/api/projects",input)).status,409);
  assert.equal((await post("/api/projects",{...input,name:"../escape"})).status,400);
  assert.equal((await request("/api/tasks")).body.tasks.length,0);
});
test("HTTP AUTH: selección de catálogo y copia con origen AUTH sin inferencia",async t=>{
 const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const {createTemplateManager}=require("../templates/manager");
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"factory-api-auth-"));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const {request,post}=await fixture(t,{templates:createTemplateManager({workspace:path.join(tmp,"workspace")})});
 const catalog=await request("/api/templates");assert.deepEqual(catalog.body.templates.map(x=>x.id),["base","auth","rbac"]);
 const result=await post("/api/projects",{name:"project-auth",template:"auth",version:"1.0.1"});
 assert.equal(result.status,201);assert.equal(result.body.template,"auth");
 assert.equal((await request("/api/projects")).body.projects[0].template,"auth");
});
test("HTTP RBAC: copia nueva de catálogo sin consultar Ollama ni sobrescribir proyectos",async t=>{
 const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
 const {createTemplateManager}=require("../templates/manager");
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"factory-api-rbac-"));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const {request,post}=await fixture(t,{templates:createTemplateManager({workspace:path.join(tmp,"workspace")}),ollama:{health:async()=>{throw Error("No debe consultar Ollama");},models:async()=>{throw Error("No debe consultar Ollama");}}});
 const catalog=await request("/api/templates");assert.deepEqual(catalog.body.templates.map(x=>x.id),["base","auth","rbac"]);
 const input={name:"project-rbac",template:"rbac",version:"1.0.0"};
 const result=await post("/api/projects",input);assert.equal(result.status,201);assert.equal(result.body.template,"rbac");
 assert.equal((await post("/api/projects",input)).status,409);
 assert.equal((await request("/api/projects")).body.projects[0].template,"rbac");
});

test("HTTP real: conservar diagnóstico de proveedor caído y recuperar el catálogo",async t=>{
  const config={provider:"native",source:"local",baseUrl:"http://127.0.0.1:11434"};
  let available=false;
  const calls=[];
  const ollama=createOllamaService({resolve:()=>config,request:async(url,options)=>{
    calls.push([new URL(url).origin,options.method||"GET"]);
    if(!available)return new Response(null,{status:401});
    if(options.method==="HEAD")return new Response(null,{status:200});
    return Response.json({models:[{name:input.model,size:42}]});
  }});
  const {request}=await fixture(t,{ollama});
  const failed=await request("/api/health");
  assert.equal(failed.status,503);
  assert.equal(failed.body.ollama.baseUrl,config.baseUrl);
  assert.equal(failed.body.ollama.provider,"native");
  assert.equal(failed.body.ollama.code,"HTTP_ERROR");
  assert.equal((await request("/api/models")).status,503);
  available=true;
  assert.equal((await request("/api/health")).status,200);
  assert.deepEqual((await request("/api/models")).body.models,[{name:input.model,size:42}]);
  assert.ok(calls.every(([url])=>url===config.baseUrl));
});

test("HTTP recetas: catálogo, vista previa, aplicación sin Ollama y conflicto al repetir",async t=>{
  const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
  const {createTemplateManager}=require("../templates/manager");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"recipe-api-"));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const templates=createTemplateManager({workspace:path.join(tmp,"workspace")});
  const project=templates.create({name:"my-rbac",template:"rbac",version:"1.0.0"});
  const {request,post}=await fixture(t,{templates,ollama:{health:async()=>{throw Error("No Ollama");},models:async()=>{throw Error("No Ollama");}}});
  const input={project:project.name,recipe:"customers-crud",version:"1.0.0"};
  const catalog=await request("/api/recipes");assert.equal(catalog.status,200);assert.equal(catalog.body.recipes[0].id,input.recipe);
  const plan=await post("/api/recipes/plan",input);assert.equal(plan.status,200);assert.equal(plan.body.status,"READY");
  const applied=await post("/api/recipes/apply",{...input,planId:plan.body.planId});assert.equal(applied.status,201);assert.equal(applied.body.status,"APPLIED_PENDING_VERIFICATION");
  assert.ok(fs.existsSync(path.join(project.path,"backend/src/customers/customers.controller.ts")));
  assert.equal((await post("/api/recipes/apply",{...input,planId:plan.body.planId})).status,409);
  assert.equal((await post("/api/recipes/plan",{...input,project:"../outside"})).status,400);
});
