// Browser, on the sound's own thread: turns the microphone into 16 kHz, 16-bit blocks for the car.
class VoiceCapture extends AudioWorkletProcessor {
  private targetSampleRate: number;
  private block: Float32Array;
  private filled = 0;

  constructor({ processorOptions }: AudioWorkletNodeOptions) {
    super();
    this.targetSampleRate = processorOptions!.targetSampleRate;
    this.block = new Float32Array(processorOptions!.blockSize);
  }

  process([input]: Float32Array[][]) {
    const channel = input && input[0];
    if (!channel) return true;
    let read = 0;
    while (read < channel.length) {
      const n = Math.min(
        this.block.length - this.filled,
        channel.length - read,
      );
      this.block.set(channel.subarray(read, read + n), this.filled);
      this.filled += n;
      read += n;
      if (this.filled === this.block.length) {
        this.send();
        this.filled = 0;
      }
    }
    return true;
  }

  /** Averages the samples that fall into each one sent. */
  send() {
    const { block } = this;
    const ratio = sampleRate / Math.min(this.targetSampleRate, sampleRate);
    const pcm = new Int16Array(Math.max(1, Math.floor(block.length / ratio)));
    let squares = 0;
    for (const s of block) squares += s * s;
    let read = 0;
    for (let i = 0; i < pcm.length; i++) {
      const end = Math.min(block.length, Math.floor((i + 1) * ratio));
      const count = end - read;
      let sum = 0;
      while (read < end) sum += block[read++];
      const s = Math.max(-1, Math.min(1, count > 0 ? sum / count : 0));
      pcm[i] = s < 0 ? s * 32768 : s * 32767;
    }
    this.port.postMessage(
      {
        pcm: pcm.buffer,
        rms: Math.sqrt(squares / block.length),
        contextTime: currentTime,
      },
      [pcm.buffer],
    );
  }
}

registerProcessor('voice-capture', VoiceCapture);
