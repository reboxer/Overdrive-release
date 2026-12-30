// What the timeline shows, and the choices that are kept.
import type { DayInfo } from '@api/endpoints/timeline';
import { remember, remembered } from '@platform/storage';
import { FILTERS, type FilterKey, type Moment } from './moments';
import { HOUR } from './zone';

export const SPEEDS = [1, 2, 4, 8];

const KEY = {
  speed: 'byd.tlview.speed',
  skipQuiet: 'byd.tlview.skipQuiet',
  continueNext: 'byd.tlview.continue',
  prefer: 'byd.tlview.prefer',
  filter: 'byd.tlview.filter',
  composable: 'byd.tlview.dashView',
  last: 'byd.tlview.last',
};
/** This long, the timeline opens where it was left. */
const LAST_KEPT = 6 * HOUR;

export interface Chip {
  kind: string;
  text: string;
}

export interface TimelineState {
  /** The button shows Pause: it plays, or waits for a clip to be saved. */
  playing: boolean;
  /** The picture is moving. */
  running: boolean;
  buffering: boolean;
  scrubbing: boolean;
  speed: number;
  skipQuiet: boolean;
  continueNext: boolean;
  prefer: 'oemDashcam' | null;
  /** The dashcam view: chosen now, allowed in the settings, and possible on this device. */
  compose: boolean;
  composable: boolean;
  composeSupported: boolean;
  source: string | null;
  filter: FilterKey;
  span: number;
  /** Days are written 2026-12-23; empty while the car's zone isn't known. */
  day: string;
  today: string;
  /** Null: the list couldn't be read, so any day may have footage. */
  days: Map<string, DayInfo> | null;
  /** The shown day's, newest first. */
  moments: Moment[];
  /** The one under the playhead. */
  moment: string | null;
  chip: Chip | null;
  /** Why there is nothing here. */
  gap: string | null;
  /** The picture isn't from this moment. */
  stale: boolean;
  next: { at: number; text: string } | null;
  empty: string | null;
  loading: boolean;
  offline: boolean;
}

export function startState(): TimelineState {
  const speed = Number(remembered(KEY.speed));
  const filter = remembered(KEY.filter) as FilterKey | null;
  const composable = remembered(KEY.composable) !== '0';
  return {
    playing: false,
    running: false,
    buffering: false,
    scrubbing: false,
    speed: SPEEDS.includes(speed) ? speed : 1,
    skipQuiet: remembered(KEY.skipQuiet) === '1',
    continueNext: remembered(KEY.continueNext) !== '0',
    prefer: remembered(KEY.prefer) === 'oemDashcam' ? 'oemDashcam' : null,
    compose: composable,
    composable,
    composeSupported: false,
    source: null,
    filter: filter && FILTERS[filter] ? filter : 'all',
    span: 6 * HOUR,
    day: '',
    today: '',
    days: null,
    moments: [],
    moment: null,
    chip: null,
    gap: null,
    stale: false,
    next: null,
    empty: null,
    loading: true,
    offline: false,
  };
}

type Kept = 'speed' | 'skipQuiet' | 'continueNext' | 'prefer' | 'filter';

export function keep(change: Partial<TimelineState>) {
  const write = (key: keyof typeof KEY, value: unknown) =>
    remember(
      KEY[key],
      typeof value === 'boolean' ? (value ? '1' : '0') : String(value ?? ''),
    );
  const names: (Kept | 'composable')[] = [
    'speed',
    'skipQuiet',
    'continueNext',
    'prefer',
    'filter',
    'composable',
  ];
  for (const k of names) if (k in change) write(k, change[k]);
}

export const keepLast = (t: number) =>
  remember(KEY.last, `${Math.round(t)}|${Date.now()}`);

export function lastPlace(): number | null {
  const [t, at] = (remembered(KEY.last) ?? '').split('|').map(Number);
  const age = Date.now() - at;
  return t > 0 && age >= 0 && age <= LAST_KEPT ? t : null;
}
