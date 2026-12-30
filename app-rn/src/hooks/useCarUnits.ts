// Shared: the distance and pressure units chosen for the car, and numbers in them.
import { dashboardApi } from '@api/endpoints/dashboard';
import { useRead } from './useRead';
import { KM_TO_MI, KPA_TO_PSI } from '@lib/units';

export interface CarUnits {
  mi: boolean;
  pressure: 'kpa' | 'psi' | 'bar';
}

const UNKNOWN: CarUnits = { mi: false, pressure: 'psi' };

async function read(): Promise<CarUnits> {
  const s = await dashboardApi.status();
  return {
    mi: s?.distanceUnit === 'mi',
    pressure: s?.pressureUnit ?? 'psi',
  };
}

export const useCarUnits = () => useRead(['carUnits'], read).data ?? UNKNOWN;

export const distText = (km: number, u: CarUnits, decimals = 0) =>
  `${(u.mi ? km * KM_TO_MI : km).toFixed(decimals)} ${u.mi ? 'mi' : 'km'}`;
export const speedText = (kmh: number, u: CarUnits, decimals = 0) =>
  `${(u.mi ? kmh * KM_TO_MI : kmh).toFixed(decimals)} ${u.mi ? 'mph' : 'km/h'}`;

export function pressureText(kpa: number, u: CarUnits): string {
  if (u.pressure === 'kpa') return `${Math.round(kpa)} kPa`;
  return u.pressure === 'bar'
    ? `${(kpa / 100).toFixed(2)} bar`
    : `${(kpa * KPA_TO_PSI).toFixed(1)} PSI`;
}
