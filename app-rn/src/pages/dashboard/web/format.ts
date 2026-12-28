// Browser: the Dashboard's numbers as text (core.js BYD.units).
import i18next from '@i18n';
import { num } from '@i18n/number';
import { tr } from '@i18n/useT';
import type { ChargingStatus } from '@api/endpoints/dashboard';
import { finite } from '@lib/values';
import { KM_TO_MI, KPA_TO_PSI } from '@lib/units';

export interface Units {
  mi: boolean;
  pressure: 'kpa' | 'psi' | 'bar';
}

/** The value when it is above zero, else 0. */
export const above = (v: unknown) => (finite(v) && v > 0 ? v : 0);

export { num };
export const percent = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return `${num(r, r % 1 === 0 ? 0 : 1)}%`;
};
const inUnits = (km: number, u: Units) => (u.mi ? km * KM_TO_MI : km);
export const distUnit = (u: Units) => (u.mi ? 'mi' : 'km');
export const distValue = (km: number, u: Units) => Math.round(inUnits(km, u));
export const dist = (km: number, u: Units) =>
  `${distValue(km, u)} ${distUnit(u)}`;
export const odometer = (km: number, u: Units) =>
  `${distValue(km, u).toLocaleString(i18next.language)} ${distUnit(u)}`;
export const speed = (kmh: number, u: Units) =>
  String(Math.round(inUnits(kmh, u)));
export const speedUnit = (u: Units) => (u.mi ? 'mph' : 'km/h');

export function pressure(kpa: number, u: Units): string {
  if (u.pressure === 'kpa') return String(Math.round(kpa));
  return u.pressure === 'bar' ? num(kpa / 100, 2) : num(kpa * KPA_TO_PSI, 1);
}
export const pressureUnit = (u: Units) =>
  u.pressure === 'kpa' ? 'kPa' : u.pressure === 'bar' ? 'bar' : 'PSI';

/** "3h 5m"; other languages set their marks apart. */
export function duration(minutes: number): string {
  const mark = (key: string, plain: string) => {
    const label = tr(key);
    return label === plain ? label : ` ${label}`;
  };
  const m = Math.floor(minutes);
  return `${Math.floor(m / 60)}${mark('vehicle.hour_compact', 'h')} ${
    m % 60
  }${mark('vehicle.minute_compact', 'm')}`;
}

export function ago(at: number): string {
  const s = Math.max(0, Math.floor((Date.now() - at) / 1000));
  if (s < 60) return tr('dashboard.time_seconds_ago', { n: s });
  if (s < 3600)
    return tr('dashboard.time_minutes_ago', { n: Math.floor(s / 60) });
  if (s < 86400)
    return tr('dashboard.time_hours_ago', { n: Math.floor(s / 3600) });
  return tr('dashboard.time_days_ago', { n: Math.floor(s / 86400) });
}

/** "7.2 kW", with ~ for an estimate; null when the car has no real reading. */
export function chargePower(c: ChargingStatus): string | null {
  const kw = Number(c.powerKw || c.chargingPowerKW || 0);
  return kw > 0 && c.powerSource !== 'nominalPlaceholder'
    ? `${c.isEstimated ? '~' : ''}${num(kw, 1)} kW`
    : null;
}

export function sessionEnergy(c: ChargingStatus): string | null {
  if (!above(c.sessionKwh)) return null;
  const rough =
    c.sessionEnergyIncomplete === true ||
    c.sessionEnergyEstimated === true ||
    c.sessionEnergySource !== 'metered_counter';
  return `${rough ? '~' : ''}${num(c.sessionKwh!, 1)} kWh`;
}
