declare module 'jmuxer' {
  export default class JMuxer {
    constructor(options: {
      node: HTMLVideoElement;
      mode: 'video';
      flushingTime: number;
      fps: number;
      debug: boolean;
      onReady: () => void;
      onError: () => void;
    });
    feed(data: { video: Uint8Array }): void;
    destroy(): void;
  }
}
