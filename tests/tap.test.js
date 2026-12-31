const test = require("node:test");
const assert = require("node:assert/strict");

const { parseTAP } = require("../src/parsers/tap");

function createReport({ total = 6, passed = 6, failed = 0, skipped = 0 } = {}) {
  return `
# tests ${total}
# pass ${passed}
# fail ${failed}
# cancelled 0
# skipped ${skipped}
# todo 0
`;
}

test("Accept successful test report", () => {
  const result = parseTAP(createReport(), 6);

  assert.equal(result.passed, true);
});

test("Reject failed tests", () => {
  const output = createReport({
    passed: 5,
    failed: 1,
  });

  const result = parseTAP(output, 6);

  assert.equal(result.passed, false);
});

test("Reject missing tests", () => {
  const output = createReport({
    total: 5,
    passed: 5,
  });

  const result = parseTAP(output, 6);

  assert.equal(result.passed, false);
});

test("Reject skipped tests", () => {
  const output = createReport({
    passed: 5,
    skipped: 1,
  });

  const result = parseTAP(output, 6);

  assert.equal(result.passed, false);
});

test("Reject incomplete report", () => {
  const result = parseTAP("", 6);

  assert.equal(result.passed, false);
});
