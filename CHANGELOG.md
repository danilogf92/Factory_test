# Historial de versiones

## 0.8.1 — Rediseño de la fábrica (candidato)

- Navegación lateral y cinco secciones separadas; responsive y tema claro/oscuro persistido.
- Resumen con métricas reales, actividad reciente y accesos a proyectos, recetas y ejecuciones. Sistema con diagnóstico y catálogo de modelos.
- Resumen de archivos del plan de recetas; formularios y selección se conservan al navegar.
- No modifica las plantillas ni las recetas deterministas ni el sistema de mantenimiento. Prueba visual Windows pendiente.

## 0.8.0 — Recipe Engineering (candidato)

- Catálogo independiente de recetas; vista previa de archivos, validación SHA-256 y precondiciones de integración, publicación exclusiva con respaldo, rollback y bloqueo por proyecto.
- Primera receta Gestión de clientes 1.0.0 para RBAC: CRUD con archivado, MongoDB, permisos, React y pruebas.
- CLI, Express y React integrados; arranque verifica el catálogo sin inferencia.
- Docker y persistencia MongoDB del proyecto real, interacción visual Windows y prueba de inferencia real pendientes.

## 0.7.1 — Recuperación del catálogo Ollama (candidato)

- Consulta periódica del catálogo: se recupera tras un arranque tardío del proveedor sin reenviar inferencias.
- Perfil nativo estándar 11434; Docker 20006 y Windows 20007 preservados.
- Diagnóstico de origen y error HTTP en salud degradada; no se cambia de instancia sin elección explícita.
- Verificación de Ollama real en Windows pendiente.

## 0.7.0 — RBAC (candidato)

- Plantilla RBAC 1.0.0 en catálogo, independiente de BASE y AUTH 1.0.1, con puertos 21300/21301.
- Dashboard, cuatro roles del sistema, administración de usuarios, roles personalizados de lectura y guard de permisos.
- Bootstrap local explícito y único de Super Admin, invalidación de sesiones al editar usuarios, protección de mutaciones.
- Pruebas HTTP de autorización y smoke RBAC de Docker; despliegue Windows/MongoDB todavía pendiente.


## 0.6.1 — Hotfix de Docker Compose

- Reproducido y corregido el bloque YAML de AUTH_COOKIE_SECURE. AUTH 1.0.1 sustituye a la versión defectuosa en el catálogo.
- Reparación idempotente de copias AUTH 1.0.0, con respaldo y sin regenerar ni borrar datos.
- Gate de regresión del bloque y comando npm run test:compose para validar sintaxis con Docker Compose real antes de desplegar.


## 0.6.0 — AUTH y arranque conjunto

- Catálogo AUTH 1.0.0 independiente, selección desde CLI, API y React. BASE 1.0.0 preservada.
- Registro, inicio de sesión, perfil privado, cierre y revocación; MongoDB, contraseña scrypt, cookie HttpOnly, SameSite y expiración.
- Un comando npm run dev inicia y verifica API + frontend; start.cmd del proyecto AUTH levanta Docker con sus propios puertos.
- Pruebas de catálogo, HTTP, criptografía, frontend, expiración y revocación, además de smoke local Docker para el usuario.
- No se añade RBAC, recuperación de correo ni despliegue productivo.


## 0.5.0 — Template Engineering

- Catálogo BASE 1.0.0 (31 archivos): NestJS, React, TypeScript, MongoDB, Redis y Compose con puertos locales.
- Manifiesto SHA-256, copia exclusiva sin LLM, registro de origen, inventario persistente y rechazo de rutas/duplicados.
- API local y panel de proyectos de React; CLI alternativo. El motor, la cola y el runner siguen sin cambios.
- 7 pruebas base nuevas, 1 HTTP nueva, 2 de NestJS y 3 de frontend BASE; documentación en español.
- Docker del proyecto y visualización Windows pendientes de verificación. BASE no contiene autenticación ni RBAC; entorno Docker solo local.

## 0.4.0 — Frontend React y observabilidad

- Centro de ejecución local en 21001, React y Vite con dependencias fijadas.
- Salud, modelos, cola, consulta textual, receta factorial, historial, evidencias y métricas.
- Polling con cancelación de lecturas y sin reintentos de mutaciones inciertas. Proxy de mismo origen con política local conservada.
- 8 nuevas pruebas base; sin cambios al motor ni al runner. Documentación y laboratorio en español.
- No hay persistencia de tareas, autenticación, acceso remoto ni generación de proyectos todavía.

## 0.3.0 — API REST y cola asíncrona

- Express 5.3.0 en src/api con lockfile y comandos de instalación y arranque local.
- Endpoints de salud, modelos, tareas, ejecución y reanudación explícita.
- Una ejecución activa, UUID, estados consultables, prevención de duplicados, pausa ante BLOCKED.
- Validación de entradas y receta factorial fija. Loopback, restricción Host/Origin, errores JSON.
- Cliente de demostración y 9 pruebas base + 7 HTTP nuevas; 89 en total. La verificación en Windows real está pendiente.
- Sin persistencia de cola, autenticación ni frontend; sin cambios al motor y runner verificados.

## 0.2.1 — Compatibilidad del driver de logs de Docker

- En Windows 0.2.0, el daemon rechazó local/max-file=1 con compresión predeterminada. Se añade compress=false tanto al runner como a Compose; se mantiene max-size=1m y max-file=1.
- Clasificación DOCKER_LOGGING_CONFIG y DOCKER_START_ERROR, sin exponer mensajes crudos en el incidente. No se cambian tiempos ni límites de recursos.
- 3 pruebas de regresión nuevas: fallaron antes de corregir y pasaron tras el cambio. 73/73 pruebas Node verificadas; verificación Docker real pendiente en Windows.
- No se modifica Ollama ni se reinicia Docker.

## 0.2.0 — Execution Sandbox y Docker Runners

- Extracción de la política de recursos y montajes, runner de ciclo create/start/inspect/rm.
- Distinguir fallo funcional de BLOCKED; evitar inferencia ante fallos Docker; registrar incident.json.
- Infraestructura Compose de sonda fija, scripts de inicio puntual, estado y limpieza individual.
- Seis controles funcionales de sandbox para el laboratorio Docker; 17 pruebas nuevas del contrato.
- 70/70 pruebas automatizadas Node verificadas; ejecución Docker y Windows pendiente.
- Sin modificación de Ollama, sin servicios nuevos persistentes ni ampliación de timeout.

## 0.1.2 — Configuración de proveedores Ollama

- Selección persistente de Docker (20006) y Windows (20007), con prioridad de OLLAMA_URL.
- Diagnóstico con criterios de aceptación, métricas y comparación de dos consultas secuenciales.
- Lanzador PowerShell opcional para la instancia nativa con modelos compatibles.
- Preparación acotada del actualizador para los archivos de infraestructura de 0.2.0.
- 11 pruebas nuevas; 53 pruebas totales. Verificación local de Windows/Ollama/Docker pendiente.
- Se mantienen los límites de inferencia e integridad del candidato.

## 0.1.1 — Recuperación de infraestructura

- Errores tipados; sonda HEAD con hasta tres intentos y backoff; límites explícitos de HTTP.
- No repetir POST ambiguos; estado BLOCKED en lazo textual y reparación; detener lote.
- Conservar candidato y persistir incident.json sin salida cruda; no hay reanudación automática.
- Diagnóstico CLI y 14 pruebas nuevas, incluyendo HTTP local. Total esperado y comprobado: 42.
- Diagnóstico real Ollama/Windows pendiente.

## 0.1.0 — 2026-12-31

- Baseline educativo: adaptador Ollama, evaluación, métricas, lazo de recuperación y fallback, herramientas de archivos, generación de código, verificación Docker, parser TAP y reparación por candidatos.
- Documentación técnica en español y diagramas Mermaid.
- Metadatos del proyecto, guía de Git y actualizador de paquetes RAR4 almacenados, con manifiesto SHA-256, respaldos y reversión cuando falla el gate de regresión.
- 21 pruebas existentes conservadas; 7 nuevas pruebas del actualizador.
- Pendiente: diagnosticar la desconexión observada de Ollama, persistencia, reanudación y pruebas reales del actualizador en Windows.
