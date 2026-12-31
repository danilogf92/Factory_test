const { randomUUID } = require("node:crypto");
const { executeWithRetry } = require("../../harness/loop");
const { repairCode } = require("../../harness/code-repair");
const { factorialTask } = require("../../tasks/code-tasks");

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
function invalid(message) { throw new ApiError(400, "INVALID_TASK", message); }
function validateTask(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) invalid("Se requiere un objeto JSON.");
  const keys = Object.keys(body);
  if (body.type === "factorial") {
    if (keys.some(k => k !== "type")) invalid("La tarea factorial utiliza una receta fija.");
    return {type:"factorial"};
  }
  if (body.type !== "text") invalid("Tipo de tarea permitido: text o factorial.");
  if (keys.some(k => !["type","prompt","expected","model","fallbackModel"].includes(k))) invalid("Campo no permitido.");
  function field(key,min,max) {
    const value=body[key];
    if (typeof value !== "string" || value.trim().length < min || value.length > max) invalid("Campo inválido: "+key);
    return value.trim();
  }
  function model(key) {
    const value = field(key,1,128);
    if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(value)) invalid("Nombre de modelo inválido.");
    return value;
  }
  const result={type:"text",prompt:field("prompt",1,4000),expected:field("expected",1,256),model:model("model")};
  if (body.fallbackModel !== undefined) {
    result.fallbackModel=model("fallbackModel");
    if (result.fallbackModel === result.model) invalid("El modelo alternativo debe ser diferente.");
  }
  return result;
}
async function executeJob(job) {
  if (job.input.type === "factorial") return repairCode({...factorialTask,id:job.id});
  const { type, ...task } = job.input;
  return executeWithRetry({...task,id:job.id},3);
}

const TERMINAL = new Set(["PASSED","FAILED","STALLED","BLOCKED"]);
function createTaskService({ execute = executeJob, capacity = 100 } = {}) {
  const jobs = new Map();
  const queue = [];
  let active = null, paused = false, scheduled = false;
  const stamp = () => new Date().toISOString();
  const copy = x => structuredClone(x);
  function lookup(id) {
    const job=jobs.get(id);
    if (!job) throw new ApiError(404,"TASK_NOT_FOUND","Tarea no encontrada.");
    return job;
  }
  function create(body) {
    const input=validateTask(body);
    if (jobs.size >= capacity) throw new ApiError(429,"CAPACITY_REACHED","Capacidad de tareas alcanzada. No se eliminaron registros.");
    const job={id:randomUUID(),input,status:"PENDING",createdAt:stamp(),startedAt:null,finishedAt:null,result:null};
    jobs.set(job.id,job);
    return copy(job);
  }
  function schedule() {
    if (scheduled || active || paused || queue.length===0) return;
    scheduled=true;
    setImmediate(() => { scheduled=false; void drain(); });
  }
  async function drain() {
    if (active || paused || queue.length===0) return;
    const job=lookup(queue.shift());
    active=job.id;
    job.status="RUNNING";job.startedAt=stamp();
    try {
      const result=await execute(copy(job));
      if (!result || !TERMINAL.has(result.status)) throw new Error("Resultado no reconocido");
      job.result=copy(result);
      job.status=result.status;
    } catch {
      job.status="BLOCKED";
      job.result={status:"BLOCKED",failure:{code:"INTERNAL_ERROR",message:"Error interno de ejecución; requiere revisión."}};
    } finally {
      job.finishedAt=stamp();
      if (job.status==="BLOCKED") paused=true;
      active=null;
      schedule();
    }
  }
  function enqueue(id) {
    const job=lookup(id);
    if (job.status!=="PENDING") throw new ApiError(409,"TASK_ALREADY_SUBMITTED","La tarea no puede ejecutarse nuevamente.");
    job.status="QUEUED";
    queue.push(id);
    schedule();
    return copy(job);
  }
  function state() { return {active,paused,queued:queue.length,total:jobs.size,capacity}; }
  function resume() {
    if (!paused) throw new ApiError(409,"QUEUE_NOT_PAUSED","La cola no está pausada.");
    paused=false;
    schedule();
    return state();
  }
  return {create,enqueue,get:id=>copy(lookup(id)),list:()=>Array.from(jobs.values(),copy),state,resume};
}
module.exports={ApiError,validateTask,createTaskService,executeJob};
