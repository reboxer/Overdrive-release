// Shared: the Surveillance settings page's endpoints (surveillance.js), read and written as the page does.
import { apiPost, apiTry } from '@api/client';

export type AssistControl =
  | 'cpd'
  | 'lda'
  | 'elka'
  | 'dms'
  | 'slw'
  | 'whileDriving';

/** /api/surveillance/config `config`; only the fields the page reads are named. */
export interface SurvConfigReply {
  lastModified?: number;
  enabled?: boolean;
  operatingMode?: 'onAndOff' | 'onOnly';
  armMode?: 'lock' | 'power';
  accOffMode?: 'smart' | 'continuous';
  keepUsbPowerOnAccOff?: boolean;
  keepUsbPowerControl?: string;
  mobileDataKeepAlive?: boolean;
  bluetoothKeepAlive?: boolean;
  di5CloudKeepAlive?: boolean;
  di5CloudKeepAliveSupported?: boolean;
  di5CloudKeepAliveCloudReady?: boolean;
  bydCloudEnabled?: boolean;
  di5ParkedKeepAlive?: boolean;
  assistOff?: Partial<Record<AssistControl, boolean>>;
  assistOffAvailable?: boolean;
  assistOffDmsAvailable?: boolean;
  lowSocCutoffPercent?: number;
  distance?: number;
  sensitivity?: number;
  minObjectSize?: number;
  [field: string]: unknown;
}

export interface SurvStatus {
  bluetoothKeepAlive?: boolean;
  safeZoneSuppressed?: boolean;
  inSafeZone?: boolean;
  safeZoneName?: string;
  gpuSurveillance?: boolean;
}

interface UnifiedSurvReply {
  success?: boolean;
  config?: {
    recording?: {
      rectifyStrength?: number;
      segmentDurationMinutes?: number;
      surveillanceQuality?: string;
      recordingQuality?: string;
    };
    camera?: {
      cameraMode?: string;
      surveillanceIdleThrottle?: boolean;
      surveillanceTargetFps?: number;
      targetFps?: number;
    };
    oemDashcam?: { idleThrottleWhenParked?: boolean };
  };
}

/** Raised when a write fails; `unconfirmed` when no readable reply came back. */
export class WriteError extends Error {
  unconfirmed: boolean;
  constructor(message: string, unconfirmed = false) {
    super(message);
    this.unconfirmed = unconfirmed;
  }
}

/** A write that counts only on success === true; throws a WriteError with the reply's error otherwise. */
export async function postJson<T extends object>(
  path: string,
  body: unknown,
  rejected: string,
): Promise<T & { success: true }> {
  let data: (T & { success?: boolean; error?: string }) | null;
  try {
    data = await apiPost<T & { success?: boolean; error?: string }>(path, body);
  } catch (e) {
    throw new WriteError(e instanceof Error ? e.message : rejected, true);
  }
  if (!data) throw new WriteError(rejected, true);
  if (data.success !== true) throw new WriteError(data.error || rejected);
  return data as T & { success: true };
}

export const survApi = {
  config: () =>
    apiTry<{ success?: boolean; config?: SurvConfigReply }>(
      '/api/surveillance/config',
    ),
  storage: () =>
    apiTry<{ success?: boolean; surveillanceStorageType?: string }>(
      '/api/settings/storage',
    ),
  unified: () => apiTry<UnifiedSurvReply>('/api/settings/unified'),
  status: () => apiTry<SurvStatus>('/status'),
};
