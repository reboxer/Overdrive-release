// Which clip plays at a time, and which part of the timeline the stream covers.
import type { Segment } from '@api/endpoints/timeline';
import { SEAM } from '../../gapText';
import { HOUR, MIN } from '../../zone';
import { keyOf } from './table';

export type Clip = Segment & { end: number };
type Blocked = { has(key: string): boolean };

export const clipKey = (s: Segment) => keyOf(s.id, s.fp);

/** One camera behind the windshield, whatever the list calls it. */
export const isWindshield = (s: Segment) =>
  s.type === 'oemDashcam' || s.layout === 'single';

/** Where playing lands from t: there, or at the next clip. broken: the clip at t can't play. */
export function landing(clips: Clip[], t: number, blocked: Blocked) {
  let broken: Clip | null = null;
  for (const s of clips) {
    if (s.end <= t) continue;
    if (!blocked.has(clipKey(s))) {
      // Clips are sorted: this one covers t or is the first after it.
      return { at: Math.max(t, s.start), broken };
    }
    if (s.start <= t) broken ??= s;
  }
  return broken && { at: null, broken };
}

/** Where footage goes on after a clip's end. */
export function nextStart(clips: Clip[], after: number, blocked: Blocked) {
  let best: number | null = null;
  for (const s of clips) {
    if (best !== null && s.start >= best) break;
    if (s.end <= after + SEAM || blocked.has(clipKey(s))) continue;
    best = Math.min(best ?? Infinity, Math.max(s.start, after));
  }
  return best;
}

const BACK = 10 * MIN;
const AHEAD = HOUR;
/** This close to an end of the stream, another one is opened. */
const EDGE = 5 * MIN;

export interface Span {
  from: number;
  to: number;
}

export const spanAround = (t: number): Span => ({
  from: Math.floor(t - BACK),
  to: Math.ceil(t + AHEAD),
});

/** The stream should move on: t is near its end, and there is footage past it. */
export function outgrown(
  span: Span,
  t: number,
  clips: Clip[],
  blocked: Blocked,
): boolean {
  const footage = (from: number, to: number) =>
    clips.some(s => s.start < to && s.end > from && !blocked.has(clipKey(s)));
  const next = spanAround(t);
  if (t - span.from < EDGE) return footage(next.from, span.from);
  return span.to - t < EDGE && footage(span.to, next.to);
}

export const streamUrl = (span: Span, more: Record<string, unknown>) =>
  `/hls/timeline.m3u8?${new URLSearchParams(
    Object.entries({ ...span, ...more })
      .filter(([, v]) => v)
      .map(([k, v]) => [k, String(v)]),
  )}`;
