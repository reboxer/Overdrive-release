// Shared: times and dates in the app's language.
import i18next from './index';
import { tr } from './useT';

const formats = new Map<string, Intl.DateTimeFormat>();

/** One formatter per language and style: building one for every row is slow. */
function format(ms: number, style: Intl.DateTimeFormatOptions): string {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  const key = `${i18next.language}|${JSON.stringify(style)}`;
  let f = formats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(i18next.language, style);
    formats.set(key, f);
  }
  return f.format(d);
}

export function timeOfDay(ms: number): string {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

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
export const dayAndTime = (ms: number) =>
  format(ms, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Items under one header per day, in the order given. */
export function groupByDay<T>(
  items: T[],
  timeOf: (item: T) => number,
): { day: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const day = dayLabel(timeOf(item));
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
  return new Date(at).toLocaleDateString(i18next.language);
}
