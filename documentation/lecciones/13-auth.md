# Lección 13 — AUTH y arranque de servicios (0.6.0)

**Objetivo educativo:** reemplazar generación repetida de autenticación por una plantilla versionada, sin solicitar a un modelo un sistema de seguridad de cero. AUTH 1.0.1 (hotfix de Compose) es una copia independiente de BASE 1.0.0; nunca modifica los proyectos existentes.

## Flujo del harness

```mermaid
flowchart LR
  U[Usuario] --> F[React 21001]
  F --> A[Express 21000]
  A --> T[Template Manager]
  T --> B[BASE 1.0.0]
  T --> C[AUTH 1.0.1]
  C --> P[Proyecto nuevo con hashes]
  P --> D[start.cmd: Docker Compose]
  D --> Q[Pruebas HTTP reales]
```

La API no ejecuta los contenedores al crear un proyecto. Esto mantiene separados copiar archivos, instalar y verificar. El usuario inicia el proyecto nuevo con un solo script. El harness se inicia con npm run dev, que valida la disponibilidad de los puertos, inicia ambos procesos y comprueba el catálogo por proxy. Si uno falla, detiene sus procesos hijos; jamás mata un proceso preexistente. Ollama conserva su configuración y no es una dependencia de la copia.

## Flujo de autenticación

```mermaid
sequenceDiagram
  participant R as React
  participant N as NestJS
  participant M as MongoDB
  R->>N: POST register
  N->>N: Validar y derivar hash scrypt
  N->>M: Insertar usuario único
  N-->>R: 201 perfil sin contraseña
  R->>N: POST login
  N->>M: Buscar usuario
  N->>N: Verificar hash y generar token aleatorio
  N->>M: Guardar hash del token y vencimiento
  N-->>R: 200 Set-Cookie HttpOnly
  R->>N: GET me (cookie)
  N->>M: Consultar sesión vigente y usuario
  N-->>R: 200 perfil
  R->>N: POST logout
  N->>M: Eliminar sesión
  N-->>R: 204 cookie eliminada
```

## Módulos importantes

- contracts.ts: contrato de almacenamiento y perfil público.
- password.ts: salt aleatorio, scrypt, comparación constante.
- mongo-auth.store.ts: índices de correo y TTL, conexión diferida y errores 503.
- auth.service.ts: validación explícita, límites de trabajo, credenciales, sesiones y revocación.
- auth.controller.ts + local-request.ts: rutas HTTP, cookie HttpOnly, origen local y protección de POST.
- AuthPanel.tsx + auth.mjs: formularios, información de sesión tras recargar, errores y logout, sin guardar contraseña o sesión en localStorage.
- auth.check.cjs / auth.check.mjs: pruebas deterministas sin Ollama. auth.live.cjs verifica servicios reales cuando Docker está disponible.

## Laboratorio

1. Conserva tu v0.5.0, termina trabajos en curso y cierra los procesos Express/Vite anteriores. Aplica el RAR de actualización con cmd/update.cmd.
2. Ejecuta npm run dev. Abre 21001, elige AUTH 1.0.1 y crea maintenance-auth. Comprueba el inventario y factory-project.json. También puedes usar npm run template -- create maintenance-auth auth, sin necesidad de UI.
3. En workspace/projects/maintenance-auth ejecuta start.cmd (Docker Desktop iniciado), abre 21201 y sigue el README generado.
4. Comprueba cuenta nueva, error de contraseña, perfil tras recarga, logout y rechazo de acceso. Ejecuta npm run test:live --prefix backend desde la copia, preferiblemente en ambiente test (ver su README). El smoke crea una cuenta sin eliminar datos.
5. Intenta repetir el nombre del proyecto; espera 409 y archivos intactos.
6. Pregunta de diseño: ¿por qué se guarda el hash del token y no el token? ¿Por qué un índice TTL no sustituye comprobar la expiración?

## Próximo paso

RBAC (0.7.0): roles, permisos y guardas del backend. No confundir AUTH con autorización. No está implementado todavía. No usar este laboratorio como sistema de identidad en producción.
