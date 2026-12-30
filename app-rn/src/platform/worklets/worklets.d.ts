// What an audio worklet has around it; TypeScript's own list of the browser leaves it out.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor,
): void;
declare const sampleRate: number;
declare const currentTime: number;

/** Vite compiles the file by itself and gives its address. */
declare module '*?worker&url' {
  const url: string;
  export default url;
}
