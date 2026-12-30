// Which days the timeline reads, and when it asks again.
import { AppState } from 'react-native';
import {
  timelineApi,
  type DayInfo,
  type Tagged,
} from '@api/endpoints/timeline';
import { DayStore, type Change } from './dayStore';
import { addDays, DAY, HOUR, MIN, parseKey, SEC } from './zone';

const REFRESH = 30 * SEC;
/** Past days change rarely: a card put back, clips still being read. */
const REFRESH_PAST = 5 * MIN;
export const DAYS_BACK = 60;
/** The car's own zone is waited for this long. */
const ZONE_WAIT = 2500;

interface Place {
  /** The playhead. */
  t: number;
  span: number;
}

export interface ReaderEvents {
  place: () => Place;
  onChange: (c: Change) => void;
  onZone: () => void;
  onDays: (days: Map<string, DayInfo>) => void;
  /** Time has passed. */
  onTick: () => void;
}

const onScreen = () => AppState.currentState !== 'background';

export class Reader {
  minMs = Date.now() - DAYS_BACK * DAY;
  /** What the strip shows. */
  range: { from: number; to: number } | null = null;
  readonly store = new DayStore(
    c => this.on.onChange(c),
    () => this.on.onZone(),
  );
  private days: Map<string, DayInfo> | null = null;
  private daysTag: Tagged<unknown> | null = null;
  private daysTried = 0;
  /** The day that was today when it was last asked for. */
  private liveDay = '';
  private active = false;
  private started = false;
  private gone = false;
  private timer?: ReturnType<typeof setInterval>;
  private screen = AppState.addEventListener('change', () => this.tick(true));

  constructor(private on: ReaderEvents) {}

  now = () => this.store.now();
  today = () => this.store.zone.dayKey(this.now());

  /** Resolves once the car's zone is known, or can't be. */
  async start() {
    if (!this.store.zoneKnown)
      await Promise.race([
        timelineApi
          .days(Date.now() - 2 * DAY, Date.now() + DAY)
          .then(r => r && this.store.hear(r.data))
          .catch(() => {
            this.store.offline = true;
          }),
        new Promise<void>(done => {
          setTimeout(done, ZONE_WAIT);
        }),
      ]);
    if (this.gone) return false;
    this.started = true;
    return true;
  }

  close() {
    this.gone = true;
    this.setActive(false);
    this.screen.remove();
  }

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    clearInterval(this.timer);
    if (!on) return;
    this.timer = setInterval(() => this.tick(), REFRESH);
    this.tick(true);
  }

  private tick(all = false) {
    if (!this.active || !this.started || !onScreen()) return;
    const today = this.today();
    const keys = this.visible();
    if (keys.includes(today)) this.store.load(today, true, keys);
    // Past midnight the day before is read once more.
    if (this.liveDay && this.liveDay !== today)
      this.store.load(this.liveDay, true, keys);
    this.liveDay = today;
    for (const k of keys) {
      if (k >= today) continue;
      const d = this.store.days.get(k);
      const old = !d || Date.now() - Math.max(d.at, d.failedAt) >= REFRESH_PAST;
      if (all || old || d.status === 'error' || d.data?.warming)
        this.store.load(k, true, keys);
    }
    this.readDays(false);
    this.on.onTick();
  }

  /** The days under the strip. */
  private visible(): string[] {
    const { t, span } = this.on.place();
    let r = this.range;
    // After a jump the strip hasn't said yet where it is.
    if (!r || t < r.from - span || t > r.to + span)
      r = { from: t - span / 2, to: t + span / 2 };
    return this.store.zone.daysIn(r.from, Math.max(r.to, r.from + 1));
  }

  /** Reads the days on screen, those beside them and the next with footage. */
  want() {
    if (!this.started) return;
    const keys = this.visible();
    const today = this.today();
    const after = addDays(keys[keys.length - 1], 1);
    const want = [addDays(keys[0], -1), ...keys, after];
    const next = [...(this.days ?? [])]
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

  /** Reads this day again: its clips changed. */
  again(t: number) {
    this.store.load(this.store.zone.dayKey(t), true, this.visible());
  }

  include(t: number) {
    this.minMs = Math.min(this.minMs, t - HOUR);
  }

  /** Which days have footage, for the calendar. */
  readDays(now: boolean) {
    if (!this.started) return;
    if (!now && Date.now() - this.daysTried < REFRESH_PAST) return;
    this.daysTried = Date.now();
    const { zone } = this.store;
    const today = this.today();
    const { from } = zone.dayRange(addDays(today, 1 - DAYS_BACK));
    timelineApi
      .days(from, zone.dayRange(today).to, this.days && this.daysTag)
      .then(reply => {
        if (!reply || this.gone) return;
        this.daysTag = { ...reply, data: null };
        if (this.store.hear(reply.data)) this.on.onZone();
        const list = (reply.data.days ?? []).filter(d => d && parseKey(d.day));
        const first = list
          .filter(d => Number(d.footageMs) > 0 || Number(d.events) > 0)
          .map(d => d.day)
          .sort()[0];
        this.minMs = first
          ? Math.min(
              this.store.zone.dayRange(first).from,
              this.on.place().t - HOUR,
            )
          : Math.min(this.minMs, from);
        this.days = new Map(list.map(d => [d.day, d]));
        this.on.onDays(this.days);
        this.want();
      })
      .catch(() => undefined);
  }

  retry() {
    this.store.offline = false;
    this.visible().forEach(k => this.store.load(k, true));
    this.readDays(true);
  }

  /** The stretches whose clips are all known. */
  loaded(): [number, number][] {
    const out: [number, number][] = [];
    const known = [...this.store.days.values()]
      .filter(d => d.data)
      .sort((a, b) => a.from - b.from);
    for (const d of known) {
      const last = out[out.length - 1];
      if (last && last[1] >= d.from) last[1] = Math.max(last[1], d.to);
      else out.push([d.from, d.to]);
    }
    return out;
  }
}
