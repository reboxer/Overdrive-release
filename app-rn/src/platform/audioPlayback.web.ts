// Browser: plays live 16-bit sound as it arrives.
import pcmPlayer from './worklets/pcmPlayer?worker&url';

export interface LivePlayer {
  play: (pcm: ArrayBuffer) => void;
  /** Drops what hasn't been heard yet. */
  reset: () => void;
  mute: (on: boolean) => void;
  setSampleRate: (rate: number) => void;
  resume: () => void;
  close: () => void;
}

const DEFAULT_RATE = 48000;
const PRESSES = ['touchend', 'pointerup', 'click'];

/** Must be called straight from a press. Undefined where the browser can't play live sound. */
export async function openLivePlayer(): Promise<LivePlayer | undefined> {
  if (typeof AudioContext === 'undefined') return undefined;
  const context = new AudioContext({
    latencyHint: 'interactive',
    sampleRate: DEFAULT_RATE,
  });
  const out = context.createGain();
  out.connect(context.destination);
  await context.resume();

  let rate = DEFAULT_RATE;
  let ring: AudioWorkletNode | null = null;
  // Plain http pages have no worklets: there each packet is scheduled after the one before.
  if (context.audioWorklet && context.sampleRate === DEFAULT_RATE) {
    try {
      await context.audioWorklet.addModule(pcmPlayer);
      ring = new AudioWorkletNode(context, 'pcm-player', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      ring.connect(out);
    } catch {
      ring = null;
    }
  }
  let nextAt = 0;
  const waiting = new Set<AudioBufferSourceNode>();
  const reset = () => {
    nextAt = 0;
    waiting.forEach(s => {
      s.stop();
      s.disconnect();
    });
    waiting.clear();
    ring?.port.postMessage('reset');
  };
  const schedule = (pcm: Int16Array) => {
    if (!pcm.length) return;
    const packet = context.createBuffer(1, pcm.length, rate);
    const samples = packet.getChannelData(0);
    pcm.forEach((s, i) => {
      samples[i] = s / 32768;
    });
    const now = context.currentTime;
    if (nextAt > now + 0.5) reset();
    if (nextAt < now + 0.06) nextAt = now + 0.08;
    const source = context.createBufferSource();
    source.buffer = packet;
    source.connect(out);
    source.onended = () => {
      source.disconnect();
      waiting.delete(source);
    };
    waiting.add(source);
    source.start(nextAt);
    nextAt += pcm.length / rate;
  };
  // iOS stops the sound again once the press is over: the next one starts it.
  const wake = () => {
    if (context.state === 'suspended') context.resume().catch(() => undefined);
    else calm();
  };
  const calm = () => PRESSES.forEach(e => removeEventListener(e, wake));
  return {
    play: pcm => {
      if (context.state === 'closed') return;
      if (ring) ring.port.postMessage(pcm, [pcm]);
      else schedule(new Int16Array(pcm));
    },
    reset,
    mute: on => {
      out.gain.value = on ? 0 : 1;
      reset();
    },
    setSampleRate: r => {
      rate = r;
    },
    resume: () => {
      wake();
      if (context.state === 'suspended')
        PRESSES.forEach(e => addEventListener(e, wake));
    },
    close: () => {
      calm();
      reset();
      context.close().catch(() => undefined);
    },
  };
}
