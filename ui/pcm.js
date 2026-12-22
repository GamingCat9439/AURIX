class Recorder extends AudioWorkletProcessor {
  data = new Float32Array(1024);
  n = 0;
  process(inputs) {
    const a = inputs[0]?.[0];
    if (a)
      for (const value of a) {
        this.data[this.n++] = value;
        if (this.n === this.data.length) {
          this.port.postMessage(this.data);
          this.n = 0;
        }
      }
    return true;
  }
}
registerProcessor("pcm", Recorder);
