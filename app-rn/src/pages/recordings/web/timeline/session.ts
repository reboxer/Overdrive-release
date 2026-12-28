// Browser: what moves the timeline (timeline-view.js): the days it reads, where the playhead goes, and what to say
// when there is nothing to play. The page shows `view` and calls the actions.
import { useSyncExternalStore } from 'react';
import { recordingsApi } from '@api/endpoints/recordings';
import {
  timelineApi,
  type DayInfo,
  type Segment,
  type Tagged,
  type TimelineData,
} from '@api/endpoints/timeline';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { remember, remembered } from '@platform/storage';
import { askedToSignIn } from '@auth/signInGate';
import { clamp } from '@lib/values';
import {
  loadEngines,
  type Engines,
  type GapEvent,
  type Item,
  type Player,
  type PlayerError,
  type Sources,
  type Strip,
  type StripData,
  type StripModel,
} from './engines';
import {
  besideMoment,
  cameraOf,
  FILTERS,
  isCam,
  kindOf,
  kindText,
  labelOf,
  momentsOf,
  passes,
  type Cam,
  type FilterKey,
  type Kind,
  type Moment,
} from './momentData';
import { Store, type Change } from './store';
import {
  addDays,
  DAY,
  dayText,
  HOUR,
  MIN,
  parseKey,
  SEC,
  spanText,
} from './zone';
import type { Tiles, Rect } from './tiles';
import {
  type Named,
  named,
  clipNamed,
  playable,
  unread,
  pairAt,
} from './clipName';

const KEY = {
  speed: 'byd.tlview.speed',
  skip: 'byd.tlview.skipQuiet',
  next: 'byd.tlview.continue',
  prefer: 'byd.tlview.prefer',
  filter: 'byd.tlview.filter',
  dash: 'byd.tlview.dashView',
  volume: 'byd.events.volume',
  unmuted: 'byd.events.unmuted',
};

export const SPEEDS = [1, 2, 4, 8];

const REFRESH = 30 * SEC;

/** Past days change rarely: a card put back, clips still being read. */
const REFRESH_PAST = 5 * MIN;

export const DAYS_BACK = 60;

const OLDEST = 400 * DAY;

/** The player takes a day read this recently as it is. */
const FRESH = 5 * SEC;

/** No clip takes longer to be saved. */
const WAIT_MOST = 20 * MIN;

/** Clips this close carry straight on. */
const SEAM = 1500;

const TICK = 250;

/** How much a strip shows at first, by its direction. */
const SPAN = { across: 6 * HOUR, down: 2 * HOUR };

interface View {
  /** The car's zone is known and the playhead is somewhere. */
  ready: boolean;
  /** The button shows Pause: it plays, or waits for a clip to be saved. */
  playing: boolean;
  running: boolean;
  buffering: boolean;
  scrubbing: boolean;
  speed: number;
  skipQuiet: boolean;
  continueNext: boolean;
  dashcam: boolean;
  /** 0 to 1. */
  volume: number;
  muted: boolean;
  filter: FilterKey;
  span: number;
  day: string;
  today: string;
  days: Map<string, DayInfo> | null;
  moments: Moment[];
  moment: string | null;
  before: boolean;
  after: boolean;
  tiles: Tiles | null;
  /** The picture inside its frame. */
  rect: Rect;
  object: { kind: Kind; text: string; cam: Cam | null } | null;
  source: string | null;
  gap: string | null;
  /** The picture isn't from this moment. */
  stale: boolean;
  hint: { to: number; text: string } | null;
  banner: { text: string; download?: string } | null;
  load: 'loading' | 'offline' | 'empty' | 'behind' | null;
}

export interface Start {
  at?: number;
  end?: number;
  /** A clip's file name: starts where the clip does. */
  file?: string;
}

const calm = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const words = (key: string, vars?: Record<string, unknown>) =>
  i18next.exists(key) ? tr(key, vars ?? {}) : null;

/** Where it was when the car asked to sign in again. */
let left: number | null = null;

export class Session {
  view: View;
  playhead = Date.now();
  minMs = Date.now() - DAYS_BACK * DAY;
  private listeners = new Set<() => void>();
  private moved = new Set<() => void>();
  private store = new Store(c => this.changed(c));
  private engines: Engines | null = null;
  private player: Player | null = null;
  private strip: Strip | null = null;
  private stripHost: HTMLElement | null = null;
  /** The zoom of the strip in its other direction. */
  private otherSpan: number;
  private videoHost: HTMLElement | null = null;
  private data: TimelineData | null = null;
  private item: Segment | null = null;
  private spec: Item['spec'] = null;
  private families: string[] = [];
  private family: string | null = null;
  private dashOn: boolean;
  private dashOffered = false;
  private dashShown = false;
  private prefer: string | null = remembered(KEY.prefer) || null;
  private range: { from: number; to: number } | null = null;
  private win: {
    key: string;
    from: number;
    to: number;
    clips: Map<string, string> | null;
    /** Clips changed since the player read the day, between these. */
    changed: { from: number; to: number } | null;
  } | null = null;
  private pendingFile: Named | null = null;
  private pendingDefault = false;
  private pendingDay: string | null = null;
  /** The viewer chose where to be: a first load no longer moves the playhead. */
  private touched = false;
  private gapAt: { at: number; next: number | null } | null = null;
  /** A clip not read yet that the gap's words are about. */
  private sliver: string | null = null;
  /** Waits for the clip saved after this moment. */
  private waitFrom: number | null = null;
  private waitSince = 0;
  private wasPlaying = false;
  private wasWaiting = false;
  private jump: { at: number; since: number } | null = null;
  private jumping = false;
  private daysTag: Tagged<unknown> | null = null;
  private daysTried = 0;
  private liveDay: string | null = null;
  private active = false;
  private gone = false;
  private refresh?: ReturnType<typeof setInterval>;
  private uiTimer?: ReturnType<typeof setTimeout>;
  private bannerTimer?: ReturnType<typeof setTimeout>;
  private flashTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private start: Start,
    private vertical: boolean,
    private onLive: () => void,
  ) {
    let span = SPAN[vertical ? 'down' : 'across'];
    this.otherSpan = SPAN[vertical ? 'across' : 'down'];
    const speed = Number(remembered(KEY.speed));
    const filter = remembered(KEY.filter) as FilterKey | null;
    const volume = Number(remembered(KEY.volume));
    const dashcam = remembered(KEY.dash) !== '0';
    this.dashOn = dashcam;
    if (start.end && start.at && start.end > start.at)
      span = clamp((start.end - start.at) * 2.2, 10 * MIN, DAY);
    else if (start.file) span = vertical ? HOUR / 2 : HOUR;
    if (!start.at && !start.file && left) this.start = { at: left };
    left = null;
    this.view = {
      ready: false,
      playing: false,
      running: false,
      buffering: false,
      scrubbing: false,
      speed: SPEEDS.includes(speed) ? speed : 1,
      skipQuiet: remembered(KEY.skip) === '1',
      continueNext: remembered(KEY.next) !== '0',
      dashcam,
      // The classic page writes percent.
      volume: volume > 0 ? Math.min(1, volume > 1 ? volume / 100 : volume) : 1,
      muted: remembered(KEY.unmuted) === '0',
      filter: filter && FILTERS[filter] ? filter : 'all',
      span,
      day: '',
      today: '',
      days: null,
      moments: [],
      moment: null,
      before: false,
      after: false,
      tiles: null,
      rect: { x: 0, y: 0, w: 0, h: 0 },
      object: null,
      source: null,
      gap: null,
      stale: false,
      hint: null,
      banner: null,
      load: 'loading',
    };
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  /** Called whenever the strip moves. */
  onMove(l: () => void) {
    this.moved.add(l);
    return () => void this.moved.delete(l);
  }

  private set(patch: Partial<View>) {
    const keys = Object.keys(patch) as (keyof View)[];
    if (keys.every(k => Object.is(this.view[k], patch[k]))) return;
    this.view = { ...this.view, ...patch };
    this.listeners.forEach(l => l());
  }

  get zone() {
    return this.store.zone;
  }
  now = () => this.store.now();
  private get segments() {
    return this.data?.segments ?? [];
  }
  private today = () => this.zone.dayKey(this.now());

  // ---- opening and closing

  async open(video: HTMLElement) {
    this.videoHost = video;
    const resized = () => this.measure();
    video.addEventListener('loadedmetadata', resized, true);
    video.addEventListener('resize', resized, true);
    const zone = this.store.zoneKnown
      ? null
      : Promise.race([
          timelineApi
            .days(Date.now() - 2 * DAY, Date.now() + DAY)
            .then(r => r && this.store.hear(r.data))
            .catch(e => {
              askedToSignIn(e);
              this.store.offline = true;
            }),
          new Promise(done => setTimeout(done, 2500)),
        ]);
    try {
      [this.engines] = await Promise.all([loadEngines(), zone]);
    } catch {
      if (!this.gone) this.set({ load: 'offline' });
      return;
    }
    if (this.gone) return;
    this.aim();
    this.set({ ready: true });
    this.makeStrip();
    this.makePlayer();
    this.reload(this.playhead, !!this.start.at);
    this.readDays(true);
    this.want();
    this.show();
  }

  /** The first playhead. */
  private aim() {
    const now = this.now();
    const { at, file } = this.start;
    const clip = file ? named(file) : null;
    if (at) this.playhead = clamp(at, now - OLDEST, now);
    else if (clip) {
      this.pendingFile = clip;
      this.playhead = clamp(this.zone.toEpoch(...clip.time), now - OLDEST, now);
    } else {
      this.playhead = now - MIN;
      this.pendingDefault = true;
    }
    this.minMs = Math.min(this.minMs, this.playhead - HOUR);
  }

  close() {
    this.gone = true;
    this.setActive(false);
    clearTimeout(this.uiTimer);
    clearTimeout(this.bannerTimer);
    clearTimeout(this.flashTimer);
    this.player?.destroy();
    this.dropStrip();
    this.player = null;
  }

  /** Behind another page or the list it stays as it was, stopped. */
  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    clearInterval(this.refresh);
    if (on) {
      this.refresh = setInterval(this.tick, REFRESH);
      document.addEventListener('visibilitychange', this.seen);
      this.strip?.resize();
      this.tick(true);
    } else {
      document.removeEventListener('visibilitychange', this.seen);
      this.player?.suspend();
      this.stopWaiting();
      this.setPlaying(false);
    }
  }

  private seen = () => {
    if (!document.hidden) this.tick(true);
    else if (this.stopWaiting()) this.setPlaying(false);
  };

  private stopWaiting(): boolean {
    const waited = this.waitFrom !== null;
    this.waitFrom = null;
    return waited;
  }

  private tooLong = () => Date.now() - this.waitSince > WAIT_MOST;

  private tick = (all?: boolean) => {
    if (!this.active || !this.view.ready || document.hidden) return;
    if (this.waitFrom !== null && this.tooLong()) {
      this.stopWaiting();
      this.setPlaying(false);
    }
    const today = this.today();
    const keys = this.visibleDays();
    if (keys.includes(today)) this.store.load(today, true, keys);
    // Past midnight the day before is read once more.
    if (this.liveDay && this.liveDay !== today)
      this.store.load(this.liveDay, true, keys);
    this.liveDay = today;
    for (const k of keys) {
      if (k >= today) continue;
      const d = this.store.days.get(k);
      const old = !d || Date.now() - Math.max(d.at, d.failedAt) >= REFRESH_PAST;
      if (all === true || old || d.status === 'error' || d.data?.warming)
        this.store.load(k, true, keys);
    }
    this.readDays(false);
    this.feedStrip();
    this.show();
  };

  // ---- days

  /** The days under the strip. */
  private visibleDays(): string[] {
    const { span } = this.view;
    const t = this.playhead;
    let r = this.range;
    // After a jump the strip hasn't said yet where it is.
    if (!r || t < r.from - span || t > r.to + span)
      r = { from: t - span / 2, to: t + span / 2 };
    return this.zone.daysIn(r.from, Math.max(r.to, r.from + 1));
  }

  /** Reads the days on screen, those beside them and the next with footage. */
  private want() {
    if (!this.view.ready) return;
    const keys = this.visibleDays();
    const today = this.today();
    const after = addDays(keys[keys.length - 1], 1);
    const want = [addDays(keys[0], -1), ...keys, after];
    const next = [...(this.view.days ?? [])]
      .filter(([k, d]) => k >= after && k <= today && Number(d.footageMs) > 0)
      .map(([k]) => k)
      .sort()[0];
    if (next && !want.includes(next)) want.push(next);
    for (const k of want) {
      if (k > today) continue;
      const d = this.store.days.get(k);
      const old =
        k === today &&
        d?.status === 'ok' &&
        Date.now() - Math.max(d.at, d.failedAt) > REFRESH;
      this.store.load(k, old, want);
    }
  }

  readDays(again: boolean) {
    if (!this.view.ready) return;
    if (!again && Date.now() - this.daysTried < REFRESH_PAST) return;
    this.daysTried = Date.now();
    const { zone } = this;
    const today = this.today();
    const { from } = zone.dayRange(addDays(today, 1 - DAYS_BACK));
    timelineApi
      .days(from, zone.dayRange(today).to, this.view.days && this.daysTag)
      .then(reply => {
        if (!reply || this.gone) return;
        this.daysTag = { ...reply, data: null };
        if (this.store.hear(reply.data)) this.zoneChanged();
        const list = (reply.data.days ?? []).filter(d => d && parseKey(d.day));
        const first = list
          .filter(d => Number(d.footageMs) > 0 || Number(d.events) > 0)
          .map(d => d.day)
          .sort()[0];
        this.minMs = first
          ? Math.min(this.zone.dayRange(first).from, this.playhead - HOUR)
          : Math.min(this.minMs, from);
        this.set({ days: new Map(list.map(d => [d.day, d])) });
        this.want();
        this.feedStrip();
      })
      .catch(askedToSignIn);
  }

  private zoneChanged() {
    // A file name is in the car's time: read it again.
    if (this.pendingFile && !this.touched)
      this.playhead = clamp(
        this.zone.toEpoch(...this.pendingFile.time),
        this.now() - OLDEST,
        this.now(),
      );
    this.win = null;
    if (this.strip) this.makeStrip();
    this.want();
    this.show();
  }

  retry() {
    if (!this.engines) {
      this.set({ load: 'loading' });
      if (this.videoHost) this.open(this.videoHost);
      return;
    }
    this.store.offline = false;
    this.visibleDays().forEach(k => this.store.load(k, true));
    this.readDays(true);
    this.show();
  }

  private changed(c: Change) {
    if (this.gone) return;
    if (c.kind === 'zone') return this.zoneChanged();
    if (c.kind === 'failed') {
      if (askedToSignIn(c.error)) left = this.playhead;
      if (c.key === this.pendingDay) this.pendingDay = null;
      return this.show();
    }
    // First: what follows may seek, and must not use a player that lacks the new clip.
    if (this.win?.key === c.key) this.compare();
    if (!c.same || !this.data) {
      this.data = this.store.merged();
      const moments = momentsOf(this.data.segments, this.data.marks);
      for (const m of moments) {
        m.day = this.zone.dayKey(m.t);
        m.label = labelOf(m);
      }
      this.set({ moments });
      this.feedStrip();
    }
    if (!c.same) this.followTail();
    this.findFile();
    if (this.pendingDefault && c.key === this.today()) {
      this.pendingDefault = false;
      if (!this.touched) this.seek(this.bestIn(c.key));
    }
    if (c.key === this.pendingDay) {
      this.pendingDay = null;
      this.seek(this.bestIn(c.key));
    }
    this.show();
  }

  private findFile() {
    const f = this.pendingFile;
    const d = f && this.store.days.get(this.zone.dayKey(this.playhead));
    if (!d || d.status === 'loading') return;
    this.pendingFile = null;
    const at = this.zone.toEpoch(...f.time);
    const clip = clipNamed(f.type, at, d.data?.segments ?? []);
    if (!this.touched) this.seek(clip?.start ?? at, { play: true });
  }

  /** Where a day opens: its last moment, else shortly before its last clip ends. */
  private bestIn(key: string): number {
    const { from, to } = this.zone.dayRange(key);
    const now = this.now();
    const m = this.view.moments.find(
      x => x.day === key && passes(x, this.view.filter),
    );
    if (m) return m.start;
    let last: (Segment & { end: number }) | null = null;
    for (const s of this.segments)
      if (playable(s) && s.start < to && s.end > from)
        if (!last || s.end > last.end) last = s;
    if (last) return Math.max(last.start, Math.min(last.end, to) - 30 * SEC);
    return key === this.zone.dayKey(now)
      ? now - MIN
      : Math.min(from + 12 * HOUR, now);
  }

  // ---- the strip

  mountStrip(el: HTMLElement, vertical: boolean) {
    this.stripHost = el;
    if (vertical !== this.vertical) {
      this.vertical = vertical;
      const { span } = this.view;
      this.set({ span: this.otherSpan });
      this.otherSpan = span;
    }
    if (this.view.ready) this.makeStrip();
    return () => {
      this.dropStrip();
      this.stripHost = null;
    };
  }

  private dropStrip() {
    const { strip } = this;
    this.strip = null;
    strip?.destroy();
    // Its drag ends with it.
    if (strip && this.view.scrubbing) this.endScrub();
  }

  private makeStrip() {
    this.dropStrip();
    if (!this.engines || !this.stripHost) return;
    const strip = this.engines.tlstrip.create(this.stripHost, {
      orientation: this.vertical ? 'vertical' : 'horizontal',
      tz: this.zone.known,
      reducedMotion: calm(),
      t: words,
    });
    this.strip = strip;
    const own =
      <T>(fn: (x: T) => void) =>
      (x: T) => {
        if (this.strip === strip) fn(x);
      };
    strip.on(
      'scrubstart',
      own(() => this.beginScrub()),
    );
    strip.on(
      'scrub',
      own(ms => this.scrub(ms)),
    );
    strip.on(
      'scrubend',
      own(ms => this.endScrub(ms)),
    );
    strip.on(
      'tapmark',
      own(m => {
        if (m.t == null) return;
        this.touched = true;
        this.seek(m.t, { glide: true });
      }),
    );
    strip.on('taplive', own(this.onLive));
    strip.on(
      'span',
      own(span => this.set({ span })),
    );
    strip.on(
      'range',
      own(r => {
        this.range = { ...r };
        this.want();
      }),
    );
    strip.on(
      'viewport',
      own(r => {
        this.range = { from: r.from, to: r.to };
        this.moved.forEach(l => l());
      }),
    );
    const { span, filter } = this.view;
    strip.setSpan(span, false);
    strip.setFilter(FILTERS[filter]);
    this.feedStrip();
    this.place();
    this.range = {
      from: this.playhead - span / 2,
      to: this.playhead + span / 2,
    };
  }

  private place() {
    this.strip?.setPlayback(this.playhead, this.view.running, this.view.speed);
  }

  private stripData(): StripData {
    const now = this.now();
    const d = this.data;
    return {
      segments: d?.segments ?? [],
      marks: d?.marks ?? [],
      sessions: d?.sessions ?? [],
      trips: d?.trips ?? [],
      states: d?.states ?? [],
      reaped: d?.reaped ?? [],
      road: d?.road ?? [],
      live: d?.live ?? [],
      now,
      minMs: Math.min(this.minMs, now - HOUR),
      maxMs: now,
    };
  }

  private feedStrip() {
    this.checkGap();
    if (!this.strip || !this.data) return;
    this.strip.setData({
      ...this.stripData(),
      reuseStatic: true,
      moments: this.view.moments.map(m => ({
        t: m.t,
        rec: m.id,
        label: m.label,
      })),
    });
  }

  resized() {
    this.strip?.resize();
    this.measure();
  }

  /** Where a moment is along the strip, in pixels. */
  posOf = (ms: number) => this.strip?.timeToPos(ms) ?? null;

  beginScrub() {
    this.jump = null;
    this.wasWaiting = this.stopWaiting();
    this.touched = true;
    this.pendingDay = null;
    this.pendingDefault = false;
    this.wasPlaying = this.view.playing;
    this.hideGap();
    this.set({ scrubbing: true });
    this.player?.beginScrub();
  }

  private scrub(ms: number) {
    if (!Number.isFinite(ms)) return;
    this.playhead = ms;
    // The player has pictures of its own day only.
    if (!this.lacks(ms)) this.player?.scrubWall(ms);
    this.showSoon();
  }

  /** A drag that began beside the strip. */
  drag(ms: number) {
    const t = clamp(ms, this.minMs, this.now());
    this.playhead = t;
    this.strip?.setPlayback(t, false, this.view.speed);
    this.scrub(t);
  }

  endScrub(ms = this.playhead) {
    this.set({ scrubbing: false });
    this.playhead = ms;
    if (this.lacks(ms)) this.reload(ms, this.wasPlaying);
    else {
      this.player?.endScrub(ms);
      if (this.wasWaiting && this.active) this.player?.play();
    }
    this.want();
    this.show();
  }

  // ---- the player

  private makePlayer() {
    if (!this.engines || !this.videoHost) return;
    const { view } = this;
    const p = this.engines.tlplayer.create(this.videoHost, {
      tz: this.zone.known,
      muted: false,
      t: words,
      data: w => this.dayFor(w),
    });
    this.player = p;
    p.on('position', x => {
      if (x.wall == null || this.view.scrubbing) return;
      this.playhead = x.wall;
      const waits = this.waitFrom !== null && !x.playing;
      if (x.playing != null && x.playing !== this.view.playing && !waits)
        this.setPlaying(x.playing);
      this.place();
      const { hint } = this.view;
      if (this.view.playing && hint && x.wall >= hint.to - SEC) this.hideGap();
      this.showSoon();
    });
    p.on('state', s => {
      this.set({ buffering: s === 'buffering' });
      if (s === 'playing') this.setPlaying(true);
      else if (s !== 'buffering') this.setPlaying(this.waitFrom !== null);
      if (s === 'ended') this.ended();
    });
    p.on('item', x => {
      this.item = x.segment ?? null;
      this.spec = x.spec ?? null;
      this.measure();
      this.show();
    });
    p.on('sources', x => this.onSources(x));
    p.on('gap', x => this.onGap(x));
    p.on('error', x => this.onError(x));
    p.setSpeed(view.speed);
    p.setSkipQuiet(view.skipQuiet);
    p.setContinue(view.continueNext);
    this.dashOn = p.setDashcamView(this.dashOn, view.dashcam);
    p.setPrefer(this.prefer);
    p.setVolume(view.volume);
    p.setMuted(view.muted);
    recordingsApi
      .dashcamView()
      .then(on => {
        if (on !== undefined && on !== this.view.dashcam && !this.gone)
          this.useDashcam(on);
      })
      .catch(() => undefined);
  }

  /** The player plays a day this page already reads: it gets the same copy. */
  private dayFor(w: { from: number; to: number; fresh?: boolean }) {
    const key = this.zone.dayKey(w.from);
    const r = this.zone.dayRange(key);
    // A day of 25 hours is played in parts, which the player reads itself.
    if (r.from !== w.from || r.to !== w.to) return null;
    const d = this.store.days.get(key);
    const fresh =
      !w.fresh && d?.data && !d.reading && Date.now() - d.at <= FRESH;
    const reading = fresh
      ? Promise.resolve(d)
      : this.store.load(key, true, [...this.visibleDays(), key]);
    return reading.then(x => {
      if (x.data) return x.data;
      throw new Error('no data');
    });
  }

  /** Gives the player the day around t. onward: playing on, not a move, so a gap there is crossed. */
  private reload(t: number, play: boolean, onward = false) {
    const p = this.player;
    if (!p) return;
    const key = this.zone.dayKey(t);
    let { from, to } = this.zone.dayRange(key);
    if (to - from > DAY) {
      from = clamp(t - DAY / 2, from, to - DAY);
      to = from + DAY;
    }
    this.win = { key, from, to, clips: null, changed: null };
    this.compare();
    p.load({ from, to }, this.prefer);
    p.seekWall(t, onward);
    if (play && this.active) p.play();
  }

  /** Notes which clips came, went or changed since the player read its day. */
  private compare() {
    const w = this.win;
    const data = w && this.store.days.get(w.key)?.data;
    if (!data) return;
    const clips = new Map<string, string>();
    for (const s of data.segments)
      if (playable(s) && s.start < w.to && s.end > w.from)
        clips.set(String(s.id), `${s.start}|${s.end}`);
    const before = w.clips;
    w.clips = clips;
    if (!before) return;
    const odd = [
      ...[...clips].filter(([id, at]) => before.get(id) !== at),
      ...[...before].filter(([id]) => !clips.has(id)),
    ].map(([, at]) => at.split('|').map(Number));
    if (!odd.length) return;
    w.changed = {
      from: Math.min(w.changed?.from ?? Infinity, ...odd.map(x => x[0])),
      to: Math.max(w.changed?.to ?? -Infinity, ...odd.map(x => x[1])),
    };
  }

  /** The player can't show t from what it has. */
  private lacks(t: number): boolean {
    const w = this.win;
    if (!w || t < w.from || t >= w.to) return true;
    return !!w.changed && t >= w.changed.from - 2 * SEC;
  }

  /** Clips after t changed, so what the player would play next may be wrong. */
  private staleAfter = (t: number) =>
    !!this.win?.changed && this.win.changed.to >= t - 2 * SEC;

  seek(t: number, how: { play?: boolean; glide?: boolean } = {}) {
    if (!this.view.ready) return;
    // Moving while it waits for a clip plays from there.
    const play = this.stopWaiting() || how.play;
    this.jump = null;
    // Before the player's call, which may say there is a gap.
    this.hideGap();
    t = Math.min(t, this.now());
    if (t < this.minMs) this.minMs = t - HOUR;
    this.playhead = t;
    if (this.lacks(t)) this.reload(t, play || this.view.playing);
    else {
      this.player?.seekWall(t);
      if (play && this.active) this.player?.play();
    }
    if (how.glide && !calm()) this.strip?.glideTo(t);
    else this.place();
    this.want();
    this.show();
  }

  private setPlaying(playing: boolean) {
    this.set({ playing, running: playing && this.waitFrom === null });
  }

  togglePlay() {
    const p = this.player;
    if (!p) return;
    this.touched = true;
    // A press may bring back sound the browser had refused.
    p.setMuted(this.view.muted);
    if (this.view.playing) {
      this.stopWaiting();
      this.wasWaiting = false;
      this.wasPlaying = false;
      p.pause();
      this.setPlaying(false);
      return;
    }
    this.jump = null;
    const t = this.playhead;
    // Nothing more that day, as far as the player knows: go on to the next footage.
    if ((this.gapAt && this.gapAt.next === null) || p.state === 'ended')
      return this.playAfter(t);
    this.setPlaying(true);
    if (!this.footageAt(t) && (this.staleAfter(t) || this.lacks(t)))
      this.playAfter(t);
    else if (this.lacks(t)) this.reload(t, true);
    else p.play();
  }

  private ended() {
    if (!this.active || !this.data) return;
    const { continueNext } = this.view;
    if (this.staleAfter(this.playhead)) {
      if (continueNext) this.playAfter(this.playhead);
      else this.reload(this.playhead, true);
      return;
    }
    const t = Math.max(this.playhead, this.player?.lastWall ?? 0);
    this.playhead = t;
    const next = this.segments.find(s => playable(s) && s.end > t + SEC);
    if (!next) {
      if (this.data.live.length) this.wait(t);
      return;
    }
    if (!continueNext && next.start - t > SEAM) return;
    if (!this.win) return;
    // A clip over midnight goes on where the day stopped.
    const at = Math.max(
      next.start,
      t,
      next.end! > this.win.to ? this.win.to : 0,
    );
    if (at >= this.win.to - SEC) this.seek(at, { play: true, glide: true });
  }

  /** Plays the first footage after t, on any day held. */
  private playAfter(t: number) {
    // The player may answer this very move with another gap.
    if (this.jumping) return;
    this.jumping = true;
    try {
      const next = this.segments.find(s => playable(s) && s.end > t + SEC);
      if (!next) {
        if (this.data?.live.length) this.wait(t);
        else this.setPlaying(false);
        return;
      }
      const at = Math.max(next.start, t);
      if (this.jump?.at === at && Date.now() - this.jump.since < 5 * SEC)
        return this.setPlaying(false);
      this.jump = { at, since: Date.now() };
      this.hideGap();
      this.playhead = at;
      this.reload(at, true);
      this.strip?.glideTo(at);
      this.setPlaying(true);
    } finally {
      this.jumping = false;
    }
  }

  /** Waits for the clip being recorded after t to be saved. */
  private wait(t: number, keep = false) {
    if (!keep || this.waitFrom === null) this.waitSince = Date.now();
    this.waitFrom = t;
    const from = Math.min(
      ...(this.data?.live ?? [])
        .map(l => Number(l.since))
        .filter(since => since >= t),
    );
    this.showGap(from - t <= SEAM ? from : t, null);
    this.setPlaying(true);
  }

  private followTail() {
    const t = this.waitFrom;
    if (t === null || !this.data) return;
    if (this.player?.state === 'playing') return void this.stopWaiting();
    if (this.tooLong()) {
      this.stopWaiting();
      return this.setPlaying(false);
    }
    const next = this.segments.find(s => playable(s) && s.end > t + SEC);
    if (next) {
      this.stopWaiting();
      if (this.view.continueNext || next.start - t <= SEAM) {
        this.hideGap();
        this.playAfter(t);
      } else this.setPlaying(false);
      return;
    }
    // The recording stopped and no clip is still being read: nothing will come.
    if (this.data.live.length) return;
    if (this.segments.some(s => s.indexing && unread(s))) return;
    this.stopWaiting();
    this.setPlaying(false);
  }

  private onError(x: PlayerError) {
    if (x.code === 'auth') {
      if (x.status === 403) return this.say(tr('tlview.offline'));
      left = this.playhead;
      // The next read finds out the same way and asks to sign in.
      this.store.load(this.zone.dayKey(this.playhead), true);
      return;
    }
    const clip = x.segment;
    if (x.code === 'gone') {
      const day = this.zone.dayKey(clip?.start ?? this.playhead);
      this.store.load(day, true, this.visibleDays());
      return this.say(tr('tlview.clipGone'));
    }
    const unsupported =
      x.code === 'unsupported' ||
      /hevc|hvc1|hev1|h\.?265|codec|unsupported|not supported/i.test(
        x.message ?? '',
      );
    if (unsupported) {
      const url = clip?.videoUrl;
      // Only the car's own files.
      const own = url && /^\/(?![/\\])[^\s\\]*$/.test(url);
      this.say(tr('tlview.cantPlayHere'), own ? url : undefined);
    } else
      this.say(
        tr(x.code === 'network' ? 'tlview.offline' : 'tlview.clipError'),
      );
    // The newest clip can't play while another is recorded: go on with that one.
    const end = clip?.end;
    const wanted = this.view.playing || this.player?.intent === 'play';
    if (x.code === 'media' && end && wanted && this.data?.live.length)
      if (!this.footageIn(end, Infinity)) this.wait(end, true);
  }

  private say(text: string, download?: string) {
    this.set({ banner: { text, download } });
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(
      () => this.set({ banner: null }),
      download ? 9000 : 5000,
    );
  }

  // ---- gaps

  private onGap(x: GapEvent) {
    const from = x.from ?? this.playhead;
    const to = x.to ?? null;
    if (x.user && x.skip) return this.flashGap(from);
    if (x.user) {
      this.showGap(from, to);
      if (x.play) this.playAfter(from);
      return;
    }
    if (to === null) return;
    if (x.cont) {
      // It is about to cross time that has footage by now.
      const { win } = this;
      if (win?.changed && this.footageIn(from, to))
        setTimeout(() => {
          if (this.player?.intent === 'play' && this.win === win && this.active)
            this.reload(from, true, true);
        }, 0);
      return;
    }
    if (this.view.continueNext) {
      if (!calm()) this.strip?.glideTo(to);
      return;
    }
    this.set({ hint: this.hintTo(from, to) });
  }

  private hintTo = (from: number, to: number) => ({
    to,
    text: tr('tlview.nextEventIn', { duration: spanText(to - from) }),
  });

  private hideGap() {
    this.gapAt = null;
    this.sliver = null;
    this.set({ gap: null, hint: null, stale: false });
  }

  /** Says why there is nothing here, and what comes next. */
  private showGap(at: number, next: number | null) {
    this.gapAt = { at, next };
    this.set({
      gap: this.gapText(at),
      stale: true,
      hint: next !== null && next > at ? this.hintTo(at, next) : null,
    });
  }

  private flashGap(at: number) {
    this.hideGap();
    this.set({ gap: this.gapText(at) });
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => {
      if (!this.gapAt) this.set({ gap: null });
    }, 2500);
  }

  /** Newer data may have footage where there was a gap, or another reason. */
  private checkGap() {
    const g = this.gapAt;
    if (!g || !this.data) return;
    const clip = this.segments.find(s => String(s.id) === this.sliver);
    const waiting = this.waitFrom !== null;
    if (clip && playable(clip) && (g.at < clip.start || g.at >= clip.end))
      this.seek(clip.start, { play: waiting });
    else if (this.footageAt(g.at)) {
      this.hideGap();
      if (!waiting) this.seek(g.at);
    } else this.showGap(g.at, g.next);
  }

  private footageIn = (a: number, b: number) =>
    this.segments.some(s => playable(s) && s.start < b && s.end > a + SEC);
  private footageAt = (t: number) =>
    this.segments.some(s => playable(s) && t >= s.start && t < s.end);

  private gapText(at: number): string {
    const none = tr('tlview.gapNoFootage');
    let m: StripModel;
    try {
      m = this.engines!.tlstrip._internals.buildModel(this.stripData());
    } catch {
      return none;
    }
    if (pairAt(m.live, m.nLive, at) >= 0) return tr('tlview.recordingNow');
    // A clip not read yet is drawn a few pixels wide.
    const a = this.posOf(at);
    const b = this.posOf(at + MIN);
    const scale = a !== null && b !== null ? Math.abs(b - a) / MIN : 0;
    const slop = scale > 0 ? Math.max(2 * SEC, 6 / scale) : 2 * SEC;
    const sliver =
      this.segments.find(
        s => unread(s) && at >= s.start - slop && at < s.start + slop,
      ) ?? this.segments.find(s => unread(s) && String(s.id) === this.sliver);
    this.sliver = sliver ? String(sliver.id) : null;
    if (sliver)
      return tr(sliver.indexing ? 'tlview.gapIndexing' : 'tlview.gapDamaged');
    if (pairAt(m.unav, m.nUnav, at) >= 0) {
      const off = this.segments.find(
        s =>
          s.available === false &&
          at >= s.start - SEC &&
          at < Math.max(s.end ?? 0, s.start + SEC) + SEC,
      );
      const where =
        off?.storage === 'USB'
          ? 'Usb'
          : off?.storage === 'INTERNAL'
          ? 'Internal'
          : 'Sd';
      return tr('tlview.unavailableVolume', {
        volume: tr(`tlview.storage${where}`),
      });
    }
    if (pairAt(m.armed, m.nArmed, at) >= 0) return tr('tlview.armedHint');
    const g = pairAt(m.gaps, m.nGaps, at);
    if (g < 0) return none;
    const [from, to] = [m.gaps[2 * g], m.gaps[2 * g + 1]];
    // A clip still being read goes on past its sliver.
    if (
      this.segments.some(
        s => s.indexing && unread(s) && Math.abs(from - s.start - SEC) <= SEAM,
      )
    )
      return tr('tlview.gapIndexing');
    const reason = m.gapKey[g] && words(m.gapKey[g]!);
    return [none, spanText(to - from), reason].filter(Boolean).join(' · ');
  }

  // ---- choices

  setSpeed(speed: number) {
    remember(KEY.speed, String(speed));
    this.set({ speed });
    this.player?.setSpeed(speed);
    this.place();
  }

  setSkipQuiet(on: boolean) {
    remember(KEY.skip, on ? '1' : '0');
    this.set({ skipQuiet: on });
    this.player?.setSkipQuiet(on);
  }

  setContinueNext(on: boolean) {
    remember(KEY.next, on ? '1' : '0');
    this.set({ continueNext: on });
    this.player?.setContinue(on);
    if (on) this.hideGap();
  }

  /** The car's own setting, which its app follows too. */
  setDashcam(on: boolean) {
    recordingsApi.setDashcamView(on).catch(() => undefined);
    this.useDashcam(on);
  }

  private useDashcam(on: boolean) {
    remember(KEY.dash, on ? '1' : '0');
    this.set({ dashcam: on });
    if (this.dashOn !== on) {
      this.dashOn = on;
      this.applySource();
    }
  }

  private applySource() {
    if (!this.player) return;
    this.dashOn = this.player.setDashcamView(this.dashOn, this.view.dashcam);
    this.player.setPrefer(this.prefer);
  }

  private get windshield() {
    return /oem|dash/i.test(this.family ?? this.families[0] ?? '');
  }

  private onSources(x: Sources) {
    this.families = x.families ?? [];
    this.family = x.active ?? null;
    this.dashOffered = !!x.dashcam?.offered;
    this.dashShown = !!x.dashcam?.active;
    // The player gives up the dashcam view where the browser can't draw it.
    if (x.dashcam && !x.dashcam.on) this.dashOn = false;
    this.relabelSource();
    this.measure();
  }

  private relabelSource() {
    this.set({
      source:
        this.families.length < 2
          ? null
          : tr(
              this.dashShown
                ? 'tlview.sourceDash'
                : this.windshield
                ? 'tlview.sourceOem'
                : 'tlview.sourceMosaic',
            ),
    });
  }

  /** 360°, the windshield camera, then both together where that is offered. */
  switchSource() {
    if (
      !this.dashShown &&
      this.windshield &&
      this.view.dashcam &&
      this.dashOffered
    )
      this.dashOn = true;
    else {
      const next = this.dashShown || this.windshield ? null : 'oemDashcam';
      this.dashOn = false;
      this.prefer = next;
      remember(KEY.prefer, next ?? '');
    }
    this.applySource();
  }

  setFilter(filter: FilterKey) {
    remember(KEY.filter, filter);
    this.set({ filter });
    this.strip?.setFilter(FILTERS[filter]);
    this.moved.forEach(l => l());
    this.show();
  }

  setSpan(span: number) {
    this.set({ span });
    this.strip?.setSpan(span, !calm());
  }

  setVolume(to: number) {
    const volume = Math.round(clamp(to, 0, 1) * 100) / 100;
    const muted = volume === 0;
    if (!muted) {
      remember(KEY.volume, String(volume));
      this.player?.setVolume(volume);
      this.set({ volume });
    }
    remember(KEY.unmuted, muted ? '0' : '1');
    this.player?.setMuted(muted);
    this.set({ muted });
  }

  openMoment(m: Moment) {
    this.touched = true;
    this.seek(m.start, { glide: true, play: true });
  }

  step(dir: -1 | 1, glide = true) {
    const { moments, filter, playing } = this.view;
    const m = besideMoment(moments, filter, this.playhead, dir);
    if (!m) return;
    this.touched = true;
    this.seek(m.start, { glide, play: playing });
  }

  nudge(ms: number) {
    this.touched = true;
    this.seek(this.playhead + ms);
  }

  toHint() {
    const { hint } = this.view;
    if (hint) this.seek(hint.to, { play: true, glide: true });
  }

  /** Another page's link. */
  goTo(to: Start) {
    if (to.end && to.at && to.end > to.at)
      this.setSpan(clamp((to.end - to.at) * 2.2, 10 * MIN, DAY));
    if (!this.view.ready) this.start = to;
    else if (to.at) this.seek(to.at, { play: true, glide: true });
    else if (to.file) {
      const clip = named(to.file);
      if (!clip) return;
      this.touched = false;
      this.pendingFile = clip;
      this.playhead = this.zone.toEpoch(...clip.time);
      this.want();
      this.findFile();
    }
  }

  goToDay(key: string) {
    if (!parseKey(key)) return;
    const { from } = this.zone.dayRange(key);
    this.minMs = Math.min(this.minMs, from);
    this.touched = true;
    if (this.store.days.get(key)?.data) return this.seek(this.bestIn(key));
    this.pendingDay = key;
    this.seek(Math.min(from + 12 * HOUR, this.now()));
    this.store.load(key, false);
  }

  goToTime(key: string, h: number, mi: number, s: number) {
    const k = parseKey(key);
    if (!k) return;
    this.minMs = Math.min(this.minMs, this.zone.dayRange(key).from);
    this.touched = true;
    this.seek(this.zone.toEpoch(k.y, k.mo, k.d, h, mi, s));
  }

  /** The clip on screen, for sharing. */
  get clip(): Segment | null {
    return this.item;
  }

  /** Another language: names that were worked out once are worked out again. */
  relabel() {
    this.set({
      moments: this.view.moments.map(m => ({ ...m, label: labelOf(m) })),
    });
    this.relabelSource();
    this.feedStrip();
    this.show();
  }

  // ---- what the page shows

  /** The page's text follows a few times a second. */
  private showSoon() {
    this.moved.forEach(l => l());
    this.uiTimer ??= setTimeout(() => this.show(), TICK);
  }

  private show() {
    clearTimeout(this.uiTimer);
    this.uiTimer = undefined;
    if (!this.view.ready || this.gone) return;
    const { moments, filter } = this.view;
    const t = this.playhead;
    const day = this.zone.dayKey(t);
    const moment = this.momentAt(t);
    this.set({
      day,
      today: this.today(),
      moment: moment?.id ?? null,
      before: !!besideMoment(moments, filter, t, -1),
      after: !!besideMoment(moments, filter, t, 1),
      load: this.loadState(day),
      object: this.sameObject(this.objectAt(moment, t)),
    });
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.want();
    }
  }
  private lastDay = '';

  private loadState(day: string): View['load'] {
    const d = this.store.days.get(day);
    if (!d?.data)
      return this.store.offline || d?.status === 'error'
        ? 'offline'
        : 'loading';
    const live = day === this.today() && d.data.live.length > 0;
    if (!d.data.segments.length && !live) return 'empty';
    return this.store.offline ? 'behind' : null;
  }

  private momentAt(t: number): Moment | null {
    let best: Moment | null = null;
    for (const m of this.view.moments) {
      if (t < m.start - 250 || t >= (m.end ?? m.start + SEC) + 250) continue;
      if (this.item && m.id === String(this.item.id)) return m;
      if (!best || m.start > best.start) best = m;
    }
    return best;
  }

  /** What is in the picture: the surest mark now, else what the clip is about. */
  private objectAt(m: Moment | null, t: number): View['object'] {
    if (!m || m.seg.type === 'replay') return null;
    const mark = m.marks
      .filter(
        x =>
          kindOf(x.kind) &&
          x.t0 != null &&
          t >= x.t0 - 500 &&
          t <= (x.t1 ?? x.t0) + 500,
      )
      .sort((a, b) => (b.conf ?? 0) - (a.conf ?? 0))[0];
    const kind = mark ? kindOf(mark.kind) : m.kinds[0];
    if (!kind) return null;
    const sure = mark ? mark.conf : m.seg.peakConfidence;
    const percent =
      sure == null ? '' : ` · ${Math.round(sure <= 1 ? sure * 100 : sure)}%`;
    return {
      kind,
      text: kindText(kind) + percent,
      cam: isCam(mark?.cam) ? mark.cam : cameraOf(m),
    };
  }

  private sameObject(next: View['object']): View['object'] {
    const now = this.view.object;
    return now &&
      next &&
      now.text === next.text &&
      now.cam === next.cam &&
      now.kind === next.kind
      ? now
      : next;
  }

  /** Where the picture is inside its frame, and which cameras are in it. */
  private measure() {
    const box = this.videoHost;
    if (!box) return;
    const video = box.querySelector('video');
    const [w, h] = [box.clientWidth, box.clientHeight];
    const [vw, vh] = [video?.videoWidth ?? 0, video?.videoHeight ?? 0];
    const scale = vw && vh ? Math.min(w / vw, h / vh) : 0;
    const next: Rect = scale
      ? {
          x: (w - vw * scale) / 2,
          y: (h - vh * scale) / 2,
          w: vw * scale,
          h: vh * scale,
        }
      : { x: 0, y: 0, w, h };
    const now = this.view.rect;
    const same =
      now.x === next.x &&
      now.y === next.y &&
      now.w === next.w &&
      now.h === next.h;
    this.set({ rect: same ? now : next, tiles: this.tilesNow() });
  }

  private tilesNow(): Tiles | null {
    if (!this.item) return null;
    if (this.dashShown) return 'dashcam';
    if (this.spec?.single || this.item.type === 'oemDashcam') return 'single';
    const layout = (this.spec?.layout ?? this.item.layout)?.toLowerCase();
    return layout === 'single' || layout === 'dashcam' ? layout : 'standard';
  }
}

export function useView<T>(session: Session, pick: (v: View) => T): T {
  return useSyncExternalStore(session.subscribe, () => pick(session.view));
}

/** The shown day's name for a title. */
export const titleOf = (v: View) => (v.day ? dayText(v.day, v.today) : null);
