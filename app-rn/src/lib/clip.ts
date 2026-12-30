// Shared: what the car and the browser both read from a clip.
import {
  ACTORS,
  type ActorKind,
  type Clip,
  type SafeKeepState,
} from '@api/endpoints/recordings';
import { two } from './values';

/** The index's id, or the file name for a clip it doesn't know. */
export const keyOf = (c: Clip) => c.id ?? c.filename;

const countOf = (c: Clip, kind: ActorKind): number => c[`${kind}Count`] ?? 0;

export function actorsOf(c: Clip): { kind: ActorKind; count: number }[] {
  const counted = ACTORS.map(kind => ({ kind, count: countOf(c, kind) }));
  if (counted.some(a => a.count > 0)) return counted.filter(a => a.count > 0);
  // An older event file names who was there without counting them.
  const named = new Set((c.actors ?? []).map(a => a.class.toLowerCase()));
  return ACTORS.filter(k => named.has(k)).map(kind => ({ kind, count: 1 }));
}

/** "0:20", "1:02:05"; "--:--" while it isn't known. */
export function clock(ms: number | undefined): string {
  if (!ms || ms <= 0 || !Number.isFinite(ms)) return '--:--';
  return clockAt(ms);
}

/** "0:20", "1:02:05". */
export function clockAt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Still moving through SafeKeep: worth asking about again soon. */
export const inTransit = (s?: SafeKeepState) =>
  ['uploading', 'queued', 'waiting'].includes(s?.state ?? '');

/** A parking session id that is safe to send on. */
export const sessionId = (raw: unknown): string | null =>
  typeof raw === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : null;

/** The same moment on the other camera; `late`: whole seconds until the windshield video starts. */
export function otherCamera(toFront: boolean, at: number, offset: number) {
  const late = toFront ? Math.round((offset - at) / 1000) : 0;
  return {
    at: Math.max(0, toFront ? at - offset : at + offset),
    late: Math.max(0, late),
  };
}
