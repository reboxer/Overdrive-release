export type VoiceAudioProblem =
  | 'mic_denied'
  | 'mic_unavailable'
  | 'mic_unsupported'
  | 'mic_start_failed'
  | 'no_realtime_audio';

/** Named after its text in genai.*. */
export class VoiceAudioError extends Error {
  constructor(readonly problem: VoiceAudioProblem) {
    super(problem);
  }
}

/** The microphone and the speaker for a spoken conversation; 16-bit mono sound both ways. */
export interface VoiceAudio {
  start: (
    inputRate: number,
    outputRate: number,
    onSound: (pcm: ArrayBuffer) => void,
  ) => Promise<void>;
  play: (pcm: ArrayBuffer) => void;
  /** What plays from here on belongs to a new answer. */
  newAnswer: () => void;
  /** Drops what hasn't been heard; how much of the answer was heard, in ms. */
  silence: () => Promise<number>;
  close: () => void;
}
