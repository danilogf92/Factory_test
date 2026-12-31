const fs = require("node:fs/promises");
const path = require("node:path");
const { ROOT } = require("../sandbox/isolation-policy");
const { runTests } = require("../tools/run-tests");

async function main() {
  const root = path.join(ROOT, "workspace");
  await fs.mkdir(root, { recursive: true });
  const fixture = await fs.mkdtemp(path.join(root, "sandbox-demo-"));
  let preserve = false;
  try {
    await fs.writeFile(path.join(fixture, "fixture.txt"), "sandbox", { flag: "wx" });
    const result = await runTests({
      workspace: fixture, verificationFile: "sandbox.check.cjs", expectedTests: 6,
    });
    preserve = result.cleanup === "UNCONFIRMED";
    console.log(result.stdout);
    if (result.stderr) console.error(result.stderr);
    console.table({
      status: result.status, exitCode: result.exitCode, durationMs: result.durationMs,
      containerName: result.containerName, cleanup: result.cleanup,
    });
    console.table(result.report);
    if (result.failure) console.table(result.failure);
    if (result.status !== "PASSED") process.exitCode = 1;
  } finally {
    // Solo elimina la pequeña fixture creada por este laboratorio.
    if (preserve) console.warn("Fixture conservada:", fixture);
    else await fs.rm(fixture, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
