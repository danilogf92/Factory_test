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


## Frontend 0.4.0

El frontend 0.4.0 usa los contratos HTTP existentes: 201 PENDING, 202 QUEUED, estados por GET, 409 duplicado. No reintenta automáticamente POST ni envía comandos o rutas de sandbox. Ver [lección 11](lecciones/11-frontend-react.md).


## Template Engineering 0.5.0

Endpoints GET /api/templates, GET /api/projects, POST /api/projects con name/template/version. 201 SCAFFOLDED, 400 INVALID_PROJECT, 409 PROJECT_EXISTS, 500 TEMPLATE_INVALID o COPY_INCOMPLETE. SCAFFOLDED es evidencia de copia, no de pruebas. Ver [contrato](lecciones/12-template-engineering.md).

## Template Engineering y AUTH 0.6.0

El mismo POST /api/projects admite template=base o auth con version=1.0.0. La copia mantiene la identidad elegida en factory-project.json. Los endpoints AUTH pertenecen al proyecto generado, no a la API del harness. Consulte la lección 13.

## Hotfix 0.6.1

El catálogo publica AUTH 1.0.1 y BASE 1.0.0; reconoce copias AUTH 1.0.0 pero no permite copiarlas de nuevo.

## RBAC 0.7.0

El catálogo agrega template=rbac, version=1.0.0. Las rutas administrativas pertenecen al proyecto generado /api/admin, no al harness. Consulte la lección 14.

## Recipe Engineering 0.8.0

- GET /api/recipes: catálogo versionado y compatibilidad, sin modificar proyectos.
- POST /api/recipes/plan: `{project,recipe,version}`. Respuesta con status READY, CONFLICT, APPLIED_PENDING_VERIFICATION o APPLIED_MODIFIED; planId SHA-256, files (CREATE/REPLACE/CONFLICT/APPLIED/MODIFIED) y checks de dependencias.
- POST /api/recipes/apply: mismo cuerpo más planId de la vista previa. 201 únicamente cuando los archivos se publicaron y sus hashes coinciden; APPLIED_PENDING_VERIFICATION no equivale a PASSED. 409 si plan obsoleto, incompatible, repetido o bloqueado. 500 si integridad inválida, rollback o recuperación incompleta.
- El cliente nunca suministra código, archivos, comandos ni rutas. Los archivos y precondiciones vienen del catálogo local. No se invoca ningún LLM.
