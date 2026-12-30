// Shared: /api calls for Service mode (service-mode.js). Each throws with the car's own error text when the
// request fails or says success: false.
import { apiAsk } from '@api/client';

/** In the page's order. */
export const FEATURES = [
  'automations',
  'keymap',
  'proximity',
  'roadsense',
  'rear_view',
  'widgets',
  'seat_positions',
  'dashcam',
  'vehicle_assistance',
  'deterrence',
  'remote_communication',
  'voice_assistant',
  'navigation',
  'updates',
  'hotspot_autostart',
] as const;
export type ServiceFeature = (typeof FEATURES)[number];

/** What goes on working while OverDrive is hidden. */
export interface Keep {
  dashcam?: boolean;
  cabin_audio?: boolean;
  alerts?: boolean;
}

/** What the next visit starts from. */
export interface ServicePreset {
  hidden?: boolean;
  keep?: Keep;
  /** The wheel's keys, in order, that end a hidden visit from the car. */
  exitKeys?: number[];
  hiddenPackages?: string[];
  disabledFeatures?: string[];
}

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
  /** OverDrive itself is hidden for the visit. */
  hidden?: boolean;
  keep?: Keep;
  /** Its icon is checked to be gone. */
  entryHidden?: boolean;
  home?: { state?: string; stockHome?: boolean };
  cluster?: string;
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
  preset: () =>
    apiAsk<{ preset?: ServicePreset; ownerPin?: boolean }>(
      '/api/service-mode/preset',
    ),
  savePreset: (change: ServicePreset) =>
    apiAsk<{ preset?: ServicePreset }>('/api/service-mode/preset', change),
  start: (visit: {
    endDate: string;
    hiddenPackages: string[];
    disabledFeatures: ServiceFeature[];
    hidden: boolean;
    keep: Keep;
  }) => apiAsk('/api/service-mode/start', visit),
  end: () => apiAsk('/api/service-mode/end', { reason: 'phone' }),
};
