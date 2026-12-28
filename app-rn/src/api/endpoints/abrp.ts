// Shared: /api calls for the route planner telemetry (ABRP).
import { apiChange, apiGet } from '@api/client';

export interface AbrpConfig {
  /** Masked by the car; empty without one. */
  user_token?: string;
  enabled?: boolean;
  change_only?: boolean;
  min_interval_seconds?: number;
  max_interval_seconds?: number;
  gate_on_app?: boolean;
  app_active_mode?: 'foreground' | 'running';
  app_grace_seconds?: number;
}

export interface AbrpTelemetry {
  /** Unix seconds. */
  utc?: number;
  soc?: number;
  power?: number;
  speed?: number;
  lat?: number;
  lon?: number;
  is_charging?: boolean | number;
  is_dcfc?: boolean | number;
  is_parked?: boolean | number;
  elevation?: number;
  heading?: number;
  ext_temp?: number;
  batt_temp?: number;
  odometer?: number;
  soh?: number;
  capacity?: number;
}

export interface AbrpStatus {
  running?: boolean;
  lastUploadTime?: number;
  totalUploads?: number;
  failedUploads?: number;
  appGate?: boolean;
  /** foreground | background | not running */
  abrp_app_state?: string;
  abrp_app_active?: boolean;
  lastTelemetry?: AbrpTelemetry;
}

export async function getAbrpConfig(): Promise<AbrpConfig> {
  const r = await apiGet<{ success?: boolean; config?: AbrpConfig }>(
    '/api/abrp/config',
  );
  if (!r?.success || !r.config) throw new Error();
  return r.config;
}

export async function getAbrpStatus(): Promise<AbrpStatus> {
  const r = await apiGet<{ success?: boolean; status?: AbrpStatus }>(
    '/api/abrp/status',
  );
  if (!r?.success || !r.status) throw new Error();
  return r.status;
}

/** Only the fields sent change. */
export const saveAbrp = (
  change: Omit<AbrpConfig, 'user_token'> & { token?: string },
) => apiChange('POST', '/api/abrp/config', change);

export const deleteAbrpToken = () => apiChange('DELETE', '/api/abrp/token');
