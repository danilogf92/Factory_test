const test=require("node:test");
const assert=require("node:assert/strict");
const {createTaskService,validateTask}=require("../src/api/services/task-service");
const {createOllamaService}=require("../src/api/services/ollama-service");
const input={type:"text",prompt:"¿Cuánto es 2+2?",expected:"4",model:"qwen2.5-coder:7b"};
const next=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check) {
  for(let i=0;i<100;i++){if(check())return;await next();}
  throw Error("Estado esperado no alcanzado");
}
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};}
test("Validar tarea textual y restringir la receta factorial",()=>{
  assert.deepEqual(validateTask(input),input);
  assert.deepEqual(validateTask({type:"factorial"}),{type:"factorial"});
  for(const x of [null,[],{...input,filename:"evil.js"},{type:"factorial",verificationFile:"fake.check.cjs"},{...input,model:"bad model"},{...input,fallbackModel:input.model},{...input,prompt:" "}, {...input,prompt:"x".repeat(4001)}]) assert.throws(()=>validateTask(x),e=>e.status===400);
});
test("Crear una tarea no inicia ejecución y el ID es independiente",async()=>{
  let calls=0;const service=createTaskService({execute:async()=>{calls++;return{status:"PASSED"};}});
  const one=service.create(input),two=service.create(input);
  assert.notEqual(one.id,two.id);assert.equal(one.status,"PENDING");await next();assert.equal(calls,0);
  one.status="FAILED";assert.equal(service.get(one.id).status,"PENDING");
});
test("Aceptar cola y mantener una sola ejecución activa y FIFO",async()=>{
  const first=deferred(),order=[];
  const service=createTaskService({execute:async(job)=>{order.push(job.id);if(order.length===1)await first.promise;return{status:"PASSED"};}});
  const a=service.create(input),b=service.create({type:"factorial"});
  assert.equal(service.enqueue(a.id).status,"QUEUED");service.enqueue(b.id);
  await until(()=>service.get(a.id).status==="RUNNING");
  assert.equal(service.get(b.id).status,"QUEUED");assert.deepEqual(order,[a.id]);
  first.resolve();await until(()=>service.get(b.id).status==="PASSED");
  assert.deepEqual(order,[a.id,b.id]);assert.equal(service.state().active,null);
  assert.ok(service.get(a.id).finishedAt);
});
test("Rechazar dobles ejecuciones incluso después de terminar",async()=>{
  const s=createTaskService({execute:async()=>({status:"PASSED"})});const j=s.create(input);
  s.enqueue(j.id);assert.throws(()=>s.enqueue(j.id),e=>e.status===409);
  await until(()=>s.get(j.id).status==="PASSED");
  assert.throws(()=>s.enqueue(j.id),e=>e.status===409);
});
test("Bloqueo pausa cola, reanudación explícita no repite tarea incierta",async()=>{
  const order=[];const s=createTaskService({execute:async j=>{order.push(j.id);return{status:order.length===1?"BLOCKED":"PASSED"};}});
  const a=s.create(input),b=s.create(input);s.enqueue(a.id);s.enqueue(b.id);
  await until(()=>s.state().paused);assert.equal(s.get(b.id).status,"QUEUED");assert.deepEqual(order,[a.id]);
  s.resume();await until(()=>s.get(b.id).status==="PASSED");
  assert.deepEqual(order,[a.id,b.id]);assert.equal(s.get(a.id).status,"BLOCKED");
});
test("Excepción interna bloquea sin exponer detalles crudos",async()=>{
  const s=createTaskService({execute:async()=>{throw Error("PRIVATE");}});const j=s.create(input);s.enqueue(j.id);
  await until(()=>s.state().paused);assert.equal(s.get(j.id).result.failure.code,"INTERNAL_ERROR");
  assert.ok(!JSON.stringify(s.get(j.id)).includes("PRIVATE"));
});
test("Capacidad y tareas inexistentes no descartan ni modifican registros",()=>{
  const s=createTaskService({capacity:1});s.create(input);
  assert.throws(()=>s.create(input),e=>e.status===429);
  assert.throws(()=>s.get("unknown"),e=>e.status===404);
  assert.throws(()=>s.resume(),e=>e.status===409);assert.equal(s.list().length,1);
});
test("Inventario Ollama usa origen configurado y muestra solo nombre y tamaño",async()=>{
  const calls=[];const ollama=createOllamaService({resolve:()=>({baseUrl:"http://127.0.0.1:20007",provider:"windows",source:"local"}),request:async(url,opts)=>{calls.push([String(url),opts.redirect]);return Response.json({models:[{name:input.model,size:123,digest:"hidden"}]});}});
  assert.deepEqual(await ollama.models(),[{name:input.model,size:123}]);assert.deepEqual(calls,[["http://127.0.0.1:20007/api/tags","error"]]);
});
test("Inventario no inventa modelos cuando el servicio falla",async()=>{
  const s=createOllamaService({resolve:()=>({baseUrl:"http://127.0.0.1:20007"}),request:async()=>new Response(null,{status:503})});
  await assert.rejects(s.models(),e=>e.status===503&&e.code==="MODEL_LIST_UNAVAILABLE");
});
