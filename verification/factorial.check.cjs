const test = require("node:test");
const assert = require("node:assert/strict");

const { factorial } = require("../workspace/factorial.js");

test("Factorial of zero", () => {
  assert.equal(factorial(0), 1);
});

test("Factorial of one", () => {
  assert.equal(factorial(1), 1);
});

test("Factorial of three", () => {
  assert.equal(factorial(3), 6);
});

test("Factorial of five", () => {
  assert.equal(factorial(5), 120);
});

test("Factorial of ten", () => {
  assert.equal(factorial(10), 3628800);
});

test("Reject negative numbers", () => {
  assert.throws(() => factorial(-1));
});
