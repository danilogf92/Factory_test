function classifyFailure(result, progress) {
  if (result.status === "PASSED") {
    return "SUCCESS";
  }

  if (result.metrics.doneReason === "length") {
    return "TOKEN_LIMIT";
  }

  if (progress.stalled) {
    return "REPEATED_RESPONSE";
  }

  if (result.metrics.doneReason !== "stop") {
    return "INCOMPLETE_GENERATION";
  }

  return "INVALID_RESPONSE";
}

module.exports = { classifyFailure };
