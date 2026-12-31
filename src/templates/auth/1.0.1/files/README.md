# Proyecto AUTH — NestJS + React (plantilla 1.0.1)

Proyecto educativo local basado en BASE, con cuentas persistentes en MongoDB, registro, inicio de sesión, perfil privado y cierre de sesión. Redis conserva su comprobación de readiness. No utiliza IA para generar ni autenticar usuarios. No contiene usuarios, claves predeterminadas, roles ni permisos.

## Iniciar todo con un comando (Windows)

Desde esta carpeta, con Docker Desktop iniciado:

```powershell
.\start.cmd
```

El script conserva .env.development si ya existe; crea el archivo desde el ejemplo si falta, valida Compose y levanta los cuatro servicios. Abra **http://127.0.0.1:21201** (API 21200). Para detener sin borrar datos: `.\stop.cmd`.

Si ejecuta dos proyectos AUTH a la vez, asigne puertos distintos en .env.development antes de iniciarlos. El nombre Compose corresponde al nombre de la carpeta; los volúmenes son propios de cada proyecto. La cookie incluye el puerto del backend para no colisionar entre proyectos con puertos distintos. USE siempre la misma dirección (127.0.0.1 o localhost) para conservar la sesión.

También puede usar Compose directamente: copie .env.development.example como .env.development y ejecute desde la raíz:

```powershell
docker compose --env-file .env.development -p mi-proyecto -f infrastructure/compose.yml up -d --build --wait
```

## Prueba funcional

1. Abra la interfaz. Compruebe API, MongoDB y Redis disponibles.
2. Pulse Registrarme. Ingrese nombre, correo propio de laboratorio y contraseña de al menos 12 caracteres (máximo 128 bytes).
3. Inicie sesión con esa cuenta; debe aparecer su correo y nombre.
4. Recargue la página: el perfil se vuelve a verificar con el backend.
5. Cierre sesión; recargue: debe volver a la pantalla de acceso.
6. Intente iniciar sesión con una contraseña incorrecta: debe ser rechazada.
7. Detenga y reinicie con los scripts: la cuenta continúa en el volumen MongoDB.

## Pruebas automatizadas (Node >=22.15)

```powershell
npm ci --prefix backend --ignore-scripts
npm ci --prefix frontend --ignore-scripts
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
```

Las pruebas HTTP NestJS usan un almacén de prueba en memoria; comprueban también que el adaptador MongoDB real devuelve 503 sin configuración. No son una prueba de persistencia real. El smoke siguiente exige los contenedores y pings reales, crea una cuenta de prueba única y la conserva sin sesión en la base. Preferiblemente utilice un proyecto Compose de test separado y .env.test.example (puertos 21202/21203 con nombre distinto):

```powershell
$env:AUTH_TEST_URL = "http://127.0.0.1:21203"
npm run test:live --prefix backend
```

Para ejecutar sobre desarrollo, omita AUTH_TEST_URL (21201). No se borra ningún dato.

## Límites y seguridad

- bcrypt/JWT no son necesarios: contraseña con scrypt + salt aleatorio; sesión opaca de 256 bits, solo su SHA-256 guardado en MongoDB, 8 horas de duración y TTL. Cookie HttpOnly, SameSite=Strict, no localStorage.
- Endpoints locales protegidos por Host/Origin y encabezado personalizado en POST. No se activa CORS. El perfil solo se devuelve con una sesión válida. El rate limit sencillo limita a 20 operaciones por minuto y 2 simultáneas por proceso, no es distribuido.
- HTTP loopback para el laboratorio; Secure opcional mediante AUTH_COOKIE_SECURE=true para un despliegue HTTPS futuro. La política local rechaza dominios externos. .env.production.example es una referencia, **no** un despliegue productivo. MongoDB y Redis quedan privados pero no autenticados en Compose. Falta HTTPS, autenticación de bases de datos, recuperación/verificación de correo y controles de producción.
- Roles, permisos, administración y RBAC: siguiente plantilla. No instalar AUTH sobre una copia BASE existente; generar una copia nueva.
