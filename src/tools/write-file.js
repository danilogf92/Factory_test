const fs = require("node:fs/promises");
const path = require("node:path");

const WORKSPACE = path.resolve(__dirname, "../../workspace");

async function writeFile(filename, content, workspace = WORKSPACE) {
  if (typeof filename !== "string" || !/^[a-zA-Z0-9_-]+\.js$/.test(filename)) {
    throw new Error("Invalid filename");
  }

  if (typeof content !== "string") {
    throw new Error("Invalid content");
  }

  await fs.mkdir(workspace, {
    recursive: true,
  });

  const filePath = path.join(workspace, filename);

  await fs.writeFile(filePath, content, {
    encoding: "utf8",
    flag: "wx",
  });

  return {
    success: true,
    filename,
    path: filePath,
    bytes: Buffer.byteLength(content),
  };
}

module.exports = { writeFile };
