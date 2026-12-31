# 06 — Contratos de datos

## Tarea textual

```javascript
{
    id: "TASK-001",
    model: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 2 + 2? Responde solo con el número.",
    expected: "4"
}
```

fallbackModel es opcional. El ejecutor retorna taskId, status, response, metrics, validation. El loop agrega attempts e history y puede devolver STALLED o FAILED. El historial registra intento, modelo, respuesta, tokens, doneReason, failure, status y action.

## Tarea de código

```javascript
{
    id: "CODE-001",
    filename: "factorial.js",
    instruction: "Implementar factorial y exportar CommonJS",
    verificationFile: "factorial.check.cjs",
    expectedTests: 6,
    maxAttempts: 3,
    initialCode: "..."
}
```

El contrato se declara en src/tasks/code-tasks.js. code-repair recibe el objeto, crea candidatos, prueba y retorna status, history y eventualmente file/attempts. No utilizar objetos arbitrarios proporcionados por el LLM como configuración de rutas: la implementación actual presupone contratos confiables.

## Reporte del runner

```javascript
{
    passed: true,
    exitCode: 0,
    durationMs: 1661,
    stdout: "...TAP...",
    stderr: "",
    report: {
        totalTests: 6,
        passedTests: 6,
        failedTests: 0,
        cancelledTests: 0,
        skippedTests: 0,
        todoTests: 0,
        passed: true,
        reason: "All acceptance criteria passed"
    }
}
```

Los valores vienen de la ejecución real, no de una predicción. Puede haber exitCode=0 y report.passed=false: es un fallo del quality gate.

## Estados y decisiones

| Estado/decisión | Sentido |
|---|---|
| PASSED / FINISH | Cumplió los criterios |
| FAILED / STOP | Fallo sin recuperación disponible o presupuesto agotado |
| STALLED | Patrón repetitivo según regla |
| RETRY | Reformular instrucciones |
| SWITCH_MODEL | Utilizar el fallback configurado |

Las excepciones fetch failed, errores de archivos o generación no se integran todavía en todos los estados del contrato; se documenta como trabajo pendiente.

## Contrato de bloqueo 0.1.1

BLOCKED incluye failure (code, phase, httpStatus, transportCode, retryable, inferenceUncertain, healthAttempts), reason, attempts e history. En reparación agrega candidate, pendingCorrection, session y ruta incidentPath si se guardó la evidencia. No equivale a FAILED funcional ni a PASSED.

## 0.2.0: contrato de runTests

Conserva passed, exitCode, durationMs, stdout, stderr y report. Añade status (PASSED/FAILED/BLOCKED), containerName, cleanup (REMOVED/ABSENT/NOT_CREATED/UNCONFIRMED), y failure (code, phase, message cuando hay bloqueo). La reparación no envía código al LLM ante BLOCKED.

## 0.3.0: ejecución REST

POST /api/tasks crea un UUID PENDING (201), POST /api/tasks/:id/execute encola (202), GET /api/tasks/:id consulta el estado. Estados terminales PASSED/FAILED/STALLED/BLOCKED. La cola pausa ante BLOCKED; resume no vuelve a ejecutar tareas terminales. Detalles en lección 10.
