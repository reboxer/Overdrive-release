// The timeline's data by day, a few days kept, asked again only for what changed.
import {
  timelineApi,
  type CarClock,
  type Segment,
  type Tagged,
  type TimelineData,
} from '@api/endpoints/timeline';
import { remember, remembered } from '@platform/storage';
import { SEC, Zone } from './zone';

const KEEP = 7;
const RETRY = 10 * SEC;
const ZONE_KEY = 'byd.tlview.tz';

export interface DayData {
  from: number;
  to: number;
  status: 'loading' | 'ok' | 'error';
  data: TimelineData | null;
  /** When it was last read, and last failed. */
  at: number;
  failedAt: number;
  reading: Promise<DayData> | null;
  tag: Tagged<unknown> | null;
  text: string;
}

/** Same: read again, nothing new. */
export type Change =
  | { kind: 'failed'; key: string; error: unknown }
  | { kind: 'read'; key: string; same: boolean };

const list = <T>(x: T[] | undefined): T[] =>
  Array.isArray(x) ? x.filter(Boolean) : [];
const number = (x: unknown): number | null =>
  x != null && Number.isFinite(Number(x)) ? Number(x) : null;

const clean = (w: Partial<TimelineData>): TimelineData => ({
  segments: list(w.segments)
    .filter(s => s.id != null && number(s.start) !== null)
    .map(s => ({ ...s, start: Number(s.start), end: number(s.end) })),
  marks: list(w.marks),
  sessions: list(w.sessions),
  trips: list(w.trips),
  states: list(w.states),
  reaped: list(w.reaped),
  road: list(w.road),
  live: list(w.live),
  truncated: !!w.truncated,
  warming: !!w.warming,
});

const localZone = () =>
  new Zone(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    -new Date().getTimezoneOffset(),
  );

export class DayStore {
  days = new Map<string, DayData>();
  zone: Zone;
  /** The car's zone is known, from it or from last time. */
  zoneKnown = false;
  offline = false;
  private skew = 0;
  private fromCar = false;

  constructor(
    private onChange: (c: Change) => void,
    /** The car's zone is another one: every day was dropped. */
    private onZone: () => void,
  ) {
    this.zone = localZone();
    try {
      const saved = JSON.parse(remembered(ZONE_KEY) ?? 'null');
      if (saved?.tz) {
        this.zone = new Zone(saved.tz, Number(saved.off) || 0);
        this.zoneKnown = true;
      }
    } catch {
      // The car says it again.
    }
  }

  now = () => Date.now() + this.skew;

  /** Takes the car's clock and zone; true when the zone is another one. */
  hear(clock: CarClock): boolean {
    const now = number(clock.now);
    if (now !== null) this.skew = now - Date.now();
    if (!clock.tz) return false;
    const off = number(clock.tzOffsetMin);
    const changed = this.zone.tz !== clock.tz;
    if (changed) this.zone = new Zone(clock.tz, off ?? this.zone.off);
    else if (off !== null) this.zone.off = off;
    if (changed || !this.fromCar)
      remember(ZONE_KEY, JSON.stringify({ tz: clock.tz, off: this.zone.off }));
    this.fromCar = true;
    this.zoneKnown = true;
    if (changed) this.days = new Map();
    return changed;
  }

  load(key: string, again: boolean, keep: string[] = []): Promise<DayData> {
    let day = this.days.get(key);
    if (day) {
      // The most recently used is the last to go.
      this.days.delete(key);
      this.days.set(key, day);
      if (day.reading) return day.reading;
      if (!again) {
        if (day.status === 'ok') return Promise.resolve(day);
        if (Date.now() - day.failedAt < RETRY) return Promise.resolve(day);
      }
    }
    const { zone } = this;
    const range = zone.dayRange(key);
    day ??= {
      ...range,
      status: 'loading',
      data: null,
      at: 0,
      failedAt: 0,
      reading: null,
      tag: null,
      text: '',
    };
    this.days.set(key, day);
    if (!day.data) day.status = 'loading';
    day.reading = this.read(key, { ...range }, day, zone);
    for (const [old, d] of this.days) {
      if (this.days.size <= KEEP) break;
      if (old !== key && !keep.includes(old) && !d.reading)
        this.days.delete(old);
    }
    return day.reading;
  }

  private async read(
    key: string,
    range: { from: number; to: number },
    day: DayData,
    zone: Zone,
  ): Promise<DayData> {
    try {
      const reply = await timelineApi.window(
        range.from,
        range.to,
        day.data ? day.tag : null,
      );
      day.reading = null;
      if (zone !== this.zone) return day;
      let same = true;
      if (reply) {
        if (this.hear(reply.data)) {
          this.onZone();
          return day;
        }
        const data = clean(reply.data);
        const text = JSON.stringify(data);
        same = day.data !== null && text === day.text;
        day.tag = { ...reply, data: null };
        day.text = text;
        if (!same) day.data = data;
      }
      day.status = 'ok';
      day.at = Date.now();
      this.offline = false;
      this.onChange({ kind: 'read', key, same });
    } catch (error) {
      day.reading = null;
      if (zone !== this.zone) return day;
      if (!day.data) day.status = 'error';
      day.failedAt = Date.now();
      this.offline = true;
      this.onChange({ kind: 'failed', key, error });
    }
    return day;
  }

  /** Every day held, as one stretch; what two days both tell is taken from the one read last. */
  merged(): TimelineData {
    const days = [...this.days.values()]
      .filter(d => d.data)
      .sort((a, b) => b.at - a.at);
    const all = <T>(
      pick: (d: TimelineData) => T[],
      id: (x: T) => string,
      when: (x: T) => number | undefined,
    ): T[] => {
      const seen = new Map<string, T>();
      for (const d of days)
        for (const x of pick(d.data!)) if (!seen.has(id(x))) seen.set(id(x), x);
      return [...seen.values()].sort((a, b) => (when(a) ?? 0) - (when(b) ?? 0));
    };
    // Only the newest day tells what is still being recorded.
    const newest = days.reduce<DayData | null>(
      (best, d) => (!best || d.to > best.to ? d : best),
      null,
    );
    return {
      segments: all<Segment>(
        d => d.segments,
        s => String(s.id),
        s => s.start,
      ),
      marks: all(
        d => d.marks,
        m => `${m.rec}|${m.t0}|${m.kind}|${m.cam}`,
        m => m.t0,
      ),
      sessions: all(
        d => d.sessions.filter(s => s.id != null),
        s => String(s.id),
        s => s.start,
      ),
      trips: all(
        d => d.trips.filter(t => t.id != null),
        t => String(t.id),
        t => t.start,
      ),
      states: all(
        d => d.states,
        s => `${s.start}|${s.kind}|${s.state}`,
        s => s.start,
      ),
      reaped: all(
        d => d.reaped,
        r => `${r.start}|${r.type}|${r.reason}`,
        r => r.start,
      ),
      road: all(
        d => d.road,
        r => `${r.t}|${r.kind}`,
        r => r.t,
      ),
      live: newest?.data?.live ?? [],
      truncated: days.some(d => d.data!.truncated),
    };
  }
}
