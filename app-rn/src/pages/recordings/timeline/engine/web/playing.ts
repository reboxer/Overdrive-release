// While the video plays: where it is, frame by frame, and what happens at a clip's end.
import { eachFrame } from '@components/media/videoGl';
import { SEAM } from '../../gapText';
import { SEC } from '../../zone';
import { outgrown } from './footage';
import { FAST } from './pace';
import type { Player } from './player';
import type { Item } from './table';

/** This close to a clip's end counts as its end; stopped there, a little more. */
const END = 0.12;
const END_STALLED = 0.6;
/** Clips overlap a little: the clock doesn't go back this much. */
const OVERLAP = 3 * SEC;
const VIDEO_EVENTS = [
  'playing',
  'pause',
  'waiting',
  'canplay',
  'seeking',
  'seeked',
  'timeupdate',
  'ended',
  'loadedmetadata',
  'ratechange',
];

export class Playing {
  private frame = 0;
  /** The clip end already seen to. */
  private boundary = '';
  /** The clock doesn't go back behind this. */
  floor: number | null = null;
  /** The video waits for data. */
  stalled = false;
  private stopFrames: () => void;

  constructor(private p: Player) {
    const { video } = p.el;
    for (const e of VIDEO_EVENTS) video.addEventListener(e, this.heard);
    this.stopFrames = eachFrame(video, this.shows);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  close() {
    this.stopFrames();
    cancelAnimationFrame(this.frame);
    for (const e of VIDEO_EVENTS)
      this.p.el.video.removeEventListener(e, this.heard);
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  /** The playhead is somewhere else. */
  moved() {
    this.boundary = '';
    this.floor = null;
  }

  private heard = (e: Event) => {
    const { video } = this.p.el;
    switch (e.type) {
      case 'playing':
        this.p.pace.running();
        this.stalled = false;
        this.p.tail.arrived();
        break;
      case 'waiting':
        this.stalled = true;
        if (this.p.wants && !video.seeking) this.p.pace.stalled();
        break;
      case 'canplay':
        if (this.stalled) this.p.pace.resumed();
        this.stalled = false;
        break;
      case 'seeking':
      case 'pause':
        this.p.pace.stopped();
        this.stalled = false;
        break;
      case 'ended': {
        // Sometimes a little before the last clip's end.
        const last = this.p.stream.table?.items.at(-1);
        if (last && !this.resting) this.atBoundary(last);
        break;
      }
      case 'loadedmetadata':
        this.rate();
        this.p.screen.tellLayout();
        if (this.p.wants && !this.p.hold && !this.p.scrub && !this.p.broken.now)
          this.run();
        break;
      case 'ratechange':
        // A new stream starts at its own speed.
        this.rate();
        return;
    }
    this.loop();
    this.tick();
    this.p.update();
  };

  private onVisible = () => {
    if (document.hidden) return;
    this.loop();
    this.p.sources.look(true);
  };

  /** A frame is on screen: what covered it goes. */
  private shows = (media: number) => {
    if (!this.p.stream.table || !this.p.stream.arrived || this.p.broken.now)
      return;
    if (this.p.el.video.seeking) return;
    this.p.setItem(this.p.stream.item);
    if (media > 0) this.p.broken.count = 0;
    this.p.freeze.release();
  };

  loop() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.tick();
      const { video } = this.p.el;
      if (!this.p.gone && (!video.paused || video.seeking)) this.loop();
    });
  }

  private get resting() {
    return (
      !!this.p.hold ||
      !!this.p.broken.now ||
      !!this.p.scrub ||
      !!this.p.faults.error ||
      this.p.ended ||
      this.p.route.awaiting
    );
  }

  private tick() {
    const { stream } = this.p;
    const { video } = this.p.el;
    stream.refresh();
    if (this.resting || !stream.table || !stream.arrived || video.seeking)
      return;
    const { item } = stream;
    if (!item) return;
    this.p.setItem(item);
    let t = stream.time()!;
    if (this.p.headers.broken.has(item.key))
      return this.p.broken.show(this.p.byId.get(item.id) ?? null, null);
    if (this.p.headers.differs(item.key)) return this.p.route.open(t);
    const moving = !video.paused;
    if (moving && this.floor !== null && this.floor - t < OVERLAP)
      t = Math.max(t, this.floor);
    this.floor = moving ? t : null;
    this.p.t = t;
    if (!moving) return this.p.tell();
    const slow = !this.p.skim && video.playbackRate <= 2;
    const clip = this.p.byId.get(item.id);
    if (slow && this.p.state === 'playing') this.p.watched.playing(clip);
    const left = item.to - stream.at;
    if (
      left <= END * Math.max(1, video.playbackRate) ||
      (this.stalled && left <= END_STALLED)
    )
      if (this.atBoundary(item)) return;
    if (outgrown(this.p.route.span!, t, this.p.clips, this.p.headers.broken))
      return this.p.route.open(t);
    const from = this.p.pace.step(t, clip?.type);
    if (from !== null) return this.p.speedChanged(from);
    this.p.sources.look(false);
    this.p.tell();
  }

  /** At a clip's end; true: something else goes on from here. */
  private atBoundary(item: Item): boolean {
    const name = `${this.p.route.span!.from}|${item.index}`;
    if (this.boundary === name) return false;
    this.boundary = name;
    const next = this.p.stream.table!.items[item.index + 1];
    if (!next) {
      this.p.route.atEnd(item.end);
      return true;
    }
    if (next.start - item.end > SEAM) {
      this.p.emit({ type: 'gap', from: item.end, to: next.start });
      if (!this.p.continueNext) {
        this.p.el.video.pause();
        this.p.wants = false;
        this.p.t = item.end;
        this.p.hold = { next: next.start };
        this.p.update(true);
        return true;
      }
    }
    if (this.p.headers.broken.has(next.key)) {
      this.p.broken.show(this.p.byId.get(next.id) ?? null, null);
      return true;
    }
    if (!this.p.headers.differs(next.key)) return false;
    this.p.route.open(next.start);
    return true;
  }

  run() {
    const { video } = this.p.el;
    if (!this.p.stream.isReading) this.p.stream.read();
    this.rate();
    video.play().catch((e: DOMException) => {
      if (e.name !== 'NotAllowedError' || this.p.gone) return;
      if (!this.p.sound.refused()) {
        this.p.wants = false;
        return this.p.update();
      }
      if (this.p.wants) this.run();
    });
    this.loop();
  }

  rate() {
    const { video } = this.p.el;
    const rate = this.p.skim ? 1 : this.p.pace.now;
    try {
      video.defaultPlaybackRate = rate;
      if (video.playbackRate !== rate) video.playbackRate = rate;
    } catch {
      this.p.pace.slow();
    }
    this.p.stream.readAhead(rate >= FAST ? rate / 2 : 1);
    this.p.sound.apply();
  }
}
