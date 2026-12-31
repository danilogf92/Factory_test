# Arquitectura RBAC
```mermaid
flowchart LR
  R[React: menú según permisos] --> N[NestJS]
  N --> A[AuthService]
  N --> G[PermissionGuard]
  G --> A
  G --> C[AdminController]
  C --> S[AdminService]
  S --> M[(MongoDB: usuarios, sesiones, roles)]
  A --> M
  N --> H[HealthModule]
  H --> M
  H --> Redis[(Redis)]
```

Una cookie válida no da acceso administrativo por sí sola. PermissionGuard verifica sesión, estado activo, versión del usuario y permisos actuales antes del controlador. La versión del usuario aumenta ante cambios administrativos; sesiones previas quedan invalidadas. La actualización de usuario filtra por versión previa para impedir perder cambios concurrentes. Las funciones administrativas verifican límites de asignación y no permiten alterar el Super Admin ni autopromoverse.

| HTTP | Permiso |
|---|---|
| GET /api/admin/dashboard | dashboard:read |
| GET /api/admin/users | users:read |
| POST /api/admin/users | users:write + límite de rol |
| PATCH /api/admin/users/:id | users:write + límite de rol |
| GET /api/admin/roles | roles:read |
| POST /api/admin/roles | roles:write |
| PATCH /api/admin/roles/:id | roles:write |

401: falta sesión válida. 403: sesión sin permiso o política de origen/acción incumplida. 400: contrato inválido. 409: conflicto. 503: almacén no disponible. Los POST y PATCH requieren JSON y X-Auth-Request: 1. No se habilita CORS. Los roles personalizados no admiten permisos de escritura, ni se pueden editar roles de sistema. MongoDB real, Docker y la operación de bootstrap requieren validación en el equipo objetivo.
