const { writeFile } = require("../tools/write-file");

async function main() {
  const code = `
function sum(a, b) {
    return a + b;
}

module.exports = { sum };
`;

  const result = await writeFile("calculator.js", code);

  console.table(result);
}

main().catch(console.error);
