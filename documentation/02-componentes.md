# 02 — Componentes y responsabilidades

## Estructura

```text
src/
  main.js
  examples/         # Demostraciones independientes
  generators/       # Generación de código
  harness/          # Ejecución, clasificación, recuperación
  llm/              # Cliente Ollama
  metrics/          # Métricas de inferencia
  parsers/          # Conversión de salida TAP
  tasks/            # Contratos
  tools/            # Acciones controladas
  validators/       # Evaluación
tests/              # Pruebas del harness
verification/       # Pruebas de artefactos generados
workspace/          # Ejemplos y candidatos
cmd/                # Actualizaciones
documentation/      # Manual técnico
```

## Catálogo de implementación

| Archivo | Responsabilidad y concepto |
|---|---|
| src/main.js | Ejecuta las tareas textuales secuencialmente y muestra historial. Punto de entrada; no genera un sistema completo. |
| src/llm/ollama.js | askLLM: POST /api/generate a 127.0.0.1:20006, modelo configurable, stream false, think false, temperature 0.1 y presupuesto 64 tokens por defecto. Devuelve JSON; desde 0.1.1 realiza sonda HEAD y propaga errores tipados. |
| src/metrics/inference.js | Convierte nanosegundos a segundos y calcula tokens/s a partir de eval_count / eval_duration. Distingue carga, prompt y generación. |
| src/validators/response.js | Valida done, done_reason=stop y coincidencia textual exacta de la respuesta esperada, después de trim. |
| src/tasks/definitions.js | 5 casos experimentales TASK-001 a TASK-005; TASK-004 espera 99 deliberadamente; TASK-005 tiene modelo alternativo. |
| src/harness/executor.js | Ejecuta una inferencia, construye métricas y validación, devuelve PASSED/FAILED. |
| src/harness/loop.js | Reintentos acotados, historial, inyección de ejecutor, retroalimentación y cambio de modelo si la política lo pide. |
| src/harness/progress-monitor.js | Detecta respuestas y razones iguales consecutivas; 2 por defecto. No detecta equivalencias semánticas ni ciclos alternantes. |
| src/harness/failure-classifier.js | SUCCESS, TOKEN_LIMIT, REPEATED_RESPONSE, INCOMPLETE_GENERATION, INVALID_RESPONSE. No clasifica fallos de red. |
| src/harness/recovery-policy.js | FINISH, STOP, RETRY o SWITCH_MODEL. Usa fallback explícito una vez y reserva el último intento si corresponde. |
| src/generators/code-generator.js | Construye prompt CommonJS, usa Qwen2.5-Coder por defecto con 256 tokens, exige done y stop, elimina un único bloque Markdown si está presente y valida sintaxis. |
| src/validators/code.js | Usa vm.Script para analizar JavaScript no vacío sin ejecutarlo. Validez de sintaxis no implica corrección ni seguridad. |
| src/tools/write-file.js | Crea archivo .js de nombre simple dentro de un workspace confiable. flag wx rechaza sobrescritura. El workspace alternativo lo aporta código confiable, no el LLM. |
| src/tools/run-tests.js | Ejecuta node --test en Docker vía execFile, captura stdout/stderr, interpreta exitCode y TAP. Permite workspace, archivo de prueba y conteo esperado configurables. |
| src/parsers/tap.js | Extrae tests, pass, fail, cancelled, skipped, todo. Exige un resumen completo y coincidencia exacta con la cantidad prevista. |
| src/tasks/code-tasks.js | Define CODE-001, factorial.js, requisitos, factorial.check.cjs, 6 pruebas, 3 intentos, candidato inicial defectuoso. |
| src/harness/code-repair.js | Valida candidatos, conserva cada versión, ejecuta pruebas y solicita corrección al LLM con requisitos, código y últimos 4000 caracteres de stdout. Detiene duplicados o agotamiento. |
| src/examples/write-file-demo.js | Escribe calculator.js; segunda ejecución puede dar EEXIST (protección intencional). |
| src/examples/generate-code-demo.js | Genera multiply a partir de solicitud en español, valida y escribe generated-calculator.js. Si ya existe, EEXIST. |
| src/examples/run-tests-demo.js | Ejecuta verificación del factorial de workspace y muestra reporte. |
| src/examples/repair-code-demo.js | Ejecuta CODE-001 y muestra historial, estado y ruta verificada. |
| verification/factorial.check.cjs | Seis contratos funcionales, independientes del código generado. |
| workspace/calculator.js, factorial.js, generated-calculator.js | Ejemplos existentes proporcionados en la versión base. |
| cmd/update.cmd | Punto de entrada Windows (Node.js). |
| cmd/update.js | Validación de manifiesto, rutas, hashes, versión, respaldo, gate y reversión por archivo. |
| cmd/rar-store.js | Lectura/escritura del subconjunto RAR4 sin compresión usado en las entregas. |
| cmd/pack-update.js | Empaqueta cambios explícitos y manifiesto SHA-256. |

## Presupuestos y observabilidad

- Respuestas textuales: 64 tokens por defecto; generación de código: 256.
- Lazo textual: 3 intentos en main.js. Reparación: 3 candidatos en CODE-001.
- Docker: 30 s de proceso cliente, 10 s de intento de limpieza; 128 MB RAM, 1 CPU, 64 procesos.
- Desde 0.1.1 existe un deadline HTTP por solicitud (180 s POST, 3 s HEAD), no un límite total por proyecto. El tiempo total del cliente incluye latencias adicionales a las métricas del modelo.
- El atributo think=false fue ineficaz en los ensayos con Qwen3:4b observados; el modelo alternativo completó la respuesta.

## Dependency Injection

loop.js recibe un tercer argumento opcional executor, que por defecto es executeTask. En pruebas se pasa un ejecutor simulado. Esto permite comprobar FINISH, SWITCH_MODEL y STOP sin contactar Ollama. Desde 0.1.1 el motor code-repair.js admite inyección de generador/verificador y raíz para pruebas; el fallo de conexión se verifica sin Ollama real.

## Nuevos componentes 0.1.1

- src/llm/infrastructure-error.js: error tipado y clasificación de transporte.
- src/examples/ollama-health-demo.js: HEAD / y, opcionalmente, inferencia mínima.
- El lazo textual y reparación pueden quedar BLOCKED; el candidato y reporte de incidente se conservan.

## Archivos nuevos en 0.1.2

- `src/config/ollama-provider.js`: perfiles, validación y resolución del origen; persistencia local por escritura temporal y reemplazo.
- `src/examples/ollama-config.js`: selección de perfil y visualización de la configuración efectiva.
- `src/examples/ollama-benchmark.js`: dos consultas secuenciales con criterio de aceptación y métricas.
- `src/scripts/start-ollama-windows.ps1`: arranque opcional del servidor nativo ya disponible, sin modificar Docker.
- `tests/ollama-provider.test.js`: pruebas del nuevo contrato y del alcance permitido del actualizador.

## 0.2.0: separación del runner

Los archivos src/sandbox/resource-limits.js e isolation-policy.js declaran restricciones y montajes; src/runners/docker-runner.js maneja create/start/inspect/rm y la limpieza identificada. src/tools/run-tests.js interpreta la evidencia. code-repair.js bloquea ante fallos de infraestructura y conserva el candidato.

## 0.3.0: archivos API

server.js arranca Express; app.js instala middleware y rutas; controllers traducen HTTP, services validan y administran cola. Ollama-service consulta salud y catálogo sin alterar el adaptador existente. Véase tabla de archivos de la lección 10.


## Frontend 0.4.0

En 0.4.0 se agrega src/frontend: App, componentes, hook de polling y servicios HTTP/contrato visual. Ver [mapa de carpetas y responsabilidades](lecciones/11-frontend-react.md).


## Template Engineering 0.5.0

Se añaden src/templates/manager.js, catálogo BASE 1.0.0, src/examples/template-demo.js, rutas HTTP de proyectos y ProjectPanel.jsx. Ver [desglose](lecciones/12-template-engineering.md).
