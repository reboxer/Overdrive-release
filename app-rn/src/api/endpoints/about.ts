// Shared: /api/about calls. The VIN is never sent over HTTP; only the in-car app reads it locally.
import { apiAsk, apiGet } from '@api/client';

export interface VehicleInfo {
  success?: boolean;
  /** Only over HTTP. */
  vehicleModel?: string | null;
  firmware?: string | null;
  dsp?: string | null;
  mcu?: string | null;
  android?: string | null;
  securityPatch?: string | null;
  headUnit?: string | null;
}

export interface PrivacyMode {
  enabled: boolean;
  /** false: this connection may not change it. */
  writable?: boolean;
}

const PRIVACY = '/api/settings/screenshot-privacy';
export const getPrivacyMode = () => apiAsk<PrivacyMode>(PRIVACY);
export const savePrivacyMode = (enabled: boolean) =>
  apiAsk<PrivacyMode>(PRIVACY, { enabled });

export function getVehicleInfo(signal?: AbortSignal): Promise<VehicleInfo> {
  return apiGet<VehicleInfo>('/api/about/vehicle-info', signal);
}
