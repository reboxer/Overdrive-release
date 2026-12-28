// Browser: the timeline's moments: one for each sentry, close pass and replay clip, with what was seen in it.
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import type { Mark, Segment } from '@api/endpoints/timeline';
import { clockAt } from '@lib/clip';
import { SEC } from './zone';

export type Kind = 'person' | 'vehicle' | 'bike' | 'animal';
export type Cam = 'front' | 'right' | 'rear' | 'left';
export type FilterKey = 'all' | 'people' | 'vehicles' | 'alerts';

export const FILTERS: Record<
  FilterKey,
  { kinds: Kind[] | null; alertsOnly: boolean }
> = {
  all: { kinds: null, alertsOnly: false },
  people: { kinds: ['person'], alertsOnly: false },
  vehicles: { kinds: ['vehicle', 'bike'], alertsOnly: false },
  alerts: { kinds: null, alertsOnly: true },
};

const KINDS: Kind[] = ['person', 'vehicle', 'bike', 'animal'];
const ALIAS: Record<string, Kind> = {
  person: 'person',
  pedestrian: 'person',
  people: 'person',
  vehicle: 'vehicle',
  car: 'vehicle',
  truck: 'vehicle',
  bus: 'vehicle',
  van: 'vehicle',
  bike: 'bike',
  bicycle: 'bike',
  motorcycle: 'bike',
  motorbike: 'bike',
  animal: 'animal',
  dog: 'animal',
  cat: 'animal',
};
const CAMS: string[] = ['front', 'right', 'rear', 'left'];

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
export const kindText = (kind: Kind) => tr(`tlview.kind${capital(kind)}`);
export const camText = (cam: Cam) => tr(`tlview.cam${capital(cam)}`);
export const kindOf = (raw: string | undefined): Kind | undefined =>
  ALIAS[String(raw).toLowerCase()];
export const isCam = (cam: string | undefined): cam is Cam =>
  !!cam && CAMS.includes(cam);

export interface Moment {
  id: string;
  seg: Segment;
  /** When something happened. */
  t: number;
  start: number;
  end: number | null;
  marks: Mark[];
  motion: boolean;
  /** Most seen first. */
  kinds: Kind[];
  level: 'critical' | 'alert' | null;
  /** The day it is listed under, and its name; set by the session. */
  day: string;
  label: string;
}

function kindsIn(s: Segment, marks: Mark[]): Kind[] {
  const counts = new Map<Kind, number>();
  const add = (raw: string | undefined, n: number) => {
    const kind = kindOf(raw);
    if (kind) counts.set(kind, (counts.get(kind) ?? 0) + n);
  };
  for (const [raw, n] of Object.entries(s.counts ?? {}))
    if (Number(n) > 0) add(raw, Number(n));
  s.classes?.forEach(raw => add(raw, 0));
  marks.forEach(m => add(m.kind, 0));
  return [...counts.keys()].sort(
    (a, b) =>
      counts.get(b)! - counts.get(a)! || KINDS.indexOf(a) - KINDS.indexOf(b),
  );
}

function momentOf(s: Segment, marks: Mark[]): Moment {
  const seen = marks.filter(m => m.kind !== 'deterrent' && m.t0 != null);
  const first = Math.min(...seen.map(m => m.t0!));
  const inside = first >= s.start && (s.end === null || first <= s.end);
  const severity = String(s.peakSeverity).toUpperCase();
  return {
    id: String(s.id),
    seg: s,
    // A replay is saved for what came just before its end.
    t:
      s.type === 'replay'
        ? s.end ?? s.start
        : seen.length && inside
        ? first
        : s.start,
    start: s.start,
    end: s.end,
    marks,
    motion: marks.some(m => m.kind === 'motion'),
    kinds: kindsIn(s, marks),
    level:
      severity === 'CRITICAL'
        ? 'critical'
        : severity === 'ALERT'
        ? 'alert'
        : null,
    day: '',
    label: '',
  };
}

/** Newest first. */
export function momentsOf(segments: Segment[], marks: Mark[]): Moment[] {
  const byClip = new Map<string, Mark[]>();
  for (const m of marks) {
    if (m.rec == null) continue;
    const list = byClip.get(String(m.rec));
    if (list) list.push(m);
    else byClip.set(String(m.rec), [m]);
  }
  return segments
    .filter(s => ['sentry', 'proximity', 'replay'].includes(s.type))
    .map(s => momentOf(s, byClip.get(String(s.id)) ?? []))
    .sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1));
}

export function labelOf(m: Moment): string {
  if (m.seg.type === 'proximity') return tr('tlview.closePass');
  if (m.seg.type === 'replay') return tr('tlview.savedReplay');
  if (m.kinds.length > 1) {
    const b = kindText(m.kinds[1]);
    return tr('tlview.kindAnd', {
      a: kindText(m.kinds[0]),
      // German capitalises nouns.
      b: i18next.language.startsWith('de') ? b : b.toLowerCase(),
    });
  }
  if (m.kinds.length) return kindText(m.kinds[0]);
  return tr(m.motion ? 'tlview.kindMotion' : 'tlview.kindEvent');
}

export function passes(m: Moment, filter: FilterKey): boolean {
  const f = FILTERS[filter];
  if (f.alertsOnly && !m.level) return false;
  return !f.kinds || f.kinds.some(k => m.kinds.includes(k));
}

export function cameraOf(m: Moment): Cam | null {
  const named = (m.seg.cameras ?? '').toLowerCase().split(/[\s,;|]+/);
  return named.find(isCam) ?? m.marks.map(k => k.cam).find(isCam) ?? null;
}

/** Camera · place · length. */
export function detailOf(m: Moment): string {
  const cam = cameraOf(m);
  return [
    cam && camText(cam),
    m.seg.place,
    m.end !== null && m.end > m.start && clockAt(m.end - m.start + SEC / 2),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The moment before (-1) or after (1); the one just started doesn't count as before. */
export function besideMoment(
  moments: Moment[],
  filter: FilterKey,
  t: number,
  dir: -1 | 1,
): Moment | null {
  let best: Moment | null = null;
  for (const m of moments) {
    if (!passes(m, filter)) continue;
    if (dir > 0 ? m.start <= t + SEC : m.start >= t - 2 * SEC) continue;
    if (!best || (dir > 0 ? m.start < best.start : m.start > best.start))
      best = m;
  }
  return best;
}
