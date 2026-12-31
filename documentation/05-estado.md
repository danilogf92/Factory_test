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
