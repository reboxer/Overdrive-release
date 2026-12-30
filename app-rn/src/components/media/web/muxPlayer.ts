// Browser: plays the live stream in a video element, for pages without WebCodecs (plain http). jmuxer wraps the raw
// stream into the MP4 pieces the element takes.
import { show, type Play } from './livePlayer';
import { openStream } from './stream';

export const loadMuxer = () => import('jmuxer');

/** Behind by more than this, it jumps to the newest picture. */
const LATE_S = 1.5;

export const playMuxed: Play = async (host, on) => {
  const { default: JMuxer } = await loadMuxer();
  const video = show(host, document.createElement('video'));
  Object.assign(video, { muted: true, autoplay: true, playsInline: true });
  const muxer = new JMuxer({
    node: video,
    mode: 'video',
    flushingTime: 0,
    fps: 10,
    debug: false,
    onReady: () => void video.play().catch(() => undefined),
    onError: () => undefined,
  });
  const newest = setInterval(() => {
    const { buffered } = video;
    if (video.paused || !buffered.length) return;
    const end = buffered.end(buffered.length - 1);
    if (end - video.currentTime > LATE_S) video.currentTime = end - 0.1;
  }, 2000);
  const stream = openStream('/ws', {
    ...on,
    data(packet) {
      muxer.feed({ video: packet });
      if (!video.videoWidth) return;
      stream.shown();
      on.frame(video.videoWidth, video.videoHeight);
    },
  });
  return () => {
    clearInterval(newest);
    stream.stop();
    try {
      muxer.destroy();
    } catch {
      // It was never ready.
    }
  };
};
