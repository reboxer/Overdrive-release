// Shared: the kinds of files SafeKeep backs up, and what their rules can hold.
import type {
  Condition,
  LaneId,
  Preset,
  Route,
  Rule,
  Storage,
} from '@api/endpoints/safeKeep';
import { signsInOnline, sk } from '@features/safeKeep/safeKeepText';

export const LANES: {
  id: LaneId;
  preset: Preset;
  /** Can also take clips from before it was turned on. */
  backfill?: boolean;
}[] = [
  { id: 'evidence', preset: 'wifi_any', backfill: true },
  { id: 'archive', preset: 'wifi_home', backfill: true },
  { id: 'trips', preset: 'wifi_any' },
  { id: 'tripExports', preset: 'wifi_any' },
  { id: 'settings', preset: 'wifi_any' },
];
export const PRESETS: Preset[] = [
  'wifi_any',
  'wifi_home',
  'wifi_or_mobile',
  'home_charging',
  'home_night',
  'manual',
  'custom',
];
export const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const laneName = (id: LaneId) => sk(`lane_${id}`);
export const backfillOf = (r: Route) =>
  r.backfillDays ?? (r.lane === 'evidence' ? 7 : 0);
export const presetOf = (r: Route): Preset =>
  r.rule?.preset ?? LANES.find(l => l.id === r.lane)!.preset;

/** Dashcam footage goes to the person's own server where there is one: it fills a free account in days. */
export function newRoute(lane: LaneId, all: Storage[]): Route {
  const own = all.filter(d => !signsInOnline(d));
  const to = lane === 'archive' && own.length ? own : all;
  return {
    lane,
    dest: to.map(d => d.id),
    rule: { preset: LANES.find(l => l.id === lane)!.preset },
    backfillDays: lane === 'evidence' ? 7 : 0,
  };
}

/** Snapshots over mobile data carry over from one choice to the next. */
export function withPreset(rule: Rule | undefined, preset: Preset): Rule {
  const snapshots = rule?.network?.mobile === 'snapshots';
  if (preset === 'custom')
    return {
      preset,
      network: { wifi: 'any', mobile: snapshots ? 'snapshots' : 'off' },
      vehicle: 'any',
      charging: 'any',
    };
  return snapshots ? { preset, network: { mobile: 'snapshots' } } : { preset };
}

type ConditionKind =
  | { kind: 'enum'; values: string[] }
  | {
      kind: 'int';
      min: number;
      max: number;
      variables?: Record<string, string>;
    }
  | { kind: 'time' }
  | { kind: 'text' };

export const CONDITIONS: Record<string, ConditionKind & { label: string }> = {
  power: { label: 'c_power', kind: 'enum', values: ['off', 'acc', 'on'] },
  gear: { label: 'c_gear', kind: 'enum', values: ['p', 'r', 'n', 'd'] },
  speed: {
    label: 'c_speed',
    kind: 'int',
    min: 0,
    max: 200,
    variables: { units: 'kmph' },
  },
  chargingState: { label: 'c_charging', kind: 'enum', values: ['on', 'off'] },
  wifiState: { label: 'c_wifi_state', kind: 'enum', values: ['on', 'off'] },
  wifiSsid: { label: 'c_wifi_ssid', kind: 'text' },
  locationZone: { label: 'c_zone', kind: 'text' },
  time: { label: 'c_time', kind: 'time' },
  day: { label: 'c_day', kind: 'enum', values: DAYS },
  aux12vVoltage: { label: 'c_12v', kind: 'int', min: 90, max: 160 },
  batteryLevel: { label: 'c_battery', kind: 'int', min: 0, max: 100 },
};

export const valueName = (type: string, value: string) =>
  type === 'gear' ? value.toUpperCase() : sk(`cond_${type}_${value}`);

export function newCondition(type: string): Condition {
  const c = CONDITIONS[type];
  return {
    type,
    comparator: 'eq',
    value:
      c.kind === 'enum'
        ? c.values[0]
        : c.kind === 'int'
        ? c.min
        : c.kind === 'time'
        ? 0
        : '',
    ...(c.kind === 'int' && c.variables && { variables: c.variables }),
  };
}

export const COMPARE_WORDS = [
  { value: 'eq', label: 'is' },
  { value: 'neq', label: 'is_not' },
];
export const COMPARE_SIGNS = [
  { value: 'eq', label: '=' },
  { value: 'neq', label: '≠' },
  { value: 'gt', label: '>' },
  { value: 'gte', label: '≥' },
  { value: 'lt', label: '<' },
  { value: 'lte', label: '≤' },
];
