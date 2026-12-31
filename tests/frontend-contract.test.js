const test=require("node:test");
const assert=require("node:assert/strict");
const view=()=>import("../src/frontend/src/services/task-view.js");
const client=()=>import("../src/frontend/src/services/api.js");
test("Frontend: construir tarea textual con criterio explícito",async()=>{
 const {buildTask}=await view();
 assert.deepEqual(buildTask({type:"text",prompt:"  2+2 ",expected:" 4 ",model:"local"}),{type:"text",prompt:"2+2",expected:"4",model:"local"});
});
test("Frontend: rechazar criterios vacíos y fallback idéntico",async()=>{
 const {buildTask}=await view();
 assert.throws(()=>buildTask({type:"text",prompt:"x",expected:" ",model:"local"}));
 assert.throws(()=>buildTask({type:"text",prompt:"x",expected:"4",model:"local",fallbackModel:"local"}));
});
test("Frontend: receta factorial no admite código ni comandos arbitrarios",async()=>{
 const {buildTask}=await view();
 assert.deepEqual(buildTask({type:"factorial",prompt:"otro",model:"otro",command:"rm"}),{type:"factorial"});
});
test("Frontend: distinguir bloqueo, fallo, éxito y tareas activas",async()=>{
 const {summarize,isTerminal}=await view();
 assert.deepEqual(summarize(["PASSED","RUNNING","QUEUED","BLOCKED","FAILED","STALLED","PENDING"].map(status=>({status}))),{total:7,passed:1,active:2,review:3});
 assert.equal(isTerminal("BLOCKED"),true);assert.equal(isTerminal("QUEUED"),false);
});
test("Frontend: degradación válida no se confunde con salud",async()=>{
 const {request}=await client();
 const data=await request("/api/health",{allowDegraded:true,fetcher:async()=>new Response(JSON.stringify({status:"DEGRADED",ollama:{ready:false}}),{status:503})});
 assert.equal(data.ollama.ready,false);
});
test("Frontend: no reintentar POST de resultado incierto",async()=>{
 const {request}=await client();let calls=0;
 await assert.rejects(request("/api/tasks",{body:{type:"factorial"},fetcher:async()=>{calls++;throw Error("timeout");}}),/No se pudo confirmar/);
 assert.equal(calls,1);
});
test("Frontend: solicitar solo rutas API locales y respetar errores HTTP",async()=>{
 const {request}=await client();
 await assert.rejects(request("https://example.com/api/tasks"),/Ruta de API/);
 await assert.rejects(request("/api/tasks",{fetcher:async()=>new Response(JSON.stringify({error:{message:"Tarea inválida"}}),{status:400})}),/Tarea inválida/);
});
test("Frontend: enviar contrato JSON solo una vez",async()=>{
 const {request}=await client();let calls=0;
 const result=await request("/api/tasks",{body:{type:"factorial"},fetcher:async(path,options)=>{
  calls++;assert.equal(path,"/api/tasks");assert.equal(options.method,"POST");assert.deepEqual(JSON.parse(options.body),{type:"factorial"});return new Response('{"id":"example"}',{status:201});
 }});
 assert.equal(calls,1);assert.equal(result.id,"example");
});
