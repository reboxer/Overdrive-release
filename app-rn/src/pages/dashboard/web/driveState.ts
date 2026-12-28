// Browser: what the car is doing, from its status (index.html resolveDriveState).
import type { CarStatus } from '@api/endpoints/browserDashboard.web';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import { chargePower } from './format';

export type DriveMode =
  | 'pending'
  | 'parked'
  | 'fault'
  | 'charging'
  | 'reverse'
  | 'driving'
  | 'neutral'
  | 'ready'
  | 'plugged';

export interface DriveState {
  mode: DriveMode;
  on: boolean;
  /** P R N D M S, or "--". */
  gear: string;
  kmh: number | null;
  title: string;
  detail: string;
}

const text = (key: string, args: Record<string, unknown> = {}) =>
  tr(`dashboard.drive_${key}`, args);

export function driveState(s: CarStatus | null): DriveState {
  if (!s)
    return {
      mode: 'pending',
      on: false,
      gear: '--',
      kmh: null,
      title: text('state_waiting'),
      detail: '',
    };
  const rec = s.recordingStatus ?? {};
  const charging = s.charging ?? {};
  const gps = s.gps ?? {};
  const on = typeof s.acc === 'boolean' ? s.acc : rec.accOn === true;
  let gear = String(rec.gear ?? s.gear ?? '--').toUpperCase();
  if (!/^[PRNDMS]$/.test(gear) || (!on && gear !== 'P')) gear = '--';
  // Speed comes from a live GPS fix only.
  const live =
    on &&
    gps.hasLocation === true &&
    !gps.isStale &&
    !gps.isCached &&
    !gps.isFixStale &&
    finite(gps.speed);
  const kmh = live ? Math.max(0, gps.speed! * 3.6) : null;
  const is = (mode: DriveMode, title: string, detail: string): DriveState => ({
    mode,
    on,
    gear,
    kmh,
    title: text(`state_${title}`),
    detail,
  });

  if (charging.fault) return is('fault', 'fault', text('detail_fault'));
  const kw = Number(charging.powerKw || charging.chargingPowerKW || 0);
  if (
    charging.charging &&
    (kw > 0 || charging.gunConnected || charging.plugged)
  ) {
    const power = chargePower(charging);
    return is(
      'charging',
      'charging',
      power
        ? text('detail_charging', { power })
        : text('detail_charging_generic'),
    );
  }
  if (on) {
    if (gear === 'R') return is('reverse', 'reverse', text('detail_reverse'));
    if (gear === 'N') return is('neutral', 'neutral', text('detail_neutral'));
    if (gear === 'P') return is('ready', 'ready', text('detail_ready'));
    if (gear !== '--' || (kmh !== null && (gps.isMoving || kmh >= 3)))
      return is('driving', 'driving', text('detail_active'));
    return is('ready', 'powered', text('detail_on'));
  }
  if (charging.plugged) return is('plugged', 'plugged', text('detail_plugged'));
  return is('parked', 'parked', '');
}

const GEARS: Record<string, string> = {
  P: 'park',
  R: 'reverse',
  N: 'neutral',
  D: 'drive',
  M: 'manual',
  S: 'sport',
};
export const gearName = (gear: string) =>
  GEARS[gear] ? tr(`dashboard.gear_${GEARS[gear]}`) : gear;
