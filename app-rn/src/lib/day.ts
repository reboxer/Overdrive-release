// Shared: a day as text (yyyy-MM-dd), in the local time zone.
import { two } from './values';

export function isoDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** The day's start; null when the text is no day. */
export function dayFromIso(iso: string): number | null {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d).getTime() : null;
}
