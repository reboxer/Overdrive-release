// Shared: /api calls for the tyre pressure limits (always kPa) and the car's driver side.
import { apiGet, apiPost } from '@api/client';

export type PressureUnit = 'kpa' | 'psi' | 'bar';
export interface TyreLimits {
  frontLow: number;
  frontHigh: number;
  rearLow: number;
  rearHigh: number;
  criticalLow: number;
}

interface LimitsReply {
  success?: boolean;
  error?: string;
  limits?: TyreLimits;
  pressureUnit?: PressureUnit;
}

export async function getTyreLimits(): Promise<LimitsReply> {
  const r = await apiGet<LimitsReply>('/api/tyres/limits');
  if (!r?.limits) throw new Error();
  return r;
}

/** The reply also comes back when the car refuses it. */
export const saveTyreLimits = (
  change: TyreLimits | { pressureUnit: PressureUnit },
) => apiPost<LimitsReply>('/api/tyres/limits', change);

export type DriveSide = 'lhd' | 'rhd';

export async function getDriveSide(): Promise<DriveSide | null> {
  const side = (await apiGet<{ driveSide?: string }>('/api/models/selected'))
    ?.driveSide;
  return side === 'lhd' || side === 'rhd' ? side : null;
}

export async function saveDriveSide(driveSide: DriveSide): Promise<void> {
  const r = await apiPost<{ ok?: boolean; success?: boolean }>(
    '/api/models/selected',
    { driveSide },
  );
  if (!r || r.ok === false || r.success === false) throw new Error();
}
