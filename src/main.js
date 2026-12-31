const { tasks } = require("./tasks/definitions");

const { executeWithRetry } = require("./harness/loop");

async function main() {
  const results = [];

  for (const task of tasks) {
    const result = await executeWithRetry(task, 3);

    results.push({
      task: task.id,
      status: result.status,
      attempts: result.attempts,
      failure: result.failure?.code || null,
    });

    if (result.failure) console.table(result.failure);
    console.table(
      result.history.map((item) => ({
        ...item,
        response: item.response.slice(0, 50),
      })),
    );
    if (result.status === "BLOCKED") {
      console.warn("Lote detenido: las tareas pendientes no se iniciaron.");
      break;
    }
  }

  console.log("Resultados finales:");

  console.table(results);
  if (results.some(item => item.status === "BLOCKED")) process.exitCode = 1;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
