# Customers CRUD 1.0.0

Receta incremental para RBAC 1.0.0. Añade clientes con nombre, identificación, correo, teléfono, estado y versión de concurrencia. No elimina datos físicamente; PATCH permite archivar/reactivar.

- Super Admin y Admin: lectura y escritura.
- Management: lectura; User: sin acceso.
- Los roles personalizados pueden recibir customers:read.
- GET /api/admin/customers?page=1, GET /api/admin/customers/:id, POST /api/admin/customers, PATCH /api/admin/customers/:id (version obligatoria).
- Colección MongoDB customers, paginación de 25, sin migración destructiva.
- Tras aplicar la receta, ejecutar start.cmd en el proyecto para reconstruir los servicios y conservar los volúmenes. En el entorno de pruebas, ejecutar npm test en backend y frontend después de instalar las dependencias fijadas, y npm run build en frontend.
- Verificar acceso, crear cliente de prueba, editarlo, archivarlo y reactivarlo. Verificar que Management solo pueda consultar.
- Laboratorio local; no se declara listo para producción.
