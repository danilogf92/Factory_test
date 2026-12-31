# Learn IA Factory — v0.3.0

Proyecto educativo para aprender **Harness Engineering** con JavaScript, Node.js, Ollama y Docker, desde cero hasta un agente de programación con reparación basada en pruebas reales.

## Inicio rápido

Requisitos: Node.js 22.15+ (desarrollo original 25.4), Docker con la imagen local `node:22-alpine`, y Ollama accesible en el perfil seleccionado (Docker 20006 o Windows 20007). El CLI no requiere paquetes npm. La API Express se instala con npm run api:install (ver lección 10).

```powershell
node --test
npm run demo:sandbox
npm run ollama:config -- show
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

## Actualizaciones

Coloca un único paquete `Learn_IA_FACTORY_update_vX.Y.Z.rar` suministrado para el proyecto en `cmd/` y ejecuta:

```powershell
.\cmd\update.cmd
```

Se comprueba la versión inicial, se validan los archivos y sus hashes, se respaldan los originales, se aplica la actualización y se ejecutan las pruebas de regresión. No se elimina `workspace/` ni `.git/`. Consulta la guía antes de actualizar.

## Licencia

No se ha asignado una licencia en esta versión. El propietario debe decidirla antes de distribuir el proyecto públicamente.
