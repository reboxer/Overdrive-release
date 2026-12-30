// Browser, on the sound's own thread: plays 16-bit sound as it arrives, from a one-second ring. Any message that isn't sound empties it.
const PRIME_SAMPLES = 3840;

class PcmPlayer extends AudioWorkletProcessor {
  private ring = new Float32Array(48000);
  private read = 0;
  private size = 0;
  private primed = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }: MessageEvent) => {
      if (data instanceof ArrayBuffer) this.push(new Int16Array(data));
      else this.reset();
    };
  }

  reset() {
    this.read = 0;
    this.size = 0;
    this.primed = false;
  }

  /** When full, the oldest sound makes room. */
  push(pcm: Int16Array) {
    const { ring } = this;
    const from = Math.max(0, pcm.length - ring.length);
    const incoming = pcm.length - from;
    const over = Math.max(0, this.size + incoming - ring.length);
    this.read = (this.read + over) % ring.length;
    this.size -= over;
    let at = (this.read + this.size) % ring.length;
    for (let i = from; i < pcm.length; i++) {
      ring[at] = pcm[i] / 32768;
      if (++at === ring.length) at = 0;
    }
    this.size += incoming;
  }

  process(_inputs: Float32Array[][], [output]: Float32Array[][]) {
    const [first] = output;
    // A little is held back first, so an uneven connection doesn't stutter.
    if (this.size >= PRIME_SAMPLES) this.primed = true;
    const n = this.primed ? Math.min(this.size, first.length) : 0;
    for (let i = 0; i < n; i++) {
      first[i] = this.ring[this.read];
      if (++this.read === this.ring.length) this.read = 0;
    }
    this.size -= n;
    if (n < first.length) {
      first.fill(0, n);
      if (this.size === 0) this.primed = false;
    }
    for (let c = 1; c < output.length; c++) output[c].set(first);
    return true;
  }
}

registerProcessor('pcm-player', PcmPlayer);
