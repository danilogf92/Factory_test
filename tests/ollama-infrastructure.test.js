const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { createOllamaClient } = require("../src/llm/ollama");
const { InfrastructureError } = require("../src/llm/infrastructure-error");

const ok = () => new Response(null, { status: 200 });
const generated = () => Response.json({model:"qwen2.5-coder:7b",response:"4",done:true,done_reason:"stop",eval_count:2});
function refused() {
  return new TypeError("fetch failed", { cause: Object.assign(new Error("refused"), {code:"ECONNREFUSED"}) });
}
function fixture(responses, config = {}) {
  const calls = [], delays = [];
  const client = createOllamaClient({
    baseUrl:"http://127.0.0.1:20006",
    request: async (url, options) => {
      calls.push({url, method:options.method});
      const value = responses[calls.length-1];
      if (value instanceof Error) throw value;
      if (!value) throw new Error("Unexpected additional request");
      return value();
    },
    wait:async ms => {delays.push(ms);},
    ...config,
  });
  return {client,calls,delays};
}
test("Recuperar la sonda HEAD después de una conexión rechazada",async()=>{
  const {client,calls,delays}=fixture([refused(),ok,generated]);
  const data=await client.askLLM("2+2");
  assert.equal(data.response,"4");
  assert.deepEqual(calls.map(c=>c.method),["HEAD","HEAD","POST"]);
  assert.deepEqual(delays,[250]);
});
test("Agotar tres sondas con backoff y no iniciar generación",async()=>{
  const {client,calls,delays}=fixture([refused(),refused(),refused()]);
  await assert.rejects(client.askLLM("2+2"),e=>e instanceof InfrastructureError && e.code==="CONNECTION_ERROR" && e.transportCode==="ECONNREFUSED" && e.healthAttempts===3 && !e.inferenceUncertain);
  assert.deepEqual(calls.map(c=>c.method),["HEAD","HEAD","HEAD"]);
  assert.deepEqual(delays,[250,500]);
});
test("No reintentar sonda ante un rechazo HTTP definitivo",async()=>{
  const {client,calls}=fixture([()=>new Response(null,{status:401})]);
  await assert.rejects(client.checkHealth(),e=>e.code==="HTTP_ERROR" && e.httpStatus===401 && !e.retryable);
  assert.equal(calls.length,1);
});
test("Recuperar una sonda HTTP 503",async()=>{
  const {client,calls}=fixture([()=>new Response(null,{status:503}),ok]);
  assert.equal((await client.checkHealth()).attempts,2);
  assert.equal(calls.length,2);
});
test("No repetir un POST que perdió la conexión",async()=>{
  const {client,calls}=fixture([ok,refused()]);
  await assert.rejects(client.askLLM("2+2"),e=>e.code==="CONNECTION_ERROR" && e.phase==="INFERENCE" && e.inferenceUncertain && !e.retryable);
  assert.deepEqual(calls.map(c=>c.method),["HEAD","POST"]);
});
test("No repetir un POST HTTP 503",async()=>{
  const {client,calls}=fixture([ok,()=>new Response(null,{status:503})]);
  await assert.rejects(client.askLLM("2+2"),e=>e.code==="HTTP_UNAVAILABLE" && e.inferenceUncertain && !e.retryable);
  assert.equal(calls.length,2);
});
test("Rechazar JSON inválido sin nuevo POST",async()=>{
  const {client,calls}=fixture([ok,()=>new Response("not json")]);
  await assert.rejects(client.askLLM("2+2"),e=>e.code==="INVALID_RESPONSE");
  assert.equal(calls.length,2);
});
test("Rechazar contrato incompleto sin exponer contenido",async()=>{
  const {client}=fixture([ok,()=>Response.json({secret:"NOT_LOGGED"})]);
  await assert.rejects(client.askLLM("2+2"),e=>e.code==="INVALID_RESPONSE" && !JSON.stringify(e).includes("NOT_LOGGED"));
});
test("Rechazar presupuestos inválidos",()=>{
  assert.throws(()=>createOllamaClient({healthAttempts:4}),/Presupuesto/);
});
test("HTTP real local: timeout leyendo el cuerpo del POST y sin repetición", async t=>{
  let posts=0;
  const server=http.createServer((req,res)=>{
    if(req.method==="HEAD") {res.writeHead(200);res.end();return;}
    posts++;
    // Enviar cabeceras y dejar el cuerpo incompleto para reproducir el bloqueo.
    req.resume();
    res.writeHead(200,{"Content-Type":"application/json"});
    res.write('{"response":');
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  t.after(()=>{server.closeAllConnections();server.close();});
  const client=createOllamaClient({baseUrl:"http://127.0.0.1:"+server.address().port,generationTimeoutMs:150});
  await assert.rejects(client.askLLM("2+2"),e=>e.code==="TIMEOUT" && e.phase==="INFERENCE" && e.inferenceUncertain);
  assert.equal(posts,1);
});
