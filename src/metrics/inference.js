function toSeconds(nanoseconds = 0) {
  return nanoseconds / 1_000_000_000;
}

function getInferenceMetrics(data) {
  const generationTime = toSeconds(data.eval_duration);

  const tokensPerSecond =
    generationTime > 0 ? data.eval_count / generationTime : 0;

  return {
    model: data.model,
    totalSeconds: toSeconds(data.total_duration),
    loadSeconds: toSeconds(data.load_duration),
    promptSeconds: toSeconds(data.prompt_eval_duration),
    generationSeconds: generationTime,
    inputTokens: data.prompt_eval_count,
    outputTokens: data.eval_count,
    tokensPerSecond,
    doneReason: data.done_reason,
  };
}

module.exports = { getInferenceMetrics };
