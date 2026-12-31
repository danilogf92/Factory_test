const test = require("node:test");
const assert = require("node:assert/strict");

const { validateCode } = require("../src/validators/code");

test("Accept valid JavaScript", () => {
  const result = validateCode("const value = 10;");

  assert.equal(result.passed, true);
});

test("Reject invalid JavaScript", () => {
  const result = validateCode("const value = ;");

  assert.equal(result.passed, false);
});

test("Reject empty code", () => {
  const result = validateCode("");

  assert.equal(result.passed, false);
});
