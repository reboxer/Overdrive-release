// Browser: the doors, windows, tyres and climate as the Dashboard shows them (index.html glance).
import type { CarState } from '@api/endpoints/browserDashboard.web';
import {
  CORNERS,
  type Corner,
  type TyreCorner,
  type TyreLimits,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';

type Tone = '' | 'good' | 'warn' | 'alert';
export interface Fact {
  text: string;
  tone: Tone;
}
type TyreLook = 'muted' | 'normal' | 'warn' | 'alert';

const NONE: Fact = { text: '--', tone: '' };
const SIDES = ['lf', 'rf', 'lr', 'rr'] as const;
export type Side = (typeof SIDES)[number];
const DOORS: Record<Side, string> = {
  lf: 'front_left',
  rf: 'front_right',
  lr: 'rear_left',
  rr: 'rear_right',
};

export const onOff = (on: boolean) =>
  tr(`dashboard.state_${on ? 'on' : 'off'}`);

export const hoodOpen = (s: CarState) => s.doorOpen?.hood === true;
export const trunkOpen = (s: CarState) =>
  s.doorOpen?.trunk === true || s.trunk?.open === true;

/** The names of what stands open. */
export function openParts(s: CarState): string[] {
  const out: string[] = SIDES.filter(d => s.doorOpen?.[d] === true).map(d =>
    tr(`dashboard.door_${DOORS[d]}`),
  );
  if (hoodOpen(s)) out.push(tr('dashboard.door_hood'));
  if (trunkOpen(s)) out.push(tr('dashboard.door_trunk'));
  return out;
}

export function lockFact(s: CarState): Fact {
  const { overall, scope } = s.doors ?? {};
  if (overall !== 1 && overall !== 2) return NONE;
  const locked = overall === 1 ? 'locked' : 'unlocked';
  return {
    text:
      scope && scope !== 'vehicle'
        ? tr(`vehicle.driver_door_${locked}`)
        : tr(`dashboard.status_${locked}`),
    tone: overall === 1 ? 'good' : 'warn',
  };
}

export function doorsFact(s: CarState): Fact {
  const open = openParts(s);
  return open.length
    ? {
        text: tr('dashboard.doors_open_list', { parts: open.join(', ') }),
        tone: 'alert',
      }
    : lockFact(s);
}

type DoorLook = '' | 'locked' | 'unlocked' | 'open';
export function doorLook(s: CarState, side: Side): DoorLook {
  if (s.doorOpen?.[side] === true) return 'open';
  const lock = s.doors?.[side];
  return lock === 1 ? 'locked' : lock === 2 ? 'unlocked' : '';
}

export function windowsFact(s: CarState): Fact {
  const known = [...SIDES, 'sunroof' as const]
    .map(a => s.windows?.[a])
    .filter(v => finite(v) && v >= 0 && v <= 100);
  if (!known.length) return NONE;
  const n = known.filter(v => v! > 0).length;
  return n
    ? { text: tr('dashboard.glance_windows_open', { n }), tone: 'warn' }
    : { text: tr('dashboard.glance_windows_closed'), tone: 'good' };
}

export const climateOn = (s: CarState) =>
  s.climate?.remoteClimateActive === true || s.climate?.acOn === true;

export function climateFact(s: CarState): Fact {
  const c = s.climate ?? {};
  const known =
    typeof c.remoteClimateActive === 'boolean' || typeof c.acOn === 'boolean';
  const warmth =
    finite(c.insideTempC) && c.insideTempC > 0
      ? `${Math.round(c.insideTempC)}°C`
      : '';
  const parts = [known && onOff(climateOn(s)), warmth].filter(Boolean);
  return {
    text: parts.join(' · ') || '--',
    tone: known && climateOn(s) ? 'good' : '',
  };
}

const LIMITS: TyreLimits = {
  frontLow: 234,
  frontHigh: 310,
  rearLow: 234,
  rearHigh: 310,
  criticalLow: 152,
};

function tyreLook(
  c: TyreCorner | undefined,
  front: boolean,
  own: Partial<TyreLimits> = {},
): TyreLook {
  if (!c || c.available === false || c.signalState === 1) return 'muted';
  if ((c.airLeakState ?? 0) >= 1) return 'alert';
  const limit = (key: keyof TyreLimits) =>
    finite(own[key]) ? own[key] : LIMITS[key];
  if (finite(c.kPa) && c.kPa > 0) {
    if (c.kPa <= limit('criticalLow')) return 'alert';
    if (
      c.kPa < limit(front ? 'frontLow' : 'rearLow') ||
      c.kPa > limit(front ? 'frontHigh' : 'rearHigh')
    )
      return 'warn';
  }
  return (c.pressureState ?? 0) >= 1 ? 'warn' : 'normal';
}

export interface TyreView {
  look: TyreLook;
  kPa: number | null;
  warmth: string;
}

export function tyreViews(s: CarState): Record<Corner, TyreView> {
  const all = s.tyres ?? {};
  return Object.fromEntries(
    CORNERS.map(corner => {
      const c = all[corner];
      return [
        corner,
        {
          look: tyreLook(c, corner[0] === 'f', all.limits),
          kPa: c?.available && finite(c.kPa) ? c.kPa : null,
          warmth: finite(c?.temperatureC)
            ? `${Math.round(c.temperatureC)}°C`
            : '--',
        },
      ];
    }),
  ) as Record<Corner, TyreView>;
}

export function tyresFact(views: Record<Corner, TyreView>): Fact {
  const looks = CORNERS.map(c => views[c].look);
  if (looks.includes('alert'))
    return { text: tr('dashboard.glance_tyres_alert'), tone: 'alert' };
  if (looks.includes('warn'))
    return { text: tr('dashboard.glance_tyres_warn'), tone: 'warn' };
  return looks.includes('normal')
    ? { text: tr('dashboard.glance_tyres_ok'), tone: 'good' }
    : NONE;
}
