const { InfrastructureError, classifyTransport } = require("./infrastructure-error");

const DEFAULT_URL = "http://127.0.0.1:20006";
const dormir = ms => new Promise(resolve => setTimeout(resolve, ms));

// Inyección de dependencias: podemos sustituir fetch y la espera en las pruebas.
function createOllamaClient({
  baseUrl = process.env.OLLAMA_URL || DEFAULT_URL,
  request = globalThis.fetch,
  wait = dormir,
  healthTimeoutMs = 3000,
  generationTimeoutMs = 180000,
  healthAttempts = 3,
  backoffMs = 250,
} = {}) {
  const url = new URL(baseUrl);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) {
    throw new TypeError("OLLAMA_URL debe ser una URL HTTP(S) sin credenciales, ruta ni parámetros.");
  }
  if (![healthTimeoutMs, generationTimeoutMs].every(n => Number.isInteger(n) && n > 0 && n <= 600000) ||
      !Number.isInteger(healthAttempts) || healthAttempts < 1 || healthAttempts > 3 ||
      !Number.isInteger(backoffMs) || backoffMs < 0 || backoffMs > 5000) {
    throw new TypeError("Presupuesto de conexión inválido.");
  }

  async function send(endpoint, phase, options, timeoutMs) {
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      const response = await request(new URL(endpoint, url).href, {
        ...options, signal, redirect: "error",
      });
      if (!response.ok) {
        // Rechazo HTTP explícito; no repetimos solicitudes de generación.
        const transient = response.status === 429 || response.status >= 500;
        if (response.body) {
          // No leemos ni registramos cuerpos de error que puedan incluir datos sensibles.
          try { await response.body.cancel(); } catch { /* conexión cerrada */ }
        }
        throw new InfrastructureError(
          transient ? "HTTP_UNAVAILABLE" : "HTTP_ERROR",
          phase,
          `Ollama respondió HTTP ${response.status}.`,
          { httpStatus: response.status, retryable: phase === "HEALTH" && transient, inferenceUncertain: phase === "INFERENCE" && transient },
        );
      }
      if (phase === "HEALTH") return;
      // El mismo AbortSignal protege tanto la recepción de cabeceras como la lectura del JSON.
      let data;
      try { data = await response.json(); }
      catch (error) {
        if (signal.aborted || error.name !== "SyntaxError") throw error;
        throw new InfrastructureError("INVALID_RESPONSE", phase, "Ollama devolvió JSON inválido.", { cause: error, inferenceUncertain: true });
      }
      if (!data || typeof data.response !== "string" || typeof data.model !== "string" || typeof data.done !== "boolean") {
        throw new InfrastructureError("INVALID_RESPONSE", phase, "La respuesta de Ollama no cumple el contrato mínimo.", { inferenceUncertain: true });
      }
      return data;
    } catch (error) {
      if (error instanceof InfrastructureError) throw error;
      throw classifyTransport(error, phase, signal);
    }
  }

  async function checkHealth() {
    const start = Date.now();
    for (let attempt = 1; attempt <= healthAttempts; attempt++) {
      try {
        // HEAD / es una sonda ligera; evita listar todos los modelos.
        await send("/", "HEALTH", { method: "HEAD" }, healthTimeoutMs);
        return { ready: true, attempts: attempt, durationMs: Date.now() - start };
      } catch (error) {
        error.healthAttempts = attempt;
        if (!error.retryable || attempt === healthAttempts) throw error;
        // Solo se reintenta una consulta sin efectos de creación de trabajos.
        await wait(backoffMs * 2 ** (attempt - 1));
      }
    }
  }

  async function ask(prompt, model = "qwen3:4b", { maxTokens = 64 } = {}) {
    if (typeof prompt !== "string" || !prompt.trim() || typeof model !== "string" || !model.trim() ||
        !Number.isInteger(maxTokens) || maxTokens < 1) throw new TypeError("Solicitud de inferencia inválida.");
    await checkHealth();
    // Un POST ambiguo no se reenvía: podría crear otra inferencia mientras la primera continúa.
    return send("/api/generate", "INFERENCE", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model, prompt, stream: false, think: false,
        options: { num_predict: maxTokens, temperature: 0.1 },
      }),
    }, generationTimeoutMs);
  }
  return { askLLM: ask, checkHealth };
}

// Se mantiene la interfaz usada por el ejecutor y el generador de v0.1.0.
async function askLLM(prompt, model, options) {
  return createOllamaClient().askLLM(prompt, model, options);
}
async function checkOllama() {
  return createOllamaClient().checkHealth();
}
module.exports = { askLLM, checkOllama, createOllamaClient };
