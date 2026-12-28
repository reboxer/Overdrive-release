// Shared: the head unit's version details for the About page (read in the app on the car, the car API in the browser).
import { getVehicleInfo, type VehicleInfo } from '@api/endpoints/about';
import { statusOf } from '@hooks/usePages';
import { useRead } from '@hooks/useRead';
import type { InfoRow } from './infoRowTypes';
import { LOCAL_VEHICLE_INFO, readVehicleInfo } from '@platform/vehicleInfo';

type VehicleInfoStatus = 'loading' | 'ready' | 'failed' | 'signin';

const FIELDS = [
  'firmware',
  'dsp',
  'mcu',
  'android',
  'securityPatch',
  'headUnit',
] as const satisfies readonly (keyof VehicleInfo)[];

/** The caller's text in its language: each row's label, and what an empty value shows. */
interface VehicleInfoText {
  labels: Record<(typeof FIELDS)[number], string>;
  loading: string;
  unavailable: string;
}

/** The car reads its details in the app, as the classic About page does; the browser asks the car API. */
async function read(signal: AbortSignal): Promise<VehicleInfo> {
  const info = LOCAL_VEHICLE_INFO
    ? readVehicleInfo()
    : await getVehicleInfo(signal);
  if (info?.success !== true) throw new Error('Invalid response');
  return info;
}

export function useVehicleInfo(text: VehicleInfoText) {
  const { data: info, error, reading, again } = useRead(['vehicleInfo'], read);
  const state = statusOf(!!info, reading, error);
  const status: VehicleInfoStatus = state === 'error' ? 'failed' : state;
  const empty = status === 'loading' ? text.loading : text.unavailable;
  const rows: InfoRow[] = FIELDS.map(key => {
    const v = info?.[key];
    const value = v == null || String(v).trim() === '' ? empty : String(v);
    return {
      label: text.labels[key],
      value: status === 'ready' ? value : empty,
    };
  });

  return { rows, status, retry: again };
}
