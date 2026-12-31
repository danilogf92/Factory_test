# Lección 09 — Docker Runners y aislamiento de ejecución (0.2.0)

## Objetivo

Separar el programa que propone código del entorno que lo ejecuta. La versión 0.1.2 ya ejecutaba pruebas en Docker; en esta lección extraemos esa responsabilidad, controlamos el ciclo de vida y distinguimos fallos del código de fallos del entorno. No se cambia el adaptador Ollama ni se aumenta el timeout de ejecución (30 s).

## Baseline real de 0.1.2

En Windows, el usuario verificó la instalación v0.1.2, seleccionó Ollama nativo en 20007 y obtuvo respuesta "4"; carga 19,99996 s, total 22,16684 s. Las consultas calientes tardaron 1,407 y 1,133 s. La reparación del factorial pasó de 2/6 a 6/6 en dos candidatos. El log registró retorno HTTP 200 en la corrección y slots inactivos después de la petición. No se requiere mantener caliente el modelo indefinidamente; mantener el servidor abierto durante el uso.

## Separación de responsabilidades

```mermaid
flowchart LR
  H["Harness en Windows"] --> I["Ollama: inferencia"]
  I --> H
  H --> C["Candidato en workspace"]
  H --> R["Docker Runner"]
  C --> R
  V["Pruebas confiables en verification"] --> R
  R --> S["Contenedor aislado temporal"]
  S --> G["Código de salida + TAP + estado Docker"]
  G --> H
```

| Archivo | Responsabilidad |
|---|---|
| src/sandbox/resource-limits.js | Presupuestos fijos de recursos y de espera |
| src/sandbox/isolation-policy.js | Validar montajes y construir argumentos autorizados |
| src/runners/docker-runner.js | Crear, iniciar, inspeccionar y eliminar el contenedor; recuperación manual acotada |
| src/tools/run-tests.js | Quality gate: validar evidencia TAP, exit code y estado |
| src/harness/code-repair.js | Decidir si reparar o bloquear, guardar incidente |
| verification/sandbox.check.cjs | Seis comprobaciones del entorno aislado |
| src/examples/sandbox-demo.js | Laboratorio sobre fixture propia |
| infrastructure/compose.yaml | Sonda declarativa fija y opcional de Node |
| infrastructure/scripts/ | Inicio puntual, estado y recuperación por nombre |
| tests/docker-runner.test.js | Pruebas deterministas del contrato del runner |

## Ciclo de vida

```mermaid
stateDiagram-v2
  [*] --> CREATE
  CREATE --> EXECUTE: Contenedor creado
  EXECUTE --> INSPECT: Termina la CLI
  INSPECT --> CLEANUP: Estado comprobado
  CREATE --> CLEANUP: Error
  EXECUTE --> CLEANUP: Timeout o salida excesiva
  INSPECT --> CLEANUP: Resultado incierto
  CLEANUP --> GATE: Contenedor eliminado
  CLEANUP --> BLOCKED: Limpieza no confirmada
  GATE --> PASSED: 0 y TAP completo
  GATE --> FAILED: 1 y fallos funcionales válidos
  GATE --> BLOCKED: Evidencia inválida
```

Se utiliza la imagen local node:22-alpine sin descarga automática. El runner invoca Docker con argumentos separados (execFile, sin shell), nombre generado por el harness y etiqueta learn-ia-factory.runner=true. La secuencia es create, start --attach, inspect --type container, rm -f. Si el binario Docker falta, no intenta crear un contenedor. Si la creación falla o la conexión se interrumpe, la limpieza intenta identificar exclusivamente el nombre recién generado. Una creación que respondió de forma ambigua sigue bloqueada aunque no se encuentre el nombre.

## Política de aislamiento y presupuestos

| Control | Valor |
|---|---|
| Imagen | node:22-alpine, pull=never |
| Red | none |
| UID:GID | 1000:1000 |
| Root filesystem | Solo lectura |
| Capacidades Linux | ALL eliminadas |
| Elevación de privilegios | no-new-privileges |
| Memoria / memoria+swap | 128 MiB / 128 MiB |
| CPU | 1 CPU |
| Procesos | 64 |
| Ejecución | 30 s |
| Operaciones de control | 10 s cada una (crear, inspeccionar, limpiar) |
| Salida de la CLI | Hasta 1 MiB por flujo stdout/stderr |
| Logs Docker | local, tamaño objetivo 1 MiB y un archivo; compress=false desde 0.2.1 |
| Montajes | Directorio candidato y únicamente el archivo de verificación, ambos read-only |

El tiempo total puede superar los 30 s por las operaciones de control. La ejecución no se reintenta automáticamente. El modelo no elige la imagen, la ruta de verificación, los permisos, los límites ni un comando de shell. Las rutas de enlace se validan para quedar dentro de workspace; la ruta de verificación pertenece al repositorio, no al candidato.

Estas medidas reducen exposición, pero no constituyen una garantía frente a código malicioso: Docker comparte kernel con su VM Linux; las pruebas pueden ser observadas por el código en el mismo proceso y la salida TAP puede falsificarse. No montar secretos, usar un directorio de candidatos dedicado y no confiar en código de origen hostil. La creación del contenedor requiere acceso Docker del harness en el host, nunca del candidato. Futuras etapas pueden incorporar pruebas aisladas del proceso candidato, imágenes fijadas por digest y límites de disco. La imagen local por etiqueta no es una garantía de reproducibilidad entre equipos.

## Estados y decisiones

- PASSED: exit 0 confirmado por Docker, informe completo sin skips/todo, y limpieza válida.
- FAILED: exit 1 confirmado y número esperado de pruebas con fallos funcionales; puede solicitar corrección.
- BLOCKED: error Docker, salida incompleta, límite excedido, evidencia inconsistente o limpieza no confirmada. Conserva candidato, incident.json y no llama a Ollama.

## Ejercicio 1 — Preparar la infraestructura

Desde PowerShell en la raíz del repositorio:

```powershell
docker image inspect node:22-alpine --format '{{.Id}}'
docker compose -f infrastructure/compose.yaml config
node --test
```

Si la imagen falta, no hay descarga automática. Descárgala explícitamente solo si lo autorizas: docker pull node:22-alpine. Docker debe estar en modo contenedores Linux. No se reinicia la otra fábrica.

## Ejercicio 2 — Ejecutar la sandbox real

```powershell
npm run demo:sandbox
.\infrastructure\scripts\status.cmd
```

El laboratorio crea una fixture temporal propia y prueba seis controles: UID/GID, lectura y escritura denegada del candidato, escritura denegada en verificación, escritura denegada en /tmp, ausencia de interfaces de red externas y de socket Docker. Se espera PASSED, 6/6, cleanup REMOVED y lista de runners vacía (si no hay otro trabajo propio en marcha). No usa Ollama.

La sonda Compose opcional usa un comando fijo y no reemplaza esta prueba:

```powershell
docker compose -f infrastructure/compose.yaml run --rm --no-deps sandbox-check
```

No hay un servicio persistente adicional. No se necesita Dockerfile para ejecutar la imagen existente. El Dockerfile del harness será parte de la etapa Express con servicio real.

## Ejercicio 3 — Verificación funcional y corrección

```powershell
node src/examples/run-tests-demo.js
node src/examples/repair-code-demo.js
.\infrastructure\scripts\status.cmd
```

El segundo comando requiere Ollama disponible. La tarea conserva el flujo de dos candidatos (original defectuoso y candidato corregido) siempre que el modelo produzca una solución válida. Si queda BLOCKED, revisar el código de fallo y el archivo incident.json. Un error de Docker no se corrige cambiando factorial.js.

## Ejercicio 4 — Recuperación manual

Solo si el estado indica CLEANUP_UNCONFIRMED y el runner es propio:

```powershell
.\infrastructure\scripts\status.cmd
.\infrastructure\scripts\stop.cmd NOMBRE_EXACTO_DEL_RUNNER
```

Sustituir el nombre por el identificador indicado en la evidencia. La herramienta consulta etiqueta, nombre e ID antes de eliminar. No usar limpieza global de Docker. No detener un trabajo propio que aún está ejecutándose correctamente.

## Preguntas de comprensión

1. ¿Por qué un timeout no implica un fallo funcional?
2. ¿Por qué no basta con el exit code de la CLI?
3. ¿Por qué las pruebas de aceptación no pueden ser editadas por el modelo?
4. ¿Por qué el código generado no debe recibir acceso al socket Docker?
5. ¿Qué diferencia existe entre el runner temporal y el futuro servicio Express?

## Fuentes técnicas oficiales

- Docker create: https://docs.docker.com/reference/cli/docker/container/create/
- Docker start: https://docs.docker.com/reference/cli/docker/container/start/
- Docker rm: https://docs.docker.com/reference/cli/docker/container/rm/

## Verificación de esta entrega

70 pruebas Node aprobadas (53 previas y 17 nuevas). Se probó realmente el escenario sin ejecutable Docker: el demo retornó BLOCKED / DOCKER_NOT_FOUND, exit 1, NOT_CREATED. No hay Docker Desktop ni Ollama de Windows en el entorno de empaquetado, por lo que las seis pruebas del sandbox, Compose y la reparación real en Windows quedan pendientes. Las pruebas simuladas del protocolo no equivalen a ejecutar un contenedor.

## Incidente 0.2.1 — Configuración del logging

El usuario validó 70/70 pruebas y Compose config, pero el daemon rechazó el arranque del contenedor con "compression cannot be enabled when max file count is 1". El runner conservó el candidato y eliminó el contenedor; no envió una corrección al modelo. Es un defecto en nuestra política, no en el factorial ni en Ollama.

El driver local habilita compresión por defecto. El runner añade --log-opt compress=false; Compose añade compress: "false". Se conserva el presupuesto de logs max-size=1m/max-file=1. Referencia oficial: https://docs.docker.com/engine/logging/drivers/local/.

Las pruebas añadidas comprueban ambos contratos y clasifican errores de arranque. Un mensaje conocido de la infraestructura se transmite mediante DOCKER_LOGGING_CONFIG; otro error de arranque mediante DOCKER_START_ERROR. Los incidentes conservan mensajes fijos, no el contenido crudo del daemon.

Para validar en Windows, sin reiniciar Docker:

```powershell
node --test
docker compose -f infrastructure/compose.yaml run --rm --no-deps sandbox-check
npm run demo:sandbox
.\infrastructure\scripts\status.cmd
node src/examples/repair-code-demo.js
```

La verificación de configuración por sí sola no comprueba que el daemon pueda iniciar el contenedor. El nuevo caso simulado falló antes del cambio y pasó después; la prueba Docker real aún no está disponible en el entorno de empaquetado.
