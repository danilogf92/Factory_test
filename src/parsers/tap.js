function getCount(output, key) {
  const pattern = new RegExp(`^# ${key}\\s+(\\d+)\\r?$`, "gm");

  const matches = [...output.matchAll(pattern)];

  if (matches.length !== 1) {
    return null;
  }

  return Number(matches[0][1]);
}

function parseTAP(output, expectedTests) {
  const summary = {
    totalTests: getCount(output, "tests"),
    passedTests: getCount(output, "pass"),
    failedTests: getCount(output, "fail"),
    cancelledTests: getCount(output, "cancelled"),
    skippedTests: getCount(output, "skipped"),
    todoTests: getCount(output, "todo"),
  };

  const complete = Object.values(summary).every((value) => value !== null);

  if (!complete) {
    return {
      ...summary,
      passed: false,
      reason: "Incomplete test report",
    };
  }

  const passed =
    summary.totalTests === expectedTests &&
    summary.passedTests === expectedTests &&
    summary.failedTests === 0 &&
    summary.cancelledTests === 0 &&
    summary.skippedTests === 0 &&
    summary.todoTests === 0;

  return {
    ...summary,
    passed,
    reason: passed
      ? "All acceptance criteria passed"
      : "Test requirements not satisfied",
  };
}

module.exports = { parseTAP };
