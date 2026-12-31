const fs = require("node:fs/promises");
const path = require("node:path");

const { generateCode } = require("../generators/code-generator");
const { writeFile } = require("../tools/write-file");
const { runTests } = require("../tools/run-tests");
const { validateCode } = require("../validators/code");
const { InfrastructureError } = require("../llm/infrastructure-error");

const ROOT = path.resolve(__dirname, "../../workspace");

// Persistir evidencia acotada, sin el prompt ni la salida cruda.
async function persistIncident(session, blocked) {
  const incidentPath = path.join(session, "incident.json");
  try {
    await fs.writeFile(incidentPath, JSON.stringify(blocked, null, 2), { flag: "wx", encoding: "utf8" });
    blocked.incidentPath = incidentPath;
  } catch {
    blocked.incidentWarning = "No se pudo persistir el incidente; el candidato y el resultado en memoria se conservan.";
  }
  return blocked;
}

async function repairCode(task, {
  generate = generateCode, verify = runTests, root = ROOT,
} = {}) {
  const maxAttempts = task.maxAttempts;
  const history = [];
  const signatures = new Set();

  await fs.mkdir(root, {
    recursive: true,
  });

  const session = await fs.mkdtemp(path.join(root, "repair-"));

  let code = task.initialCode;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`Intento de reparación ${attempt}/${maxAttempts}`);

    // Detectar candidatos repetidos

    const signature = code.trim();

    if (signatures.has(signature)) {
      return {
        status: "STALLED",
        reason: "Repeated code candidate",
        history,
      };
    }

    signatures.add(signature);

    // Validar la sintaxis de JavaScript

    const validation = validateCode(code);

    if (!validation.passed) {
      return {
        status: "FAILED",
        reason: validation.reason,
        history,
      };
    }

    // Crear directorio independiente

    const candidateDirectory = path.join(session, `attempt-${attempt}`);

    // Guardar candidato

    const file = await writeFile(task.filename, code, candidateDirectory);

    // Ejecutar pruebas funcionales

    const result = await verify({
      workspace: candidateDirectory,
      verificationFile: task.verificationFile,
      expectedTests: task.expectedTests,
    });

    // Registrar historial

    history.push({
      attempt,
      passed: result.passed,
      testsPassed: result.report.passedTests,
      testsFailed: result.report.failedTests,
      file: file.path,
    });

    console.table(result.report);

    // Un fallo de infraestructura no es una razón para modificar el código.
    if (result.status === "BLOCKED") {
      const blocked = {
        taskId: task.id, status: "BLOCKED", reason: result.failure?.message || "Runner bloqueado",
        failure: result.failure, attempts: attempt, pendingCorrection: false,
        candidate: file.path, session, history,
        runner: { containerName: result.containerName, cleanup: result.cleanup, exitCode: result.exitCode },
      };
      return persistIncident(session, blocked);
    }

    // Finalizar si se cumplen los criterios

    if (result.passed) {
      return {
        status: "PASSED",
        file: file.path,
        attempts: attempt,
        history,
      };
    }

    // Comprobar presupuesto de reparación

    if (attempt >= maxAttempts) {
      break;
    }

    // Determinar si el fallo es reparable

    if (
      result.exitCode !== 1 ||
      result.report.failedTests === null ||
      result.report.failedTests === 0
    ) {
      return {
        status: "FAILED",
        reason: "Execution requires review",
        history,
      };
    }

    // Solicitar corrección al LLM

    console.log("Solicitando corrección de código...");

    let correction;
    try {
      correction = await generate(`
Correct the following software implementation.

Original requirements:
${task.instruction}

Current source code:
${code}

Functional test output:
${result.stdout.slice(-4000)}

Requirements:
- Preserve the original requirements.
- Fix the implementation.
- Return only the complete JavaScript source code.
`);
    } catch (error) {
      if (!(error instanceof InfrastructureError)) throw error;
      // Conserva el candidato y su evidencia; reanudar automáticamente será otra lección.
      const blocked = {
        taskId: task.id, status: "BLOCKED", reason: error.message, failure: error.toJSON(),
        attempts: attempt, pendingCorrection: true,
        candidate: file.path, session, history,
      };
      return persistIncident(session, blocked);
    }

    // Preparar el siguiente candidato

    code = correction.code;
  }

  // Finalizar al agotar el presupuesto

  return {
    status: "FAILED",
    reason: "Repair budget exhausted",
    history,
  };
}

module.exports = { repairCode };
