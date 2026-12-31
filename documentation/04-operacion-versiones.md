# 04 — Operación Windows, Git y actualizaciones

## Requisitos y comandos

Node.js >=22.15.0 (la práctica original usa 25.4.0), Git, Docker Desktop y el contenedor Ollama compartido. No se requieren dependencias npm externas. La imagen node:22-alpine debe estar instalada; el ejecutor no descarga imágenes automáticamente.

```powershell
node --version
docker ps
Invoke-RestMethod http://127.0.0.1:20006/api/tags
docker image ls
node --test
```

Para diagnosticar fetch failed, no reiniciar el contenedor compartido sin verificar tareas de la fábrica. Inspeccionar docker stats --no-stream, docker exec ai-factory-ollama-1 ollama ps y docker logs --tail 30 ai-factory-ollama-1. El endpoint /api/tags tardó hasta 16.5 s en los registros del usuario; la causa de la desconexión aún no está demostrada. Para un error interno, usar console.dir(error,{depth:5}). No se cambió el timeout de inferencia en esta versión.

## Publicación inicial en Git

El archivo recibido ya tiene una carpeta .git, pero los archivos del proyecto aparecen como no rastreados en la copia analizada. La entrega no incluye .git ni cambia remotos. Extraer el paquete de incorporación en la raíz existente, revisar el diff y ejecutar:

```powershell
git status
git add README.md CHANGELOG.md package.json .gitignore src tests verification documentation cmd workspace/calculator.js workspace/factorial.js workspace/generated-calculator.js
git diff --cached --stat
git commit -m "feat: release Learn IA Factory v0.1.0"
git tag -a v0.1.0 -m "Baseline educativo"
git remote -v
```

Si ya existe v0.1.0, no volver a crear el tag. Confirmar rama, remoto y autorización antes de git push; no se ha hecho push desde esta entrega. Elegir una licencia si se publicará para terceros. Los candidatos y paquetes de actualización quedan ignorados; los tres ejemplos existentes sí se pueden versionar.

## Actualizaciones incrementales

```text
cmd/
  update.cmd
  update.js
  rar-store.js
  pack-update.js
  Learn_IA_FACTORY_update_v0.1.1.rar  # ejemplo de futura entrega
  backups/                          # generado, ignorado
  applied/                          # paquetes aplicados, ignorado
```

1. Guardar los cambios locales o hacer commit antes de aplicar. Cerrar procesos que ejecuten código del proyecto mientras se actualiza.
2. Colocar un único paquete RAR generado para Learn IA Factory dentro de cmd/.
3. Desde la raíz: `./cmd/update.cmd` en PowerShell (también `cmd\\update.cmd` en CMD). Desde cmd/: `.\\update.cmd`.
4. El actualizador comprueba la versión inicial, nombre y contenido, manifiesto SHA-256, rutas permitidas y ausencia de enlaces simbólicos en las rutas de destino.
5. Guarda respaldo de todos los archivos que reemplazará en cmd/backups/<sesion>/, con sufijo .bak y journal.json.
6. Crea o reemplaza exclusivamente archivos enumerados, ejecuta node --test y acepta solo un resumen no vacío con todas las pruebas aprobadas.
7. Si falla la regresión, revierte archivos reemplazados y retira archivos nuevos de la actualización. No borra directorios vacíos residuales. Si todo pasa, conserva respaldo y mueve el paquete a cmd/applied/.
8. Ejecutar las verificaciones live que correspondan (Docker/Ollama), revisar git diff y crear el commit/tag de la nueva versión.

```mermaid
flowchart TD
    A["RAR en cmd/"] --> B["Validar versión / manifiesto / SHA-256"]
    B --> C["Respaldar archivos afectados"]
    C --> D["Crear o reemplazar"]
    D --> E["node --test"]
    E -->|Aprobado| F["Conservar cambios y archivar RAR"]
    E -->|Fallido| G["Restaurar respaldo y retirar nuevos"]
    B -->|Inválido| H["No modificar"]
```

Si hay más de un archivo RAR elegible, indicar el nombre explícitamente: `./cmd/update.cmd Learn_IA_FACTORY_update_v0.1.1.rar`. No se aplica por orden de fecha ni se saltan versiones.

## Formato y empaquetado

Los paquetes incrementales usan RAR4 auténtico, modo store (sin compresión, sin directorios físicos, sin cifrado) y manifiesto update-manifest.json. No son archivos ZIP renombrados. El lector restringido no acepta RAR5, archivos comprimidos comunes de WinRAR ni otros tipos de entradas; la entrega inicial se extrae manualmente mediante WinRAR/7-Zip compatible, no por update.cmd.

Para preparar una futura versión, crear un directorio temporal que contenga únicamente los archivos nuevos/modificados y un package.json con la versión objetivo (no la carpeta entera). Ejemplo:

```powershell
node cmd/pack-update.js 0.1.0 0.1.1 update-files cmd/Learn_IA_FACTORY_update_v0.1.1.rar
```

El paquete contiene rutas relativas como src/..., tests/..., verification/..., documentation/..., package.json, CHANGELOG.md, README.md y, cuando corresponda, módulos del actualizador. El launcher update.cmd requiere sustitución manual si alguna versión futura lo cambia. No se admiten operaciones de borrado ni actualización de .git, workspace, .env, node_modules o archivos arbitrarios. No se aplica la actualización si la versión instalada no corresponde a from. SHA-256 verifica integridad, no identidad del autor: aplicar únicamente paquetes de confianza. Las pruebas ejecutan código del paquete.

## Recuperación ante interrupciones

No cerrar el proceso durante una actualización. El rollback automático funciona ante errores capturados, no ante terminación eléctrica o forzada. Si aparece cmd/.update.lock después de una interrupción, confirmar que no existe otro actualizador activo; consultar el journal y respaldos, restaurar los archivos .bak a las rutas originales y retirar exclusivamente los archivos nuevos anotados, luego retirar el lock manualmente. No borrar respaldos sin verificar la recuperación. Si el backup está incompleto, usar Git o la copia previa. La actualización no sustituye una copia de seguridad ni garantiza la ejecución contra cambios concurrentes.

## Diagnóstico adicional en 0.1.1

Ejecutar node src/examples/ollama-health-demo.js para verificar la sonda HEAD sin inferencia. Agregar --inferir para una consulta pequeña. OLLAMA_URL permite cambiar el destino sin editar código; se conserva el puerto original. Consultar la lección 07. Las versiones de las plantillas futuras serán independientes de la fábrica.

## 0.1.2: configuración propia del equipo

Una vez actualizado, ejecutar `npm run ollama:config -- set windows` si se usa Ollama nativo o `npm run ollama:config -- set docker` si se usa el contenedor. Para ver la configuración efectiva, `npm run ollama:config -- show`. En PowerShell, `Remove-Item Env:OLLAMA_URL -ErrorAction SilentlyContinue` elimina una antigua sobrescritura de la sesión. Si npm.ps1 está restringido, usar npm.cmd con los mismos argumentos.

No subir .ollama.local.json, sus temporales, paquetes RAR, respaldos ni candidatos temporales a Git. Revisar git diff --cached antes de cada commit. El archivo local no forma parte del paquete. El actualizador de 0.1.2 admite los archivos de infraestructura permitidos en la lección 08 para futuras versiones.

## 0.2.0: operación de runners

Los contenedores son temporales; no hay servidor adicional. infrastructure/scripts/status.cmd lista el proyecto y stop.cmd recibe un nombre exacto, valida identidad y etiqueta antes de limpiar por ID. Consulte infrastructure/README.md y la lección 09.

## 0.3.0: primera dependencia npm

El RAR no incorpora node_modules. Ejecutar npm run api:install (npm ci en src/api), luego npm run test:api y npm run api:start. Commit del lockfile src/api/package-lock.json, no node_modules. API 21000 local; comprobar tareas antes de cerrar la terminal.


## Frontend 0.4.0

Para 0.4.0 detener Express después de finalizar trabajos, actualizar, instalar frontend:install, reiniciar API y abrir frontend:start en otra terminal. Ollama y Docker permanecen disponibles. Ver [instalación](lecciones/11-frontend-react.md).


## Template Engineering 0.5.0

La v0.5.0 mantiene el RAR incremental. Detener API y Vite tras concluir tareas; los proyectos generados no son parte de la actualización y permanecen en workspace/projects. Ver [operación](lecciones/12-template-engineering.md).
