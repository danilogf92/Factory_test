# Proyecto RBAC — NestJS + React 1.0.0

Plantilla educativa independiente de AUTH 1.0.1. Incluye autenticación, dashboard, administración de cuentas, permisos del backend y navegación según permisos. MongoDB guarda usuarios, roles personalizados y sesiones; Redis conserva su comprobación de readiness. No requiere Ollama.

## Arranque automático (Windows)

Desde esta carpeta, con Docker Desktop iniciado:

```cmd
.\start.cmd
```

Abra **http://127.0.0.1:21301**, API en 21300. MongoDB y Redis quedan privados. El script valida Compose, conserva .env.development y los volúmenes, y espera los cuatro servicios. Para detener sin borrar datos: `.\stop.cmd`. Si ejecuta varias copias RBAC simultáneas, asigne puertos distintos en .env.development; la cookie usa el puerto backend como namespace.

## Crea tu Super Admin

No hay credenciales predeterminadas. El registro público siempre crea **User**.

1. Registra tu cuenta desde la interfaz con correo y contraseña.
2. Desde esta carpeta ejecuta una sola vez:

```cmd
.\bootstrap-admin.cmd tu-correo@example.test
```

El comando local autorizado promueve una cuenta User activa ya registrada; no recibe ni imprime contraseña. La operación solo permite un Super Admin (índice parcial único MongoDB). Si ya existe uno, se rechaza otra promoción. Cierra sesión e inicia sesión nuevamente; el cambio invalidó tu sesión anterior. **Conserva el acceso a esta cuenta**, no hay recuperación de contraseña todavía. La administración web no puede promover, desactivar ni editar el Super Admin. Este procedimiento es únicamente para el laboratorio local y presupone acceso confiable a Docker.

## Roles y permisos

| Rol | dashboard:read | users:read | users:write | roles:read | roles:write |
|---|---|---|---|---|---|
| Super Admin | Sí | Sí | Sí | Sí | Sí |
| Admin | Sí | Sí | Sí | Sí | No |
| Management | Sí | Sí | No | No | No |
| User | Sí | No | No | No | No |

Super Admin crea/edita Admin, Management, User y roles personalizados; Admin solo crea/edita Management, User y roles personalizados. Ningún administrador puede cambiar su propia cuenta desde la administración. El correo es inmutable; se pueden editar nombre, rol y estado. No se eliminan cuentas. Un cambio administrativo invalida las sesiones anteriores incluso al reactivar. Los roles de sistema son inmutables. El Super Admin puede crear/editar roles personalizados con permisos de lectura (dashboard obligatorio; users, roles opcionales). No hay borrado de roles ni delegación de escritura administrativa a roles personalizados en esta versión. Los cambios de permisos se comprueban en cada solicitud, no solo en el menú.

## Pruebas

```cmd
npm ci --prefix backend --ignore-scripts
npm ci --prefix frontend --ignore-scripts
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
```

Las pruebas HTTP NestJS usan una implementación en memoria del contrato de almacenamiento. No equivalen a probar MongoDB real. Para verificar Docker, readiness y las prohibiciones de User desde la interfaz HTTP:

```cmd
npm run test:rbac:live --prefix backend
```

El smoke crea una cuenta User única y cierra su sesión; conserva la cuenta. Recomendamos ejecutarlo en ambiente de test (copie .env.test.example como .env.test y use proyecto Compose independiente, puertos 21302/21303; configure AUTH_TEST_URL=http://127.0.0.1:21303). Prueba manual adicional: crea Admin, Management y User desde Super Admin, inicia sesión en cada cuenta, verifica el menú y que no puedan concederse roles superiores; desactiva una cuenta y comprueba que pierde la sesión. Crea un rol personalizado con users:read, asigna a una cuenta, elimina ese permiso del rol y verifica 403 en su siguiente solicitud.

## Límites

Laboratorio local; no producción. Se conservan scrypt, cookies HttpOnly SameSite, token opaco con SHA-256 y expiración. Authorization se evalúa server-side mediante guard de NestJS. Límite de listado de cuentas: 200; sin paginación todavía. No hay recuperación de contraseña, auditoría central, MFA, migración de cuentas AUTH antiguas ni permisos de negocio. Cree una copia RBAC nueva; no sustituya los archivos de un proyecto AUTH existente. No se incluye acceso remoto, HTTPS ni bases de datos autenticadas.

Consulte documentation/arquitectura.md. factory-project.json registra la copia, no certifica despliegue ni pruebas.
