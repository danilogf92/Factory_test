# Learn IA Factory — v0.8.1

Proyecto educativo para aprender **Harness Engineering** con JavaScript, Node.js, Ollama y Docker, desde cero hasta un agente de programación con reparación basada en pruebas reales.

## Iniciar API y frontend juntos (0.6.0)

Desde la raíz, ejecuta `npm run dev` o `.\infrastructure\scripts\start-factory.cmd`.
Instala las dependencias fijadas si faltan, inicia Express en 21000 y Vite en 21001, comprueba plantillas y recetas por HTTP directo y a través del proxy. No detiene procesos ajenos ni modifica Ollama. Ctrl+C finaliza ambos servicios propios.

Abrir http://127.0.0.1:21001. Los comandos independientes anteriores siguen disponibles.

## Inicio rápido

Requisitos: Node.js 22.15+ (desarrollo original 25.4), Docker con la imagen local `node:22-alpine`, y Ollama accesible en el perfil seleccionado (Docker 20006, Windows 20007 o nativo estándar 11434). El CLI no requiere paquetes npm. La API Express se instala con npm run api:install (ver lección 10).

```powershell
node --test
npm run demo:sandbox
npm run ollama:config -- show
# Si se usa la aplicación Ollama estándar en el puerto 11434:
# npm run ollama:config -- set native
# Seleccionar si se usa Ollama nativo de Windows:
npm run ollama:config -- set windows
node src/examples/ollama-health-demo.js --inferir
node src/examples/run-tests-demo.js
node src/examples/repair-code-demo.js
```

La última prueba necesita inferencia local. La versión 0.1.1 detecta y clasifica fallos de Ollama; no garantiza la disponibilidad del servicio ni reanuda automáticamente una ejecución.

## Documentación en español

- [Índice y ruta de aprendizaje](documentation/README.md)
- [Arquitectura y diagramas](documentation/01-arquitectura.md)
- [Módulos y código](documentation/02-componentes.md)
- [Pruebas, herramientas y reparación](documentation/03-verificacion.md)
- [Instalación, Git y actualizaciones](documentation/04-operacion-versiones.md)
- [Estado, evidencias y próximos pasos](documentation/05-estado.md)
- [Guía de contratos](documentation/06-contratos.md)
- [Lección 07: recuperación de infraestructura](documentation/lecciones/07-recuperacion-infraestructura.md)

- [Lección 08: proveedores Ollama](documentation/lecciones/08-proveedores-ollama.md)

- [Lección 09: Docker Runners](documentation/lecciones/09-docker-runners.md)
- [Infraestructura](infrastructure/README.md)

- [Lección 10: API REST Express](documentation/lecciones/10-api-express.md)

## API local (0.3.0)

```powershell
npm run api:install
npm run test:api
npm run api:start
```

Desde otra terminal: `npm run api:demo` o `npm run api:demo -- --factorial`. API en 127.0.0.1:21000; tareas en memoria, sin autenticación ni acceso remoto.

## Frontend React (0.4.0)

Con la API Express iniciada y Ollama accesible, en otra terminal:

```powershell
npm run frontend:install
npm run frontend:build
npm run frontend:start
```

Abrir http://127.0.0.1:21001. Consulta, reparación factorial, cola e historial de intentos. [Lección 11: React, observabilidad y control](documentation/lecciones/11-frontend-react.md).

## Plantillas y proyectos (0.5.0)

Desde el frontend en 21001, sección Proyectos y plantillas, o mediante CLI:

```powershell
npm run template -- list
npm run template -- create maintenance-base
npm run template -- projects
```

Copia determinista BASE 1.0.0 a workspace/projects/maintenance-base. No instala dependencias ni inicia Docker. Sigue el README de la copia para comprobar NestJS, React, MongoDB y Redis. [Lección 12: Template Engineering](documentation/lecciones/12-template-engineering.md).

## Plantilla AUTH (0.6.0)

En **Proyectos y plantillas**, elige **AUTH 1.0.1**, introduce un nombre nuevo y crea el proyecto. Alternativa:

```powershell
npm run template -- create maintenance-auth auth
```

En la copia generada, `start.cmd` inicia los cuatro contenedores con Docker Desktop. Abre http://127.0.0.1:21201. Registra una cuenta y comprueba login, perfil y logout. La copia no se inicia automáticamente desde el catálogo: debe confirmar la creación de contenedores con el script del proyecto, y SCAFFOLDED significa copia, no ejecución verificada. La plantilla BASE permanece intacta.

- [Lección 13: AUTH](documentation/lecciones/13-auth.md).

## Corrección de Compose (0.6.1)

AUTH 1.0.0 contenía una línea YAML inválida. Las copias nuevas usan AUTH 1.0.1. Para reparar una copia existente sin regenerar ni borrar datos, desde la raíz:

```powershell
npm run template -- repair-auth maintenance-auth
npm run test:compose
```

El comando de reparación sustituye exclusivamente el bloque defectuoso conocido y guarda el Compose original como compose.yml.v0.6.0.bak. Si ya está corregido, no escribe. La identidad de copia original se conserva. `test:compose` usa Docker Compose config --quiet para validar plantillas en copias temporales sin levantar servicios.

## Plantilla RBAC (0.7.0)

En Proyectos y plantillas elige RBAC 1.0.0, o usa `npm run template -- create maintenance-rbac rbac`. El proyecto es independiente de BASE y AUTH. En la carpeta generada ejecuta `start.cmd` y abre http://127.0.0.1:21301. Registra una cuenta User y ejecuta `bootstrap-admin.cmd tu-correo@example.test` en esa misma carpeta para crear el único Super Admin. Luego inicia sesión nuevamente. Incluye dashboard, administración de usuarios y roles, permisos en backend y menú dinámico.

- [Lección 14: RBAC](documentation/lecciones/14-rbac.md).

## Actualizaciones

Coloca un único paquete `Learn_IA_FACTORY_update_vX.Y.Z.rar` suministrado para el proyecto en `cmd/` y ejecuta:

```powershell
.\cmd\update.cmd
```

Se comprueba la versión inicial, se validan los archivos y sus hashes, se respaldan los originales, se aplica la actualización y se ejecutan las pruebas de regresión. No se elimina `workspace/` ni `.git/`. Consulta la guía antes de actualizar.

## Licencia

No se ha asignado una licencia en esta versión. El propietario debe decidirla antes de distribuir el proyecto públicamente.

## Diagnóstico de Ollama (0.7.1)

El panel muestra el origen configurado y el código de error cuando la sonda falla. El catálogo se actualiza cada 15 s tras cada consulta completada, incluso si Ollama se inicia después de la fábrica. No se cambia automáticamente la instancia ni se inicia o descarga ningún modelo. Si hay un inventario vacío, comprobar la carpeta de modelos de esa instancia. La variable OLLAMA_URL sigue teniendo prioridad.

Prueba desde PowerShell: `curl.exe --max-time 5 http://127.0.0.1:20006/api/tags`, en 20007 y en 11434. Guarda el perfil que responda con tus modelos: `npm run ollama:config -- set docker`, `set windows` o `set native`.

## Recetas de desarrollo (0.8.0)

Una plantilla crea un proyecto nuevo; una receta incorpora una funcionalidad a un proyecto existente. En **Recetas → Recetas de desarrollo**, selecciona Gestión de clientes 1.0.0 y un proyecto RBAC 1.0.0. Genera la vista previa, revisa los archivos y aplica solo si no hay conflictos. No se usa Ollama para copiar código repetitivo.

La receta preserva el resto del proyecto, verifica SHA-256, registra respaldo de los originales en `.factory-recipes/tx-.../backup` y no sobrescribe cambios incompatibles ni vuelve a aplicar una receta ya registrada. No modificar archivos simultáneamente desde otro editor/proceso durante la aplicación. Una interrupción puede conservar el bloqueo; no borrarlo sin revisar el journal.

La aplicación confirma integridad de archivos, **no** despliegue ni aceptación funcional de tu proyecto. Después de aplicar, inicia el proyecto con su `start.cmd` para reconstruir imágenes sin eliminar volúmenes; verifica Clientes con el usuario Super Admin. Consulte [lección 15](documentation/lecciones/15-recipe-engineering.md).

## Interfaz 0.8.1

La aplicación Learn IA Factory en el puerto 21001 ahora distribuye el trabajo en cinco vistas: Resumen, Ejecuciones, Proyectos, Recetas y Sistema. El menú lateral permite cambiar de vista sin reiniciar el backend ni descartar los formularios. La navegación mantiene la sección en el hash de la URL; el tema se elige según el sistema y se puede cambiar desde el menú, conservando la preferencia en el navegador. En Sistema se muestra el inventario de Ollama y su diagnóstico. No se modificaron las plantillas ni las recetas existentes ni la interfaz del proyecto de mantenimiento en 21301.

Pruebas: `npm test`, `npm run test:api`, `npm run test:ui` y `npm run frontend:build`. test:ui renderiza componentes React reales mediante SSR de Vite; no simula clics ni sustituye la prueba en navegador.
