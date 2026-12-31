class ProgressMonitor {
  constructor(maxRepeated = 2) {
    this.maxRepeated = maxRepeated;
    this.lastSignature = null;
    this.repeated = 0;
  }

  observe(result) {
    const signature = JSON.stringify([
      result.response.trim(),
      result.validation.reason,
    ]);

    if (signature === this.lastSignature) {
      this.repeated++;
    } else {
      this.repeated = 1;
    }

    this.lastSignature = signature;

    return {
      repeated: this.repeated,
      stalled: this.repeated >= this.maxRepeated,
    };
  }
}

module.exports = { ProgressMonitor };
