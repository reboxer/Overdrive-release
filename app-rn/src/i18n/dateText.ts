// Shared: times and dates in the app's language.
import { dateFormat } from './formats';
import { tr } from './useT';

function format(ms: number, style: Intl.DateTimeFormatOptions): string {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  return dateFormat(style).format(d);
}

const TIME = { hour: '2-digit', minute: '2-digit' } as const;

/** "14:05", or "2:05 PM" when the car's clock says so. */
export const timeOfDay = (ms: number) => format(ms, TIME);

/** The time today, with the date on another day. */
export const shortWhen = (ms: number) =>
  format(
    ms,
    new Date(ms).toDateString() === new Date().toDateString()
      ? TIME
      : { ...TIME, month: 'short', day: 'numeric' },
  );

/** The date and the time, whichever day it is. */
export const shortWhenFull = (ms: number) =>
  format(ms, { ...TIME, month: 'short', day: 'numeric' });

/** With seconds, for values that change while looking. */
export const clockTime = (ms: number) =>
  format(ms, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** "Dec 7", for rows that name an item by its day. */
export const shortDay = (ms: number) =>
  format(ms, { month: 'short', day: 'numeric' });

/** Day header text, e.g. "Monday, Dec 7". */
export const dayLabel = (ms: number) =>
  format(ms, { weekday: 'long', month: 'short', day: 'numeric' });

/** "Monday, December 7". */
export const longDay = (ms: number) =>
  format(ms, { weekday: 'long', month: 'long', day: 'numeric' });

/** "Dec 7, 2026". */
export const fullDay = (ms: number) =>
  format(ms, { year: 'numeric', month: 'short', day: 'numeric' });

/** "Dec 7, 2026, 14:05". */
export const dayAndTime = (ms: number, timeZone?: string) =>
  format(ms, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });

/** "December 2026". */
export const monthName = (ms: number) =>
  format(ms, { month: 'long', year: 'numeric' });

/** "3 March". */
export const monthDay = (ms: number) =>
  format(ms, { month: 'long', day: 'numeric' });

/** Weekday names, Sunday first. */
export const weekdays = () =>
  [7, 8, 9, 10, 11, 12, 13].map(day =>
    format(new Date(2024, 0, day).getTime(), { weekday: 'short' }),
  );

/** Items under one header per day, in the order given. */
export function groupByDay<T>(
  items: T[],
  timeOf: (item: T) => number,
  label = dayLabel,
): { day: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const day = label(timeOf(item));
    const list = groups.get(day);
    if (list) list.push(item);
    else groups.set(day, [item]);
  }
  return [...groups].map(([day, list]) => ({ day, items: list }));
}

/** How long ago: "5 min ago", or the date after a month. */
export function timeAgo(at: number | undefined): string {
  if (!at) return '';
  const min = Math.floor(Math.max(0, Date.now() - at) / 60000);
  if (min < 2) return tr('community.time_recent');
  if (min < 60) return tr('community.time_minutes', { n: min });
  if (min < 1440)
    return tr('community.time_hours', { n: Math.floor(min / 60) });
  if (min < 43200)
    return tr('community.time_days', { n: Math.floor(min / 1440) });
  return format(at, {});
}

/** "5 min ago". */
export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 60) return tr('dashboard.time_seconds_ago', { n: s });
  if (s < 3600)
    return tr('dashboard.time_minutes_ago', { n: Math.floor(s / 60) });
  if (s < 86400)
    return tr('dashboard.time_hours_ago', { n: Math.floor(s / 3600) });
  return tr('dashboard.time_days_ago', { n: Math.floor(s / 86400) });
}
