const test = require("node:test");
const assert = require("node:assert/strict");

const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");

const { writeFile } = require("../src/tools/write-file");

async function createWorkspace(t) {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "harness-"));

  t.after(async () => {
    await fs.rm(workspace, {
      recursive: true,
      force: true,
    });
  });

  return workspace;
}

test("Create JavaScript file", async (t) => {
  const workspace = await createWorkspace(t);

  const result = await writeFile("example.js", "const value = 10;", workspace);

  const content = await fs.readFile(result.path, "utf8");

  assert.equal(result.success, true);

  assert.equal(content, "const value = 10;");
});

test("Reject invalid file path", async (t) => {
  const workspace = await createWorkspace(t);

  await assert.rejects(
    writeFile("../example.js", "const value = 10;", workspace),

    /Invalid filename/,
  );
});

test("Prevent file overwrite", async (t) => {
  const workspace = await createWorkspace(t);

  await writeFile("example.js", "const value = 10;", workspace);

  await assert.rejects(
    writeFile("example.js", "const value = 20;", workspace),

    { code: "EEXIST" },
  );

  const content = await fs.readFile(path.join(workspace, "example.js"), "utf8");

  assert.equal(content, "const value = 10;");
});
