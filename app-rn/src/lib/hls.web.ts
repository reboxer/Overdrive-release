// Browser: hls.js, loaded when something first streams.
import type HlsType from 'hls.js';

let loading: Promise<typeof HlsType> | null = null;
export function loadHls() {
  loading ??= import('hls.js/light').then(m => m.default as typeof HlsType);
  loading.catch(() => (loading = null));
  return loading;
}

/** Without it a browser can only stream by itself (Safari). */
export const mediaSource = (): typeof MediaSource | undefined =>
  window.MediaSource ??
  (window as { ManagedMediaSource?: typeof MediaSource }).ManagedMediaSource;

export const streamsItself = (video: HTMLVideoElement) =>
  !!video.canPlayType('application/vnd.apple.mpegurl');
