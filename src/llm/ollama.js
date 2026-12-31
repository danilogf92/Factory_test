const OLLAMA_URL = "http://127.0.0.1:20006";

async function askLLM(prompt, model = "qwen3:4b", { maxTokens = 64 } = {}) {
  const response = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      think: false,

      options: {
        num_predict: maxTokens,
        temperature: 0.1,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.status}`);
  }

  return await response.json();
}

module.exports = { askLLM };
