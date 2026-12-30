// What moves the timeline: ties the days that are read, the strip and the player together. The page shows `view`.
import { createStore, useStore, type StoreApi } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type { Segment, TimelineData } from '@api/endpoints/timeline';
import { clamp } from '@lib/values';
import type { Change } from './dayStore';
import type { EngineControl } from './engine/engineTypes';
import { EngineEvents } from './engineEvents';
import {
  besideMoment,
  labelOf,
  momentsOf,
  type FilterKey,
  type Moment,
} from './moments';
import { Opening } from './opening';
import { Playback } from './playback';
import { DAYS_BACK, Reader } from './reader';
import { Shown } from './shown';
import { Source } from './source';
import { keep, keepLast, startState, type TimelineState } from './state';
import type { Emit } from './strip/state';
import type { StripControl } from './strip/stripTypes';
import { StripFeed } from './stripFeed';
import { DAY, HOUR, MIN, parseKey } from './zone';

/** A link to a stretch of time shows this many times as much. */
const LINK_ZOOM = 2.2;
const SHORTEST_SPAN = 2 * MIN;

export interface Start {
  at?: number;
  end?: number;
  /** A clip's file name: starts where the clip does. */
  file?: string;
}

const NOTHING: TimelineData = {
  segments: [],
  marks: [],
  sessions: [],
  trips: [],
  states: [],
  reaped: [],
  road: [],
  live: [],
};

export class Session {
  readonly store: StoreApi<TimelineState> = createStore(startState);
  /** The playhead. */
  t = Date.now();
  data = NOTHING;
  engine: EngineControl | null = null;
  strip: StripControl | null = null;
  /** The strip's, in pixels. */
  width = 0;
  readonly playback = new Playback(this);
  readonly shown = new Shown(this);
  readonly opening = new Opening(this);
  readonly source = new Source(this);
  readonly feed = new StripFeed(this);
  readonly events = new EngineEvents(this);
  readonly reader = new Reader({
    place: () => ({ t: this.t, span: this.view.span }),
    onChange: c => this.changed(c),
    onZone: () => this.zoneChanged(),
    onDays: days => {
      this.set({ days });
      this.feed.send(true);
    },
    onTick: () => {
      this.feed.send(true);
      this.shown.show();
    },
  });
  /** Every moment that was read, newest first. */
  all: Moment[] = [];
  /** The days around the playhead are being read; before that nothing moves. */
  ready = false;

  constructor(private start: Start, readonly onLive: () => void) {
    const { at, end, file } = start;
    if (at && end && end > at) this.set({ span: this.spanFor(end - at) });
    else if (file) this.set({ span: HOUR });
    this.source.read();
  }

  get view() {
    return this.store.getState();
  }
  get zone() {
    return this.reader.store.zone;
  }
  now = () => this.reader.now();

  set(patch: Partial<TimelineState>) {
    const { view } = this;
    const keys = Object.keys(patch) as (keyof TimelineState)[];
    if (keys.some(k => !Object.is(view[k], patch[k])))
      this.store.setState(patch);
  }

  private spanFor = (length: number) =>
    clamp(length * LINK_ZOOM, SHORTEST_SPAN, DAY);

  // ---- opening and closing

  async open() {
    if (!(await this.reader.start())) return;
    this.opening.aim(this.start);
    this.ready = true;
    this.feedEngine();
    this.engine?.seek(this.t);
    if (this.start.at) this.playback.play();
    this.place();
    this.reader.readDays(true);
    this.reader.want();
    this.shown.show();
  }

  close() {
    this.setShown(false);
    this.shown.close();
    this.playback.close();
    this.reader.close();
  }

  /** Behind the list or another page it stays as it was, stopped. */
  setShown(on: boolean) {
    if (!on && this.ready) {
      if (this.playback.isPlaying) this.playback.stop();
      keepLast(this.t);
    }
    this.reader.setActive(on);
  }

  setEngine = (engine: EngineControl | null) => {
    this.engine = engine;
    if (!engine || !this.ready) return;
    this.feedEngine();
    engine.seek(this.t);
  };

  setStrip = (strip: StripControl | null) => {
    this.strip = strip;
    if (!strip) return;
    this.feed.filter();
    this.feed.send(false);
    this.place();
  };

  /** Another page's link. */
  goTo(to: Start) {
    if (to.end && to.at && to.end > to.at)
      this.setSpan(this.spanFor(to.end - to.at));
    if (!this.ready) this.start = to;
    else if (to.at) this.seek(to.at, true);
    else if (to.file) {
      this.opening.aim(to);
      this.reader.want();
      this.opening.findFile();
    }
  }

  // ---- data

  private changed(c: Change) {
    if (c.kind === 'failed') {
      if (c.key === this.opening.pending.day) this.opening.pending.day = null;
      return this.shown.show();
    }
    if (!c.same) {
      this.data = this.reader.store.merged();
      this.all = momentsOf(this.data.segments, this.data.marks);
      this.name();
      this.feedEngine();
      this.feed.send(false);
      this.playback.refresh();
    }
    this.opening.dayRead(c.key);
    this.shown.show();
  }

  /** The names and days that are worked out once. */
  private name() {
    for (const m of this.all) {
      m.day = this.zone.dayKey(m.start);
      m.label = labelOf(m);
    }
    this.shown.list = null;
  }

  private zoneChanged() {
    this.feed.offsets = null;
    this.data = NOTHING;
    this.all = [];
    this.shown.list = null;
    this.opening.zoneChanged();
    this.reader.want();
    this.shown.show();
  }

  private feedEngine() {
    const { segments, marks, road, live } = this.data;
    this.engine?.setData({
      segments,
      marks,
      road,
      live: live.length > 0,
      loaded: this.reader.loaded(),
    });
  }

  /** The day t is in was read. */
  knows = (t: number) =>
    this.reader.loaded().some(([from, to]) => t >= from && t < to);

  // ---- moving

  seek(to: number, play: boolean) {
    if (!this.ready) return;
    // The viewer chose where to be: a first load no longer moves the playhead.
    this.opening.chosen();
    const t = Math.min(to, this.now());
    const goOn = play || this.playback.isPlaying;
    this.playback.hide();
    this.reader.include(t);
    this.t = t;
    this.engine?.seek(t);
    if (goOn) this.playback.play();
    this.strip?.glideTo(t);
    this.reader.want();
    this.shown.show();
  }

  /** The strip shows the playhead. */
  place() {
    this.strip?.setPlayback(this.t, false, 1);
  }

  onStrip: Emit = (event, a = 0, b = 0) => {
    switch (event) {
      case 'scrubstart':
        this.opening.chosen();
        this.playback.beginScrub();
        return this.set({ scrubbing: true });
      case 'scrub':
        this.t = a;
        return this.shown.showSoon();
      case 'scrubend':
        this.t = a;
        this.set({ scrubbing: false });
        this.engine?.endScrub(a);
        keepLast(a);
        this.reader.want();
        return this.shown.show();
      case 'tap':
        return this.seek(a, true);
      case 'live':
        this.playback.stop();
        return this.onLive();
      case 'span':
        return this.set({ span: a });
      case 'range':
        this.reader.range = { from: a, to: b };
        return this.reader.want();
    }
  };

  // ---- what the viewer does

  togglePlay() {
    this.playback.toggle();
  }

  step(by: -1 | 1) {
    const m = besideMoment(this.all, this.view.filter, this.t, by);
    if (m) this.seek(m.start, false);
  }

  nudge(ms: number) {
    this.seek(this.t + ms, false);
  }

  openMoment = (m: Moment) => this.seek(m.start, true);

  toNext() {
    const { next } = this.view;
    if (next) this.seek(next.at, true);
  }

  goToDay(key: string) {
    if (!parseKey(key)) return;
    this.reader.include(this.zone.dayRange(key).from + HOUR);
    const known = !!this.reader.store.days.get(key)?.data;
    this.seek(this.opening.bestIn(key), false);
    if (!known) this.opening.pending.day = key;
  }

  /** The first day the calendar offers. */
  get firstDay() {
    return this.zone.dayKey(
      Math.min(this.reader.minMs, this.now() - (DAYS_BACK - 1) * DAY),
    );
  }

  goToTime(key: string, h: number, mi: number, s: number) {
    const k = parseKey(key);
    if (k) this.seek(this.zone.toEpoch(k.y, k.mo, k.d, h, mi, s), false);
  }

  refreshDays() {
    this.reader.readDays(true);
  }

  retry() {
    this.set({ offline: false });
    this.reader.retry();
  }

  setSpan(span: number) {
    this.set({ span });
    this.strip?.setSpan(span, true);
  }

  choose(
    change: Partial<
      Pick<TimelineState, 'speed' | 'skipQuiet' | 'continueNext'>
    >,
  ) {
    keep(change);
    this.set(change);
    if (change.continueNext) this.playback.hide();
  }

  setFilter(filter: FilterKey) {
    keep({ filter });
    this.set({ filter });
    this.shown.list = null;
    this.feed.filter();
    this.shown.show();
  }

  /** The clip on screen, for sharing. */
  get playing(): Segment | null {
    return (
      this.data.segments.find(s => String(s.id) === this.events.clip) ?? null
    );
  }

  /** Another language: what was put into words is put into words again. */
  relabel() {
    this.name();
    this.source.name();
    this.feed.send(false);
    this.playback.refresh();
    this.shown.show();
  }
}

export const useView = <T>(
  session: Session,
  pick: (v: TimelineState) => T,
): T => useStore(session.store, useShallow(pick));
