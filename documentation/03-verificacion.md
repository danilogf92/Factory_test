# 03 — Herramientas, pruebas y Self-Healing

## Pruebas por capas

```mermaid
flowchart TD
    A["Código propuesto"] --> B["vm.Script: sintaxis"]
    B --> C["writeFile: creación exclusiva"]
    C --> D["Docker: node --test"]
    D --> E["TAP: conteos y exit code"]
    E --> F{"6 pruebas de factorial aprobadas?"}
    F -->|Sí| G["Candidato verificado"]
    F -->|No| H["Retroalimentación o revisión"]
```

No se debe confundir ejecutar un archivo con ejecutar los tests declarados. Un archivo vacío puede aparecer como una prueba correcta para Node.js; controlar el conteo esperado evita ese falso positivo en la verificación funcional.

| Archivo | Pruebas |
|---|---:|
| tests/code.test.js | 3 |
| tests/loop.test.js | 3 |
| tests/recovery-policy.test.js | 7 |
| tests/tap.test.js | 5 |
| tests/write-file.test.js | 3 |
| tests/update.test.js | 7 nuevas |
| tests/ollama-infrastructure.test.js | 10 |
| tests/infrastructure-recovery.test.js | 4 |
| Total | 42 |
| verification/factorial.check.cjs | 6 adicionales, independientes |

```powershell
node --test
node src/examples/run-tests-demo.js
node src/examples/repair-code-demo.js
```

Las pruebas unitarias/regresión no necesitan Ollama. Las seis pruebas funcionales se ejecutaron en Docker en el entorno Windows del usuario según sus registros. La ejecución local de esta entrega vuelve a verificar las seis pruebas directamente con Node.js (código factorial aportado, sin inferencia). No se dispone de Docker/Ollama en el entorno de empaquetado.

## Contrato factorial

| Entrada | Esperado |
|---:|---|
| 0 | 1 |
| 1 | 1 |
| 3 | 6 |
| 5 | 120 |
| 10 | 3628800 |
| -1 | excepción |

El código defectuoso retorna n para entradas no negativas: aprueba 2/6 casos. La reparación registrada por el usuario obtuvo 6/6 en otro intento, con implementación iterativa (no se exigía recursión). No se verifican decimales, tipos, valores extremos ni una estrategia recursiva.

## Aislamiento y seguridad

El ejecutor usa Docker sin red, sistema de archivos raíz de solo lectura, montajes read-only, cap-drop ALL, no-new-privileges, usuario 1000:1000, límites de CPU/memoria/PIDs y un nombre único. No debe montarse el socket Docker ni la carpeta personal. La limpieza es best effort y no se garantiza cancelación ante cualquier fallo. Los límites no constituyen una sandbox invulnerable.

El parser analiza el resumen textual, no autentica un resultado frente a código malicioso. Una prueba de confianza debe permanecer separada de los candidatos y, posteriormente, debe validarse la evidencia por caso individual.

## Reparación

El motor conserva cada candidato por separado y detecta texto exactamente repetido (trim). Solicita reparación solo ante exitCode=1 y pruebas reportadas como fallidas; desde 0.1.1 las excepciones HTTP tipadas bloquean el proceso y generan evidencia; otras excepciones del generador todavía se propagan. No utiliza rollback de publicación porque no existe publicación automática del candidato. El resultado PASSED se refiere a los criterios actuales, no a calidad total del software.

## Ejercicio recomendado

Repetir la tarea factorial, inspeccionar los archivos attempt-1 y attempt-2 y confirmar que el original workspace/factorial.js es idéntico antes y después. Después definir un segundo contrato de calculadora y sus pruebas sin cambiar el motor.

## 0.2.0: gate de infraestructura

El código de salida debe coincidir con el estado Docker. Un error de entorno o informe inválido devuelve BLOCKED, no provoca un nuevo prompt de corrección. Ejecute npm run demo:sandbox para los seis controles del aislamiento y node --test para las 70 pruebas Node.

## 0.3.0: gate HTTP

Tras npm run api:install, ejecutar node --test (82) y npm run test:api (7). El segundo abre puertos loopback temporales y prueba HTTP real. La prueba integrada utiliza Ollama simulado; el usuario ejecuta api:demo y api:demo -- --factorial para comprobar inferencia y Docker reales.


## Frontend 0.4.0

En 0.4.0: node --test (90 pruebas), npm run test:api (7), npm run frontend:build y los cuatro laboratorios de [la lección 11](lecciones/11-frontend-react.md). La compilación sola no demuestra aceptación funcional.


## Template Engineering 0.5.0

La copia no equivale a éxito de build. Verificar contratos, hashes, rechazo de duplicados, compilación y smoke Docker real de cada proyecto mediante [laboratorio](lecciones/12-template-engineering.md).
