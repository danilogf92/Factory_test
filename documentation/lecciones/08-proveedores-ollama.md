# Lección 08 — Configuración y proveedores de inferencia (0.1.2)

## Problema y evidencia

El servicio HTTP de Ollama puede estar vivo sin que el modelo esté listo. El usuario observó HTTP 499 al cargar los tensores en Docker: el cliente cerró la conexión antes de finalizar la carga. Una lectura de 128 MiB por el bind mount de Windows dio 5,17 s (25,9 MB/s); la misma región leída por Windows dio 0,178 s. No son mediciones completas del modelo ni controlan la caché, pero muestran un cuello de botella plausible. La prueba nativa posterior reconoció qwen2.5-coder:7b; sus logs registraron una carga de 22,36 s y una solicitud HTTP 200 de 24,88 s. Falta verificar toda la reparación en el entorno del usuario.

No se aumenta el deadline de 180 s, no se reinicia el Docker compartido y no se reenvía automáticamente una inferencia incierta.

## Concepto: separar configuración de comportamiento

El motor no debe saber cómo se instaló Ollama. Ambos perfiles son servicios del mismo protocolo HTTP, **no** implementaciones de modelos diferentes.

```mermaid
flowchart TD
  E["OLLAMA_URL (sesión)"] --> R["resolveProvider()"]
  L[".ollama.local.json (equipo)"] --> R
  D["Docker por defecto"] --> R
  R --> A["Adaptador Ollama"]
  A --> W["Windows: 20007"]
  A --> C["Docker: 20006"]
  H["Harness y generador"] --> A
  A --> M["Métricas / errores tipados"]
```

Orden de prioridad:
1. URL explícita inyectada en createOllamaClient (pruebas y consumidores especializados).
2. Variable OLLAMA_URL no vacía.
3. Preferencia del equipo en .ollama.local.json.
4. Docker por defecto, compatible con 0.1.1.

Una configuración inválida genera un error: no debe cambiar silenciosamente de servidor. El archivo local se ignora en Git y el actualizador no puede reemplazarlo. No se guardan credenciales; solo versión y proveedor. Se valida el protocolo, sin usuario/contraseña, ruta ni parámetros.

## Archivos y responsabilidad

| Archivo | Responsabilidad |
|---|---|
| src/config/ollama-provider.js | Catálogo, validación, resolución y persistencia de perfiles |
| src/examples/ollama-config.js | CLI para consultar y cambiar perfil |
| src/llm/ollama.js | Adaptador HTTP, recibe la URL resuelta; mantiene políticas de 0.1.1 |
| src/scripts/start-ollama-windows.ps1 | Lanzador opcional de Ollama nativo, en primer plano |
| src/examples/ollama-health-demo.js | Sonda y prueba de aceptación 2+2=4 |
| src/examples/ollama-benchmark.js | Dos inferencias secuenciales y comparación de tiempos |
| tests/ollama-provider.test.js | Contratos, persistencia, prioridad, HTTP y benchmark |

## Laboratorio 1: elegir Windows

Mantener abierta la terminal donde ya se ejecuta Ollama nativo. Si no está levantado, y el directorio preparado en el diagnóstico ya existe, desde una terminal PowerShell del proyecto:

```powershell
.\src\scripts\start-ollama-windows.ps1 -ModelsDirectory "C:\Users\danil\Downloads\Documents\Development\Local-Factory\modelos-windows"
```

Este lanzador no descarga ni copia modelos. Requiere Ollama instalado y un directorio de modelos compatible con Windows; no apuntar al directorio original de Docker con enlaces simbólicos Linux. No iniciar otra instancia si el puerto ya está ocupado. Si Windows restringe ejecutar scripts PowerShell, se pueden usar directamente las tres variables OLLAMA_MODELS, OLLAMA_HOST y OLLAMA_NOPRUNE, y luego ollama serve, como en el diagnóstico. No cambiar la política de ejecución global. Los enlaces duros preparados antes comparten contenido con el repositorio original: no modificar ni actualizar simultáneamente los modelos compartidos.

En otra terminal, desde el proyecto:

```powershell
Remove-Item Env:OLLAMA_URL -ErrorAction SilentlyContinue
npm run ollama:config -- set windows
npm run ollama:config -- show
node src/examples/ollama-health-demo.js --inferir
```

Se espera source=local, provider=windows y baseUrl=http://127.0.0.1:20007. La aceptación exige respuesta 4, done=true, done_reason=stop. Si hay TIMEOUT, detener y revisar el proceso en lugar de repetir a ciegas.

## Laboratorio 2: comparar primera y segunda consulta

```powershell
npm run ollama:benchmark
```

La primera consulta puede encontrar el modelo ya cargado. La segunda suele reutilizarlo. El benchmark no descarga ni fuerza recarga; no afirmar que la primera es fría sin evidencia. El tiempo de cliente incluye sonda y transporte. cargaMs se deriva de load_duration (nanosegundos) cuando el proveedor lo informa; no se inventa. El ejercicio aborta al primer error o respuesta inválida.

| Métrica | Qué representa |
|---|---|
| clienteMs | Duración extremo a extremo, incluyendo salud |
| cargaMs | Carga comunicada por Ollama, en milisegundos |
| tokens | Tokens de salida comunicados |
| correcta | Criterio de aceptación, no solo HTTP 200 |

## Laboratorio 3: cambiar sin editar el motor

```powershell
npm run ollama:config -- set docker
npm run ollama:config -- show
npm run ollama:config -- set windows
```

No requiere consultar ni reiniciar Docker. Prueba de precedencia sin inferencia:

```powershell
$env:OLLAMA_URL = "http://127.0.0.1:29999"
npm run ollama:config -- show
Remove-Item Env:OLLAMA_URL
npm run ollama:config -- show
```

Una variable de entorno PowerShell se cambia con $env:, no con set, que es un alias diferente en PowerShell. La preferencia permanece entre sesiones sin variable.

## Laboratorio 4: reparación completa

```powershell
node --test
node src/examples/repair-code-demo.js
```

La primera ejecución del código factorial defectuoso debe fallar cuatro de seis pruebas; la reparación debe pasar las seis para declarar PASSED. BLOCKED indica infraestructura o incertidumbre, no candidato incorrecto. El código sugerido por el modelo puede no pasar y no se promete éxito. La verificación del código sigue ocurriendo en Docker, aunque Ollama esté en Windows.

## Preguntas

- ¿Por qué no es suficiente HEAD / para declarar listo el modelo?
- ¿Por qué el archivo local no se guarda en Git?
- ¿Qué ocurre si OLLAMA_URL contradice el perfil?
- ¿Por qué no repetir un POST cuando la respuesta es incierta?
- ¿Qué diferencias hay entre latencia de carga y generación?

## Preparación para 0.2.0

El actualizador admite un conjunto acotado de archivos de infraestructura versionados: infrastructure/compose*.yaml o .yml, README.md, Dockerfiles y scripts autorizados bajo infrastructure/scripts. No acepta .env, directorios de datos arbitrarios ni el perfil local. No se crean contenedores nuevos todavía.
