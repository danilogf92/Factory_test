const { performance } = require("node:perf_hooks");
const { resolveProvider } = require("../config/ollama-provider");
const { createOllamaClient } = require("../llm/ollama");
const { InfrastructureError } = require("../llm/infrastructure-error");
const { getInferenceMetrics } = require("../metrics/inference");

async function benchmark(client, { now = () => performance.now() } = {}) {
  const rows = [];
  // Mismo trabajo dos veces, en serie; nunca forzamos descarga ni recarga.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const start = now();
    const data = await client.askLLM("¿Cuánto es 2 + 2? Responde solo con el número.", "qwen2.5-coder:7b", { maxTokens: 16 });
    const metrics = getInferenceMetrics(data);
    const row = {
      consulta: attempt, respuesta: data.response.trim(),
      clienteMs: Math.round(now() - start),
      cargaMs: Number.isFinite(data.load_duration) ? Math.round(metrics.loadSeconds * 1000) : null,
      tokens: data.eval_count ?? null,
      finalizacion: data.done_reason,
      correcta: data.done === true && data.done_reason === "stop" && data.response.trim() === "4",
    };
    rows.push(row);
    if (!row.correcta) break;
  }
  return { passed: rows.length === 2 && rows.every(row => row.correcta), rows };
}

async function main() {
  const config = resolveProvider();
  console.table(config);
  console.log("Ejecutando dos consultas secuenciales. La primera puede incluir carga del modelo.");
  const result = await benchmark(createOllamaClient({ baseUrl: config.baseUrl }));
  console.table(result.rows);
  console.log(result.passed ? "Comparación completada." : "La respuesta no cumplió los criterios.");
  if (!result.passed) process.exitCode = 1;
}
if (require.main === module) {
  main().catch(error => {
    if (error instanceof InfrastructureError) console.table(error.toJSON());
    else console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { benchmark };
