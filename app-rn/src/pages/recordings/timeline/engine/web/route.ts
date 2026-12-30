// Where the playhead goes: to a clip, over time without footage, into another stream, or it waits for the clips.
import { SEAM } from '../../gapText';
import { SEC } from '../../zone';
import {
  landing,
  nextStart,
  outgrown,
  spanAround,
  streamUrl,
  type Span,
} from './footage';
import type { Player } from './player';
import { placeOf } from './table';

/** A place whose clips aren't read yet is waited for this long. */
const AWAIT = 20 * SEC;

export class Route {
  /** What the open stream covers. */
  span: Span | null = null;
  /** Shown once the stream is open. */
  target = 0;
  /** The clips there aren't read yet. */
  awaiting = false;
  private awaitTimer?: ReturnType<typeof setTimeout>;

  constructor(private p: Player) {}

  isLoaded = (t: number) =>
    this.p.loaded.some(([from, to]) => t >= from && t < to);

  /** asked: the viewer moved there, rather than playing got there. */
  go(t: number, asked: boolean) {
    const waited = this.awaiting;
    this.stopAwaiting();
    this.p.hold = null;
    this.p.ended = false;
    this.p.faults.error = null;
    this.p.playing.moved();
    this.p.broken.clear();
    this.p.t = t;
    if (asked && this.p.wants && !this.isLoaded(t)) return this.awaitData();
    const land = landing(this.p.clips, t, this.p.headers.broken);
    if (!land) {
      this.p.el.video.pause();
      if (this.p.clips.length) this.p.wants = false;
      this.p.ended = this.p.clips.length > 0;
      this.p.setItem(null);
      if (asked || waited) this.p.emit({ type: 'held', at: t, next: null });
      return this.p.update(true);
    }
    const { at, broken } = land;
    if (broken || at === null) return this.p.broken.show(broken, at);
    if (at - t < SEAM) return this.show(at);
    if (asked && this.p.wants) {
      this.p.emit({ type: 'skipped', at: t, next: at });
      this.p.t = at;
    } else {
      this.p.emit(
        asked
          ? { type: 'held', at: t, next: at }
          : { type: 'gap', from: t, to: at },
      );
      if (!asked && this.p.wants && this.p.continueNext) this.p.t = at;
      else {
        this.p.wants = false;
        this.p.hold = { next: at };
      }
    }
    // Held, the picture is the next clip's first.
    this.show(at);
  }

  private awaitData() {
    this.awaiting = true;
    this.p.el.video.pause();
    this.p.setItem(null);
    this.awaitTimer = setTimeout(() => {
      // The clips never came: it rests there.
      this.awaiting = false;
      this.p.wants = false;
      this.go(this.p.t, true);
    }, AWAIT);
    this.p.update(true);
  }

  stopAwaiting() {
    this.awaiting = false;
    clearTimeout(this.awaitTimer);
  }

  /** t is inside footage. */
  show(t: number) {
    const { span } = this;
    const { stream } = this.p;
    this.target = t;
    const inside = span && t >= span.from && t < span.to;
    if (!inside || outgrown(span, t, this.p.clips, this.p.headers.broken))
      return this.open(t);
    // Else once it is open.
    if (stream.table) this.showInStream(t);
    this.p.update(true);
  }

  private showInStream(t: number) {
    const place = placeOf(this.p.stream.table!, t);
    if (!place) return this.atEnd(t);
    const { item } = place;
    if (this.p.headers.broken.has(item.key))
      return this.p.broken.show(this.p.byId.get(item.id) ?? null, null);
    if (this.p.headers.differs(item.key)) return this.open(t);
    this.p.playing.floor = null;
    this.p.stream.seek(place.media);
    this.p.setItem(item);
    if (!this.p.hold && !this.p.scrub) {
      if (!place.inside) this.p.t = place.start;
      if (this.p.wants) this.p.playing.run();
      else this.p.el.video.pause();
    } else this.p.el.video.pause();
    this.p.playing.loop();
  }

  open(t: number) {
    clearTimeout(this.p.faults.retryTimer);
    this.target = t;
    this.span = spanAround(t);
    this.p.screen.keep();
    this.p.skim = this.p.pace.skim(this.p.stream.safari);
    this.p.headers.newStream();
    this.p.playing.stalled = false;
    this.p.playing.moved();
    this.p.pace.stopped();
    this.p.stream.open(
      streamUrl(this.span, {
        prefer: this.p.sources.applied,
        skim: this.p.skim,
      }),
    );
    this.p.update(true);
  }

  /** The stream is open. */
  opened() {
    // Whether Safari itself plays is known only now.
    const skim = this.p.pace.skim(this.p.stream.safari);
    if (skim !== this.p.skim) return this.open(this.target);
    this.p.playing.rate();
    if (this.p.stream.table?.rows.length) this.showInStream(this.target);
    else this.atEnd(this.span!.to);
    this.p.update(true);
    this.p.sources.look(true);
  }

  /** Nothing more in this stream after t. */
  atEnd(t: number) {
    const next = nextStart(this.p.clips, t, this.p.headers.broken);
    if (next === null) {
      const played = this.p.wants;
      this.p.el.video.pause();
      this.p.wants = false;
      this.p.ended = true;
      this.p.hold = null;
      this.p.freeze.release();
      if (played) this.p.waitIfLive(t);
      return this.p.update(true);
    }
    if (next - t > SEAM && !this.p.hold) {
      this.p.emit({ type: 'gap', from: t, to: next });
      if (!this.p.continueNext) {
        this.p.el.video.pause();
        this.p.wants = false;
        this.p.t = t;
        this.p.hold = { next };
        return this.p.update(true);
      }
    }
    if (!this.p.hold) this.p.t = next;
    this.open(next);
  }
}
