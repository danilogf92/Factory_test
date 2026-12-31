const { executeTask } = require("./executor");
const { ProgressMonitor } = require("./progress-monitor");
const { decideRecovery } = require("./recovery-policy");

async function executeWithRetry(task, maxAttempts = 3, executor = executeTask) {
  const history = [];

  let monitor = new ProgressMonitor(2);
  let currentTask = { ...task };
  let fallbackUsed = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`${task.id} - Attempt ${attempt}/${maxAttempts}`);

    const result = await executor(currentTask);

    const progress = monitor.observe(result);

    const decision = decideRecovery({
      result,
      progress,
      attempt,
      maxAttempts,
      fallbackUsed,
      fallbackModel: task.fallbackModel,
    });

    history.push({
      attempt,
      model: currentTask.model,
      response: result.response,
      tokens: result.metrics.outputTokens,
      doneReason: result.metrics.doneReason,
      failure: decision.failure,
      status: result.status,
      action: decision.action,
    });

    console.log("Decision:", decision.action);

    switch (decision.action) {
      case "FINISH":
        return {
          ...result,
          attempts: attempt,
          history,
        };

      case "STOP":
        return {
          taskId: task.id,
          status: progress.stalled ? "STALLED" : "FAILED",
          reason: decision.reason,
          attempts: attempt,
          history,
        };

      case "SWITCH_MODEL":
        console.log("Switching model:", decision.model);

        currentTask = {
          ...task,
          model: decision.model,
        };

        fallbackUsed = true;

        monitor = new ProgressMonitor(2);

        break;

      case "RETRY":
        currentTask = {
          ...currentTask,

          prompt: `
                        Original task:
                        ${task.prompt}

                        Previous response:
                        ${result.response}

                        Validation error:
                        ${result.validation.reason}

                        Correct your response.
                        Follow the requested format.
                    `,
        };

        break;
    }
  }

  return {
    taskId: task.id,
    status: "FAILED",
    attempts: maxAttempts,
    history,
  };
}

module.exports = { executeWithRetry };
