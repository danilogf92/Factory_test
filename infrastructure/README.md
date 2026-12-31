# Infraestructura 0.2.0

El harness se ejecuta en Windows y crea contenedores Linux de vida corta. Ollama permanece en Windows 20007 (o Docker 20006, según perfil). No se monta el socket de Docker en un contenedor ni se publican puertos en los runners.

Requisitos: Docker Desktop en modo Linux y la imagen local node:22-alpine. Verificar con `docker image inspect node:22-alpine`. No se descarga una imagen automáticamente. Si falta, el usuario puede decidir descargarla explícitamente con `docker pull node:22-alpine`.

- `infrastructure\scripts\start.cmd`: laboratorio real de seis controles, no inicia un servicio persistente.
- `infrastructure\scripts\status.cmd`: lista los contenedores etiquetados del runner.
- `infrastructure\scripts\stop.cmd`: recibe el nombre exacto de un runner propio; confirma identidad y etiqueta antes de eliminar por ID. No elimina indiscriminadamente.
- `docker compose -f infrastructure/compose.yaml config`: valida el laboratorio declarativo.
- `docker compose -f infrastructure/compose.yaml run --rm --no-deps sandbox-check`: sonda fija de Node y usuario. No sustituye al runner con presupuesto temporal.

No se requiere un Dockerfile nuevo para una imagen base ya instalada; el Dockerfile del harness se incorporará cuando exista el servicio Express. Los contenedores de la otra fábrica nunca se reinician aquí.


## Corrección 0.2.1

Se desactiva explícitamente la compresión de logs para permitir un solo archivo rotado con el driver local. No se altera el daemon ni se amplía el presupuesto. Ejecutar realmente la sonda Compose y el laboratorio sandbox para validar compatibilidad con Docker Desktop.
