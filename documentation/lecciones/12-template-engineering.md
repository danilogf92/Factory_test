# Lección 12 — Template Engineering y proyectos deterministas (0.5.0)

## Objetivo

Aprender a reutilizar estructuras probadas, evitando pedir a un LLM que vuelva a escribir centenares de archivos repetitivos. La fábrica continúa siendo Node.js/CommonJS, Express y React. Los proyectos generados son NestJS/TypeScript + React/TypeScript y no una migración del harness a NestJS.

## 1. Arquitectura y responsabilidades

```mermaid
flowchart LR
    U[Usuario] -->|Nombre y versión| F[Frontend 21001]
    F -->|POST /api/projects| A[Express 21000]
    C[CLI npm run template] --> T[Template Manager]
    A --> T
    S[Catálogo BASE 1.0.0 y manifiesto SHA-256] --> T
    T -->|Copia exclusiva| P[workspace/projects/nombre]
    P --> Q[Pruebas y compilación]
    Q --> D[Smoke Docker manual]
    O[Ollama] -. no interviene .-> T
```

**Template Engineering** consiste en preparar archivos reutilizables, versionarlos, verificarlos y copiarlos de manera determinista. El modelo no elige caminos, comandos ni archivos al crear un proyecto. Esto reduce el contexto y la generación repetida. La copia no instala paquetes, no inicia servicios ni promete que el entorno pueda ejecutar el proyecto.

## 2. Estructura del catálogo

```text
src/templates/
  manager.js
  base/
    1.0.0/
      manifest.json
      files/
        backend/
          src/
            main.ts
            app.module.ts
            health/
              health.module.ts
              health.controller.ts
              health.service.ts
          Dockerfile
          package.json
          package-lock.json
          tsconfig.json
          health.check.cjs
        frontend/
          src/
            main.tsx
            health.mjs
            health.d.mts
            styles.css
          Dockerfile
          nginx.conf
          package.json
          package-lock.json
          tsconfig.json
          vite.config.ts
          health.check.mjs
          index.html
        infrastructure/compose.yml
        documentation/arquitectura.md
        README.md
        gitignore.template
        env.development.example
        env.test.example
        env.production.example
```

En la copia se mapean nombres conocidos a .gitignore, .dockerignore y .env.*.example. Así se conserva la política del actualizador que impide escribir rutas ocultas dentro del código del harness. No se distribuyen credenciales, dependencias instaladas ni dist.

El manifiesto registra cada archivo fuente con SHA-256. El manager lee y verifica todos antes de reservar el directorio. Si falla la integridad no crea el proyecto. Los hashes detectan corrupción o edición no coordinada; no son una firma ni protegen de alguien que pueda modificar tanto código como manifiesto. La publicación de una nueva plantilla debe cambiar su versión y verificarla; no modificar las versiones ya entregadas.

## 3. Versiones independientes

| Objeto | Versión | Significado |
|---|---|---|
| Learn IA Factory | 0.5.0 | Motor y API del harness |
| BASE | 1.0.0 | Catálogo inicial de archivos reproducibles |
| AUTH | futura | Autenticación funcional probada |
| RBAC | futura | Roles, permisos y administración |

BASE se diseña sin negocio, autenticación ni admin. Tiene el mínimo funcional para comprobar infraestructura: NestJS, salud, conectividad MongoDB/Redis, una pantalla React y Docker Compose. No es aún una aplicación productiva. Las siguientes plantillas deberán conservar BASE y añadir módulos mediante versiones independientes, sin reescribir los proyectos existentes.

## 4. Contrato y flujo de copia

```mermaid
sequenceDiagram
    actor U as Usuario
    participant A as API
    participant M as TemplateManager
    participant FS as Sistema de archivos
    U->>A: POST /api/projects (name, template, version)
    A->>M: create
    M->>M: Validar nombre y versión
    M->>FS: Leer y comprobar SHA-256
    M->>FS: mkdir exclusivo
    alt Ya existe
        M-->>A: 409 PROJECT_EXISTS
    else Destino nuevo
        M->>FS: Escribir archivos con wx
        M->>FS: Escribir factory-project.json al final
        M-->>A: SCAFFOLDED
        A-->>U: HTTP 201
    end
```

- GET /api/templates: catálogo BASE.
- GET /api/projects: inventario de carpetas, sin depender de la RAM de la cola.
- POST /api/projects: requiere únicamente name, template y version. Rechaza nombres reservados de Windows, rutas, otros campos y versiones desconocidas.
- La salida queda bajo workspace/projects/nombre. Si el directorio ya existe no se modifica.
- SCAFFOLDED significa que la copia registrada terminó. No significa PASSED, DEPLOYED ni que los archivos sigan intactos si el usuario los editó. factory-project.json es evidencia de la copia inicial.
- Si la publicación se interrumpe, se conserva la carpeta incompleta (UNREGISTERED); no se borra automáticamente ni se reintenta sobre ella. No es una transacción atómica contra un proceso local hostil. Ejecutar un solo escritor por proyecto.
- Si se pierde una respuesta HTTP, consultar inventario antes de intentar otra creación.

## 5. Laboratorio: del harness al proyecto nuevo

Detener Express y Vite después de terminar los trabajos anteriores. Aplicar RAR desde la raíz y mantener la configuración Ollama y Docker que ya funcionaba.

```powershell
.\cmd\update.cmd
node -p "require('./package.json').version"
node --test
npm run test:api
npm run frontend:build
npm run api:start
```

En otra terminal, npm run frontend:start. Abrir http://127.0.0.1:21001 y en Proyectos y plantillas ingresar maintenance-base. Pulse Crear proyecto BASE. Observe la carpeta y el estado Copia registrada. Repita el mismo nombre; la API debe rechazarlo con 409.

Alternativamente, sin frontend ni API en ejecución:

```powershell
npm run template -- list
npm run template -- create maintenance-base
npm run template -- projects
```

No ejecutar ambas rutas para el mismo nombre si no quiere provocar el conflicto esperado. No requiere Ollama. Puede crear una segunda copia con nombre distinto y editarla sin afectar la plantilla ni la primera copia.

## 6. Verificación del proyecto generado

```powershell
cd workspace/projects/maintenance-base
npm ci --prefix backend --ignore-scripts
npm ci --prefix frontend --ignore-scripts
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
```

Luego verificar Docker, con los puertos elegidos libres:

```powershell
Copy-Item .env.development.example .env.development
docker compose --env-file .env.development -p maintenance-base -f infrastructure/compose.yml config --quiet
docker compose --env-file .env.development -p maintenance-base -f infrastructure/compose.yml up -d --build --wait
docker compose --env-file .env.development -p maintenance-base -f infrastructure/compose.yml ps
Invoke-RestMethod http://127.0.0.1:21100/api/health
Invoke-RestMethod http://127.0.0.1:21100/api/ready
Invoke-RestMethod http://127.0.0.1:21101/api/ready
```

Abra http://127.0.0.1:21101. Esperamos UP en health, READY en readiness y ambos servicios UP. /api/health comprueba el proceso; /api/ready consulta pings reales de MongoDB y Redis. No confundir HTTP 200 de health con readiness. El frontend usa mismo origen por proxy.

Si falla readiness, revisar los contenedores del proyecto (no los del harness). Ejemplo: docker compose --env-file .env.development -p maintenance-base -f infrastructure/compose.yml logs backend. No publicar MongoDB/Redis, no borrar volúmenes ni modificar el Docker de Ollama.

El proyecto generado dispone de .env.test.example para un proyecto Compose separado, y .env.production.example como referencia para un despliegue futuro. El laboratorio utiliza redes privadas y no autentica MongoDB/Redis. No es una configuración de producción. Los tags Docker no están fijados por digest; el lockfile sí fija las dependencias npm.

## 7. Ejercicio

1. Crea una copia desde la interfaz con Ollama detenido (solamente si no hay trabajos en curso) o usa el CLI sin consultar el modelo.
2. Abre factory-project.json. ¿Por qué tiene SHA-256? ¿Por qué no prueba que el código funcione?
3. Compara dos copias. Cambia un README de una copia y confirma que la otra no cambia.
4. Verifica health y readiness. ¿Qué diferencia hay entre un proceso vivo y un servicio listo?
5. Intenta crear nuevamente el mismo nombre. ¿Por qué es importante el rechazo 409?
6. Si las pruebas y Docker pasan, inicializa Git dentro de la copia de forma independiente. El harness ignora workspace/projects; no necesita subir tus proyectos.

## 8. Criterios de cierre

- Catálogo, copia sin inferencia, no sobrescritura, hashes y rechazo de rutas probados.
- Backend NestJS y frontend React compilados y comprobados.
- Docker real, ambas dependencias UP y pantalla accesible en Windows: verificar localmente antes de avanzar a AUTH.
