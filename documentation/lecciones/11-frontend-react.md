# Lección 11 — React, observabilidad y control del harness (0.4.0)

## Objetivo

Convertir el motor existente en una aplicación que permite enviar tareas y comprobar sus resultados. React **no sustituye** Express ni ejecuta código generado. Aprenderemos separación de responsabilidades, estado de interfaz, comunicación asíncrona y presentación de evidencia.

## Arquitectura

```mermaid
flowchart LR
    U[Usuario] --> R[React 21001]
    R -->|HTTP mismo origen /api| V[Proxy Vite]
    V -->|127.0.0.1:21000| E[Express]
    E --> Q[Cola FIFO]
    Q --> H[Harness]
    H --> O[Ollama 20007 o 20006]
    H --> D[Sandbox Docker]
    D --> H
    H --> Q
    E -->|JSON de tareas y evidencia| R
```

- **Frontend:** recoge el prompt y criterio; muestra los estados que informa el servidor.
- **Express:** valida el contrato y controla quién entra a ejecución.
- **Harness:** decide, consulta al modelo, valida, repara y detiene. Es la autoridad.
- **Docker:** comprueba código en aislamiento, no en el navegador.
- **Ollama:** genera texto/código; no certifica su validez.

## Carpetas incorporadas

```text
src/
  api/                         # API existente
  frontend/
    package.json               # dependencias independientes
    package-lock.json          # versiones reproducibles
    vite.config.js             # servidor local y proxy
    index.html
    src/
      main.jsx                 # entrada React
      App.jsx                  # orquestación de la interfaz
      styles.css
      services/
        api.js                 # cliente HTTP
        task-view.js           # estados, contrato visual y métricas
      hooks/
        usePolling.js          # lecturas periódicas cancelables
      components/
        Status.jsx             # salud y estados
        TaskForm.jsx           # formulario de tareas
        TaskList.jsx           # historial consultable
        TaskDetail.jsx         # resultados, intentos y evidencia
tests/
  frontend-contract.test.js
```

React 19.3.1 y Vite 8.4.6, con @vitejs/plugin-react 6.4.0. No hay una biblioteca de interfaz adicional; el CSS y los componentes son propios. Node/CommonJS sigue siendo el motor; solo el frontend utiliza módulos ES y JSX. Vite transforma JSX durante desarrollo y empaqueta los recursos en dist/ para la compilación.

## 1. Estado declarativo (React)

En lugar de modificar el DOM directamente, una entrada o respuesta HTTP modifica el estado con useState. React vuelve a representar los componentes dependientes. Las props permiten pasar datos y funciones de App hacia los hijos. Un componente no debe inventar un resultado.

Ejemplo real simplificado:

```jsx
const [selected, setSelected] = useState(null);
const current = tasks.find(t => t.id === selected);
```

El clic del usuario modifica selected; el detalle se deriva de la tarea existente. Los totales se calculan de las mismas tareas y no de contadores que puedan quedar desincronizados.

## 2. Cola y estados asíncronos

```mermaid
sequenceDiagram
    actor U as Usuario
    participant R as React
    participant E as Express
    participant H as Harness
    U->>R: Prompt + criterio esperado
    R->>E: POST /api/tasks
    E-->>R: 201 PENDING + ID
    R->>E: POST /api/tasks/:id/execute
    E-->>R: 202 QUEUED
    E->>H: Ejecutar cuando haya turno
    loop Consulta periódica mientras la página está abierta
        R->>E: GET /api/tasks
        E-->>R: Estado conocido y resultados
    end
    H-->>E: PASSED / FAILED / STALLED / BLOCKED
    R->>E: GET /api/tasks
    E-->>R: Evidencia final
```

201 solo confirma creación; 202 confirma recepción en cola, no éxito. El estado final llega por consultas posteriores. 409 rechaza la duplicación. Una tarea PENDING puede encolarse desde su detalle. Si hay error de transporte al crear o ejecutar, revisar el historial antes de reenviar: el servidor pudo recibir la solicitud aunque el cliente no recibiera la respuesta.

## 3. Polling, tiempo y observabilidad

- usePolling consulta las tareas cada 2 s y la salud cada 15 s, contadas a partir del fin de cada consulta. El inventario se consulta al montar y al actualizar manualmente.
- AbortController cancela lecturas del navegador al desmontar o refrescar; no cancela la ejecución del harness. No se superponen consultas periódicas del mismo recurso.
- La petición HTTP tiene un límite local de 15 s. La ejecución aceptada por la API puede seguir durante minutos; no se amplía ni altera el presupuesto de inferencia o Docker.
- Ante una caída de API se conserva el último dato conocido y se advierte del error. Una sonda HTTP disponible no significa que el modelo ya esté cargado.
- Si el motor devuelve BLOCKED, el backend pausa la cola. La reanudación exige confirmación explícita tras diagnosticar el incidente y no repite la tarea incierta.
- Los resultados se muestran después de que Express informe el estado; no hay streaming de tokens, porcentaje ficticio ni seguimiento granular en vivo.

## 4. Seguridad y alcance

React usa rutas relativas /api y Vite las redirige a Express local por el puerto configurado. Se conserva Host/Origin para la política de origen local. Ambos servidores escuchan 127.0.0.1, no la red pública. No desactivar esa política ni agregar CORS abierto. No hay autenticación ni persistencia de cola. La receta de factorial es fija y usa qwen2.5-coder:7b; el usuario no puede indicar comandos Docker ni rutas de prueba arbitrarias. El texto generado se representa como texto, no HTML. La versión no ejecuta proyectos NestJS.

## 5. Instalación y laboratorio en Windows

Finalizar las tareas de la API anterior y presionar Ctrl+C en su terminal antes de aplicar el RAR. Mantener Ollama Windows ejecutándose (20007) y Docker Desktop abierto. Desde la raíz:

```powershell
.\cmd\update.cmd
node -p "require('./package.json').version"
npm run frontend:install
node --test
npm run test:api
npm run frontend:build
npm run api:start
```

En otra terminal, misma raíz:

```powershell
npm run frontend:start
```

Abrir http://127.0.0.1:21001. Si el puerto está ocupado, no se selecciona uno distinto automáticamente. HARNESS_PORT debe coincidir en las dos terminales; FRONTEND_PORT cambia el puerto de Vite. En PowerShell la sintaxis es $env:FRONTEND_PORT = "21002".

### Prueba A — consulta validada

Seleccione qwen2.5-coder:7b, prompt «¿Cuánto es 2 + 2? Responde solo con el número.» y esperado 4. Pulse Crear y ejecutar tarea. Observe PASSED, resultado 4, intento 1 y métricas reales.

### Prueba B — fallo y presupuesto

Use el mismo prompt, esperado 99, sin fallback. Observe FAILED o STALLED; el validador no cambia el criterio de aceptación. El estado exacto depende de la salida del modelo y política de recuperación.

### Prueba C — reparación de código

Seleccione Reparación de código · Factorial. Observe el candidato inicial fallido y luego el resultado de los intentos; el caso normal es 2/6 y 6/6. Revisar la ruta del candidato final en workspace, no ejecutar desde el host un candidato no confiable. Si existe un bloqueo, revisar incident.json.

### Prueba D — separación entre cliente y servidor

Recargue la página durante una tarea. El GET recupera el estado de la API, que sigue ejecutando. Cerrar la interfaz no cancela tareas. Reiniciar Express sí pierde el historial/cola en RAM: no reiniciarlo mientras trabaja. Los candidatos e incidentes permanecen en disco.

## 6. Ejercicios

1. Identifica la llamada POST de creación y la de ejecución en DevTools → Network. ¿En qué se diferencian 201 y 202?
2. Busca summarize en task-view.js y explica cómo se deriva el contador de aprobadas.
3. Con el modelo disponible, prueba el criterio imposible. ¿Por qué una respuesta correcta puede ser rechazada por un criterio incorrecto?
4. Explica por qué React no debe decidir que una implementación pasó las pruebas.
5. Dibuja el límite de confianza entre el navegador, Express y el sandbox.

## 7. Siguiente paso

0.5.0: gestor de plantillas BASE NestJS + React, copia determinista y validación inicial sin pedir al LLM que reconstruya boilerplate. AUTH y RBAC se agregarán como versiones posteriores. Primero validaremos esta interfaz en Windows.

## Rediseño 0.8.1

El menú de la fábrica divide Resumen, Ejecuciones, Proyectos, Recetas y Sistema. El hash de la URL conserva la vista seleccionada; una ruta desconocida vuelve a Resumen. El tema claro/oscuro se guarda en localStorage y respeta el tema del sistema si no hay preferencia. Las vistas se ocultan con hidden sin desmontar formularios y planes de recetas; sus datos continúan dependiendo de los contratos API existentes. El estado de tareas sigue en memoria de la API. El backend, las plantillas y el motor de recetas mantienen el comportamiento previo.
