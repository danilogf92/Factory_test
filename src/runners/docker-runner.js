const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { randomUUID } = require("node:crypto");
const { LIMITS } = require("../sandbox/resource-limits");
const { ROOT, resolveMounts, buildCreateArgs } = require("../sandbox/isolation-policy");

const execute = promisify(execFile);

function errorCode(error, fallback) {
  if (error.code === "ENOENT") return "DOCKER_NOT_FOUND";
  if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return "OUTPUT_LIMIT";
  if (error.killed || error.signal || error.code === "ETIMEDOUT") return "EXECUTION_TIMEOUT";
  return fallback;
}

function failure(code, phase) {
  return { code, phase, message: `Runner bloqueado: ${code} (${phase}).` };
}

// La dependencia execute permite probar el protocolo sin ejecutar código generado.
function createDockerRunner({ invoke = execute, root = ROOT } = {}) {
  async function call(args, timeout = LIMITS.controlMs) {
    return invoke("docker", args, {
      timeout, maxBuffer: LIMITS.outputBytes, killSignal: "SIGKILL", windowsHide: true,
    });
  }

  async function run({ workspace, verificationFile }) {
    const start = Date.now();
    const name = "harness-test-" + randomUUID();
    const mounts = resolveMounts(workspace, verificationFile, root);
    const result = {
      status: "BLOCKED", containerName: name, exitCode: null, stdout: "", stderr: "",
      failure: null, cleanup: "PENDING", durationMs: 0,
    };
    let phase = "CREATE";
    let cleanupNeeded = true;
    try {
      await call(buildCreateArgs(name, mounts));
      phase = "EXECUTE";
      let cliExit = 0;
      try {
        const output = await call(["start", "--attach", name], LIMITS.executionMs);
        result.stdout = output.stdout || "";
        result.stderr = output.stderr || "";
      } catch (error) {
        result.stdout = error.stdout || "";
        result.stderr = error.stderr || "";
        // Un código numérico puede ser el resultado de las pruebas; verificar estado real.
        const code = errorCode(error, "DOCKER_EXECUTION_ERROR");
        if (code !== "DOCKER_EXECUTION_ERROR" || !Number.isInteger(error.code)) throw error;
        cliExit = error.code;
      }
      phase = "INSPECT";
      const inspected = await call(["inspect", "--type", "container", "--format", "{{json .State}}", name]);
      const state = JSON.parse(inspected.stdout);
      if (state.OOMKilled === true) result.failure = failure("MEMORY_LIMIT", phase);
      else if (
        /compression cannot be enabled when max file count is 1/i.test(state.Error || "") ||
        (state.Status === "created" && cliExit !== 0 &&
          /Error response from daemon:.*compression cannot be enabled when max file count is 1/i.test(result.stderr))
      ) {
        // Diagnóstico fijo y seguro; no persistimos el mensaje crudo del daemon.
        result.failure = {
          ...failure("DOCKER_LOGGING_CONFIG", "EXECUTE"),
          message: "Docker rechazó la configuración de logs: un solo archivo requiere desactivar la compresión.",
        };
      } else if (typeof state.Error === "string" && state.Error !== "") {
        result.failure = failure("DOCKER_START_ERROR", "EXECUTE");
      } else if (state.Status !== "exited" || state.Running !== false ||
               state.OOMKilled !== false || state.Error !== "" ||
               !Number.isInteger(state.ExitCode) || state.ExitCode !== cliExit) {
        result.failure = failure("UNCONFIRMED_EXIT", phase);
      } else if (![0, 1].includes(state.ExitCode)) {
        result.exitCode = state.ExitCode;
        result.failure = failure("UNEXPECTED_EXIT", phase);
      } else {
        result.exitCode = state.ExitCode;
        result.status = "COMPLETED";
      }
    } catch (error) {
      const code = errorCode(error, phase === "CREATE" ? "DOCKER_CREATE_ERROR" :
        phase === "INSPECT" ? "DOCKER_INSPECT_ERROR" : "DOCKER_EXECUTION_ERROR");
      result.failure = failure(code, phase);
      if (phase === "CREATE" && code === "DOCKER_NOT_FOUND") cleanupNeeded = false;
    } finally {
      if (cleanupNeeded) {
        try {
          await call(["rm", "-f", name]);
          result.cleanup = "REMOVED";
        } catch (error) {
          // El nombre es único y nunca viene del modelo.
          if (/No such container:/i.test(error.stderr || "")) result.cleanup = "ABSENT";
          else {
            result.cleanup = "UNCONFIRMED";
            result.status = "BLOCKED";
            result.failure = { ...failure("CLEANUP_UNCONFIRMED", "CLEANUP"), previousCode: result.failure?.code ?? null };
          }
        }
      } else result.cleanup = "NOT_CREATED";
      result.durationMs = Date.now() - start;
    }
    return result;
  }
  return { run };
}
// Recuperación manual: solo un contenedor identificado y etiquetado por este proyecto.
async function removeOwnedRunner(name, invoke = execute) {
  if (typeof name !== "string" || !/^harness-test-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(name)) {
    throw new Error("Indica el nombre exacto de un runner harness-test.");
  }
  const options = { timeout: LIMITS.controlMs, maxBuffer: LIMITS.outputBytes, killSignal: "SIGKILL", windowsHide: true };
  const { stdout } = await invoke("docker", ["inspect", "--type", "container", "--format",
    '{{.Id}} {{.Name}} {{index .Config.Labels "learn-ia-factory.runner"}}', name], options);
  const [id, actualName, label, ...extra] = stdout.trim().split(/\s+/);
  if (!/^[a-f0-9]{64}$/.test(id) || actualName !== "/" + name || label !== "true" || extra.length) {
    throw new Error("No se confirmó la identidad y etiqueta del runner. No se eliminó.");
  }
  await invoke("docker", ["rm", "-f", id], options);
  return { name, cleanup: "REMOVED" };
}
module.exports = { createDockerRunner, removeOwnedRunner };
