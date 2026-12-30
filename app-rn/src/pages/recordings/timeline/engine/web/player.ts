// Browser: plays the timeline. The car joins the clips around the playhead into one stream. This takes what the page
// asks for and tells it what happens; the parts it is made of each see to one thing. The page keeps its own rules.
import { playable } from '../../clips';
import { SEAM } from '../../gapText';
import { MIN } from '../../zone';
import type { EngineData, EngineEvent, EngineState } from '../engineTypes';
import { Broken } from './broken';
import { Dashcam } from './dashcam';
import { ClipDetails } from './details';
import { Faults } from './faults';
import { nextStart, type Clip } from './footage';
import { Freeze } from './freeze';
import { Headers } from './headers';
import { FAST, Pace } from './pace';
import { Playing } from './playing';
import type { Elements, PlayerEvents } from './playerTypes';
import { Route } from './route';
import { Screen } from './screen';
import { Sound } from './sound';
import { Sources } from './sources';
import { Stream } from './stream';
import { clipOf, type Item } from './table';
import { Tail } from './tail';
import { Watched } from './watched';

const POSITION_EVERY = 33;
const LIVE_GRACE = MIN;

export class Player {
  clips: Clip[] = [];
  byId = new Map<string, Clip>();
  loaded: [number, number][] = [];
  private liveAt = -Infinity;

  /** The playhead, and whether it is to play. */
  t = 0;
  wants = false;
  state: EngineState = 'idle';
  ended = false;
  /** It rests where there is no footage; next: where it goes on. */
  hold: { next: number | null } | null = null;
  scrub: { resume: boolean } | null = null;
  continueNext = true;
  item: Item | null = null;
  /** Above 0 only key frames are played, this many times as fast. */
  skim = 0;
  gone = false;
  private sent = { t: NaN, playing: false, at: 0 };

  readonly pace = new Pace(() => this.speedChanged());
  readonly details = new ClipDetails(() => this.detailsRead());
  readonly headers = new Headers((key, codec) => this.broken.found(key, codec));
  readonly watched = new Watched();
  readonly tail = new Tail(() => this.emit({ type: 'dropped' }));
  readonly route = new Route(this);
  readonly sources = new Sources(this);
  readonly screen = new Screen(this);
  readonly broken = new Broken(this);
  readonly faults = new Faults(this);
  readonly stream: Stream;
  readonly dashcam: Dashcam;
  readonly freeze: Freeze;
  readonly sound: Sound;
  readonly playing: Playing;

  constructor(readonly el: Elements, readonly on: PlayerEvents) {
    this.freeze = new Freeze(el.freeze);
    this.stream = new Stream(el.video, 30, {
      onTable: () => this.route.opened(),
      onError: e => this.faults.heard(e),
      onReading: url => this.headers.stops(url) && this.stream.stopReading(),
      onHeader: (url, tracks, ok) => {
        const clip = clipOf(url);
        if (!clip) return;
        if (!ok) this.broken.found(clip.key, true);
        else if (!this.skim) this.headers.heard(clip.key, tracks);
        if (this.headers.stops(url)) this.stream.stopReading();
      },
      onRead: () => (this.faults.tries.network = 0),
    });
    this.dashcam = new Dashcam(el.joined, el.front, {
      stream: this.stream,
      span: () => this.route.span,
      following: () =>
        !!this.stream.table &&
        !this.faults.error &&
        !this.broken.now &&
        !this.route.awaiting,
      onShown: () => {
        if (this.dashcam.shown) this.freeze.drop();
        this.screen.straighten();
        this.sources.look(true);
      },
      onChange: () => this.sources.look(true),
    });
    this.sound = new Sound(el.video, () => this.pace.now >= FAST);
    this.playing = new Playing(this);
  }

  close() {
    this.gone = true;
    this.playing.close();
    this.sound.close();
    this.route.stopAwaiting();
    this.tail.stop();
    clearTimeout(this.broken.timer);
    clearTimeout(this.faults.retryTimer);
    this.pace.stopped();
    this.details.close();
    this.dashcam.close();
    this.stream.end();
    this.freeze.close();
    this.screen.close();
  }

  // ---- what the page asks for

  setData(data: EngineData) {
    this.clips = data.segments
      .filter(playable)
      .sort((a, b) => a.start - b.start);
    this.byId = new Map(this.clips.map(s => [String(s.id), s]));
    this.loaded = data.loaded;
    if (data.live) this.liveAt = performance.now();
    this.pace.setData(data);
    if (this.route.awaiting && this.route.isLoaded(this.t))
      this.route.go(this.t, true);
    else this.followTail();
    this.sources.look(true);
  }

  seek(t: number) {
    this.tail.stop();
    this.dashcam.moved();
    this.route.go(t, true);
  }

  play() {
    if (this.scrub) {
      this.scrub.resume = true;
      return;
    }
    this.wants = true;
    if (this.faults.error) {
      this.faults.forget();
      this.route.span = null;
      return this.route.go(this.t, false);
    }
    if (this.broken.now) return this.broken.pass();
    if (this.hold) {
      const next =
        this.hold.next ?? nextStart(this.clips, this.t, this.headers.broken);
      if (next === null) {
        this.wants = false;
        this.emit({ type: 'held', at: this.t, next: null });
        return this.update();
      }
      this.hold = null;
      this.t = next;
      return this.route.show(next);
    }
    if (this.ended) {
      const next = nextStart(this.clips, this.t, this.headers.broken);
      if (next !== null) this.route.go(next, false);
      return;
    }
    if (!this.route.span) return this.route.go(this.t, false);
    if (this.stream.table) this.playing.run();
    this.update();
  }

  pause() {
    this.tail.stop();
    clearTimeout(this.broken.timer);
    if (this.route.awaiting) this.route.stopAwaiting();
    if (this.scrub) {
      this.scrub.resume = false;
      return;
    }
    this.wants = false;
    this.el.video.pause();
    this.update();
  }

  beginScrub(resume: boolean) {
    this.scrub ??= { resume: this.wants || resume };
    clearTimeout(this.broken.timer);
    this.route.stopAwaiting();
    this.el.video.pause();
    this.update();
  }

  endScrub(t: number) {
    const resume = this.scrub?.resume ?? this.wants;
    this.scrub = null;
    this.wants = resume;
    this.seek(t);
  }

  follow(t: number, inside: boolean) {
    if (this.busy) return;
    this.route.stopAwaiting();
    this.tail.wait(t, inside);
    this.followTail();
  }

  playFrom(t: number) {
    const heading = this.wants && Math.abs(this.t - t) < SEAM && this.busy;
    if (heading) return;
    this.tail.stop();
    this.wants = true;
    this.route.go(t, false);
  }

  /** Out of sight nothing is read; playing reads on. */
  setShown(on: boolean) {
    if (on) return this.sources.look(true);
    this.wants = false;
    this.el.video.pause();
    this.stream.stopReading();
    this.dashcam.sleep();
    this.update();
  }

  setPace(speed: number, skipQuiet: boolean) {
    this.pace.choose(speed, skipQuiet);
    this.speedChanged();
  }

  setSource(
    prefer: 'oemDashcam' | null,
    compose: boolean,
    composable: boolean,
  ) {
    this.sources.set(prefer, compose, composable);
  }

  setSound(muted: boolean, volume: number) {
    this.sound.set(muted, volume);
  }

  /** Playing ran out while something is being recorded. */
  waitIfLive(t: number) {
    if (performance.now() - this.liveAt < LIVE_GRACE) this.tail.wait(t, false);
  }

  private followTail() {
    if (this.scrub || this.busy) return;
    const at = this.tail.next(
      this.clips,
      this.headers.broken,
      this.continueNext,
    );
    if (at === null) return;
    this.wants = true;
    this.route.go(at, false);
  }

  private get busy() {
    return this.state === 'playing' || this.state === 'buffering';
  }

  speedChanged(from?: number) {
    const skim = this.pace.skim(this.stream.safari);
    if (from !== undefined) this.t = from;
    if (this.route.span && skim !== this.skim)
      this.route.open(
        from ??
          (this.stream.table ? this.hold?.next ?? this.t : this.route.target),
      );
    else {
      this.playing.rate();
      const moved = from !== undefined && from < (this.stream.time() ?? 0);
      if (moved && Math.abs(from - this.stream.time()!) > 500)
        this.route.show(from);
    }
    this.sources.look(true);
  }

  // ---- what is on screen

  setItem(item: Item | null) {
    const before = this.item;
    this.item = item;
    if (before?.key === item?.key && before?.index === item?.index) return;
    if (item && this.stream.table && !(this.skim && this.stream.safari))
      this.headers.lookAhead(this.stream.table, item);
    this.screen.straighten();
    if (before?.id !== item?.id)
      this.emit({ type: 'clip', id: item?.id || null });
    // Ready before it plays.
    const next = item && this.stream.table?.items[item.index + 1];
    const clip = next && this.byId.get(next.id);
    if (clip) this.details.of(clip);
    this.sources.look(true);
  }

  get clip() {
    return this.item ? this.byId.get(this.item.id) : undefined;
  }

  private detailsRead() {
    this.screen.straighten();
    this.sources.look(true);
  }

  whereNow = () => this.hold?.next ?? this.t;

  // ---- telling the page

  emit(e: EngineEvent) {
    if (!this.gone) this.on.onEvent(e);
  }

  private stateNow(): EngineState {
    const { video } = this.el;
    if (this.faults.error) return 'error';
    if (this.scrub) return 'scrubbing';
    if (this.route.awaiting) return 'buffering';
    if (this.ended) return 'ended';
    if (this.hold || this.broken.now) return 'paused';
    if (!this.route.span) return 'idle';
    if (!this.stream.table || video.seeking || !this.stream.arrived)
      return 'buffering';
    if (this.wants && (this.playing.stalled || video.readyState < 3))
      return 'buffering';
    // At its end it stops before it says so.
    const over = this.wants && video.ended;
    return video.paused && !over ? 'paused' : 'playing';
  }

  update(moved = false) {
    const state = this.stateNow();
    if (state !== this.state) {
      this.state = state;
      this.emit({ type: 'state', state });
    }
    if (state === 'playing') this.faults.tries.media = 0;
    this.tell(moved);
  }

  tell(now = false) {
    if (this.scrub) return;
    const { t, sent } = this;
    const playing = this.state === 'playing';
    const at = performance.now();
    if (!now && playing === sent.playing)
      if (t === sent.t || at - sent.at < POSITION_EVERY) return;
    this.sent = { t, playing, at };
    this.emit({ type: 'position', t, playing });
  }
}
