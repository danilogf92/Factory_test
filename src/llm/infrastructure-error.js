// Un error tipado transmite evidencia sin exponer prompts ni respuestas del modelo.
class InfrastructureError extends Error {
  constructor(code, phase, message, details = {}) {
    super(message, details.cause ? { cause: details.cause } : undefined);
    this.name = "InfrastructureError";
    this.code = code;
    this.phase = phase;
    this.httpStatus = details.httpStatus ?? null;
    this.transportCode = details.transportCode ?? null;
    this.retryable = details.retryable === true;
    // Si se inició un POST y no se conoce su resultado, podría continuar en Ollama.
    this.inferenceUncertain = details.inferenceUncertain === true;
    this.healthAttempts = details.healthAttempts ?? null;
  }

  toJSON() {
    return {
      code: this.code,
      phase: this.phase,
      message: this.message,
      httpStatus: this.httpStatus,
      transportCode: this.transportCode,
      retryable: this.retryable,
      inferenceUncertain: this.inferenceUncertain,
      healthAttempts: this.healthAttempts,
    };
  }
}

function classifyTransport(error, phase, signal) {
  const isTimeout = signal.aborted || error.name === "TimeoutError" ||
    error.name === "AbortError" || ["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT"].includes(error.cause?.code || error.code);
  const knownCode = error.cause?.code || error.code;
  const transportCode = typeof knownCode === "string" && /^[A-Z0-9_]+$/.test(knownCode) ? knownCode : null;
  return new InfrastructureError(
    isTimeout ? "TIMEOUT" : "CONNECTION_ERROR",
    phase,
    isTimeout ? "Se agotó el plazo de la solicitud a Ollama." : "No se pudo completar la conexión con Ollama.",
    { cause: error, transportCode, retryable: phase === "HEALTH", inferenceUncertain: phase === "INFERENCE" },
  );
}

module.exports = { InfrastructureError, classifyTransport };
