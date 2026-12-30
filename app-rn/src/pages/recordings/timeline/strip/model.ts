// What the strip draws for some days, worked out once. Times are ms, stretches flat lists of start, end, start, end.
import type { Segment, TimelineData } from '@api/endpoints/timeline';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import { spanText } from '../zone';
import { gapReasons } from './gapReasons';
import { flat, merge, subtract, type Interval } from './intervals';

export interface StripData extends TimelineData {
  now: number;
  minMs: number;
  maxMs: number;
  moments: { t: number; label: string }[];
}

/** Clips this close are one drive. */
const SEAM = 1500;

export const KINDS = [
  'person',
  'vehicle',
  'bike',
  'animal',
  'motion',
  'deterrent',
  'road',
  'replay',
  'proximity',
];
const ROAD: Record<string, string> = {
  pothole: 'roadPothole',
  breaker: 'roadBreaker',
  rough: 'roadRough',
};

const endOf = (s: Segment) =>
  s.end !== null && s.end > s.start ? s.end : s.start + 1000;
const isDrive = (s: Segment) => s.type === 'normal' || s.type === 'oemDashcam';

interface Mark {
  t: number;
  kind: number;
  alert: boolean;
  label: string;
}

const mark = (t: number, kind: string, alert = false, label?: string): Mark => {
  const i = KINDS.indexOf(kind);
  return {
    t,
    kind: i < 0 ? KINDS.indexOf('motion') : i,
    alert,
    label: label ?? '',
  };
};

function marksOf(d: StripData): Mark[] {
  const out: Mark[] = [];
  const marked = new Set<string>();
  for (const m of d.marks) {
    if (!finite(m.t0)) continue;
    const kind = KINDS.indexOf(m.kind) > 5 ? 'motion' : m.kind;
    out.push(mark(m.t0, kind, !!m.alert));
    if (m.rec != null) marked.add(String(m.rec));
  }
  for (const r of d.road)
    if (finite(r.t))
      out.push(mark(r.t, 'road', false, ROAD[r.kind] ?? 'kindEvent'));
  for (const s of d.segments) {
    if (s.type === 'replay')
      out.push(
        mark(s.end !== null && s.end > s.start ? s.end : s.start, 'replay'),
      );
    else if (s.type === 'proximity') out.push(mark(s.start, 'proximity'));
    else if (s.type === 'sentry' && !marked.has(String(s.id))) {
      const seen = (s.classes ?? []).map(c => (c === 'car' ? 'vehicle' : c));
      const kind = KINDS.slice(0, 4).find(k => seen.includes(k)) ?? 'motion';
      const alert = ['ALERT', 'CRITICAL'].includes(s.peakSeverity ?? '');
      out.push(mark(s.start, kind, alert));
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

const LABELS = [
  'kindPerson',
  'kindVehicle',
  'kindBike',
  'kindAnimal',
  'kindMotion',
  'kindDeterrent',
  'kindEvent',
  'savedReplay',
  'closePass',
];

function footageOf(segments: Segment[]) {
  const runs: Interval[] = [];
  const drives: number[] = [];
  const there = segments
    .filter(s => s.available !== false)
    .sort((a, b) => a.start - b.start);
  for (const s of there) {
    const last = runs[runs.length - 1];
    const drive = isDrive(s) ? 1 : 0;
    if (last && s.start <= last[1] + SEAM) {
      last[1] = Math.max(last[1], endOf(s));
      if (drive) drives[drives.length - 1] = 1;
    } else {
      runs.push([s.start, endOf(s)]);
      drives.push(drive);
    }
  }
  const seams: number[] = [];
  for (const type of ['normal', 'oemDashcam', 'sentry']) {
    const list = there.filter(s => s.type === type);
    for (let i = 1; i < list.length; i++)
      if (Math.abs(list[i].start - endOf(list[i - 1])) <= SEAM)
        seams.push(list[i].start);
  }
  seams.sort((a, b) => a - b);
  const apart: number[] = [];
  for (const t of seams)
    if (!apart.length || t - apart[apart.length - 1] > 500) apart.push(t);
  const away = segments
    .filter(s => s.available === false)
    .map((s): Interval => [s.start, endOf(s)]);
  return {
    runs,
    drives,
    seams: apart,
    away: subtract(merge(away, SEAM), runs),
  };
}

/** What does not change with the clock, kept while its lists are the same ones. */
function fixedParts(d: StripData) {
  const marks = marksOf(d);
  return {
    ...footageOf(d.segments.filter(s => finite(s.start))),
    marks,
    moments: [...d.moments].filter(m => finite(m.t)).sort((a, b) => a.t - b.t),
  };
}
let kept: { from: unknown[]; parts: ReturnType<typeof fixedParts> } | null =
  null;
function fixedOf(d: StripData) {
  const from = [d.segments, d.marks, d.road, d.moments];
  if (!kept?.from.every((x, i) => x === from[i]))
    kept = { from, parts: fixedParts(d) };
  return kept!.parts;
}

export function buildModel(d: StripData) {
  const { now, minMs: lo, maxMs } = d;
  const fixed = fixedOf(d);
  const end = Math.max(lo, Math.min(maxMs, now));
  const live = merge(
    d.live
      .filter(l => finite(l.since) && l.since <= now)
      .map((l): Interval => [l.since!, now]),
    0,
  );
  const deleted = merge(
    d.reaped.map((r): Interval => [r.start, r.end ?? NaN]),
    0,
  );
  const guards = d.sessions.filter(s => s.sentry === 'armed' && s.start <= now);
  const armed = subtract(
    merge(
      guards.map((s): Interval => [s.start, s.end ?? now]),
      0,
    ),
    deleted,
  );
  const covered = merge(
    [...fixed.runs, ...fixed.away, ...live, ...armed],
    SEAM,
  );
  const gaps = (end > lo ? subtract([[lo, end]], covered) : []).filter(
    ([s, e]) => e - s >= SEAM,
  );
  const last = (list: Interval[]) => list[list.length - 1]?.[1] ?? -Infinity;
  return {
    lo,
    maxMs,
    now,
    /** It goes up to now, which moves on. */
    toNow: maxMs >= now - 1000,
    runs: flat(fixed.runs),
    drives: fixed.drives,
    seams: Float64Array.from(fixed.seams),
    away: flat(fixed.away),
    live: flat(live),
    armed: flat(armed),
    /** The last one goes on until now. */
    armedOpen: guards.some(s => s.end == null) && last(armed) >= now,
    gaps: flat(gaps),
    gapsOpen: end === now && last(gaps) >= now,
    gapReasons: gapReasons(gaps, d, now),
    markTimes: Float64Array.from(fixed.marks, m => m.t),
    markKinds: fixed.marks.map(m => m.kind),
    markAlerts: fixed.marks.map(m => (m.alert ? 1 : 0)),
    markLabels: fixed.marks.map(m => m.label || LABELS[m.kind]),
    momentTimes: Float64Array.from(fixed.moments, m => m.t),
    momentLabels: fixed.moments.map(m => m.label),
  };
}
type Model = ReturnType<typeof buildModel>;

/** The words for it, which the strip's own thread can't look up. */
export function withTexts(m: Model) {
  return {
    ...m,
    markLabels: m.markLabels.map(key => tr(`tlview.${key}`)),
    drive: tr('tlview.drive'),
    gapTexts: m.gapReasons.map((reason, i) => {
      const duration = spanText(m.gaps[2 * i + 1] - m.gaps[2 * i]);
      const why = tr(reason ?? 'tlview.gapNoFootage');
      return [tr('tlview.gapFmt', { duration, reason: why }), duration];
    }),
  };
}
export type StripModel = ReturnType<typeof withTexts>;
