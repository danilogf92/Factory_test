const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { resolveProvider, saveProvider, validateUrl } = require("../src/config/ollama-provider");
const { createOllamaClient } = require("../src/llm/ollama");
const { benchmark } = require("../src/examples/ollama-benchmark");
const { allowed } = require("../cmd/update");

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "learn-provider-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { env: {}, configFile: path.join(dir, "config.json") };
}
test("Conservar Docker por defecto cuando no existe configuración", t => {
  assert.deepEqual(resolveProvider(fixture(t)), {provider:"docker",baseUrl:"http://127.0.0.1:20006",source:"default"});
});
test("Persistir Windows y cambiar nuevamente a Docker", t => {
  const options = fixture(t);
  saveProvider("windows", options.configFile);
  assert.deepEqual(resolveProvider(options), {provider:"windows",baseUrl:"http://127.0.0.1:20007",source:"local"});
  saveProvider("docker", options.configFile);
  assert.equal(resolveProvider(options).provider, "docker");
  assert.deepEqual(fs.readdirSync(path.dirname(options.configFile)), ["config.json"]);
});
test("Priorizar la variable de entorno sobre el archivo persistido", t => {
  const options = fixture(t);
  saveProvider("windows", options.configFile);
  options.env.OLLAMA_URL = "http://127.0.0.1:29999/";
  assert.deepEqual(resolveProvider(options), {provider:"custom",baseUrl:"http://127.0.0.1:29999",source:"environment"});
});
test("No cambiar el archivo si el proveedor no es válido", t => {
  const options = fixture(t);
  saveProvider("windows", options.configFile);
  assert.throws(() => saveProvider("incorrecto", options.configFile), /Proveedor inválido/);
  assert.equal(resolveProvider(options).provider, "windows");
});
test("No ocultar configuración corrupta con un fallback", t => {
  const options = fixture(t);
  fs.writeFileSync(options.configFile, "{");
  assert.throws(() => resolveProvider(options), /Configuración local/);
  fs.writeFileSync(options.configFile, '{"version":2}');
  assert.throws(() => resolveProvider(options), /Versión/);
});
test("Rechazar credenciales, parámetros, rutas y protocolos no HTTP", () => {
  for (const url of ["ftp://host", "http://user:pass@host", "http://host/api", "http://host/?x=1", "http://host/#x", "no-url"]) {
    assert.throws(() => validateUrl(url), /OLLAMA_URL/);
  }
});
test("Cliente HTTP real utiliza el origen configurado y ejecuta HEAD y POST", async t => {
  const calls = [];
  const server = http.createServer((req,res) => {
    calls.push(req.method + " " + req.url);
    if (req.method === "HEAD") { res.end(); return; }
    req.resume();
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({model:"qwen2.5-coder:7b",response:"4",done:true,done_reason:"stop"}));
  });
  await new Promise((resolve,reject) => {server.once("error",reject); server.listen(0,"127.0.0.1",resolve);});
  t.after(() => {server.closeAllConnections();server.close();});
  const prior = process.env.OLLAMA_URL;
  process.env.OLLAMA_URL = "http://127.0.0.1:" + server.address().port;
  try {
    assert.equal((await createOllamaClient().askLLM("2+2")).response, "4");
    assert.deepEqual(calls, ["HEAD /", "POST /api/generate"]);
  } finally {
    if (prior === undefined) delete process.env.OLLAMA_URL;
    else process.env.OLLAMA_URL = prior;
  }
});
function result(response="4", load=2000000) {
  return {model:"qwen2.5-coder:7b",response,done:true,done_reason:"stop",load_duration:load,eval_count:2};
}
test("Benchmark compara dos consultas secuenciales con métricas reales recibidas", async () => {
  const calls = [];
  let time = 0;
  const out = await benchmark({askLLM:async (...args) => {calls.push(args);time += 100;return result("4",calls.length === 1 ? 1000000000 : 1000000);}}, {now:()=>time});
  assert.equal(out.passed,true);
  assert.deepEqual(calls[0],calls[1]);
  assert.deepEqual(out.rows.map(r=>r.cargaMs),[1000,1]);
  assert.deepEqual(out.rows.map(r=>r.clienteMs),[100,100]);
});
test("Benchmark termina al fallar la primera respuesta", async () => {
  let calls=0;
  const out=await benchmark({askLLM:async()=>{calls++;return result("5");}});
  assert.equal(out.passed,false);
  assert.equal(calls,1);
});
test("Benchmark no repite una inferencia incierta", async () => {
  let calls=0;
  await assert.rejects(benchmark({askLLM:async()=>{calls++;throw new Error("timeout");}}), /timeout/);
  assert.equal(calls,1);
});
test("Actualizador admite infraestructura versionada sin permitir datos ni credenciales", () => {
  for (const name of ["infrastructure/compose.yaml","infrastructure/docker/runner/Dockerfile","infrastructure/scripts/start.ps1"]) assert.equal(allowed(name),true,name);
  for (const name of ["infrastructure/.env","infrastructure/data/db.json","infrastructure/scripts/secret.json",".ollama.local.json","workspace/data.js"]) assert.equal(allowed(name),false,name);
});

test("Persistir perfil nativo estándar sin cambiar el modelo ni el proveedor Docker", t => {
  const options=fixture(t);
  saveProvider("native",options.configFile);
  assert.deepEqual(resolveProvider(options),{provider:"native",baseUrl:"http://127.0.0.1:11434",source:"local"});
  options.env.OLLAMA_URL="http://127.0.0.1:20006";
  assert.equal(resolveProvider(options).source,"environment");
});
