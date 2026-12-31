const { runTests } = require("../tools/run-tests");

async function main() {
  console.log("Running functional tests...");

  const result = await runTests();

  console.log(result.stdout);

  if (result.stderr) {
    console.error(result.stderr);
  }

  console.table({
    passed: result.passed,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
  });

  console.table(result.report);

  if (!result.passed) {
    process.exitCode = 1;
  }
}

main().catch(console.error);
