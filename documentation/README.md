# Manual de Learn IA Factory 0.8.1

**Propósito:** aprender a diseñar un harness en vez de depender de un framework que oculte sus mecanismos. El proyecto se desarrolla en JavaScript CommonJS, con nombres de código en inglés y documentación en español.

| Capítulo | Temas |
|---|---|
| [01 Arquitectura](01-arquitectura.md) | Componentes, flujos y diagramas |
| [02 Componentes](02-componentes.md) | Explicación de cada archivo y sus responsabilidades |
| [03 Verificación](03-verificacion.md) | Tool Engineering, pruebas y autocorrección |
| [04 Operación y versiones](04-operacion-versiones.md) | Windows, Git, paquetes RAR y rollback |
| [05 Estado](05-estado.md) | Evidencias, límites y pasos posteriores |
| [06 Contratos](06-contratos.md) | Datos de tareas, resultados y ejemplos |
| [Lección 07](lecciones/07-recuperacion-infraestructura.md) | Errores tipados, backoff, cancelación y ejercicios |

| [Lección 08](lecciones/08-proveedores-ollama.md) | Configuración local, perfiles de Ollama y benchmark |

| [Lección 09](lecciones/09-docker-runners.md) | Sandbox, recursos, ciclo de vida y evidencia Docker |

| [Lección 10](lecciones/10-api-express.md) | API Express, controllers, servicios y cola asíncrona |

| [Lección 11](lecciones/11-frontend-react.md) | React, polling, proxy local y verificación visual |

| [Lección 12](lecciones/12-template-engineering.md) | Catálogo, copia determinista, proyectos NestJS/React y Docker |

| [Lección 13](lecciones/13-auth.md) | AUTH, sesiones y arranque automático |

| [Lección 14](lecciones/14-rbac.md) | Dashboard, roles, permisos y guard de autorización |
| [Lección 15](lecciones/15-recipe-engineering.md) | Recetas incrementales, plan, dependencias, respaldo y verificación |

## Ruta de aprendizaje

1. LLM Adapter, API Ollama y presupuesto de tokens.
2. Observabilidad, métricas y validación.
3. Task Definition, Executor y Execution Loop.
4. Progress Monitor, Failure Classification y Recovery Policy.
5. Dependency Injection y pruebas sin inferencia.
6. Workspace, herramientas y guardrails.
7. Generación, validación sintáctica y pruebas en Docker.
8. Quality Gate, TAP y reparación basada en candidatos.
9. Contrato genérico y gestión de versiones (presente versión).
10. Recuperación de infraestructura (0.1.1).
11. Configuración de proveedores y métricas comparativas (0.1.2).
12. Docker Runners y aislamiento (0.2.0).
13. API REST y cola asíncrona (0.3.0).
14. Frontend React (0.4.0).
15. Template Engineering y BASE (0.5.0).
16. AUTH y arranque conjunto (0.6.0).
17. RBAC (0.7.0).
18. Recipe Engineering (0.8.0).
19. Pendientes: checkpoints, contexto, planificación, tool calling, publicación de candidatos y orquestación multiagente.

Los diagramas se incluyen en Mermaid y se renderizan en GitHub; si el visor local no admite Mermaid, las explicaciones y tablas contienen la misma información.

