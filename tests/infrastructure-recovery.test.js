const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const {repairCode}=require("../src/harness/code-repair");
const {executeWithRetry}=require("../src/harness/loop");
const {InfrastructureError}=require("../src/llm/infrastructure-error");
const {factorialTask}=require("../src/tasks/code-tasks");

test("La ejecución textual se bloquea sin utilizar el modelo alternativo",async()=>{
  let calls=0;
  const result=await executeWithRetry({id:"TEST-INFRA",model:"A",fallbackModel:"B"},3,async()=>{
    calls++;
    throw new InfrastructureError("CONNECTION_ERROR","INFERENCE","Sin conexión",{inferenceUncertain:true});
  });
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.failure.code,"CONNECTION_ERROR");
  assert.equal(result.failure.inferenceUncertain,true);
  assert.equal(result.history.length,0);
  assert.equal(calls,1);
});
test("La reparación bloqueada conserva candidato y evidencia sin repetir inferencia",async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"learn-repair-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  let verifications=0, generations=0;
  const result=await repairCode(factorialTask,{
    root,
    verify:async()=>{verifications++;return {passed:false,exitCode:1,stdout:"TAP: 4 fail",report:{passedTests:2,failedTests:4}};},
    generate:async()=>{generations++;throw new InfrastructureError("CONNECTION_ERROR","INFERENCE","Sin conexión",{inferenceUncertain:true});},
  });
  assert.equal(result.status,"BLOCKED");
  assert.equal(result.pendingCorrection,true);
  assert.equal(result.history.length,1);
  assert.equal(result.history[0].testsFailed,4);
  assert.equal(result.candidate,result.history[0].file);
  assert.equal(await fs.readFile(result.candidate,"utf8"),factorialTask.initialCode);
  const incident=JSON.parse(await fs.readFile(result.incidentPath,"utf8"));
  assert.equal(incident.status,"BLOCKED");
  assert.equal(incident.history[0].testsFailed,4);
  assert.equal(incident.pendingCorrection,true);
  assert.equal(verifications,1);
  assert.equal(generations,1);
});
test("La reparación mantiene el flujo normal con dependencias simuladas",async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"learn-repair-ok-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  let verifications=0;
  const result=await repairCode(factorialTask,{
    root,
    verify:async()=>++verifications===1?{passed:false,exitCode:1,stdout:"TAP: 4 fail",report:{passedTests:2,failedTests:4}}:{passed:true,exitCode:0,report:{passedTests:6,failedTests:0}},
    generate:async()=>({code:"function factorial(n) { return 1; } module.exports = { factorial };"}),
  });
  assert.equal(result.status,"PASSED");
  assert.equal(result.attempts,2);
  assert.equal(result.history.length,2);
});
test("Las excepciones de programación no se confunden con fallos de infraestructura",async()=>{
  await assert.rejects(executeWithRetry({id:"X",model:"A"},3,async()=>{throw new ReferenceError("bug");}),ReferenceError);
});
