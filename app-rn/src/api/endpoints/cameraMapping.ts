// Shared: which camera and which part of the 360 picture show what (/api/surveillance/config and camera-preview).
import { apiChange, apiGet, apiRaw, apiResponse } from '@api/client';

export type CameraMode =
  | 'default'
  | 'dilink4'
  | 'dilink5'
  | 'camera2'
  | 'surfacetexture';

/** A camera, or a part of the 360 picture, that can be shown and given a role. */
export interface CameraCandidate {
  id: string;
  kind: string;
  label?: string;
  cameraId?: number;
  slice?: string;
  view?: string;
  previewWidth?: number;
  previewHeight?: number;
}

/** The config's camera part; the car leaves out what it doesn't know. */
export interface CameraConfig {
  panoCameraId?: number;
  panoWidth?: number;
  panoHeight?: number;
  cameraId?: number;
  cameraManualOverride?: boolean;
  cameraMode?: string;
  dilink5CameraMapping?: string;
  camera2SliceOrder?: string;
  dilink4PassiveApaMode?: boolean;
  dilink4RedMask?: boolean;
  /** cpu or gpu while the camera runs. */
  recordingEngineActive?: string;
  recordingEngineWhy?: string;
  cameraRoleOptions?: { key: string; label?: string }[];
  cameraRoleMappings?: Record<string, { id?: string }>;
  cameraPreviewCandidates?: CameraCandidate[];
}

export type CameraChange =
  | {
      cameraRoleMapping:
        | {
            role: string;
            source: Pick<
              CameraCandidate,
              'kind' | 'cameraId' | 'slice' | 'view'
            >;
          }
        | { role: string; clear: true };
    }
  | { manualCameraId: number }
  | { clearManualCameraId: true }
  | { cameraMode: CameraMode }
  | { dilink5CameraMapping: string }
  | { camera2SliceOrder: string }
  | { dilink4PassiveApaMode: boolean; dilink4RedMask: boolean };

export const cameraMappingApi = {
  config: async (signal?: AbortSignal): Promise<CameraConfig> => {
    const { config } = await apiGet<{ config?: CameraConfig }>(
      '/api/surveillance/config',
      signal,
    );
    if (!config) throw new Error('No camera config');
    return config;
  },
  save: (change: CameraChange, signal?: AbortSignal) =>
    apiChange('POST', '/api/surveillance/config', change, signal),
  /** One JPEG from `path`; null when the car has none to give (it may still be starting the camera). */
  picture: async (path: string, signal: AbortSignal): Promise<Blob | null> => {
    const reply = await apiResponse('GET', path, undefined, { signal });
    if (!reply.ok) return null;
    const blob = await reply.blob();
    return blob.size ? blob : null;
  },
  /** Closes the running clip and trip, so the service can be stopped. The same requestId for every try. */
  prepareRestart: (requestId: string, signal: AbortSignal) =>
    apiRaw<{ retryable?: boolean }>('/api/surveillance/prepare-restart', {
      method: 'POST',
      body: { reason: 'camera_settings', requestId },
      signal,
    }),
  /** The forward dashcam recorder opens its camera again, after another one was chosen. */
  restartDashcam: () =>
    apiRaw('/api/oem-dashcam/config', {
      method: 'POST',
      body: { restart: true },
    }),
  /** Takes prepareRestart back: the service goes on as before. */
  abortRestart: () =>
    apiRaw('/api/surveillance/abort-restart', { method: 'POST' }),
};
