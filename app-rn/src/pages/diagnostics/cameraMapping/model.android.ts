// Car: what the Camera mapping dialog knows, from the camera service's config and the app's own settings.
import type {
  CameraCandidate,
  CameraConfig,
  CameraMode,
} from '@api/endpoints/cameraMapping';
import { tr } from '@i18n/useT';
import type { CameraAppSettings } from '@platform/cameraMappingNative';

export const AUTO = -1;
export const CAMERA_IDS = [0, 1, 2, 3, 4, 5];
export const isCameraId = (id: number) => CAMERA_IDS.includes(id);

const MODES: CameraMode[] = [
  'default',
  'dilink4',
  'dilink5',
  'camera2',
  'surfacetexture',
];

const ROLES: Record<string, string> = {
  windshield: 'windshield',
  cabin: 'cabin',
  panoFront: 'pano_front',
  panoRear: 'pano_rear',
  panoLeft: 'pano_left',
  panoRight: 'pano_right',
};

const WHY = [
  'camera_mode',
  'native_missing',
  'codec_rejected',
  'frames_unreadable',
  'restart_pending',
  'acc_off',
];

interface Candidate extends CameraCandidate {
  label: string;
}

// The car's own labels are English; these are named from their keys.
const roleLabel = (key: string, label?: string) =>
  ROLES[key] ? tr(`diagnostics.camera_role_${ROLES[key]}`) : label || key;

function candidateLabel(c: CameraCandidate): string {
  if (c.kind === 'direct' && c.cameraId !== undefined)
    return tr('diagnostics.camera_candidate_direct', { n: c.cameraId });
  const slice = Number(/^slice(\d+)$/.exec(c.slice ?? '')?.[1]);
  if (c.kind === 'panoramicSlice' && slice)
    return tr('diagnostics.camera_candidate_slice', { n: slice });
  return c.label || c.id;
}

function engineText(active = '', why = ''): string {
  const say = (name: string, args: Record<string, string> = {}) =>
    tr(`diagnostics.camera_recording_engine_${name}`, args);
  if (active === 'cpu') return say('in_use_cpu');
  if (active !== 'gpu') return say('in_use_unknown');
  return WHY.includes(why)
    ? say('in_use_gpu_reason', { value: say(`why_${why}`) })
    : say('in_use_gpu');
}

export function readMapping(c: CameraConfig, app: CameraAppSettings) {
  const mode =
    MODES.find(m => m === c.cameraMode?.trim().toLowerCase()) ?? 'default';
  const panoId = c.panoCameraId ?? c.cameraId ?? AUTO;
  const { panoWidth = 0, panoHeight = 0 } = c;
  return {
    app,
    mode,
    /** The camera numbers and roles belong to the classic camera paths only. */
    legacy: mode !== 'dilink5' && mode !== 'camera2',
    panoId,
    manualPanoId:
      c.cameraManualOverride && isCameraId(c.cameraId ?? AUTO)
        ? c.cameraId!
        : AUTO,
    manualPano: !!c.cameraManualOverride,
    summary:
      panoId >= 0 && panoWidth > 0 && panoHeight > 0
        ? tr('diagnostics.camera_mapping_summary_format', {
            camera: panoId,
            width: panoWidth,
            height: panoHeight,
          })
        : tr('diagnostics.camera_mapping_summary_probing'),
    dilink5Order: (c.dilink5CameraMapping ?? '')
      .split(',')
      .map(id => id.trim())
      .join(','),
    camera2Order: (c.camera2SliceOrder ?? '').trim(),
    passiveApa: !!c.dilink4PassiveApaMode,
    redMask: !!c.dilink4RedMask,
    engine: engineText(c.recordingEngineActive, c.recordingEngineWhy),
    roles: (c.cameraRoleOptions ?? []).map(r => ({
      key: r.key,
      label: roleLabel(r.key, r.label),
      candidateId: c.cameraRoleMappings?.[r.key]?.id || null,
    })),
    candidates: (c.cameraPreviewCandidates ?? []).map(
      (k): Candidate => ({ ...k, label: candidateLabel(k) }),
    ),
  };
}

export type Mapping = ReturnType<typeof readMapping>;

/** Where its picture is; null for one that is missing a part, rather than showing another camera's. */
export function previewPath(c: CameraCandidate | undefined): string | null {
  const size = `&width=${c?.previewWidth ?? 1280}&height=${
    c?.previewHeight ?? 720
  }`;
  const at = (query: string) => `/api/surveillance/camera-preview?${query}`;
  switch (c?.kind) {
    case 'direct':
      return c.cameraId === undefined
        ? null
        : at(`kind=direct&cameraId=${c.cameraId}${size}`);
    case 'panoramicSlice':
      return c.slice ? at(`kind=panoramicSlice&slice=${c.slice}${size}`) : null;
    case 'panoramic':
    case 'panoramicVirtual':
      return c.view ? at(`kind=panoramic&view=${c.view}`) : null;
    default:
      return null;
  }
}

/** The dashcam used for a choice: Auto takes the 360 camera's neighbour. */
export const dashcamFor = (chosen: number, panoId: number) =>
  chosen >= 0 ? chosen : panoId === 0 || panoId === 1 ? 1 - panoId : AUTO;
