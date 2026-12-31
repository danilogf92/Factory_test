const test = require("node:test");
const assert = require("node:assert/strict");

const { decideRecovery } = require("../src/harness/recovery-policy");

function createScenario(overrides = {}) {
  return {
    result: {
      status: "FAILED",
      metrics: {
        model: "qwen3:4b",
        doneReason: "stop",
      },
    },

    progress: {
      stalled: false,
    },

    attempt: 1,
    maxAttempts: 3,
    fallbackUsed: false,
    fallbackModel: "qwen2.5-coder:7b",

    ...overrides,
  };
}

test("Finish successful task", () => {
  const scenario = createScenario();

  scenario.result.status = "PASSED";

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "FINISH");
});

test("Switch model when token limit is reached", () => {
  const scenario = createScenario();

  scenario.result.metrics.doneReason = "length";

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "SWITCH_MODEL");

  assert.equal(decision.model, "qwen2.5-coder:7b");
});

test("Stop when attempt budget is exhausted", () => {
  const scenario = createScenario({
    attempt: 3,
  });

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "STOP");
});

test("Stop repeated failures without fallback", () => {
  const scenario = createScenario({
    fallbackModel: null,
    progress: {
      stalled: true,
    },
  });

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "STOP");
});

test("Retry invalid response", () => {
  const scenario = createScenario();

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "RETRY");
});

test("Reserve last attempt for fallback model", () => {
  const scenario = createScenario({
    attempt: 2,
  });

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "SWITCH_MODEL");
});

test("Do not reuse fallback after token limit", () => {
  const scenario = createScenario({
    fallbackUsed: true,
  });

  scenario.result.metrics.doneReason = "length";

  const decision = decideRecovery(scenario);

  assert.equal(decision.action, "STOP");
});
