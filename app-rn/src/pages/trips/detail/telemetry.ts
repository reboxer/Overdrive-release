// Shared: what the trip detail works out from a drive's telemetry (trips.js timeline, map and chart helpers).
import type { TripSample } from '@api/endpoints/trip';
import type { LatLon } from '@components/map/MapView';
import { two } from '@lib/values';

export const LOW = '#F59E0B';
export const NORMAL = '#22C55E';
export const HIGH = '#EF4444';
/** The SoC is read now and then; a reading holds this long. */
const SOC_HOLD_MS = 120000;

export interface Drive {
  samples: TripSample[];
  /** ms since the start, one per sample. */
  at: number[];
  totalMs: number;
  /** The SoC at each sample, null where it was not read recently. */
  soc: (number | null)[];
}

/** Elapsed time from `e` when every sample has it in order; otherwise the clock, which a time sync can move. */
function axis(samples: TripSample[]): number[] {
  const elapsed = samples.every(
    (s, i) =>
      typeof s.e === 'number' && (i === 0 || s.e >= (samples[i - 1].e ?? 0)),
  );
  if (elapsed) return samples.map(s => s.e! - samples[0].e!);
  let last = 0;
  return samples.map(s => (last = Math.max(last, s.t - samples[0].t)));
}

export function driveFrom(samples: TripSample[]): Drive | null {
  if (samples.length < 2) return null;
  const at = axis(samples);
  let value: number | null = null;
  let readAt = 0;
  const soc = samples.map((s, i) => {
    const so = Number(s.so);
    if (so > 0 && so <= 100) {
      value = so;
      readAt = at[i];
    }
    return value !== null && at[i] - readAt <= SOC_HOLD_MS ? value : null;
  });
  return { samples, at, totalMs: at[at.length - 1], soc };
}

/** The sample nearest to a time. */
export function indexAt(d: Drive, ms: number): number {
  let lo = 0;
  let hi = d.at.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (d.at[mid] < ms) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && ms - d.at[lo - 1] < d.at[lo] - ms ? lo - 1 : lo;
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}

function positionOf(s: TripSample): LatLon | null {
  const { la, lo } = s;
  if (typeof la !== 'number' || typeof lo !== 'number') return null;
  if (la === 0 && lo === 0) return null;
  return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null;
}

/** The last known position at or before a sample (or the first after it, before the GPS had a fix). */
export function positionAt(d: Drive, index: number): LatLon | null {
  for (let i = index; i >= 0; i--) {
    const p = positionOf(d.samples[i]);
    if (p) return p;
  }
  for (let i = index + 1; i < d.samples.length; i++) {
    const p = positionOf(d.samples[i]);
    if (p) return p;
  }
  return null;
}

/** Degrees from north, averaged over the samples around; null when the car is not moving there. */
export function headingAt(d: Drive, index: number): number | null {
  let x = 0;
  let y = 0;
  const from = Math.max(1, index - 5);
  const to = Math.min(d.samples.length - 1, index + 5);
  for (let i = from; i <= to; i++) {
    const a = positionOf(d.samples[i - 1]);
    const b = positionOf(d.samples[i]);
    if (!a || !b) continue;
    const dLat = b[0] - a[0];
    const dLon = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
    const len = Math.hypot(dLat, dLon);
    // GPS jitter while standing.
    if (len < 3e-5) continue;
    x += dLon / len;
    y += dLat / len;
  }
  return x === 0 && y === 0 ? null : (Math.atan2(x, y) * 180) / Math.PI;
}

export function nearestIndex(d: Drive, [lat, lon]: LatLon): number {
  const k = Math.cos((lat * Math.PI) / 180);
  let best = 0;
  let distance = Infinity;
  d.samples.forEach((s, i) => {
    const p = positionOf(s);
    if (!p) return;
    const v = Math.hypot(p[0] - lat, (p[1] - lon) * k);
    if (v < distance) {
      distance = v;
      best = i;
    }
  });
  return best;
}

/** The map's colours: green is slow (the speed chart's own legend has amber for slow). */
const speedColor = (kmh: number) =>
  kmh < 40 ? NORMAL : kmh <= 80 ? LOW : HIGH;

/** The driven line with a colour per point; one plain colour when a speed is missing. */
export function route(
  d: Drive,
  plain: string,
): { points: LatLon[]; color: string | string[] } {
  const points: LatLon[] = [];
  const colors: string[] = [];
  let whole = true;
  for (const s of d.samples) {
    const p = positionOf(s);
    if (!p) continue;
    points.push(p);
    if (typeof s.s === 'number') colors.push(speedColor(s.s));
    else whole = false;
  }
  return { points, color: whole ? colors : plain };
}

/** Percent of the drive spent on each pedal. */
export function pedalShare(d: Drive) {
  let a = 0;
  let b = 0;
  for (const s of d.samples) {
    if ((s.b || 0) > 0) b++;
    else if ((s.a || 0) > 0) a++;
  }
  const n = d.samples.length;
  return {
    accelerating: Math.round((a / n) * 100),
    coasting: Math.round(((n - a - b) / n) * 100),
    braking: Math.round((b / n) * 100),
  };
}
