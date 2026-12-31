const factorialTask = {
  id: "CODE-001",

  filename: "factorial.js",

  instruction: `
Implement a function named factorial.

Requirements:
- Export the factorial function using CommonJS.
- Factorial of zero must return 1.
- Factorial of one must return 1.
- Factorial of three must return 6.
- Factorial of five must return 120.
- Factorial of ten must return 3628800.
- Negative numbers must throw an error.
`,

  verificationFile: "factorial.check.cjs",

  expectedTests: 6,

  maxAttempts: 3,

  initialCode: `
function factorial(n) {

    if (n < 0) {
        throw new Error("Invalid number");
    }

    return n;
}

module.exports = { factorial };
`,
};

module.exports = { factorialTask };
