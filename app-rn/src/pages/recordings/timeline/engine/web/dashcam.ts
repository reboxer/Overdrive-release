// The dashcam view: a second video plays the windshield clip in step with the 360° one, and both are drawn as one.
import { clamp } from '@lib/values';
import type { Grid } from './details';
import { streamUrl, type Span } from './footage';
import { Joined } from './joined';
import { Stream, type StreamError } from './stream';
import { clipOf, inSeam, placeOf, type Item } from './table';

/** Seconds apart that still count as together; more is caught up by playing faster or slower. */
const NEAR = { least: 0.034, most: 0.1 };
const CATCH_UP = 0.1;
/** This far apart it jumps, not too often. */
const FAR = 0.5;
const JUMP_EVERY = 2000;
const JUMPS = 3;
const FADE = 180;
const RETRY = { first: 2000, most: 60_000 };
/** What counts as the viewer doing something, so that a video may start. */
const GESTURES = ['pointerup', 'touchend', 'keydown'];

/** What can be joined at the playhead: the 360° clip and how its cameras lie. */
export interface Offer {
  key: string;
  grid: Grid;
  strength: number;
}

interface Host {
  /** The 360° clip's stream. */
  stream: Stream;
  span: () => Span | null;
  /** Ready to be followed: open, and showing its clip. */
  following: () => boolean;
  onShown: () => void;
  /** Something changed: update() should be called. */
  onChange: () => void;
}

const middle = (list: number[]) =>
  [...list].sort((a, b) => a - b)[list.length >> 1];

export class Dashcam {
  shown = false;
  /** This browser can't. */
  failed = false;
  /** Windshield clips that don't play here. */
  readonly broken = new Set<string>();
  private joined: Joined | null = null;
  private stream: Stream;
  private openFor = '';
  /** No windshield clip in this stretch. */
  private emptyFor = '';
  private arranged = '';
  private offer: Offer | null = null;
  private engaged = false;
  /** Frames taken before the last jump don't count. */
  private after = Infinity;
  private jumps = 0;
  private jumpedAt = -Infinity;
  private catching = false;
  private frontAt = -1;
  private steps: number[] = [];
  /** The 360° clip it couldn't keep up with. */
  private apart = '';
  private waiting = false;
  private tries = 0;
  private retry?: ReturnType<typeof setTimeout>;
  private needsTouch = false;
  private fade?: ReturnType<typeof setTimeout>;

  constructor(
    private canvas: HTMLCanvasElement,
    private video: HTMLVideoElement,
    private host: Host,
  ) {
    canvas.style.transition = `opacity ${FADE}ms`;
    this.stream = new Stream(video, 20, {
      onTable: () => this.host.onChange(),
      onError: e => this.onError(e),
    });
    video.addEventListener('seeked', this.landed);
    video.addEventListener('canplay', this.landed);
    const v = host.stream.video;
    v.addEventListener('playing', this.follow);
    v.addEventListener('seeked', this.follow);
    v.addEventListener('ratechange', this.follow);
    v.addEventListener('pause', this.halt);
    v.addEventListener('seeking', this.halt);
    v.addEventListener('waiting', this.halt);
  }

  // ---- whether it can be shown

  /** It could be shown, but not now: the chosen clip is. */
  blocked(offer: Offer) {
    const span = this.host.span();
    return (
      this.failed ||
      this.waiting ||
      this.needsTouch ||
      this.apart === offer.key ||
      (!!span && this.emptyFor === this.nameOf(span))
    );
  }

  private nameOf = (s: Span) => `${s.from}-${s.to}`;

  /** Null: only one of the clips is to be shown. */
  update(offer: Offer | null) {
    this.offer = offer;
    // While another stream opens, the last picture stays.
    if (!this.host.following()) return this.halt();
    if (!offer || this.blocked(offer)) return this.leave();
    const span = this.host.span();
    if (!span || !this.prepare()) return;
    const name = this.nameOf(span);
    if (this.openFor !== name) {
      this.openFor = name;
      this.stop();
      this.stream.open(streamUrl({ ...span }, { family: 'oemDashcam' }));
    }
    if (!this.stream.table) return;
    this.stream.refresh();
    const place = this.placeNow();
    if (!place) return this.between() ? undefined : this.leave();
    this.arrange(offer);
    if (this.engaged) return;
    this.engaged = true;
    this.jumps = 0;
    this.joined!.start();
    this.jump(place.media);
    this.follow();
  }

  private prepare() {
    if (this.joined || this.failed) return !this.failed;
    try {
      this.joined = new Joined(
        this.canvas,
        this.host.stream.video,
        this.video,
        {
          onDrawn: this.drawn,
          onFail: this.fail,
          onAround: this.measure,
          onFront: this.stepped,
        },
      );
    } catch {
      this.fail();
    }
    return !this.failed;
  }

  private arrange({ key, grid, strength }: Offer) {
    const name = `${key}|${strength}`;
    if (name === this.arranged) return;
    this.arranged = name;
    this.joined!.arrange(grid, strength);
  }

  private fail = () => {
    this.failed = true;
    this.leave();
    this.host.onChange();
  };

  private drawn = () => {
    if (this.shown || !this.engaged || this.joined!.taken <= this.after) return;
    clearTimeout(this.fade);
    this.shown = true;
    this.tries = 0;
    this.canvas.style.display = '';
    this.canvas.style.opacity = '1';
    this.host.onShown();
  };

  /** Back to one clip. */
  private leave() {
    this.stop();
    if (!this.shown) return;
    this.shown = false;
    this.canvas.style.opacity = '0';
    this.fade = setTimeout(() => (this.canvas.style.display = 'none'), FADE);
    this.host.onShown();
  }

  private stop() {
    if (!this.engaged) return;
    this.engaged = false;
    this.joined?.stop();
    this.halt();
    this.stream.stopReading();
  }

  /** The viewer moved: another chance for what didn't work. */
  moved() {
    this.apart = '';
    this.emptyFor = '';
    this.waiting = false;
    this.tries = 0;
    clearTimeout(this.retry);
  }

  /** Out of sight: nothing is decoded. */
  sleep() {
    this.leave();
    this.stream.close();
    this.openFor = '';
  }

  // ---- staying together

  private time = () => this.host.stream.time() ?? NaN;

  private placeAt(time: number) {
    const place = this.stream.table && placeOf(this.stream.table, time);
    return place?.inside && !this.broken.has(place.item.key) ? place : null;
  }
  private placeNow = () => this.placeAt(this.time());
  private between = () =>
    !!this.stream.table && inSeam(this.stream.table, this.time());

  private jump(media: number) {
    this.after = Infinity;
    this.frontAt = -1;
    this.stream.seek(media);
  }

  private landed = () => {
    if (!this.engaged || this.video.seeking || this.video.readyState < 2)
      return;
    if (this.stream.arrived && this.after === Infinity)
      this.after = this.joined!.taken;
  };

  private halt = () => {
    if (!this.video.paused) this.video.pause();
  };

  /** Takes over the 360° clip's place, speed and pause. */
  private follow = () => {
    const { video } = this.host.stream;
    if (!this.engaged || !this.host.following()) return;
    const place = this.placeNow();
    if (!place) {
      if (!this.between()) this.host.onChange();
      return;
    }
    const near = video.paused ? 0.001 : this.near();
    if (Math.abs(this.stream.at - place.media) > near) this.jump(place.media);
    this.catching = false;
    this.setRate(video.playbackRate);
    if (!video.paused && !video.seeking) this.play();
  };

  private setRate(rate: number) {
    if (Math.abs(this.video.playbackRate - rate) > 1e-4)
      this.video.playbackRate = rate;
  }

  private play() {
    if (!this.video.paused) return;
    this.video.play().catch((e: DOMException) => {
      if (e.name !== 'NotAllowedError' || this.needsTouch) return;
      // It may once something is touched.
      this.needsTouch = true;
      GESTURES.forEach(g => document.addEventListener(g, this.touched));
      this.host.onChange();
    });
  }

  private touched = () => {
    this.needsTouch = false;
    GESTURES.forEach(g => document.removeEventListener(g, this.touched));
    this.host.onChange();
  };

  private near = () => clamp(middle(this.steps) ?? 0, NEAR.least, NEAR.most);

  private stepped = (time: number) => {
    const step = time - this.frontAt;
    if (this.frontAt >= 0 && step > 0.001 && step < 0.5)
      this.steps = [...this.steps.slice(-7), step];
    this.frontAt = time;
    this.landed();
  };

  /** With each frame of the 360° clip: how far apart the two are. */
  private measure = (time: number) => {
    const { stream } = this.host;
    const { video } = this;
    if (!this.engaged || !this.host.following()) return;
    if (stream.video.paused || stream.video.seeking || !stream.arrived) return;
    if (this.after === Infinity || this.frontAt < 0) return;
    if (video.seeking || video.readyState < 3) return;
    const at = stream.time(time) ?? NaN;
    const place = this.placeAt(at);
    if (!place) {
      if (!inSeam(this.stream.table!, at)) this.host.onChange();
      return;
    }
    if (video.paused) return this.play();
    const off = this.frontAt - place.media;
    if (Math.abs(off) > FAR) return this.catchUp(place.media);
    this.jumps = 0;
    const near = this.near();
    this.catching = Math.abs(off) > (this.catching ? near / 2 : near);
    const more = this.catching ? clamp(off / 2, -CATCH_UP, CATCH_UP) : 0;
    this.setRate(stream.video.playbackRate * (1 - more));
  };

  private catchUp(media: number) {
    const now = performance.now();
    if (now - this.jumpedAt < JUMP_EVERY) return;
    this.jumpedAt = now;
    if (++this.jumps <= JUMPS) return this.jump(media);
    // This device can't play both at once.
    this.apart = this.offer?.key ?? '';
    this.host.onChange();
  }

  // ---- what goes wrong

  private onError({ kind, status, url }: StreamError) {
    if (kind === 'playlist' && status === 404) {
      this.emptyFor = this.openFor;
      return this.host.onChange();
    }
    const clip = clipOf(url)?.key ?? (this.stream.item as Item | null)?.key;
    const lost = kind === 'network' && [404, 409, 410].includes(status);
    if (clip && (lost || kind === 'codec' || kind === 'broken'))
      this.broken.add(clip);
    this.stop();
    this.stream.close();
    this.openFor = '';
    this.waiting = true;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      this.waiting = false;
      this.host.onChange();
    }, Math.min(RETRY.most, RETRY.first * 2 ** this.tries++));
    this.host.onChange();
  }

  close() {
    this.stop();
    clearTimeout(this.retry);
    clearTimeout(this.fade);
    GESTURES.forEach(g => document.removeEventListener(g, this.touched));
    const v = this.host.stream.video;
    v.removeEventListener('playing', this.follow);
    v.removeEventListener('seeked', this.follow);
    v.removeEventListener('ratechange', this.follow);
    v.removeEventListener('pause', this.halt);
    v.removeEventListener('seeking', this.halt);
    v.removeEventListener('waiting', this.halt);
    this.stream.end();
    this.joined?.close();
  }
}
