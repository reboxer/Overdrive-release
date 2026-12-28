// Shared: /api/about calls. The VIN is never sent over HTTP; only the in-car app reads it locally.
import { apiGet } from '@api/client';

export interface VehicleInfo {
  success?: boolean;
  firmware?: string | null;
  dsp?: string | null;
  mcu?: string | null;
  android?: string | null;
  securityPatch?: string | null;
  headUnit?: string | null;
}

export function getVehicleInfo(signal?: AbortSignal): Promise<VehicleInfo> {
  return apiGet<VehicleInfo>('/api/about/vehicle-info', signal);
}
