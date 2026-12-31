const { runTests } = require("../tools/run-tests");

async function main() {
  console.log("Ejecutando pruebas funcionales en Docker...");

  const result = await runTests();

  console.log(result.stdout);

  if (result.stderr) {
    console.error(result.stderr);
  }

  console.table({
    status: result.status,
    cleanup: result.cleanup,
    containerName: result.containerName,
    passed: result.passed,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
  });

  console.table(result.report);
  if (result.failure) console.table(result.failure);

  if (!result.passed) {
    process.exitCode = 1;
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
