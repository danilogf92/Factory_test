function validateResponse(result, expected) {
  if (result.done !== true) {
    return {
      passed: false,
      reason: "Generation not completed",
    };
  }

  if (result.done_reason !== "stop") {
    return {
      passed: false,
      reason: "Unexpected termination",
    };
  }

  const actual = result.response.trim();

  if (actual !== expected) {
    return {
      passed: false,
      reason: "Unexpected response",
      expected,
      actual,
    };
  }

  return {
    passed: true,
    reason: "All criteria passed",
    expected,
    actual,
  };
}

module.exports = { validateResponse };
