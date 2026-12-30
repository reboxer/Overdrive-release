'worklet';
// The strip's numbers: searches in sorted lists, springs, flings and which marks are drawn together.
export const MINUTE = 60000;
export const SPAN_MIN = 2 * MINUTE;
export const SPAN_MAX = 24 * 60 * MINUTE;

const DECEL = 0.998;
const RUBBER = 0.55;
const SNAP = 24;
export const OMEGA = (2 * Math.PI) / 0.35;
const OMEGA_SLOW = (2 * Math.PI) / 1.6;

const LABEL_GAP = 110;
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360];
const MINORS = [0.5, 0.5, 1, 2, 5, 5, 15, 30, 60, 60, 60];

/** Minutes between two hour labels, and between two small ticks. */
export function rulerStep(pxPerMinute: number): [number, number] {
  let i = 0;
  while (i < STEPS.length - 1 && STEPS[i] * pxPerMinute < LABEL_GAP) i++;
  return [STEPS[i], MINORS[i]];
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/** How far a drag past the end shows, x px of finger on a strip d px wide. */
export function rubber(x: number, d: number): number {
  return d > 0 ? (x * d * RUBBER) / (d + RUBBER * Math.abs(x)) : 0;
}

/** The finger's way that shows as y px. */
export function unrubber(y: number, d: number): number {
  const seen = Math.min(y, d * 0.95);
  return (seen * d) / (RUBBER * (d - seen));
}

/** Where a throw at v px/s comes to rest. */
function project(v: number): number {
  return ((v / 1000) * DECEL) / (1 - DECEL);
}

/** The first index whose value is not below x. */
export function lowerBound(a: ArrayLike<number>, n: number, x: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function nearest(a: ArrayLike<number>, n: number, x: number): number {
  if (n <= 0) return -1;
  const i = lowerBound(a, n, x);
  if (i >= n) return n - 1;
  return i > 0 && x - a[i - 1] <= a[i] - x ? i - 1 : i;
}

/** In a flat list of start, end, start, end: the first pair that ends after x. */
export function pairAfter(pairs: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = pairs.length / 2;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (pairs[2 * mid + 1] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export interface Spring {
  x: number;
  v: number;
  target: number;
  omega: number;
  /** 1 comes to rest without swinging; less swings past. */
  zeta: number;
}

/** The exact position after dt seconds. */
export function springStep(s: Spring, dt: number): void {
  const { omega: w, zeta: z, v } = s;
  const e = s.x - s.target;
  if (z >= 1) {
    const decay = Math.exp(-w * dt);
    const b = v + w * e;
    s.x = s.target + (e + b * dt) * decay;
    s.v = (v - w * b * dt) * decay;
    return;
  }
  const wd = w * Math.sqrt(1 - z * z);
  const decay = Math.exp(-z * w * dt);
  const cos = Math.cos(wd * dt);
  const sin = Math.sin(wd * dt);
  const b = (v + z * w * e) / wd;
  s.x = s.target + decay * (e * cos + b * sin);
  s.v = decay * (v * cos - (e * wd + z * w * b) * sin);
}

/** How stiff a spring must be to go d on at speed v without a jolt. */
export function omegaFor(d: number, v: number, zeta: number): number {
  return d !== 0 && d * v > 0
    ? clamp(2 * zeta * Math.abs(v / d), OMEGA_SLOW, OMEGA)
    : OMEGA;
}

/** A throw from c at v ms/s: where it lands, on one of snaps (its index, else -1) when it comes close to it. */
export function planFling(
  c: number,
  v: number,
  ppm: number,
  lo: number,
  hi: number,
  snaps: ArrayLike<number>,
): { target: number; omega: number; zeta: number; snap: number } {
  let target = c + project(v * ppm) / ppm;
  let snap = nearest(snaps, snaps.length, target);
  if (snap >= 0 && Math.abs(snaps[snap] - target) * ppm <= SNAP)
    target = snaps[snap];
  else snap = -1;
  let zeta = 1;
  if (target < lo || target > hi) {
    target = target < lo ? lo : hi;
    snap = -1;
    if (c >= lo && c <= hi) zeta = 0.8;
  }
  return { target, omega: omegaFor(target - c, v, zeta), zeta, snap };
}

/** The finger's speed from its last samples (time, place); none when it rested before letting go. */
export function velocity(samples: number[][], released: number): number {
  const WINDOW = 80;
  const last = samples[samples.length - 1];
  if (samples.length < 2 || released - last[0] > WINDOW) return 0;
  let first = last;
  for (let i = samples.length - 2; i >= 0; i--) {
    const age = last[0] - samples[i][0];
    if (age > WINDOW) {
      if (first === last && age <= 2 * WINDOW) first = samples[i];
      break;
    }
    first = samples[i];
  }
  const dt = last[0] - first[0];
  return dt >= 4 ? ((last[1] - first[1]) / dt) * 1000 : 0;
}

export interface Cluster {
  t: number;
  count: number;
  /** Its first mark; the others follow it. */
  first: number;
  alert: boolean;
  /** When it came up, for its little animation. */
  born: number;
}

/** Puts marks less than gap ms from the middle of the ones before them together. */
export function cluster(
  times: ArrayLike<number>,
  alerts: ArrayLike<number>,
  gap: number,
): Cluster[] {
  const out: Cluster[] = [];
  let at: Cluster | null = null;
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (at && t - at.t < gap) {
      at.count++;
      at.t += (t - at.t) / at.count;
      if (alerts[i]) at.alert = true;
    } else {
      at = { t, count: 1, first: i, alert: !!alerts[i], born: -1e12 };
      out.push(at);
    }
  }
  return out;
}
