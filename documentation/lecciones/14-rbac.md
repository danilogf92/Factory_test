# Lección 14 — RBAC 0.7.0

AUTH identifica a una persona. RBAC decide qué puede hacer. La plantilla RBAC reutiliza AUTH y añade autorización en el backend, sin volver a escribir el sistema mediante Ollama.

## Separación de responsabilidades

- AuthService: scrypt, sesión, estado activo, versión de usuario y perfil con rol.
- MongoAuthStore: persistencia (usuarios, sesiones, roles personalizados), índice único para Super Admin y actualización por versión.
- PermissionGuard + Requires: acceso a endpoints según permisos actuales.
- AdminService: límites de administración, validación de roles, asignación y modificaciones.
- React: muestra únicamente las secciones autorizadas. Esto mejora UX, no sustituye la autorización.
- bootstrap-admin.cmd: promoción única y explícita de una cuenta ya registrada, mediante Docker local. Sin claves por defecto.

## Laboratorio

1. Actualizar el harness desde v0.6.1, iniciar npm run dev. El catálogo debe mostrar BASE, AUTH y RBAC.
2. Crear maintenance-rbac con RBAC 1.0.0. No modificar las copias AUTH.
3. Entrar en la copia, ejecutar start.cmd, abrir 21301, registrarse y comprobar dashboard User.
4. Ejecutar bootstrap-admin.cmd con el correo registrado. Volver a iniciar sesión: aparecen Usuarios y Roles y permisos.
5. Crear Admin, Management y User y validar la matriz de permisos del README generado.
6. Crear un rol personalizado de lectura, editar permisos y comprobar que la próxima solicitud al backend los respeta.
7. Desactivar una cuenta, comprobar 401 con su cookie anterior y reactivar: la cookie antigua no revive.
8. Ejecutar npm run test:compose en la raíz del harness y npm run test:rbac:live --prefix backend desde el proyecto de prueba. El smoke crea una cuenta User y verifica 401/403/200; no sustituye las comprobaciones de Super Admin reales.

**El criterio de cierre** exige las pruebas locales, Docker real saludable, promoción del administrador y navegación/operaciones autorizadas. No avanzar a CRUD 0.8.0 hasta verificarlo. RBAC de laboratorio no contiene todavía MFA, auditoría, recuperación de contraseña, paginación ni permisos de módulos de negocio.
