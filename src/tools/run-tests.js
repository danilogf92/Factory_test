const path = require("node:path");
const { createDockerRunner } = require("../runners/docker-runner");
const { ROOT } = require("../sandbox/isolation-policy");
const { parseTAP } = require("../parsers/tap");

// Conserva el contrato usado por code-repair, ahora con estado de infraestructura.
async function runTests({
  workspace = path.join(ROOT, "workspace"),
  verificationFile = "factorial.check.cjs",
  expectedTests = 6,
} = {}, { runner = createDockerRunner() } = {}) {
  if (!Number.isSafeInteger(expectedTests) || expectedTests < 1) {
    throw new Error("Cantidad de pruebas esperadas inválida.");
  }
  const execution = await runner.run({ workspace, verificationFile });
  const report = parseTAP(execution.stdout, expectedTests);
  const result = { ...execution, report, passed: false };
  if (execution.status !== "COMPLETED") return result;
  if (execution.exitCode === 0 && report.passed) {
    return { ...result, status: "PASSED", passed: true };
  }
  const functionalFailure = execution.exitCode === 1 &&
    report.totalTests === expectedTests && Number.isInteger(report.passedTests) &&
    Number.isInteger(report.failedTests) && report.failedTests > 0 &&
    report.passedTests + report.failedTests === expectedTests &&
    report.cancelledTests === 0 && report.skippedTests === 0 && report.todoTests === 0;
  if (functionalFailure) return { ...result, status: "FAILED" };

  return {
    ...result, status: "BLOCKED",
    failure: { code: "INVALID_TEST_EVIDENCE", phase: "VERIFY",
      message: "La salida y el código de retorno no demuestran una ejecución válida de las pruebas." },
  };
}
module.exports = { runTests };
