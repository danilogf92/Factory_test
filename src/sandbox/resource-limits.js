// Presupuesto fijo de esta etapa: no se acepta configuración procedente del LLM.
const LIMITS = Object.freeze({
  memory: "128m",
  cpus: "1",
  pids: "64",
  executionMs: 30000,
  controlMs: 10000,
  outputBytes: 1024 * 1024,
});
module.exports = { LIMITS };
