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
    });

    console.table(
      result.history.map((item) => ({
        ...item,
        response: item.response.slice(0, 50),
      })),
    );
  }

  console.log("Final results:");

  console.table(results);
}

main().catch(console.error);
