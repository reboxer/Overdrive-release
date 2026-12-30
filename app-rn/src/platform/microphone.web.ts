// Browser: the microphone as 16-bit sound, ready to send.
import voiceCapture from './worklets/voiceCapture?worker&url';

const TARGET_RATE = 16000;
/** Sound that waited longer than this is dropped: talking late is worse than a gap. */
const MAX_AGE_MS = 250;

type MicrophoneProblem =
  | 'insecure'
  | 'https'
  | 'unsupported'
  | 'denied'
  | 'unavailable'
  | 'activate_failed'
  | 'start_failed';

export class MicrophoneError extends Error {
  constructor(readonly problem: MicrophoneProblem) {
    super(problem);
  }
}

export interface Microphone {
  readonly sampleRate: number;
  /** Starts passing sound on at `rate` (sampleRate unless given); `level` is its loudness, 0 to 1. */
  start: (
    onSound: (pcm: ArrayBuffer, level: number) => void,
    rate?: number,
  ) => Promise<void>;
  close: () => void;
}

/** Must be called straight from a press: browsers only let a press start sound processing. */
export async function openMicrophone(): Promise<Microphone> {
  if (typeof AudioContext === 'undefined')
    throw new MicrophoneError('unsupported');
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    throw new MicrophoneError('start_failed');
  }
  const close = () => {
    if (context.state !== 'closed') context.close().catch(() => undefined);
  };
  if (!navigator.mediaDevices?.getUserMedia) {
    close();
    // Browsers hide the microphone on plain http pages, such as a WireGuard address.
    throw new MicrophoneError(window.isSecureContext ? 'https' : 'insecure');
  }
  if (!context.audioWorklet) {
    close();
    throw new MicrophoneError('unsupported');
  }
  const resumed = context.resume();
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (e) {
    close();
    throw new MicrophoneError(
      (e as Error).name === 'NotAllowedError' ? 'denied' : 'unavailable',
    );
  }
  return {
    sampleRate: TARGET_RATE,
    close: () => {
      stream.getTracks().forEach(track => track.stop());
      close();
    },
    start: async (onSound, rate = TARGET_RATE) => {
      await resumed.catch(() => undefined);
      if (context.state !== 'running')
        throw new MicrophoneError('activate_failed');
      try {
        await context.audioWorklet.addModule(voiceCapture);
        const source = context.createMediaStreamSource(stream);
        const capture = new AudioWorkletNode(context, 'voice-capture', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
          processorOptions: { targetSampleRate: rate, blockSize: 2048 },
        });
        // It has to be connected to run; it only ever puts out silence.
        source.connect(capture).connect(context.destination);
        const clockOffset = performance.now() - context.currentTime * 1000;
        capture.port.onmessage = ({ data }) => {
          const age = performance.now() - clockOffset - data.contextTime * 1000;
          if (age <= MAX_AGE_MS)
            onSound(data.pcm, Math.min(1, Math.max(0, data.rms) * 4.5));
        };
      } catch {
        throw new MicrophoneError('start_failed');
      }
    },
  };
}
