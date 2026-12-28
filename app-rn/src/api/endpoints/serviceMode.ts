// Shared: /api calls for Service mode (service-mode.js). Each throws with the car's own error text when the
// request fails or says success: false.
import { apiAsk } from '@api/client';

export type ServiceFeature =
  | 'automations'
  | 'keymap'
  | 'proximity'
  | 'roadsense'
  | 'widgets'
  | 'seat_positions';

export interface ServiceModeStatus {
  success?: boolean;
  enabled?: boolean;
  active?: boolean;
  restoring?: boolean;
  endsAtEpochMs?: number;
  timeZoneId?: string;
  /** The head unit's date now, yyyy-MM-dd. */
  serverLocalDate?: string;
  hiddenPackages?: string[];
  disabledFeatures?: string[];
  lastError?: string;
  rescueScriptPath?: string;
}

export interface ServiceModeApp {
  package: string;
  label?: string;
}

export const serviceModeApi = {
  status: () => apiAsk<ServiceModeStatus>('/api/service-mode/status'),
  apps: () => apiAsk<{ apps?: ServiceModeApp[] }>('/api/service-mode/apps'),
  start: (
    endDate: string,
    hiddenPackages: string[],
    disabledFeatures: ServiceFeature[],
  ) =>
    apiAsk('/api/service-mode/start', {
      endDate,
      hiddenPackages,
      disabledFeatures,
    }),
  end: () => apiAsk('/api/service-mode/end', {}),
};
