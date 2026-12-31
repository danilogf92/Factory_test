# 05 — Estado de la versión 0.1.0 y roadmap

## Evidencia

- Archivo de origen: Learn_IA_FACTORY.rar aportado por el usuario. Los archivos src/, verification/ y los tres JS existentes en workspace/ se conservan byte por byte.
- Pruebas del harness aportado: 21/21, verificadas nuevamente en Node.js 24.24.0 Linux.
- Actualizador: 7 pruebas nuevas, incluyendo RAR, integridad, creación/reemplazo, conservación de .git/workspace, rechazo de versión, rutas y rollback. Total final: 28/28.
- Seis pruebas del factorial: ejecutadas en Docker por el usuario; verificadas nuevamente con Node.js local sobre el ejemplo aportado.
- Autocorrección histórica: 2/6 en candidato inicial, 6/6 en candidato corregido; motor genérico posterior detectó los 4 errores, pero el último intento terminó con fetch failed al consultar Ollama.
- El entorno de creación de esta entrega no dispone de Docker/Ollama ni Windows. No se afirma haber reproducido la inferencia o ejecutado el launcher CMD en Windows. Las pruebas del actualizador ejecutan su núcleo Node.js en directorios temporales.
- La entrega inicial añade documentación, metadatos y sistema de actualización. No modifica el comportamiento del harness original ni resuelve la desconexión.

## Límites técnicos actuales

| Límite | Próximo objetivo |
|---|---|
| Puerto y URL fijos | Configuración explícita del motor |
| Sin deadline, cancelación global ni clasificación HTTP | Conexión, timeout acotado, errores tipados y pruebas |
| Sin streaming | Observabilidad de inferencia progresiva |
| Historial RAM; candidatos en disco sin estado persistente | Checkpoints y reanudación |
| Contratos definidos en JS; sin validación completa | Esquema de tareas |
| Reparación de un archivo | Planificación y dependencias múltiples |
| No se recupera de sintaxis inválida o error de generación del modelo | Política integral de reparación |
| Política de recuperación textual separada | Integración controlada con motor de código |
| Sin publicación | Verificación y promoción segura de artefactos |
| Sin interfaces, herramientas seleccionadas por modelo ni agentes especializados | Tool calling, context engineering, orquestación |
| Actualizador con backup y rollback por archivo | Validación Windows, journal persistente y recuperación de interrupciones |

## Roadmap propuesto (no implementado)

- 0.1.1: reproducir y clasificar fetch failed, diagnóstico del motor y recuperación sin reintentos ciegos.
- 0.2.0: contrato genérico validado, múltiples tareas, pruebas de reparación con dependencias inyectadas.
- 0.3.0: checkpoints, presupuestos globales, recuperación y promoción de candidatos.
- 0.4.0: registro de herramientas, respuestas estructuradas y contexto.
- 0.5.0: planificación de varios archivos y verificación de proyectos.
- 0.6.0+: especialización de agentes y starter kits. NestJS, React, MongoDB y Redis son metas, no funcionalidades presentes.

Cada versión debe actualizar documentación, changelog, pruebas y las evidencias de verificación. No marcar completado un flujo únicamente por exit code o por una respuesta del LLM.

## Actualización 0.1.1

- 14 nuevas pruebas, 42/42 aprobadas en Node.js 24.24.0; diagnóstico del cliente en servidor HTTP local y mocks.
- Recuperación acotada de HEAD, deadline de POST, error tipado, BLOCKED y archivo incident.json. No reenviar un POST interrumpido sin conocer su estado.
- Causa raíz real del fetch failed en Ollama compartido aún pendiente. No se verificó Ollama ni Docker ni CMD en Windows desde este entorno.
- Roadmap acordado: 0.2.0 Docker y runners; 0.3.0 API Express del harness; 0.4.0 frontend React; 0.5.0 gestor de plantillas BASE NestJS/React; 0.6.0 AUTH; 0.7.0 RBAC; 0.8.0 generación incremental; 0.9.0 agentes; 1.0.0 fábrica. Las plantillas se copian sin LLM y se versionan independientemente.


## Actualización 0.1.2

- Proveedor configurable; Docker permanece como predeterminado, Windows como selección persistente opcional. Una URL de entorno explícita prevalece.
- Diagnóstico y benchmark secuencial con aceptación semántica mínima; no se amplían los timeouts.
- Pruebas previstas y verificadas al empaquetar: 53/53 (42 anteriores + 11 nuevas) en Node.js 24.24.0 Linux.
- La inferencia Windows real, el lanzador PowerShell y la reparación completa quedan pendientes de ejecutar por el usuario. Los logs previos apoyan que la carga nativa funciona, pero no sustituyen la verificación de esta versión.
- La política de despliegue prepara infraestructura versionada, sin contener todavía servicios nuevos. Próxima etapa 0.2.0: runners Docker; luego API Express y frontend React. Los proyectos generados usarán las tres plantillas NestJS/React BASE, AUTH y RBAC.


## Actualización 0.2.0

- Cierre empírico de 0.1.2 en Windows: inferencia, benchmark y reparación factorial 2/6 -> 6/6 según salida del usuario.
- 70/70 pruebas Node verificadas (17 nuevas) y comprobación real de Docker ausente: BLOCKED, DOCKER_NOT_FOUND, exit 1.
- Separación de infraestructura, presupuesto y quality gate. La ejecución real de las seis comprobaciones de sandbox y reparación con el runner nuevo está pendiente en Windows; no se declara completada hasta observar el resultado.
- Siguiente versión 0.3.0: API Express. No avanzar hasta verificar este runner.


## Actualización 0.2.1

- Evidencia del usuario en 0.2.0: 70/70 pruebas Node en Windows, Compose válido, runner Docker rechazado antes de ejecutar pruebas por compresión con max-file=1. Limpieza REMOVED, lista de runners vacía, reparación BLOCKED y candidato/incident.json conservados.
- Corrección de la configuración local por contenedor, sin tocar daemon.json ni los límites. 3 pruebas nuevas reproducen el contrato defectuoso y la clasificación; 73/73 pasan en Node.js 24.24.0 Linux.
- Pendiente: sonda Compose realmente ejecutada (no solo config), seis pruebas sandbox, reparación factorial y limpieza en Windows. No pasar a Express hasta validar.


## Actualización 0.3.0

- Usuario confirmó en Windows la v0.2.1: 73/73 base, sonda Compose Node 22.23.3, 6/6 sandbox, REMOVED y reparación factorial 2/6 -> 6/6. Cierre de Docker Runners.
- API Express 5.3.0, cola FIFO en memoria y API local. Pruebas: 82 base y 7 HTTP real (89 totales) sobre Linux Node 24.24.0.
- Gate HTTP extremo a extremo con Ollama HTTP simulado, no inferencia real. Pendiente verificar Express y Ollama/Docker reales del usuario.
- La próxima etapa 0.4.0 será frontend React, después de confirmar estos laboratorios.
