const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { randomUUID } = require("node:crypto");
const path = require("node:path");

const { parseTAP } = require("../parsers/tap");

const execute = promisify(execFile);

const ROOT = path.resolve(__dirname, "../..");

async function runTests({
  workspace = path.join(ROOT, "workspace"),
  verificationFile = "factorial.check.cjs",
  expectedTests = 6,
} = {}) {
  // Validate verification filename

  if (!/^[a-zA-Z0-9_-]+\.check\.cjs$/.test(verificationFile)) {
    throw new Error("Invalid verification filename");
  }

  // Define verification directory

  const verification = path.join(ROOT, "verification");

  // Generate unique container name

  const containerName = `harness-test-${randomUUID()}`;

  // Configure Docker execution

  const args = [
    "run",
    "--rm",
    "--pull=never",
    "--name",
    containerName,
    "--network",
    "none",
    "--read-only",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--memory",
    "128m",
    "--cpus",
    "1",
    "--pids-limit",
    "64",
    "--user",
    "1000:1000",

    "--mount",
    `type=bind,source=${workspace},target=/workspace,readonly`,

    "--mount",
    `type=bind,source=${verification},target=/verification,readonly`,

    "node:22-alpine",
    "node",
    "--test",
    `/verification/${verificationFile}`,
  ];

  const start = Date.now();

  try {
    // Execute tests inside Docker

    const result = await execute("docker", args, {
      timeout: 30000,
      maxBuffer: 1024 * 1024,
    });

    // Parse the functional test report

    const report = parseTAP(result.stdout, expectedTests);

    // Return successful execution result

    return {
      passed: report.passed,
      exitCode: 0,
      durationMs: Date.now() - start,
      stdout: result.stdout,
      stderr: result.stderr,
      report,
    };
  } catch (error) {
    // Attempt container cleanup

    try {
      await execute("docker", ["rm", "-f", containerName], {
        timeout: 10000,
      });
    } catch {
      // The container may already have been removed.
    }

    // Parse available test evidence

    const report = parseTAP(error.stdout || "", expectedTests);

    // Return failed execution result

    return {
      passed: false,
      exitCode: error.code ?? null,
      durationMs: Date.now() - start,
      stdout: error.stdout || "",
      stderr: error.stderr || "",
      error: error.message,
      report,
    };
  }
}

module.exports = { runTests };
