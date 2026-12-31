const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const CONFIG_FILE = path.resolve(__dirname, "../../.ollama.local.json");
const PROVIDERS = Object.freeze({
  docker: "http://127.0.0.1:20006",
  windows: "http://127.0.0.1:20007",
  native: "http://127.0.0.1:11434",
});

// La URL es un origen HTTP, nunca una ruta de API ni una credencial.
function validateUrl(value) {
  let url;
  try {
    if (typeof value !== "string" || !value.trim()) throw new Error();
    url = new URL(value);
  } catch {
    throw new TypeError("OLLAMA_URL inválida: se requiere un origen HTTP(S).");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.search || url.hash || url.pathname !== "/") {
    throw new TypeError("OLLAMA_URL debe ser una URL HTTP(S) sin credenciales, ruta ni parámetros.");
  }
  return url.origin;
}

function validateProvider(provider) {
  if (!Object.hasOwn(PROVIDERS, provider)) {
    throw new TypeError("Proveedor inválido. Usa docker, windows o native.");
  }
  return provider;
}

function resolveProvider({ env = process.env, configFile = CONFIG_FILE } = {}) {
  // Una variable explícita tiene prioridad sobre la preferencia persistida.
  if (env.OLLAMA_URL?.trim()) {
    return { provider: "custom", baseUrl: validateUrl(env.OLLAMA_URL), source: "environment" };
  }
  let config;
  try {
    config = fs.readFileSync(configFile, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { provider: "docker", baseUrl: PROVIDERS.docker, source: "default" };
  }
  let data;
  try { data = JSON.parse(config); }
  catch { throw new Error("Configuración local de Ollama inválida. Usa npm run ollama:config -- set windows, native o docker."); }
  if (!data || data.version !== 1) throw new Error("Versión de configuración Ollama no admitida.");
  const provider = validateProvider(data.provider);
  return { provider, baseUrl: PROVIDERS[provider], source: "local" };
}

function saveProvider(provider, configFile = CONFIG_FILE) {
  validateProvider(provider);
  const tmp = configFile + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, provider }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    fs.renameSync(tmp, configFile);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return { provider, baseUrl: PROVIDERS[provider], source: "local" };
}

module.exports = { CONFIG_FILE, PROVIDERS, validateUrl, resolveProvider, saveProvider };
