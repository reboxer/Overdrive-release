// Shared: the Recording settings page's endpoints (recording.js), read and written as the page does.
import { apiPost, apiTry } from '@api/client';

export type Tier = 'ECONOMY' | 'STANDARD' | 'HIGH' | 'PREMIUM' | 'MAX';
export type Codec = 'H264' | 'H265';
export type RecMode = 'NONE' | 'CONTINUOUS' | 'DRIVE_MODE' | 'PROXIMITY_GUARD';
export type OemMode = 'off' | 'continuous' | 'smart';

export interface TierEstimate {
  bitrateMbps?: number;
  mbPer2Min?: number;
  qualityEquivalent?: string;
}

export interface CodecAvailability {
  H264?: boolean | null;
  H265?: boolean | null;
  stale?: boolean;
}

export interface QualityReply {
  success?: boolean;
  lastModified?: number;
  recordingQuality?: Tier;
  recordingCodec?: Codec;
  cameraFps?: number;
  cameraFpsActual?: number | null;
  cameraFpsClampNote?: string | null;
  cameraFpsRequested?: number | null;
  recordingQualityOptions?: Record<string, TierEstimate>;
  qualityOptionsByFps?: Record<string, Record<string, TierEstimate>> | null;
  nativeResolution?: string | null;
  segmentDurationMinutes?: number;
  codecAvailability?: CodecAvailability | null;
  recordingCodecRuntime?: { codec?: string; hevcFallback?: boolean } | null;
  oemDashcam?: { oemDashcamCameraId?: number } | null;
  rejected?: { field: string }[];
  error?: string;
}

export interface ProximityGuard {
  triggerLevel: 'RED' | 'YELLOW_RED';
  preRecordSeconds: number;
  postRecordSeconds: number;
  blindSpotTrigger: boolean;
}

export interface UnifiedReply {
  success?: boolean;
  config?: {
    recording?: {
      mode?: RecMode;
      /** The mode to come back to when the dashcam is switched on again. */
      lastMode?: RecMode;
      /** Car-on recordings; 0 is the camera's own size. */
      outputWidth?: number;
      audioHoldInPark?: boolean;
      rectifyStrength?: number;
      segmentDurationMinutes?: number;
      dilink5FisheyeStrength?: number;
    };
    recordings?: { listAdvanced?: boolean };
    storage?: { recordingsStorageType?: string };
    proximityGuard?: Partial<ProximityGuard>;
    camera?: { cameraMode?: string };
    vehicle?: { modelId?: string; modelSource?: string };
  };
}

interface TelemetryReply {
  success?: boolean;
  enabled?: boolean;
  oemDashcamEnabled?: boolean;
  fieldCatalog?: { key: string }[] | null;
  fields?: Record<string, string[]>;
}

export interface OemConfigReply {
  success?: boolean;
  starting?: boolean;
  recordingMode?: string;
  fpsMode?: 'follow' | 'fixed';
  fps?: number;
  proximityIdleThrottle?: boolean;
  followEncodeFps?: number;
  followEncodeFpsParked?: number;
  pipelineRunning?: boolean;
  recording?: boolean;
  lastWriteError?: string | null;
  lastStartError?: string | null;
  lastStartErrorCode?: string | null;
  error?: string;
}

export interface RecordingStatus {
  configuredMode?: string;
  isRecording?: boolean;
  modeActive?: boolean;
  pipelineRunning?: boolean;
  wedged?: boolean;
  gear?: string;
  accOn?: boolean;
}

/** A write the page treats as done only on success === true (or status === 'ok'); null otherwise. */
export async function writeJson<T extends object>(
  path: string,
  body: unknown,
  ok: 'success' | 'status' = 'success',
): Promise<T | null> {
  try {
    const data = await apiPost<T & { success?: boolean; status?: string }>(
      path,
      body,
    );
    if (!data) return null;
    if (ok === 'status' ? data.status !== 'ok' : data.success !== true)
      return null;
    return data;
  } catch {
    return null;
  }
}

export const recordingApi = {
  quality: () => apiTry<QualityReply>('/api/settings/quality'),
  mode: () =>
    apiTry<{ status?: string; mode?: RecMode }>('/api/recording/mode'),
  unified: () => apiTry<UnifiedReply>('/api/settings/unified'),
  stats: () =>
    apiTry<{
      success?: boolean;
      indexUnavailable?: boolean;
      hasDashcamClips?: boolean;
      byType?: Record<string, { todayCount?: number }>;
      indexState?: { warming?: boolean };
      [flat: string]: unknown;
    }>('/api/recordings/stats'),
  telemetry: () => apiTry<TelemetryReply>('/api/settings/telemetry-overlay'),
  audio: () =>
    apiTry<{ success?: boolean; enabled?: boolean }>(
      '/api/settings/audio-recording',
    ),
  geocoding: () =>
    apiTry<{
      success?: boolean;
      recording?: {
        enabled?: boolean;
        allowOnline?: boolean;
        embedLocation?: boolean;
      };
      advanced?: { customNominatimBase?: string };
    }>('/api/settings/geocoding'),
  layout: () =>
    apiTry<{
      success?: boolean;
      layout?: 'standard' | 'dashcam';
      dashcamUseWindshield?: boolean;
      windshieldAvailable?: boolean;
    }>('/api/settings/recording-layout'),
  nativeDvr: () =>
    apiTry<{ success?: boolean; state?: string }>(
      '/api/oem-dashcam/native-dvr/status',
    ),
  /** What builds the recording: the setting, what runs now and why. */
  engine: () =>
    apiTry<{
      success?: boolean;
      config?: {
        recordingEngineCpu?: boolean;
        recordingEngineActive?: string;
        recordingEngineWhy?: string;
      };
    }>('/api/surveillance/config'),
  oemConfig: () => apiTry<OemConfigReply>('/api/oem-dashcam/config'),
  status: () => apiTry<{ recordingStatus?: RecordingStatus }>('/status'),
};
