const { generateCode } = require("../generators/code-generator");

const { writeFile } = require("../tools/write-file");

async function main() {
  console.log("Generating JavaScript code...");

  console.time("Generation");

  const result = await generateCode(
    "Crea una función llamada multiply que multiplique dos números.",
  );

  console.timeEnd("Generation");

  console.log("Generated code:");
  console.log(result.code);

  console.table(result.validation);

  const file = await writeFile("generated-calculator.js", result.code);

  console.table(file);
}

main().catch((error) => {
  console.error(error.message);

  process.exitCode = 1;
});
