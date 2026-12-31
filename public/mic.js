/* Runs on the audio thread: turns the microphone into 60 ms pieces at 16 kHz. */
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.out = new Float32Array(960); this.i = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let k = 0; k < ch.length; k++) {
      this.sum += ch[k]; this.n++; this.pos++;
      if (this.pos >= this.step) {
        this.pos -= this.step; this.out[this.i++] = this.sum / this.n; this.sum = 0; this.n = 0;
        if (this.i === 960) { this.port.postMessage(this.out.slice()); this.i = 0; }
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
