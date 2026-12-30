// Browser: "Play only marked Sentry moments": which parts of a clip those are, and where to go next.
import type { Sidecar } from '@api/endpoints/recordings';

type Range = [start: number, end: number];
const KINDS = ['motion', 'person', 'car', 'bike', 'animal'];

/** In seconds of the clip. Single moments get a second on both sides; alone they mark nothing. */
export function markedRanges(sidecar: Sidecar, duration: number): Range[] {
  const total = sidecar.durationMs || duration * 1000;
  const ranges: Range[] = [];
  const add = (start: number, end: number) => {
    const range: Range = [Math.max(0, start), Math.min(duration, end)];
    if (range[1] > range[0]) ranges.push(range);
  };
  const seconds = (ms: number) => (ms * duration) / total;
  const around = (ms: number | undefined) => {
    if (ms === undefined || !(ms >= 0 && ms <= total)) return;
    add(seconds(ms) - 1, seconds(ms) + 1);
  };
  for (const e of sidecar.events ?? []) {
    if (!KINDS.includes(e.type?.toLowerCase())) continue;
    if (!(e.start >= 0 && e.start < total && e.end >= e.start)) continue;
    if (e.end === e.start) around(e.start);
    else add(seconds(e.start), seconds(e.end));
  }
  if (!ranges.length) return [];
  if (sidecar.requestedPreRecordMs) around(sidecar.preRecordMs);
  for (const d of sidecar.deterrents ?? [])
    if (d.type === 'cloud' || d.type === 'screen') around(d.tMs);
  const merged: Range[] = [];
  for (const r of ranges.sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push(r);
  }
  return merged;
}

/** Where to go from here: a time to jump to, stay, or done after the last one. */
export function nextMoment(
  ranges: Range[],
  now: number,
): number | 'stay' | 'done' {
  const next = ranges.find(r => now < r[1]);
  if (!next) return 'done';
  // After a jump the browser can report a time just before the one asked for.
  return now < next[0] - 0.1 ? next[0] : 'stay';
}
