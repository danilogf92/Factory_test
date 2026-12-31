const fs = require("node:fs");
const path = require("node:path");
const { LIMITS } = require("./resource-limits");

const ROOT = path.resolve(__dirname, "../..");
const IMAGE = "node:22-alpine";
const LABEL = "learn-ia-factory.runner=true";

function checkedPath(file) {
  // --mount interpreta CSV: no permitimos separadores ni comillas.
  if (/[,\r\n"]/.test(file)) throw new Error("Ruta de montaje no admitida.");
  return file;
}

function resolveMounts(workspace, verificationFile, root = ROOT) {
  if (!/^[a-zA-Z0-9_-]+\.check\.cjs$/.test(verificationFile)) {
    throw new Error("Nombre de verificación inválido.");
  }
  const allowedRoot = path.join(fs.realpathSync(root), "workspace");
  const verificationRoot = path.join(fs.realpathSync(root), "verification");
  for (const dir of [allowedRoot, verificationRoot]) {
    if (fs.lstatSync(dir).isSymbolicLink() || !fs.statSync(dir).isDirectory()) {
      throw new Error("Directorio de montaje inválido.");
    }
  }
  const candidate = fs.realpathSync(workspace);
  const relative = path.relative(allowedRoot, candidate);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative) ||
      !fs.statSync(candidate).isDirectory()) {
    throw new Error("El candidato debe estar dentro de workspace.");
  }
  const check = path.join(verificationRoot, verificationFile);
  if (!fs.lstatSync(check).isFile() || fs.lstatSync(check).isSymbolicLink()) {
    throw new Error("La verificación debe ser un archivo regular.");
  }
  return { workspace: checkedPath(candidate), verification: checkedPath(check), verificationFile };
}

function buildCreateArgs(name, mounts) {
  if (!/^harness-test-[a-f0-9-]{36}$/.test(name)) throw new Error("Identificador de ejecución inválido.");
  return [
    "create", "--pull=never", "--name", name, "--label", LABEL,
    "--network", "none", "--read-only", "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges", "--memory", LIMITS.memory,
    "--memory-swap", LIMITS.memory, "--cpus", LIMITS.cpus,
    "--pids-limit", LIMITS.pids, "--user", "1000:1000", "--init",
    "--log-driver", "local", "--log-opt", "max-size=1m", "--log-opt", "max-file=1", "--log-opt", "compress=false",
    "--mount", `type=bind,source=${mounts.workspace},target=/workspace,readonly`,
    "--mount", `type=bind,source=${mounts.verification},target=/verification/${mounts.verificationFile},readonly`,
    IMAGE, "node", "--test", `/verification/${mounts.verificationFile}`,
  ];
}
module.exports = { ROOT, IMAGE, LABEL, resolveMounts, buildCreateArgs };
