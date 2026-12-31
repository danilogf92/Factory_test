export const STATUSES = {
  PENDING: {label:"Pendiente",tone:"neutral",symbol:"○"},
  QUEUED: {label:"En cola",tone:"neutral",symbol:"◷"},
  RUNNING: {label:"Ejecutando",tone:"running",symbol:"▶"},
  PASSED: {label:"Aprobada",tone:"success",symbol:"✓"},
  FAILED: {label:"Fallida",tone:"danger",symbol:"×"},
  STALLED: {label:"Sin progreso",tone:"warning",symbol:"!"},
  BLOCKED: {label:"Bloqueada",tone:"warning",symbol:"!"},
};
export function taskLabel(task) {
  return task.input?.type==="factorial" ? "Reparación factorial" : task.input?.prompt || "Consulta";
}
export function isTerminal(status) {
  return ["PASSED","FAILED","STALLED","BLOCKED"].includes(status);
}
export function buildTask({type,prompt,expected,model,fallbackModel}) {
  if(type==="factorial")return {type};
  if(type!=="text" || !prompt?.trim() || prompt.length>4000 ||
    !expected?.trim() || expected.length>256 || !model?.trim()) throw new Error("Completa el modelo, prompt y resultado esperado.");
  if(fallbackModel && fallbackModel===model)throw new Error("Selecciona un modelo alternativo distinto.");
  return {type,prompt:prompt.trim(),expected:expected.trim(),model, ...(fallbackModel?{fallbackModel}:{})};
}
export function summarize(tasks) {
  return {
    total:tasks.length,
    passed:tasks.filter(t=>t.status==="PASSED").length,
    active:tasks.filter(t=>t.status==="RUNNING"||t.status==="QUEUED").length,
    review:tasks.filter(t=>["FAILED","STALLED","BLOCKED"].includes(t.status)).length,
  };
}
export function seconds(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} s` : "—";
}
