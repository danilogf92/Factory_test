# Lección 10 — API REST y trabajos asíncronos (0.3.0)

## Objetivo y baseline

La versión 0.2.1 quedó validada por el usuario en Windows: 73 pruebas Node, sonda Compose con Node 22.23.3, seis controles de sandbox y limpieza REMOVED (3787 ms en total); factorial pasó de 2/6 a 6/6 en dos candidatos. Ahora se incorpora una interfaz HTTP sin cambiar el motor, el adaptador Ollama ni Docker Runner.

Express 5.3.0 se instala en el subpaquete src/api, con package-lock.json, porque el actualizador previo no permitía un archivo lock en la raíz. Esto mantiene npm y la regresión base independientes del arranque HTTP. No se distribuye node_modules ni se descarga una dependencia automáticamente durante el update. La instalación de Express es un paso explícito y reproducible con npm ci.

## Arquitectura

```mermaid
flowchart LR
  U["PowerShell / futuro React"] --> A["Express app.js"]
  A --> M["Middleware local y JSON"]
  M --> R["Router"]
  R --> C["Controller"]
  C --> S["Task Service y cola FIFO"]
  S --> H["Harness existente"]
  H --> O["Ollama Windows"]
  H --> D["Docker Runner"]
  R --> I["Salud / catálogo Ollama"]
```

| Archivo | Responsabilidad |
|---|---|
| src/api/server.js | Arranque HTTP separado en 127.0.0.1:21000 |
| src/api/app.js | Crea Express, instala middleware y rutas |
| src/api/routes/index.js | Asocia método y URL con controlador |
| src/api/controllers/task-controller.js | Traduce petición en operaciones de servicio y respuesta |
| src/api/services/task-service.js | Validación, ID, cola, máquina de estados, resultado |
| src/api/services/ollama-service.js | Sonda y catálogo del proveedor configurado |
| src/api/middleware/local-only.js | Restringe Host/Origin y exige JSON en POST |
| src/api/middleware/errors.js | Respuestas JSON de error sin stack ni datos crudos |
| src/api/package.json, package-lock.json | Dependencias fijadas e instalación reproducible |
| src/api/http.check.cjs | Gate HTTP real, separado de las pruebas base |
| tests/task-service.test.js | Pruebas de estados, validación, cola y proveedor |
| src/examples/api-demo.js | Cliente HTTP de creación, ejecución y polling |

## ¿Por qué devolver HTTP 202?

La inferencia local puede tardar más que una petición HTTP breve. La API registra el trabajo, responde con ID y el cliente consulta su progreso. El motor trabaja en segundo plano, no bloquea el controlador esperando la respuesta de IA.

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as API
  participant Q as Cola
  participant H as Harness
  C->>A: POST /api/tasks
  A-->>C: 201 PENDING + ID
  C->>A: POST /api/tasks/:id/execute
  A->>Q: Encolar ID
  A-->>C: 202 QUEUED
  Q->>H: Ejecutar tarea
  C->>A: GET /api/tasks/:id
  A-->>C: RUNNING
  H-->>Q: Resultado verificado
  C->>A: GET /api/tasks/:id
  A-->>C: PASSED / FAILED / STALLED / BLOCKED
```

Solo una tarea activa (FIFO); no se hacen varias inferencias simultáneas desde esta instancia. Si el motor devuelve BLOCKED o lanza una excepción, se pausa la cola. Las tareas ya en espera no se ejecutan hasta reanudar explícitamente. No se repite una tarea terminal ni se hace fallback automático a otro proveedor. No está implementado un mecanismo de cancelación ni de recuperación tras caída del proceso.

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> QUEUED: POST execute
  QUEUED --> RUNNING: Worker disponible
  RUNNING --> PASSED
  RUNNING --> FAILED
  RUNNING --> STALLED
  RUNNING --> BLOCKED
  BLOCKED --> [*]
```

## Contrato REST

| Método | Ruta | Resultado |
|---|---|---|
| GET | /api/health | 200 READY o 503 DEGRADED según sonda HTTP Ollama; no prueba la carga del modelo |
| GET | /api/models | 200 inventario name/size o 503 |
| GET | /api/tasks | 200 tareas y estado de cola |
| POST | /api/tasks | 201 tarea PENDING y Location |
| GET | /api/tasks/:id | 200 estado y resultado o 404 |
| POST | /api/tasks/:id/execute | 202 QUEUED y Location, o 409 si ya enviada |
| POST | /api/queue/resume | 202 reanuda las tareas en espera, o 409 si no está pausada |

Estado de trabajo: id, input, status, createdAt, startedAt, finishedAt, result. Capacidad: 100 registros por proceso, límite de solicitud JSON 16 KiB, prompt hasta 4000 caracteres, respuesta esperada hasta 256 caracteres. El UUID lo asigna el servidor y se conserva en el resultado del motor. 400 = entrada inválida, 403 = acceso externo, 404 = no encontrado, 409 = estado incompatible, 413 = cuerpo excesivo, 415 = formato no admitido, 429 = capacidad alcanzada.

Dos tipos permitidos:
- Text: { "type":"text", "prompt":"¿Cuánto es 2+2?", "expected":"4", "model":"qwen2.5-coder:7b" }. Opcional fallbackModel diferente. Usa máximo tres intentos, conservando el motor anterior. Escoger modelos descargados localmente, no modelos cloud.
- Factorial: { "type":"factorial" }. El servicio selecciona la receta fija CODE-001 de pruebas confiables; no admite filename, verificationFile, comandos ni maxAttempts del usuario.

### Límites deliberados

Esta API educativa no tiene autenticación, persistencia, Redis, cancelación, SSE ni WebSockets. Solo escucha en loopback y restringe Host/Origin; no se debe publicar en LAN, Internet ni atravesar proxies remotos. No constituye una frontera de seguridad ante otros procesos locales. No activar CORS en esta etapa. La futura aplicación React utilizará un proxy local o una política explícita de origen. El estado de tareas se pierde al reiniciar el proceso; los candidatos físicos en workspace permanecen. Evitar ejecutar simultáneamente los demos CLI de inferencia y la API, ya que la cola no coordina procesos distintos. No cerrar conscientemente la API mientras haya una ejecución activa. Si se pierde una solicitud POST, consultar el ID antes de reenviar; no hay idempotencia para creación de tareas nuevas. El cliente deja de consultar tras 10 minutos, sin cancelar el trabajo del servidor.

## Laboratorio 1 — Instalar y levantar la API

Desde la raíz, después de actualizar el RAR:

```powershell
npm run api:install
node --test
npm run test:api
npm run api:start
```

Se espera 82 pruebas base y 7 pruebas HTTP, total 89. El actualizador ejecuta las 82 pruebas base sin depender de Express. El gate HTTP requiere ejecutar api:install; no se omite silenciosamente. La instalación de dependencias npm necesita acceso al registro o caché disponible; si falla, no continuar a la siguiente versión. Ollama debe mantenerse abierto para la inferencia. El runner usa los mismos contenedores temporales. API nativa, sin puertos Docker adicionales. Puede escoger otro puerto local mediante HARNESS_PORT en ambas terminales si 21000 está ocupado.

## Laboratorio 2 — Consultar desde PowerShell

En otra terminal:

```powershell
$api = "http://127.0.0.1:21000/api"
Invoke-RestMethod "$api/health"
Invoke-RestMethod "$api/models" | Select-Object -ExpandProperty models
```

Si el health devuelve 503, revisar Ollama y la configuración con npm run ollama:config -- show. No aumentar timeouts automáticamente.

## Laboratorio 3 — Crear y ejecutar con REST

```powershell
$body = @{
  type = "text"
  prompt = "Cuanto es 2 + 2? Responde solo con el numero."
  expected = "4"
  model = "qwen2.5-coder:7b"
} | ConvertTo-Json

$task = Invoke-RestMethod "$api/tasks" -Method Post -ContentType "application/json" -Body $body
$task
Invoke-RestMethod "$api/tasks/$($task.id)/execute" -Method Post -ContentType "application/json" -Body "{}"
Invoke-RestMethod "$api/tasks/$($task.id)"
```

Consultar hasta que aparezca PASSED, FAILED, STALLED o BLOCKED. No repetir POST execute para consultar.

## Laboratorio 4 — Cliente automatizado y reparación

```powershell
npm run api:demo
npm run api:demo -- --factorial
Invoke-RestMethod "$api/tasks"
.\infrastructure\scripts\status.cmd
```

Se espera que el modelo responda correctamente y que la receta factorial supere las seis pruebas funcionales. El resultado depende del modelo real. Si un bloqueo deja cola pausada, determinar y resolver primero la causa, confirmar que la inferencia anterior ya no está activa y solo entonces:

```powershell
Invoke-RestMethod "$api/queue/resume" -Method Post -ContentType "application/json" -Body "{}"
```

No reejecuta automáticamente la tarea bloqueada. El estado se conserva en memoria hasta cerrar la API.

## Ejercicios de comprensión

1. ¿Qué responsabilidad tiene un controlador que no pertenece a un servicio?
2. ¿Por qué 202 no significa PASSED?
3. ¿Por qué una cola pausada no debe volver a invocar Ollama sin diagnóstico?
4. ¿Qué diferencia hay entre mantener candidatos en disco y persistir el estado de tareas?
5. ¿Por qué no se permite especificar el comando Docker desde la API?

## Evidencia de la entrega

82 pruebas base y 7 pruebas HTTP reales sobre Express 5.3.0 con Node.js 24.24.0 Linux; el caso extremo a extremo usa el harness real y un servidor HTTP Ollama simulado (no un modelo real). La instalación del RAR y la instalación npm a partir del lock se validan sobre una copia de 0.2.1. Docker Desktop, Ollama nativo y el arranque en el Windows del usuario deben validarse antes de continuar a 0.4.0.

Documentación técnica:
- https://expressjs.com/en/5x/api/express/
- https://expressjs.com/en/5x/guide/error-handling/
