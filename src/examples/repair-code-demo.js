const { repairCode } = require("../harness/code-repair");

const { factorialTask } = require("../tasks/code-tasks");

async function main() {
  console.log("Executing:", factorialTask.id);

  const result = await repairCode(factorialTask);

  console.log("Final status:", result.status);

  console.table(result.history);

  if (result.file) {
    console.log("Verified candidate:", result.file);
  }

  if (result.status !== "PASSED") {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);

  process.exitCode = 1;
});
