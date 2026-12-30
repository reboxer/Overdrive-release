// Why there is no footage at a time, in the words the strip uses for it.
import type { Segment } from '@api/endpoints/timeline';
import { tr } from '@i18n/useT';
import { unread } from './clips';
import type { buildModel } from './strip/model';
import { SEC, spanText } from './zone';

export type Model = ReturnType<typeof buildModel>;

/** Clips this close carry straight on. */
export const SEAM = 1500;

/** Which stretch of a flat list t is in, or -1. */
export function stretchAt(flat: ArrayLike<number>, t: number): number {
  for (let i = 0; i < flat.length; i += 2)
    if (t >= flat[i] && t < flat[i + 1]) return i / 2;
  return -1;
}

const STORAGE: Record<string, string> = {
  USB: 'tlview.storageUsb',
  INTERNAL: 'tlview.storageInternal',
};

/**
 * slop: how far from an unread clip's start a finger still means it. known: the unread clip the words were about
 * before; clip: the one they are about now.
 */
export function gapText(
  segments: Segment[],
  m: Model,
  at: number,
  slop: number,
  known: string | null,
): { text: string; clip: string | null } {
  const before = segments.find(s => String(s.id) === known);
  const kept = before && unread(before) ? known : null;
  if (stretchAt(m.live, at) >= 0)
    return { text: tr('tlview.recordingNow'), clip: kept };
  const g = stretchAt(m.gaps, at);
  const clip =
    segments.find(
      s => unread(s) && at >= s.start - slop && at < s.start + slop,
    ) ??
    // A clip still being read goes on past its sliver.
    (g >= 0
      ? segments.find(
          s =>
            s.indexing &&
            unread(s) &&
            Math.abs(m.gaps[2 * g] - s.start - SEC) <= SEAM,
        )
      : undefined);
  if (clip)
    return {
      text: tr(clip.indexing ? 'tlview.gapIndexing' : 'tlview.gapDamaged'),
      clip: String(clip.id),
    };
  if (stretchAt(m.away, at) >= 0) {
    const off = segments.find(
      s =>
        s.available === false &&
        at >= s.start - SEC &&
        at < Math.max(s.end ?? 0, s.start + SEC) + SEC,
    );
    const volume = tr(STORAGE[off?.storage ?? ''] ?? 'tlview.storageSd');
    return { text: tr('tlview.unavailableVolume', { volume }), clip: kept };
  }
  if (stretchAt(m.armed, at) >= 0)
    return { text: tr('tlview.armedHint'), clip: kept };
  const none = tr('tlview.gapNoFootage');
  if (g < 0) return { text: none, clip: kept };
  const reason = m.gapReasons[g];
  const text = [
    none,
    spanText(m.gaps[2 * g + 1] - m.gaps[2 * g]),
    reason && tr(reason),
  ]
    .filter(Boolean)
    .join(' · ');
  return { text, clip: kept };
}
