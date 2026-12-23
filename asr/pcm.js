// Mix down the tab channels and average samples into 16 kHz frames for TinyASR.
class VadanaPCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(4000);
    this.used = 0;
    this.phase = 0;
    this.sample = 0;
    this.port.onmessage = () => {
      this.finished = true;
      this.flush();
      this.port.postMessage({done:true});
    };
  }

  flush() {
    if (!this.used) return;
    const pcm = this.used === this.buffer.length ? this.buffer : this.buffer.slice(0,this.used);
    this.port.postMessage({pcm},[pcm.buffer]);
    this.buffer = new Float32Array(4000);
    this.used = 0;
  }

  process(inputs) {
    if (this.finished) return false;
    const channels = inputs[0];
    if (!channels?.length) return true;
    for (let i = 0; i < channels[0].length; i++) {
      let sum = 0;
      for (const channel of channels) sum += channel[i];
      const mono = sum / channels.length;
      const toBoundary = sampleRate - this.phase;
      if (toBoundary > 16000) {
        this.sample += mono * 16000;
        this.phase += 16000;
      } else {
        this.buffer[this.used++] = (this.sample + mono * toBoundary) / sampleRate;
        this.phase = 16000 - toBoundary;
        this.sample = mono * this.phase;
        if (this.used === this.buffer.length) this.flush();
      }
    }
    return true;
  }
}
registerProcessor('vadana-pcm',VadanaPCM);
