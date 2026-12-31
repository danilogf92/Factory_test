const test = require("node:test");
const assert = require("node:assert/strict");

const { executeWithRetry } = require("../src/harness/loop");

const task = {
  id: "TEST-001",
  model: "qwen3:4b",
  fallbackModel: "qwen2.5-coder:7b",
  prompt: "Calculate 2 + 2.",
  expected: "4",
};

function createResult(task, response, passed, doneReason = "stop") {
  return {
    taskId: task.id,
    response,

    status: passed ? "PASSED" : "FAILED",

    metrics: {
      model: task.model,
      doneReason,
      outputTokens: doneReason === "length" ? 64 : 2,
    },

    validation: {
      passed,
      reason: passed ? "All criteria passed" : "Unexpected response",
    },
  };
}

test("Stop after successful execution", async () => {
  let calls = 0;

  const fakeExecutor = async (task) => {
    calls++;

    return createResult(task, "4", true);
  };

  const result = await executeWithRetry(task, 3, fakeExecutor);

  assert.equal(result.status, "PASSED");
  assert.equal(result.attempts, 1);
  assert.equal(calls, 1);
});

test("Recover using fallback model", async () => {
  const models = [];

  const fakeExecutor = async (task) => {
    models.push(task.model);

    if (task.model === "qwen3:4b") {
      return createResult(task, "Incomplete response", false, "length");
    }

    return createResult(task, "4", true);
  };

  const result = await executeWithRetry(task, 3, fakeExecutor);

  assert.equal(result.status, "PASSED");
  assert.equal(result.attempts, 2);

  assert.deepEqual(models, ["qwen3:4b", "qwen2.5-coder:7b"]);
});

test("Stop repeated failed responses", async () => {
  let calls = 0;

  const fakeExecutor = async (task) => {
    calls++;

    return createResult(task, "4", false);
  };

  const invalidTask = {
    ...task,
    expected: "99",
    fallbackModel: null,
  };

  const result = await executeWithRetry(invalidTask, 3, fakeExecutor);

  assert.equal(result.status, "STALLED");
  assert.equal(result.attempts, 2);
  assert.equal(calls, 2);
});
