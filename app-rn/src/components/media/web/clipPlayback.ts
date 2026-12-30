// Browser: opens one clip in a video element: the file itself, or in small pieces when it takes too long to open
// (shared/clip-playback.js).
import type HlsType from 'hls.js';
import { versionOf, type Clip } from '@api/endpoints/recordings';
import { loadHls, mediaSource, streamsItself } from '@lib/hls';
import { mediaUrl } from '@platform/media';

/** Null: it plays, or could. */
export type ClipStatus = 'opening' | 'buffering' | 'segments' | 'failed' | null;

const OPENS_WITHIN = 3000;

/** The car sends an indexed clip ready to be played from anywhere; a download keeps the file as it is. */
const playUrl = (file: Clip) =>
  file.id && file.videoUrl === `/video/id/${file.id}`
    ? `${file.videoUrl}?playback=1`
    : file.videoUrl;

export class ClipPlayback {
  private hls: HlsType | null = null;
  private mode: 'file' | 'pieces' | 'original' = 'file';
  private late?: ReturnType<typeof setTimeout>;
  private run = 0;
  /** A picture was shown: from here on it is never started over by itself. */
  private shown = false;
  private status: ClipStatus = null;
  /** The video has its address: asked to play before, it would forget. */
  private loaded = Promise.resolve();

  constructor(
    private video: HTMLVideoElement,
    private file: Clip,
    /** Where to start, in seconds. */
    private target: number,
    private on: {
      status: (s: ClipStatus) => void;
      /** The browser only lets it play without sound. */
      silenced: () => void;
    },
  ) {
    for (const [name, run] of this.listeners) video.addEventListener(name, run);
  }

  open() {
    this.tell('opening');
    this.load(playUrl(this.file));
    if (versionOf(this.file))
      this.late = setTimeout(this.tryPieces, OPENS_WITHIN);
  }

  play = async () => {
    const { run, video } = this;
    await this.loaded;
    if (run !== this.run) return;
    video.play().catch((e: Error) => {
      if (run !== this.run || e.name === 'AbortError') return;
      if (e.name !== 'NotAllowedError') return this.fail();
      if (video.muted) return this.tell(null);
      video.muted = true;
      this.on.silenced();
      void this.play();
    });
  };

  retry = () => {
    this.target = this.video.currentTime || this.target;
    this.openOriginal();
  };

  close() {
    for (const [name, run] of this.listeners)
      this.video.removeEventListener(name, run);
    this.tell(null);
    this.reset();
  }

  private tell(s: ClipStatus) {
    if (s === this.status) return;
    this.status = s;
    this.on.status(s);
  }

  private load(path: string) {
    const { run } = this;
    // The session goes along as a cookie, also with the pieces.
    this.loaded = mediaUrl(path).then(url => {
      if (run !== this.run) return;
      this.video.src = url;
      this.video.load();
    });
  }

  private calm() {
    clearTimeout(this.late);
    this.video.removeEventListener('play', this.tryPieces);
  }

  private reset() {
    this.run++;
    this.shown = false;
    this.calm();
    this.hls?.destroy();
    this.hls = null;
    this.video.removeAttribute('src');
    this.video.load();
  }

  private openOriginal() {
    this.mode = 'original';
    this.reset();
    this.tell('opening');
    this.load(this.file.videoUrl);
    void this.play();
  }

  private known = () => {
    this.calm();
    const { video, target } = this;
    if (target > 0) video.currentTime = Math.min(target, video.duration);
  };
  private ready = () => {
    if (this.video.readyState < 2) return;
    this.shown = true;
    this.target = 0;
    this.tell(null);
  };
  private waiting = () => {
    const { video } = this;
    if (!video.paused && !video.seeking && video.readyState < 3 && !this.status)
      this.tell('buffering');
  };
  private fail = () => {
    // Without a src of its own there is nothing that could have failed.
    if (!this.hls && !this.video.getAttribute('src')) return;
    if (this.mode === 'pieces' && !this.shown) return this.openOriginal();
    this.calm();
    this.hls?.stopLoad();
    this.tell('failed');
  };
  private listeners = [
    ['loadedmetadata', this.known],
    ['loadeddata', this.ready],
    ['playing', this.ready],
    ['waiting', this.waiting],
    ['error', this.fail],
  ] as const;

  /** Still nothing known about the file. Paused, it waits until it should play. */
  private stuck(run: number) {
    const { video } = this;
    if (run !== this.run || this.mode !== 'file') return false;
    if (video.readyState || video.error) return false;
    if (!video.paused) return true;
    video.addEventListener('play', this.tryPieces, { once: true });
    return false;
  }

  private tryPieces = async () => {
    const { run, video, file } = this;
    if (!this.stuck(run)) return;
    const Hls = mediaSource() ? await loadHls().catch(() => null) : null;
    if (!this.stuck(run)) return;
    if (mediaSource() ? !Hls?.isSupported() : !streamsItself(video)) return;
    const path = `/hls/id/${file.id}/${versionOf(file)}/main.m3u8`;
    this.mode = 'pieces';
    this.reset();
    this.tell('segments');
    if (!Hls) this.load(path);
    else {
      const now = this.run;
      const url = await mediaUrl(path);
      if (now !== this.run) return;
      const hls = new Hls({
        lowLatencyMode: false,
        maxBufferLength: 12,
        maxMaxBufferLength: 24,
        backBufferLength: 12,
      });
      this.hls = hls;
      hls.on(Hls.Events.ERROR, (_, e) => {
        if (now === this.run && e.fatal) this.fail();
      });
      hls.attachMedia(video);
      hls.loadSource(url);
    }
    void this.play();
  };
}
