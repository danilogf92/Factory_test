const { askLLM } = require("../llm/ollama");

const { getInferenceMetrics } = require("../metrics/inference");

const { validateResponse } = require("../validators/response");

async function executeTask(task) {
  console.log(`Executing ${task.id}`);

  const result = await askLLM(task.prompt, task.model);

  const metrics = getInferenceMetrics(result);

  const validation = validateResponse(result, task.expected);

  return {
    taskId: task.id,
    status: validation.passed ? "PASSED" : "FAILED",
    response: result.response,
    metrics,
    validation,
  };
}

module.exports = { executeTask };
