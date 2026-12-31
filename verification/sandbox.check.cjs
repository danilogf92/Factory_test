// Pruebas de aceptación confiables; no las escribe el modelo.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");

const denied = error => ["EROFS", "EACCES", "EPERM"].includes(error.code);
test("Ejecutar como usuario no privilegiado", () => {
  assert.equal(process.getuid(), 1000);
  assert.equal(process.getgid(), 1000);
});
test("Leer candidato sin permitir modificaciones", () => {
  assert.equal(fs.readFileSync("/workspace/fixture.txt", "utf8"), "sandbox");
  assert.throws(() => fs.writeFileSync("/workspace/fixture.txt", "changed"), denied);
});
test("Impedir escritura en el directorio de verificación", () => {
  assert.throws(() => fs.writeFileSync("/verification/probe.txt", "test"), denied);
});
test("Impedir escritura en la raíz del contenedor", () => {
  assert.throws(() => fs.writeFileSync("/tmp/probe.txt", "test"), denied);
});
test("No disponer de interfaces de red externas", () => {
  assert.ok(Object.keys(os.networkInterfaces()).every(name => name === "lo"));
});
test("No montar socket Docker", () => {
  assert.equal(fs.existsSync("/var/run/docker.sock"), false);
});
