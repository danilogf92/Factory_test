# Lección 15 — Recipe Engineering (0.8.0)

Una **plantilla** crea un proyecto independiente y completo de arranque (BASE, AUTH, RBAC). Una **receta** añade un módulo acotado sobre una base compatible, con código, integración y pruebas reutilizables. El harness comprueba los resultados; no confía en la declaración de asertividad de un LLM.

## Flujo

```mermaid
flowchart TD
 A[Catálogo de recetas] --> B[Seleccionar proyecto compatible]
 B --> C[Vista previa y precondiciones SHA-256]
 C --> D{Conflictos}
 D -->|Sí| E[Detener sin modificar]
 D -->|No| F[Validar plan y tomar bloqueo]
 F --> G[Respaldo y publicación]
 G --> H{Integridad}
 H -->|Falla| I[Rollback o bloqueo de recuperación]
 H -->|Correcta| J[Aplicado, pendiente de verificación]
 J --> K[Pruebas y despliegue del proyecto]
```

El motor está en src/recipes/manager.js y transaction.js. Cada receta tiene su carpeta ID/versión con manifest.json y files/. El manifiesto define compatibilidad, permisos, verificación, path, SHA-256 esperado final, beforeSha256 (null = crear exclusivamente) y requiresFiles de contratos que no se modifican. Los hashes protegen de diferencias accidentales sobre una fuente local confiable; no son firmas criptográficas del editor. No se aceptan rutas ni código suministrados por el usuario o el modelo.

## Primera receta: customers-crud 1.0.0

Añade Clientes a RBAC 1.0.0, incluyendo módulo NestJS, validación, almacenamiento MongoDB, permisos, vista React, pruebas y documentación. Conserva los archivos de autenticación, infraestructura y volúmenes. Es una receta fija, no un generador arbitrario de entidades. Se elige archivado/reactivación frente a eliminación física.

| Rol | Lectura | Escritura |
|---|---|---|
| Super Admin | Sí | Sí |
| Admin | Sí | Sí |
| Management | Sí | No |
| User | No | No |
| Personalizado | Si recibe customers:read | No |

## Laboratorio

En la interfaz de la fábrica, en Proyectos y plantillas → Recetas de desarrollo, elegir Gestión de clientes y maintenance-rbac. Vista previa lista los archivos a modificar y los nuevos. Si hay conflicto, no forzar: revisar y elaborar una versión compatible. Aplicar cuando READY; la receta se registra y no se reejecuta.

También se puede ejecutar desde la raíz:

```powershell
npm run recipe -- catalog
npm run recipe -- plan maintenance-rbac customers-crud 1.0.0
npm run recipe -- apply maintenance-rbac customers-crud 1.0.0 PLAN_ID
```

Sustituye PLAN_ID por el hash devuelto por el plan. No ejecutar simultáneamente con otros editores o procesos de escritura. El motor usa un bloqueo por proyecto y deja evidencia en .factory-recipes. Si la aplicación se interrumpe, revisar write.lock y el journal antes de intervenir; no borrar el bloqueo a ciegas. No se ejecutan comandos arbitrarios desde esta API.

## Verificación

Una aplicación 201 indica archivos íntegros y respaldos; no indica que Docker, MongoDB o el flujo del usuario funcionen. Las pruebas incluidas se ejecutan en el backend y frontend, con dependencias fijadas. Levantar el proyecto con start.cmd, iniciar sesión como Super Admin y crear un cliente, editarlo, archivarlo y reactivarlo. Management podrá consultar, no modificar. Confirmar persistencia sin eliminar volúmenes.

## Siguiente evolución

Recetas de Equipos, Tickets, bitácoras, protocolos y planificación. Evitar copiar siempre todo un proyecto: declarar dependencias entre recetas, versiones compatibles, cambios incrementales y pruebas de aceptación. Reservar el trabajo de inferencia para decisiones o funcionalidades que no cubra un catálogo; agregar gates y generación acotada más adelante.
