# Historial de versiones

## 0.1.2 — Configuración de proveedores Ollama

- Selección persistente de Docker (20006) y Windows (20007), con prioridad de OLLAMA_URL.
- Diagnóstico con criterios de aceptación, métricas y comparación de dos consultas secuenciales.
- Lanzador PowerShell opcional para la instancia nativa con modelos compatibles.
- Preparación acotada del actualizador para los archivos de infraestructura de 0.2.0.
- 11 pruebas nuevas; 53 pruebas totales. Verificación local de Windows/Ollama/Docker pendiente.
- Se mantienen los límites de inferencia e integridad del candidato.

## 0.1.1 — Recuperación de infraestructura

- Errores tipados; sonda HEAD con hasta tres intentos y backoff; límites explícitos de HTTP.
- No repetir POST ambiguos; estado BLOCKED en lazo textual y reparación; detener lote.
- Conservar candidato y persistir incident.json sin salida cruda; no hay reanudación automática.
- Diagnóstico CLI y 14 pruebas nuevas, incluyendo HTTP local. Total esperado y comprobado: 42.
- Diagnóstico real Ollama/Windows pendiente.

## 0.1.0 — 2026-12-31

- Baseline educativo: adaptador Ollama, evaluación, métricas, lazo de recuperación y fallback, herramientas de archivos, generación de código, verificación Docker, parser TAP y reparación por candidatos.
- Documentación técnica en español y diagramas Mermaid.
- Metadatos del proyecto, guía de Git y actualizador de paquetes RAR4 almacenados, con manifiesto SHA-256, respaldos y reversión cuando falla el gate de regresión.
- 21 pruebas existentes conservadas; 7 nuevas pruebas del actualizador.
- Pendiente: diagnosticar la desconexión observada de Ollama, persistencia, reanudación y pruebas reales del actualizador en Windows.
