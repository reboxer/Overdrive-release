// Clock and calendar in the car's time zone; days are written 2026-12-23.
import { tr } from '@i18n/useT';
import { two } from '@lib/values';
import { dateFormat } from '@i18n/formats';

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export function parseKey(key: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
}

export function addDays(key: string, n: number): string {
  const k = parseKey(key)!;
  return new Date(Date.UTC(k.y, k.mo - 1, k.d + n)).toISOString().slice(0, 10);
}

/** Falls back to a fixed offset when the engine does not know the zone. */
export class Zone {
  readonly tz: string | null;
  private format: Intl.DateTimeFormat | null = null;
  /** The day asked for last: the same one is asked for again and again. */
  private last = { key: '', from: 0, to: 0 };

  constructor(tz: string | null, public off: number) {
    this.tz = tz;
    try {
      if (tz)
        this.format = new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hourCycle: 'h23',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
    } catch {
      this.format = null;
    }
  }

  /** The zone's name, when the engine knows it. */
  get known(): string | undefined {
    return this.format && this.tz ? this.tz : undefined;
  }

  parts(ms: number) {
    if (this.format) {
      const o: Record<string, number> = {};
      for (const p of this.format.formatToParts(ms)) o[p.type] = +p.value;
      return {
        y: o.year,
        mo: o.month,
        d: o.day,
        h: o.hour % 24,
        mi: o.minute,
        s: o.second,
      };
    }
    const d = new Date(ms + this.off * MIN);
    return {
      y: d.getUTCFullYear(),
      mo: d.getUTCMonth() + 1,
      d: d.getUTCDate(),
      h: d.getUTCHours(),
      mi: d.getUTCMinutes(),
      s: d.getUTCSeconds(),
    };
  }

  private offsetAt(ms: number): number {
    if (!this.format) return this.off;
    const base = Math.floor(ms / SEC) * SEC;
    const p = this.parts(base);
    return Math.round(
      (Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - base) / MIN,
    );
  }

  /** The offsets in use from one time to another: the clocks may change in between. */
  offsets(from: number, to: number): { from: number[]; ms: number[] } {
    const out = { from: [-Infinity], ms: [this.offsetAt(from) * MIN] };
    for (let t = from; t < to; t += DAY) {
      const before = this.offsetAt(t);
      let after = Math.min(to, t + DAY);
      const next = this.offsetAt(after);
      if (next === before) continue;
      let last = t;
      while (after - last > SEC) {
        const mid = Math.floor((after + last) / 2);
        if (this.offsetAt(mid) === before) last = mid;
        else after = mid;
      }
      out.from.push(Math.ceil(last / MIN) * MIN);
      out.ms.push(next * MIN);
    }
    return out;
  }

  toEpoch(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number {
    const guess = Date.UTC(y, mo - 1, d, h, mi, s);
    const first = this.offsetAt(guess);
    const at = guess - first * MIN;
    const second = this.offsetAt(at);
    return second === first ? at : guess - second * MIN;
  }

  dayKey(ms: number): string {
    if (ms < this.last.from || ms >= this.last.to) {
      const p = this.parts(ms);
      const key = `${p.y}-${two(p.mo)}-${two(p.d)}`;
      this.last = { key, ...this.dayRange(key) };
    }
    return this.last.key;
  }

  dayRange(key: string) {
    const k = parseKey(key)!;
    const n = parseKey(addDays(key, 1))!;
    return {
      from: this.toEpoch(k.y, k.mo, k.d),
      to: this.toEpoch(n.y, n.mo, n.d),
    };
  }

  /** The days overlapping [from, to). */
  daysIn(from: number, to: number): string[] {
    const out = [this.dayKey(from)];
    while (out.length < 64 && this.dayRange(out[out.length - 1]).to < to)
      out.push(addDays(out[out.length - 1], 1));
    return out;
  }
}

export function timeText(ms: number, zone: Zone): string {
  if (zone.known)
    return dateFormat({
      timeZone: zone.known,
      hour: '2-digit',
      minute: '2-digit',
    }).format(ms);
  const p = zone.parts(ms);
  return `${two(p.h)}:${two(p.mi)}`;
}

const noon = (key: string) => {
  const k = parseKey(key)!;
  return Date.UTC(k.y, k.mo - 1, k.d, 12);
};

interface DayText {
  /** Today or Yesterday. */
  near: string | null;
  date: string;
}

export function dayText(key: string, today: string): DayText {
  const date = dateFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: key.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(noon(key));
  const near =
    key === today
      ? tr('tlview.today')
      : key === addDays(today, -1)
      ? tr('tlview.yesterday')
      : null;
  return { near, date };
}

/** "39 min", as the car says it: whole seconds up to a minute, then minutes. */
export function spanText(ms: number): string {
  const s = Math.floor((Math.max(0, ms) + 500) / SEC);
  if (s < 60) return tr('tlview.durS', { s: Math.max(1, s) });
  const m = Math.floor((ms + 30 * SEC) / MIN);
  return m < 60
    ? tr('tlview.durM', { m })
    : tr('tlview.durHm', { h: Math.floor(m / 60), m: m % 60 });
}
