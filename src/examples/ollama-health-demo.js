const { resolveProvider } = require("../config/ollama-provider");
const { getInferenceMetrics } = require("../metrics/inference");
const { checkOllama, askLLM } = require("../llm/ollama");
const { InfrastructureError } = require("../llm/infrastructure-error");

async function main() {
  console.table(resolveProvider());
  console.log("Comprobando disponibilidad de Ollama...");
  console.table(await checkOllama());
  if (process.argv.includes("--inferir")) {
    console.log("Ejecutando una inferencia mínima...");
    const data = await askLLM("¿Cuánto es 2 + 2? Responde solo con el número.", "qwen2.5-coder:7b", { maxTokens: 16 });
    console.table({ respuesta: data.response, modelo: data.model, finalizacion: data.done_reason });
    console.table(getInferenceMetrics(data));
    if (!data.done || data.done_reason !== "stop" || data.response.trim() !== "4") {
      console.error("La inferencia no cumplió el criterio de aceptación.");
      process.exitCode = 1;
    }
  }
}
main().catch(error => {
  if (error instanceof InfrastructureError) console.table(error.toJSON());
  else console.error(error.message);
  process.exitCode = 1;
});
