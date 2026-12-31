const { Script } = require("node:vm");

function validateCode(code) {
  if (typeof code !== "string" || code.trim() === "") {
    return {
      passed: false,
      reason: "Empty code",
    };
  }

  try {
    new Script(code);

    return {
      passed: true,
      reason: "Valid JavaScript syntax",
    };
  } catch (error) {
    return {
      passed: false,
      reason: error.message,
    };
  }
}

module.exports = { validateCode };
