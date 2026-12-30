// What a clip's file name says, and which clips can play.
import type { Segment } from '@api/endpoints/timeline';
import { SEC } from './zone';

const NAME =
  /^(cam\d*|event|proximity|replay|dvr_p|dvr)_(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)(?:_\d+)?\.mp4$/i;

export interface Named {
  type: string;
  time: [number, number, number, number, number, number];
}

export function named(file: string): Named | null {
  const m = NAME.exec(file.split(/[\\/]/).pop() ?? '');
  if (!m) return null;
  const prefix = m[1].toLowerCase();
  const type = prefix.startsWith('cam')
    ? 'normal'
    : prefix.startsWith('dvr')
    ? 'oemDashcam'
    : prefix === 'event'
    ? 'sentry'
    : prefix;
  return { type, time: m.slice(2, 8).map(Number) as Named['time'] };
}

/** The clip a file name is about: a replay is named by its end, a sentry clip a little after its start. */
export function clipNamed(type: string, at: number, segments: Segment[]) {
  let best: Segment | null = null;
  let least = Infinity;
  for (const s of segments) {
    const end = s.end ?? s.start + SEC;
    if (at < s.start - 3 * SEC || at > end + 3 * SEC) continue;
    const off =
      Math.abs((type === 'replay' ? end : s.start) - at) +
      (s.type === type ? 0 : 1e9);
    if (off < least) {
      least = off;
      best = s;
    }
  }
  return best;
}

export const playable = (s: Segment): s is Segment & { end: number } =>
  s.available !== false && s.end !== null && s.end > s.start;

/** Its length isn't known: still to be read, or damaged. */
export const unread = (s: Segment) =>
  s.available !== false && (s.end === null || s.end <= s.start);
