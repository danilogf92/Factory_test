# 01 — Arquitectura del harness

## Responsabilidades

Un LLM predice texto. Una herramienta actúa sobre el entorno. Un ejecutor coordina acciones. El harness establece restricciones, recopila evidencia y decide si debe finalizar, reintentar o detenerse. Un orquestador multiagente coordinaría varios ejecutores, pero aún no existe en 0.1.0.

## Topología de ejecución

```mermaid
flowchart LR
    U["Usuario / CLI Node.js en Windows"] --> H["Harness"]
    H --> A["Adaptador LLM"]
    A -->|"HTTP :20006"| O["Ollama Docker :11434"]
    O --> M["Modelos locales<br/>Qwen3 / Qwen2.5-Coder"]
    H --> G["Generador y validadores"]
    G --> W["Workspace de candidatos"]
    H --> D["Docker node:22-alpine"]
    W -->|"Montaje solo lectura"| D
    V["verification/ (solo lectura)"] --> D
    D --> T["Salida TAP"]
    T --> P["Parser / Quality Gate"]
    P --> H
```

Ollama se reutiliza desde AI Software Factory, no forma parte de un Compose propio de Learn IA Factory. Los archivos del modelo permanecen en el directorio local de Ollama; este proyecto utiliza solo la API.

## Flujo de respuesta de texto

```mermaid
flowchart TD
    A["definitions.js"] --> B["loop.js / intento"]
    B --> C["executor.js"]
    C --> D["ollama.js"]
    D --> E["inference.js + response.js"]
    E --> F["progress-monitor.js"]
    F --> G["failure-classifier.js + recovery-policy.js"]
    G -->|FINISH| H["PASSED"]
    G -->|RETRY / SWITCH_MODEL| B
    G -->|STOP| I["FAILED o STALLED"]
```

El intento máximo aplicado por main.js es 3. El monitor detecta dos resultados consecutivos con la misma respuesta normalizada y razón de validación. La política reserva el último intento para un modelo alternativo cuando está configurado.

## Flujo de reparación de código

```mermaid
sequenceDiagram
    participant U as Demo
    participant H as code-repair
    participant W as write-file
    participant D as Docker / run-tests
    participant P as TAP
    participant L as Code Generator / Ollama
    U->>H: Task Contract (código inicial, criterios, presupuesto)
    loop Intentos acotados
        H->>H: Validar sintaxis y detectar duplicados
        H->>W: Crear candidato independiente
        H->>D: Probar candidato
        D->>P: Salida TAP
        P-->>H: Reporte y estado
        alt Aprobado
            H-->>U: Ruta del candidato verificado
        else Fallo funcional recuperable
            H->>L: Requisitos + código + errores
            L-->>H: Nuevo código
        else Fallo no recuperable
            H-->>U: Estado y razón (o excepción)
        end
    end
```

El código original no se sobrescribe ni se publica automáticamente. Los candidatos quedan en workspace/repair-*/attempt-*/. El flujo de texto y el flujo de reparación son separados; este último aún no reutiliza la política de fallback del primero.

## Analogía con control automático

| Control industrial | Harness |
|---|---|
| Setpoint | Contrato y criterios de aceptación |
| Controlador | Lazo de ejecución / política |
| Actuador | Herramientas |
| Sensor | Pruebas y métricas |
| Error | Diferencia entre resultado y criterio |
| Protección | Presupuesto, validación y sandbox |

A diferencia de un controlador determinista, el LLM puede variar sus respuestas. Las decisiones de calidad deben basarse en reglas y pruebas reproducibles.

## Ampliación 0.1.1

El adaptador realiza HEAD / con backoff antes del POST de inferencia. Ante fallo de infraestructura, el lazo y el motor de reparación devuelven BLOCKED. El lote textual se detiene y el motor de reparación escribe incident.json en la sesión. Ver [lección 07](lecciones/07-recuperacion-infraestructura.md).

## Configuración de infraestructura (0.1.2)

```mermaid
flowchart LR
  E["Executor / generador"] --> A["Adaptador Ollama"]
  R["Resolución de proveedor"] --> A
  C["Preferencia local o variable de entorno"] --> R
  A --> O["Ollama Docker :20006 o Windows :20007"]
  E --> V["Runner de pruebas Docker"]
```

La configuración del proveedor se separa del motor y es independiente de la sandbox de ejecución. Seleccionar Windows para la inferencia no implica ejecutar código generado en Windows. Consulte la lección 08.

## 0.2.0: runner aislado

El adaptador Ollama solo genera; el runner administra el ciclo de vida del contenedor y su evidencia. El quality gate en run-tests.js exige estado confirmado y TAP. Consulte la lección 09.

## 0.3.0: capa HTTP

Express en loopback 21000 expone el motor existente a través de rutas, controladores y un servicio de tareas. La cola serializa ejecuciones dentro del proceso. Véase lección 10.


## Frontend 0.4.0

La v0.4.0 incorpora React como cliente de Express mediante proxy Vite local. El motor continúa siendo autoridad de estados y decisiones; consulta el [diagrama y secuencia](lecciones/11-frontend-react.md).


## Template Engineering 0.5.0

La v0.5.0 añade Template Manager fuera del bucle del modelo. El catálogo permanece en src/templates y la copia en workspace/projects. Ver [secuencia](lecciones/12-template-engineering.md).
