const { classifyFailure } = require("./failure-classifier");

function decideRecovery({
  result,
  progress,
  attempt,
  maxAttempts,
  fallbackUsed,
  fallbackModel,
}) {
  const failure = classifyFailure(result, progress);

  if (failure === "SUCCESS") {
    return {
      action: "FINISH",
      failure,
    };
  }

  const remainingAttempts = maxAttempts - attempt;

  if (remainingAttempts <= 0) {
    return {
      action: "STOP",
      failure,
      reason: "Attempt budget exhausted",
    };
  }

  const canSwitch =
    !fallbackUsed && fallbackModel && fallbackModel !== result.metrics.model;

  const shouldSwitch =
    failure === "TOKEN_LIMIT" ||
    failure === "REPEATED_RESPONSE" ||
    failure === "INCOMPLETE_GENERATION" ||
    remainingAttempts === 1;

  if (canSwitch && shouldSwitch) {
    return {
      action: "SWITCH_MODEL",
      model: fallbackModel,
      failure,
      reason: "Alternative model selected",
    };
  }

  if (
    failure === "REPEATED_RESPONSE" ||
    failure === "TOKEN_LIMIT" ||
    failure === "INCOMPLETE_GENERATION"
  ) {
    return {
      action: "STOP",
      failure,
      reason: "Task requires review",
    };
  }

  return {
    action: "RETRY",
    failure,
    reason: "Response validation failed",
  };
}

module.exports = { decideRecovery };
