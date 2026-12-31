const { askLLM } = require("../llm/ollama");

const { validateCode } = require("../validators/code");

async function generateCode(instruction, model = "qwen2.5-coder:7b") {
  const prompt = `
You are a JavaScript software developer.

Task:
${instruction}

Requirements:
- Use valid JavaScript.
- Use CommonJS modules.
- Export the requested functions.
- Return only source code.
- Do not include explanations.
- Do not include Markdown.
`;

  const result = await askLLM(prompt, model, {
    maxTokens: 256,
  });

  if (result.done !== true || result.done_reason !== "stop") {
    throw new Error("Code generation did not finish correctly");
  }

  let code = result.response.trim();

  // Remove Markdown fences if present

  const fenced = code.match(/^```(?:javascript|js)?\s*\n([\s\S]*?)\n```$/);

  if (fenced) {
    code = fenced[1].trim();
  }

  const validation = validateCode(code);

  if (!validation.passed) {
    throw new Error(`Invalid code: ${validation.reason}`);
  }

  return {
    code,
    model: result.model,
    tokens: result.eval_count,
    validation,
  };
}

module.exports = { generateCode };
