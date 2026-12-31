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

## Actualización 0.4.0

- Cierre de 0.3.0 en Windows confirmado por el usuario: 82/82 base y 7/7 HTTP; API READY, inventario real qwen2.5-coder:7b. Consulta 4 (20,65 s total, 18,55 s carga); receta factorial 2/6 -> 6/6 en dos intentos, usando Ollama nativo y Docker.
- Nueva interfaz React, sin modificar el comportamiento del motor ni del sandbox. 90 pruebas base (8 nuevas), 7 API HTTP y compilación Vite.
- Prueba HTTP real mediante proxy Vite, backend y motor con Ollama HTTP simulado. La prueba de renderizado en Chromium no fue posible porque faltaba el ejecutable del navegador en el entorno de entrega. Validación visual en Windows y receta real desde la interfaz pendientes.
- Próximo: 0.5.0 plantillas BASE NestJS/React; AUTH y RBAC en versiones posteriores.

## Actualización 0.5.0

- Evidencia de 0.4.0 del usuario: prompt 2+2 con esperado 99, dos respuestas 4, RETRY y STOP, estado STALLED visible en React. La receta factorial desde la interfaz todavía no se confirmó por el usuario.
- Catálogo BASE 1.0.0 con 31 archivos y manifiesto de hashes. API y CLI copian sin inferencia, conservan el origen, impiden sobrescritura y rechazan rutas y versiones arbitrarias. Una copia registrada no está certificada por el harness.
- 97/97 pruebas base, 8/8 API HTTP; compilación del frontend de la fábrica. Proxy Vite → Express real con Ollama no disponible: creó 31 archivos, devolvió 201, un duplicado devolvió 409 e inventario recuperó la copia.
- En una copia recién generada: npm ci de backend y frontend con caché, 2/2 pruebas NestJS, 3/3 frontend BASE, compilaciones TypeScript y Vite correctas. Aplicación NestJS y Vite real en 21100/21101: health UP, readiness 503 DEGRADED sin MongoDB/Redis, HTML/TSX servido.
- YAML Compose analizado y puertos de almacenes privados comprobados estáticamente. Docker, MongoDB/Redis reales y navegador Chromium no disponibles en el entorno de entrega. Pendiente smoke de cuatro contenedores y verificación visual en Windows; no declarar el proyecto listo para producción.
- Próximo: AUTH solo después de validar la plantilla BASE en el entorno objetivo.

## Actualización 0.6.0

- Archivo aportado por el usuario: Learn_IA_FACTORY(1).rar, versión de origen 0.5.0. Línea base: 97/97 pruebas. Usuario había comunicado que las comprobaciones anteriores funcionaron; no se dispone del log de los cuatro contenedores BASE en este entorno.
- AUTH 1.0.0: 46 archivos con manifiesto SHA-256. BASE 1.0.0 se conserva byte por byte. Catálogo API/CLI/React permite elegir ambas versiones. Sin inferencia.
- 99/99 pruebas base del harness y 9/9 pruebas HTTP Express. Proyecto AUTH generado: 7/7 pruebas backend (dos de salud y cinco AUTH) y 7/7 frontend (tres salud y cuatro AUTH). Compilan TypeScript, Vite de AUTH y Vite de la fábrica.
- Supervisor npm run dev verificado en Linux: API 21000 y Vite 21001, GET catálogo por proxy, POST AUTH 201, duplicado 409. Copia recién creada: NestJS real 21200 y Vite 21201 sirven interfaz y API por proxy; health 200, readiness 503 sin Mongo/Redis, perfil sin sesión 401 y login sin almacén 503. El test HTTP de autenticación usa almacenamiento en memoria.
- Docker, MongoDB/Redis reales y Windows CMD no disponibles aquí. La persistencia y el smoke del proyecto de cuatro contenedores, visualización en navegador y el arranque CMD Windows se deben verificar en el equipo objetivo. Estado: implementación y regresiones locales verificadas; aceptación Docker/Windows pendiente.
- Próximo objetivo (después de cerrar estas verificaciones): RBAC 0.7.0. No se declara que AUTH esté listo para producción.

## Actualización 0.6.1

- Fallo confirmado por el usuario: Compose rechazó YAML línea 28. Reproducido con PyYAML en la fuente AUTH 1.0.0; causa: duplicación accidental de AUTH_COOKIE_SECURE. No era un problema de Docker.
- AUTH 1.0.1 corregida; catálogo no permite nuevas copias 1.0.0, pero inventario reconoce las copias antiguas. Comando repair-auth modifica solo el bloque conocido, conserva respaldo y origen.
- PyYAML valida sintaxis de la nueva plantilla; gate test:compose usa el parser real de Docker cuando está disponible. Docker en Windows todavía pendiente.
- Verificado tras cerrar el hotfix: 102/102 harness, 9/9 API, compilación del frontend, catálogo AUTH 1.0.1 por proxy y nueva copia HTTP 201 con YAML válido. `npm run test:compose` devuelve ENOENT en el entorno sin Docker; gate Docker/Windows pendiente.

## Actualización 0.7.0 (candidato)
- RBAC 1.0.0: 59 archivos, copia independiente y reversible de AUTH 1.0.1. BASE y AUTH no se modifican. Catálogo admite tres plantillas; verificación de integridad SHA-256.
- 103/103 pruebas harness, 10/10 HTTP Express. Proyecto recién creado: 12/12 backend (HTTP NestJS con persistencia inyectada), 10/10 frontend, compilaciones TypeScript/Vite. Verificados 401/403/200, imposibilidad de elevar permiso, invalidación de sesión y roles personalizados de lectura.
- Runtime Linux: fábrica 21000/21001, POST RBAC 201, duplicado 409, YAML generado válido; NestJS 21300 y Vite 21301 sirvieron interfaz y API por proxy con health 200, dependencias ausentes 503 y administración sin sesión 401.
- Docker, MongoDB y Redis reales no disponibles aquí; pendiente comprobar índices, persistencia, bootstrap de Super Admin y flujo visual completo en Windows. Estado: candidato de desarrollo verificado localmente, no versión estable ni apta para producción.
- Repositorio indicado por usuario: Factory_test. Conexión GitHub confirmada, pero el entorno actual no expuso herramientas de repositorio y CLI sin sesión; no se creó commit remoto ni rama sin verificar su contenido. El paquete incremental parte de la última fuente entregada (0.6.1).

## Actualización 0.7.1 (candidato; pendiente Windows)

- Usuario confirmó el flujo de Super Admin de RBAC. GitHub main actualizado a 0.7.0 (commit 290ebd4); historial de 0.6.1 preservado.
- Reporte: catálogo de Ollama ausente. La v0.7.0 ejecuta la consulta al montaje o al pulsar actualizar: no se vuelve a cargar automáticamente cuando la instancia se recupera. La causa específica del entorno Windows sigue por comprobar.
- Se añade consulta periódica sin solapamiento, perfil nativo 11434 y diagnóstico de la URL efectiva en estado degradado; no se cambia el origen automáticamente ni se tocan modelos, volúmenes o tareas.
- Gates locales: 104 pruebas harness y 11 HTTP Express, build de frontend. El flujo HTTP real por proxy Vite se prueba con una instancia Ollama simulada, primero no disponible y luego recuperada. No es validación de inferencia real.
- Navegador local no ejecutable (Chromium sin binario): interacción visual del catálogo y disponibilidad del Ollama del usuario pendientes; no avanzar a la v0.8.0 hasta que se comprueben.

## Actualización 0.8.0 (candidato)

- 0.7.1: usuario confirmó catálogo real Qwen3:8b en Windows puerto 11434; se integró el hotfix en GitHub main. Inferencia real no informada. El usuario autorizó continuar.
- Recipe Engineering: plantilla RBAC 1.0.0 intacta. Receta customers-crud 1.0.0 añade 9 y modifica 6 archivos (15), más 12 precondiciones de integración. Plan, hash, respaldo, rollback ante error y registro persistente separado del estado de tareas.
- Verificación: 111/111 harness, 12/12 API Express, 15/15 backend NestJS y 12/12 frontend de una copia RBAC realmente modificada; build TypeScript y Vite de ambos frontends. Se reutilizaron dependencias locales de AUTH con mismas versiones, sin instalar nuevas. Total 150 pruebas aprobadas.
- Runtime Linux: fábrica arrancada y catálogo, proyecto, plan, aplicación y bloqueo repetido comprobados por proxy Vite con Ollama desconectado; asset RecipePanel servido. NestJS 21300/Vite 21301 de copia modificada sirvieron módulo Clientes; acceso sin cookie 401, readiness 503 (MongoDB/Redis ausentes). Pruebas CRUD usaron almacén de prueba inyectado y guard HTTP real.
- Docker, MongoDB/Redis reales y Windows no disponibles en este entorno; interacción visual no verificada por navegador local faltante. Aplicación en el proyecto del usuario y aceptación Docker pendientes. No se marca receta PASSED automáticamente.
- Próxima receta propuesta: Equipos (relación con cliente), después Tickets/órdenes de mantenimiento y bitácoras. Cada receta tendrá versión, dependencias, precondiciones y pruebas. No se implementan todavía.

## Actualización 0.8.1 (candidato de interfaz)

- Usuario confirmó que REC-001 aplicó 15 archivos con respaldo; su aceptación funcional Docker todavía no fue informada.
- Rediseño de Learn IA Factory (21001): navegación por hash con cinco vistas; tema claro/oscuro persistido, adaptación móvil; resumen de métricas, catálogo y diagnóstico Ollama, paneles separados, resumen de plan de receta. No modifica el proyecto maintenance-rbac (21301), plantilla RBAC ni código de receta existente.
- Verificado: 114/114 harness, 12/12 HTTP, 2/2 SSR React real mediante Vite; build de frontend. Runtime Linux: catálogo, ruta de salud 0.8.1, HTML, CSS, Sidebar/Overview/SystemPanel servidos, creación de proyecto, vista previa, aplicación y conflicto repetido por proxy.
- No se pudo realizar prueba interactiva visual en navegador Windows (binario Chromium local ausente). No se afirma que el diseño haya sido aceptado por el usuario. Ollama real y Docker del usuario quedan sin modificar.
