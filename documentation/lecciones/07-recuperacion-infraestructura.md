# Lección 07 — Recuperación ante fallos de infraestructura (0.1.1)

## Objetivo

Diferenciar un fallo del código generado de uno de comunicación con el motor LLM. Proteger el presupuesto y conservar el trabajo anterior sin crear inferencias duplicadas.

**Caso real:** CODE-001 produjo 2/6 pruebas aprobadas, cuatro pendientes de corrección. Al consultar Ollama apareció `fetch failed`. PowerShell confirmó después que el puerto 20006 estaba disponible; /api/tags tardó hasta 16,5 s. Esto demuestra el síntoma, no su causa raíz. En este entorno no se puede reproducir la sesión compartida del usuario.

## 1. Error tipado

Antes: `TypeError: fetch failed` sin clasificación útil para el motor. Ahora `InfrastructureError` extiende Error y tiene:

| Campo | Significado |
|---|---|
| code | CONNECTION_ERROR, TIMEOUT, HTTP_UNAVAILABLE, HTTP_ERROR, INVALID_RESPONSE |
| phase | HEALTH o INFERENCE |
| httpStatus | Estado HTTP cuando existe |
| transportCode | Código Node.js como ECONNREFUSED cuando existe |
| retryable | Autoriza reintento de sonda, no de POST |
| inferenceUncertain | No podemos demostrar que la inferencia haya terminado |
| healthAttempts | Sondas ejecutadas cuando aplica |

```js
try {
    await cliente.askLLM("¿Cuánto es 2 + 2?");
} catch (error) {
    if (error instanceof InfrastructureError) {
        console.table(error.toJSON());
    }
}
```

La implementación está en src/llm/infrastructure-error.js. toJSON solo entrega datos acotados; no serializa la excepción original, prompts ni cuerpos de respuesta. No confunde errores de programación (p. ej. ReferenceError en el ejecutor) con fallos de infraestructura.

## 2. Sonda de salud y backoff

HEAD / no necesita enumerar los modelos ni generar tokens. Comprueba respuesta HTTP, no la disponibilidad de un modelo concreto ni la ausencia de una cola.

```mermaid
flowchart TD
    A["Sonda HEAD /"] --> B{"HTTP exitoso?"}
    B -->|Sí| C["Una solicitud POST /api/generate"]
    B -->|Error transitorio| D{"Quedan sondas?"}
    D -->|Sí| E["Backoff 250 o 500 ms"] --> A
    D -->|No| F["BLOCKED"]
    B -->|HTTP definitivo| F
    C --> G{"Respuesta válida?"}
    G -->|Sí| H["Validación habitual"]
    G -->|No| I["BLOCKED; no repetir POST"]
```

La sonda admite hasta tres intentos; esperas de 250 y 500 ms. Cada sonda tiene un presupuesto de 3 s. No se aumenta el deadline ante fallos. Se reintenta error de transporte, timeout, HTTP 429 o 5xx únicamente en HEALTH. Se detiene ante otros 4xx.

El backoff exponencial reduce la frecuencia de consultas mientras hay una interrupción. En este ejemplo no hay jitter, no es un limitador global y solo protege una ejecución.

## 3. Timeout y cancelación

AbortSignal.timeout establece una señal de cancelación de 180 s para un POST y de 3 s para HEAD. El plazo del POST cubre tanto la recepción de cabeceras como la lectura del JSON. Se introduce un límite donde antes no había un deadline explícito; no se afirma que 180 s sea suficiente para toda la inferencia en hardware CPU. En createOllamaClient se pueden ajustar los presupuestos deliberadamente; no crecen automáticamente. El adapter lee OLLAMA_URL si se define; por defecto conserva http://127.0.0.1:20006.

Cancelar el cliente HTTP no confirma la cancelación del trabajo dentro del servidor. Si el POST se interrumpe, insistir podría crear una inferencia duplicada. Por eso el harness marca BLOCKED y conserva la evidencia, sin cambiar de modelo ni repetir el POST. Un HTTP 404 se clasifica como HTTP_ERROR; todavía no podemos distinguir de forma fiable un modelo ausente frente a una ruta inexistente, sin otra evidencia.

## 4. Integración y conservación de evidencia

```mermaid
sequenceDiagram
    participant H as Code Repair
    participant V as Verificador Docker
    participant O as Cliente Ollama
    participant S as Disco
    H->>V: Probar candidato 1
    V-->>H: 2/6 aprobadas
    H->>O: Solicitar corrección
    O-->>H: InfrastructureError
    H->>S: Guardar incident.json
    H-->>H: BLOCKED; candidato intacto
```

code-repair.js conserva el archivo candidato, la prueba previa y registra incident.json con el contrato de fallo e historial de conteos, sin prompts ni salidas crudas. No publica el candidato ni lo presenta como verificado. Si la escritura del incidente falla, se muestra una advertencia. Todavía no existe reanudación automática ni un checkpoint completo (eso se estudiará después).

loop.js usa el mismo tipo de error. main.js detiene el lote textual si se encuentra BLOCKED, evitando que las tareas pendientes consulten el servicio degradado. Un resultado funcional incorrecto sigue pasando por la política original de recuperación.

## 5. Archivos de la lección

- src/llm/infrastructure-error.js: clasificación, serialización segura.
- src/llm/ollama.js: adaptador compatible, health check, backoff, timeout, inyección de fetch y sleep.
- src/harness/loop.js: transición BLOCKED.
- src/harness/code-repair.js: transición BLOCKED, incidente, dependencias inyectables para pruebas.
- src/examples/ollama-health-demo.js: diagnóstico manual.
- src/main.js: mostrar evidencia y detener lote.
- src/examples/repair-code-demo.js: mostrar candidato conservado y archivo incidente.
- tests/ollama-infrastructure.test.js y tests/infrastructure-recovery.test.js: 14 pruebas nuevas.

## 6. Ejercicios prácticos (PowerShell)

Desde raíz, después de aplicar la actualización:

```powershell
node --test tests/ollama-infrastructure.test.js tests/infrastructure-recovery.test.js
node --test
node src/examples/ollama-health-demo.js
node src/examples/ollama-health-demo.js --inferir
node src/examples/repair-code-demo.js
```

Para provocar una desconexión sin detener el contenedor compartido, usar una URL local con puerto no utilizado (verificar primero que 29999 no esté en uso). Solo afecta la terminal actual:

```powershell
$oldOllamaUrl = $env:OLLAMA_URL
try {
    $env:OLLAMA_URL = "http://127.0.0.1:29999"
    node src/examples/ollama-health-demo.js
} finally {
    $env:OLLAMA_URL = $oldOllamaUrl
}
```

Resultado esperado: CONNECTION_ERROR, fase HEALTH, healthAttempts 3, proceso con salida no cero, cero POST a Ollama. Para restaurar la configuración, el bloque finally devuelve el valor anterior. No reiniciar ni interrumpir la fábrica compartida. Si la sonda real funciona pero la inferencia falla, observar el código y fase, docker stats --no-stream y los logs del contenedor antes de intentar otra ejecución. Si hay un incidente, inspeccionar el archivo incident.json sin editar el candidato original.

## 7. Pruebas y alcance

42 pruebas del harness (28 existentes + 14 nuevas) en Node.js 24.24.0. Incluyen un servidor HTTP real local que completa cabeceras pero detiene el cuerpo del POST; el deadline se cumple y no se envía otro POST. Los casos de conectividad restantes usan un adaptador simulado. El código factorial anterior mantiene sus seis pruebas. Docker/Windows y Ollama real del usuario no están disponibles en el entorno de empaquetado: pendiente instalar y ejecutar el diagnóstico real. No se afirma resuelto el incidente del servidor compartido.

## 8. Autoevaluación

1. ¿Por qué se reintenta HEAD pero no POST de generación?
2. ¿Qué evidencia distingue CONNECTION_ERROR de un error de sintaxis?
3. ¿Por qué una sonda HTTP exitosa no garantiza disponibilidad del modelo?
4. ¿Qué falta para reanudar una corrección sin repetir pruebas previas?
