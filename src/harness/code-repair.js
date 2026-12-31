const fs = require("node:fs/promises");
const path = require("node:path");

const { generateCode } = require("../generators/code-generator");
const { writeFile } = require("../tools/write-file");
const { runTests } = require("../tools/run-tests");
const { validateCode } = require("../validators/code");

const ROOT = path.resolve(__dirname, "../../workspace");

async function repairCode(task) {
  const maxAttempts = task.maxAttempts;
  const history = [];
  const signatures = new Set();

  await fs.mkdir(ROOT, {
    recursive: true,
  });

  const session = await fs.mkdtemp(path.join(ROOT, "repair-"));

  let code = task.initialCode;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`Repair attempt ${attempt}/${maxAttempts}`);

    // Detect repeated candidates

    const signature = code.trim();

    if (signatures.has(signature)) {
      return {
        status: "STALLED",
        reason: "Repeated code candidate",
        history,
      };
    }

    signatures.add(signature);

    // Validate JavaScript syntax

    const validation = validateCode(code);

    if (!validation.passed) {
      return {
        status: "FAILED",
        reason: validation.reason,
        history,
      };
    }

    // Create independent candidate directory

    const candidateDirectory = path.join(session, `attempt-${attempt}`);

    // Save candidate

    const file = await writeFile(task.filename, code, candidateDirectory);

    // Execute functional tests

    const result = await runTests({
      workspace: candidateDirectory,
      verificationFile: task.verificationFile,
      expectedTests: task.expectedTests,
    });

    // Register execution history

    history.push({
      attempt,
      passed: result.passed,
      testsPassed: result.report.passedTests,
      testsFailed: result.report.failedTests,
      file: file.path,
    });

    console.table(result.report);

    // Finish if all acceptance criteria pass

    if (result.passed) {
      return {
        status: "PASSED",
        file: file.path,
        attempts: attempt,
        history,
      };
    }

    // Check repair budget

    if (attempt >= maxAttempts) {
      break;
    }

    // Check whether the failure can be repaired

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

    // Request a correction from the LLM

    console.log("Requesting code correction...");

    const correction = await generateCode(`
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

    // Prepare the next candidate

    code = correction.code;
  }

  // Stop when the repair budget is exhausted

  return {
    status: "FAILED",
    reason: "Repair budget exhausted",
    history,
  };
}

module.exports = { repairCode };
