const { checkOllama, askLLM } = require("../llm/ollama");
const { InfrastructureError } = require("../llm/infrastructure-error");

async function main() {
  console.log("Comprobando disponibilidad de Ollama...");
  console.table(await checkOllama());
  if (process.argv.includes("--inferir")) {
    console.log("Ejecutando una inferencia mínima...");
    const data = await askLLM("¿Cuánto es 2 + 2? Responde solo con el número.", "qwen2.5-coder:7b", { maxTokens: 16 });
    console.table({ respuesta: data.response, modelo: data.model, finalizacion: data.done_reason });
  }
}
main().catch(error => {
  if (error instanceof InfrastructureError) console.table(error.toJSON());
  else console.error(error.message);
  process.exitCode = 1;
});
