const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createDockerRunner } = require("../src/runners/docker-runner");
const { resolveMounts, buildCreateArgs } = require("../src/sandbox/isolation-policy");
const { runTests } = require("../src/tools/run-tests");
const { repairCode } = require("../src/harness/code-repair");
const { factorialTask } = require("../src/tasks/code-tasks");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "learn-runner-"));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const workspace = path.join(root, "workspace");
  fs.mkdirSync(workspace);
  fs.mkdirSync(path.join(root, "verification"));
  const verificationFile = "factorial.check.cjs";
  fs.writeFileSync(path.join(root, "verification", verificationFile), "");
  return { root, workspace, verificationFile };
}
const output = (stdout = "") => ({stdout,stderr:""});
const exited = (ExitCode = 0, more = {}) =>
  output(JSON.stringify({Status:"exited",Running:false,OOMKilled:false,Error:"",ExitCode,...more}));
function fake(t, steps) {
  const opts = fixture(t), calls = [];
  const runner = createDockerRunner({root:opts.root,invoke:async (exe,args,options)=>{
    calls.push({exe,args,options});
    const step = steps[calls.length-1];
    if (step instanceof Error) throw step;
    if (!step) throw new Error("Llamada adicional inesperada");
    return step;
  }});
  return {runner,calls,opts};
}
const err = (code, extra={}) => Object.assign(new Error("Docker error"), {code,...extra});
const name = "harness-test-12345678-1234-1234-1234-123456789abc";
function tap(passed, failed, extra = "") {
  return `TAP version 13\n# tests ${passed+failed}\n# pass ${passed}\n# fail ${failed}\n# cancelled 0\n# skipped 0\n# todo 0\n${extra}`;
}
test("Política fija de aislamiento sin shell, red, privilegios ni descargas", t => {
  const opts = fixture(t);
  const args = buildCreateArgs(name, resolveMounts(opts.workspace, opts.verificationFile, opts.root));
  for (const [flag,value] of [
    ["--network","none"],["--cap-drop","ALL"],["--security-opt","no-new-privileges"],
    ["--memory","128m"],["--memory-swap","128m"],["--cpus","1"],["--pids-limit","64"],["--user","1000:1000"],
  ]) assert.equal(args[args.indexOf(flag)+1],value);
  assert.ok(args.includes("--read-only") && args.includes("--pull=never"));
  assert.ok(!args.includes("--privileged") && !args.includes("--publish"));
  assert.equal(args.filter(a=>a==="--mount").length,2);
  assert.ok(args.filter(a=>a.startsWith("type=bind")).every(a=>a.endsWith(",readonly")));
  assert.ok(args.some(a=>a.includes("target=/verification/factorial.check.cjs,readonly")));
  assert.deepEqual(args.slice(-4),["node:22-alpine","node","--test","/verification/factorial.check.cjs"]);
});
test("Rechazar montaje fuera del workspace y nombre de verificación inseguro", t => {
  const opts=fixture(t);
  assert.throws(()=>resolveMounts(opts.root,opts.verificationFile,opts.root),/dentro de workspace/);
  assert.throws(()=>resolveMounts(opts.workspace,"../secret",opts.root),/inválido/);
  assert.throws(()=>resolveMounts(opts.workspace,"absent.check.cjs",opts.root),/ENOENT/);
});
test("Rechazar camino con separador CSV de Docker", t => {
  const opts=fixture(t), candidate=path.join(opts.workspace,"a,b");
  fs.mkdirSync(candidate);
  assert.throws(()=>resolveMounts(candidate,opts.verificationFile,opts.root),/montaje no admitida/);
});
test("Ciclo create, start, inspect, rm con nombre propio y límites", async t => {
  const {runner,calls,opts}=fake(t,[output(),output(tap(6,0)),exited(),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.passed,true);
  assert.equal(result.cleanup,"REMOVED");
  assert.deepEqual(calls.map(c=>c.args[0]),["create","start","inspect","rm"]);
  assert.ok(calls.every(c=>c.exe==="docker" && c.options.maxBuffer===1048576 && c.options.killSignal==="SIGKILL"));
  assert.equal(calls[1].options.timeout,30000);
  assert.equal(calls[3].options.timeout,10000);
  assert.equal(calls[3].args[2],result.containerName);
  assert.equal(calls[0].args[calls[0].args.indexOf("--name")+1],result.containerName);
});
test("Código 1 confirmado con TAP válido es fallo funcional reparable",async t=>{
  const {runner,opts}=fake(t,[output(),err(1,{stdout:tap(2,4)}),exited(1),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.status,"FAILED");
  assert.equal(result.report.failedTests,4);
  assert.equal(result.exitCode,1);
});
test("Timeout fuerza limpieza y nunca reintenta ejecución",async t=>{
  const {runner,calls,opts}=fake(t,[output(),err(null,{killed:true,signal:"SIGKILL"}),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.failure.code,"EXECUTION_TIMEOUT");
  assert.equal(result.cleanup,"REMOVED");
  assert.deepEqual(calls.map(c=>c.args[0]),["create","start","rm"]);
});
test("Salida excesiva bloquea y limpia",async t=>{
  const {runner,opts}=fake(t,[output(),err("ERR_CHILD_PROCESS_STDIO_MAXBUFFER"),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.failure.code,"OUTPUT_LIMIT");
  assert.equal(result.cleanup,"REMOVED");
});
test("Docker ausente bloquea sin ejecutar ni intentar eliminar",async t=>{
  const {runner,calls,opts}=fake(t,[err("ENOENT")]);
  const result=await runTests(opts,{runner});
  assert.equal(result.failure.code,"DOCKER_NOT_FOUND");
  assert.equal(result.cleanup,"NOT_CREATED");
  assert.equal(calls.length,1);
});
test("Creación fallida limpia solo el nombre generado; ausencia explícita es válida",async t=>{
  const {runner,calls,opts}=fake(t,[err(1),err(1,{stderr:"Error: No such container: harness-test-x"})]);
  const result=await runTests(opts,{runner});
  assert.equal(result.failure.code,"DOCKER_CREATE_ERROR");
  assert.equal(result.cleanup,"ABSENT");
  assert.deepEqual(calls.map(c=>c.args[0]),["create","rm"]);
});
test("OOM confirmado no se confunde con pruebas fallidas",async t=>{
  const {runner,opts}=fake(t,[output(),err(137),exited(137,{OOMKilled:true}),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.failure.code,"MEMORY_LIMIT");
  assert.equal(result.status,"BLOCKED");
});
test("Salida de CLI incongruente con estado del contenedor bloquea",async t=>{
  const {runner,opts}=fake(t,[output(),output(tap(6,0)),exited(1),output()]);
  assert.equal((await runTests(opts,{runner})).failure.code,"UNCONFIRMED_EXIT");
});
test("TAP incompleto con exit 0 no es éxito",async t=>{
  const {runner,opts}=fake(t,[output(),output("# pass 6"),exited(),output()]);
  assert.equal((await runTests(opts,{runner})).failure.code,"INVALID_TEST_EVIDENCE");
});
test("Fallo funcional sin resumen completo no solicita corrección",async t=>{
  const {runner,opts}=fake(t,[output(),err(1,{stdout:tap(0,6).replace("# pass 0\n","")}),exited(1),output()]);
  assert.equal((await runTests(opts,{runner})).failure.code,"INVALID_TEST_EVIDENCE");
});
test("Confirmar limpieza antes de aceptar un candidato correcto",async t=>{
  const {runner,opts}=fake(t,[output(),output(tap(6,0)),exited(),err(1)]);
  const result=await runTests(opts,{runner});
  assert.equal(result.passed,false);
  assert.equal(result.failure.code,"CLEANUP_UNCONFIRMED");
  assert.equal(result.cleanup,"UNCONFIRMED");
});
test("Reparación preserva candidato y bloquea sin llamar al modelo por fallo de runner",async t=>{
  const opts=fixture(t);
  let generations=0;
  const result=await repairCode(factorialTask,{
    root:opts.workspace,
    verify:async()=>({status:"BLOCKED",passed:false,exitCode:null,report:{passedTests:null,failedTests:null},
      failure:{code:"DOCKER_NOT_FOUND",phase:"CREATE",message:"Docker ausente"},cleanup:"NOT_CREATED"}),
    generate:async()=>{generations++;throw Error("No debe ejecutarse");},
  });
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.pendingCorrection,false);
  assert.equal(generations,0);
  assert.equal(fs.readFileSync(result.candidate,"utf8"),factorialTask.initialCode);
  assert.equal(JSON.parse(fs.readFileSync(result.incidentPath,"utf8")).failure.code,"DOCKER_NOT_FOUND");
});

test("Recuperación manual verifica etiqueta y elimina solo por ID confirmado",async()=>{
  const {removeOwnedRunner}=require("../src/runners/docker-runner");
  const id="a".repeat(64), calls=[];
  const result=await removeOwnedRunner(name,async(exe,args)=>{
    calls.push(args);
    return output(args[0]==="inspect" ? id+" /"+name+" true\n" : id);
  });
  assert.equal(result.cleanup,"REMOVED");
  assert.deepEqual(calls[1],["rm","-f",id]);
});
test("Recuperación manual rechaza contenedor ajeno o sin etiqueta",async()=>{
  const {removeOwnedRunner}=require("../src/runners/docker-runner");
  let calls=0;
  const invoke=async()=>{calls++;return output("a".repeat(64)+" /"+name+" false\n");};
  await assert.rejects(removeOwnedRunner("ai-factory-ollama-1",invoke),/nombre exacto/);
  assert.equal(calls,0);
  await assert.rejects(removeOwnedRunner(name,invoke),/identidad/);
  assert.equal(calls,1);
});

test("Driver local conserva un solo archivo sin compresión en CLI y Compose", t => {
  const opts = fixture(t);
  const args = buildCreateArgs(name, resolveMounts(opts.workspace, opts.verificationFile, opts.root));
  assert.equal(args[args.indexOf("--log-driver")+1],"local");
  assert.deepEqual(args.flatMap((arg,index)=>arg==="--log-opt"?[args[index+1]]:[]),["max-size=1m","max-file=1","compress=false"]);
  const compose = fs.readFileSync(path.join(__dirname,"../infrastructure/compose.yaml"),"utf8");
  assert.match(compose,/max-size: "1m"/);
  assert.match(compose,/max-file: "1"/);
  assert.match(compose,/compress: "false"/);
});

test("Reproducir el rechazo del driver local y clasificarlo antes de aceptar TAP", async t => {
  const message = "failed to initialize logging driver: compression cannot be enabled when max file count is 1";
  const {runner,calls,opts} = fake(t,[output(),err(1,{stderr:"Error response from daemon: "+message}),exited(1,{Status:"created",Error:message}),output()]);
  const result = await runTests(opts,{runner});
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.failure.code,"DOCKER_LOGGING_CONFIG");
  assert.equal(result.cleanup,"REMOVED");
  assert.deepEqual(calls.map(c=>c.args[0]),["create","start","inspect","rm"]);
});

test("Un error de arranque Docker diferente conserva clasificación y limpieza",async t=>{
  const {runner,opts}=fake(t,[output(),err(1),exited(1,{Status:"created",Error:"failed to create task"}),output()]);
  const result=await runTests(opts,{runner});
  assert.equal(result.failure.code,"DOCKER_START_ERROR");
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.cleanup,"REMOVED");
});
