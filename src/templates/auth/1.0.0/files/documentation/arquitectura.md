# Arquitectura AUTH
```mermaid
flowchart LR
  U[Usuario] --> F[React y Nginx]
  F -->|JSON + cookie HttpOnly| N[NestJS]
  N --> A[AuthController]
  A --> S[AuthService]
  S --> P[scrypt y SHA-256]
  S --> M[MongoAuthStore]
  M --> D[(MongoDB: users y sessions)]
  N --> H[HealthModule]
  H --> D
  H --> R[(Redis)]
```
El controlador valida el contrato HTTP, el servicio controla credenciales y sesiones, el adaptador implementa persistencia. El índice único de correo evita duplicados concurrentes. Las sesiones vencen aunque MongoDB todavía no haya ejecutado su limpieza TTL; el servicio verifica la fecha. Ninguna contraseña ni token en texto plano se devuelve al frontend.

## Contrato
| Ruta | Retorno | Fallos esperados |
|---|---|---|
| POST /api/auth/register | 201 y perfil público | 400, 403, 409, 429, 503 |
| POST /api/auth/login | 200, perfil y cookie | 400, 401, 403, 429, 503 |
| GET /api/auth/me | 200 y perfil | 401, 503 |
| POST /api/auth/logout | 204, revoca y borra cookie | 403, 503 |

La interfaz utiliza la misma URL de origen: Vite o Nginx redirigen /api a NestJS. No hay roles ni permisos. El proyecto sigue siendo un laboratorio local. Redis se verifica en readiness, pero la persistencia de autenticación utiliza MongoDB únicamente.
