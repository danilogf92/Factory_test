const tasks = [
  {
    id: "TASK-001",
    model: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 2 + 2? Responde solo con el número.",
    expected: "4",
  },
  {
    id: "TASK-002",
    model: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 5 por 3? Responde solo con el número.",
    expected: "15",
  },
  {
    id: "TASK-003",
    model: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 10 dividido para 2? Responde solo con el número.",
    expected: "5",
  },
  {
    id: "TASK-004",
    model: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 2 + 2? Responde solo con el número.",
    expected: "99",
  },
  {
    id: "TASK-005",
    model: "qwen3:4b",
    fallbackModel: "qwen2.5-coder:7b",
    prompt: "¿Cuánto es 2 + 2? Responde solo con el número.",
    expected: "4",
  },
];

module.exports = { tasks };
