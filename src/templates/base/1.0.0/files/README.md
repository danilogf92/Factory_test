# Proyecto BASE — NestJS + React (plantilla 1.0.0)

Esqueleto funcional sin autenticación, roles ni módulos de negocio. Tiene únicamente salud, readiness de MongoDB/Redis y una pantalla inicial. El harness copió archivos versionados sin inferencia.

## Laboratorio Docker local

Requiere Docker Desktop con Compose y acceso a imágenes y paquetes (o caché). Desde esta carpeta, sustituya mi-proyecto por el nombre de su proyecto:

```powershell
Copy-Item .env.development.example .env.development
docker compose --env-file .env.development -p mi-proyecto -f infrastructure/compose.yml config --quiet
docker compose --env-file .env.development -p mi-proyecto -f infrastructure/compose.yml up -d --build --wait
Invoke-RestMethod http://127.0.0.1:21100/api/health
Invoke-RestMethod http://127.0.0.1:21100/api/ready
Invoke-RestMethod http://127.0.0.1:21101/api/ready
```

Abra http://127.0.0.1:21101. Solo se publican API y frontend en loopback. Los servicios MongoDB y Redis de este laboratorio no están autenticados; no utilizarlo en producción. Cambie los puertos publicados de cada proyecto si ejecuta varios a la vez. Compose utiliza volúmenes separados por nombre de proyecto.

Detener sin borrar datos:

```powershell
docker compose --env-file .env.development -p mi-proyecto -f infrastructure/compose.yml down
```

## Pruebas y compilación (Node >=22.15)

```powershell
npm ci --prefix backend --ignore-scripts
npm ci --prefix frontend --ignore-scripts
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
```

Las pruebas base no requieren bases de datos. El smoke Docker de /api/ready sí exige pings reales. Para ambiente test utilizar .env.test.example copiado como .env.test y un nombre Compose distinto; cambiar URLs/puertos según el archivo. La referencia .env.production.example no contiene secretos ni configura un despliegue productivo.

Consulte documentation/arquitectura.md. factory-project.json conserva versión y hashes originales de copia, no certifica cambios posteriores ni la ejecución.
