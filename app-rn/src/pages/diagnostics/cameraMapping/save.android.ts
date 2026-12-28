// Car: saving a camera setting, and restarting the camera service so that it counts.
import {
  cameraMappingApi,
  type CameraChange,
} from '@api/endpoints/cameraMapping';
import { within } from '@api/within';
import { tr } from '@i18n/useT';
import { cameraMappingNative } from '@platform/cameraMappingNative';
import { showToast } from '@platform/toast';

const SAVE_MS = 7000;
const PREPARE_MS = 33000;
const TRIES = 6;

export const saveFailed = (reason?: string) =>
  showToast(reason || tr('common.toast_failed_to_save_short'), 'error');

/** Saves and says how it went. */
export async function saveChange(
  change: CameraChange,
  saved = 'diagnostics.camera_mapping_saved',
): Promise<boolean> {
  const reply = await within(SAVE_MS, signal =>
    cameraMappingApi.save(change, signal),
  ).catch(() => null);
  if (reply?.success) showToast(tr(saved), 'success');
  else saveFailed(reply?.error);
  return !!reply?.success;
}

/**
 * Whether the service has closed its clip and trip. It refuses for a few seconds after a trip ends; a lost answer
 * is not asked for again, as it may have agreed.
 */
async function prepare(): Promise<boolean> {
  const requestId = Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
  for (let left = TRIES; left > 0; left--) {
    const reply = await within(PREPARE_MS, signal =>
      cameraMappingApi.prepareRestart(requestId, signal),
    ).catch(() => null);
    if (reply?.ok) return true;
    if (reply?.status !== 503 || reply.data?.retryable === false) return false;
    if (left > 1) await new Promise<void>(r => setTimeout(r, 1000));
  }
  return false;
}

/** Resolves whether the service was stopped; it starts again by itself. */
export async function restartCamera(): Promise<boolean> {
  showToast(tr('diagnostics.toast_camera_settings_saved_restarting'), 'info');
  try {
    if (!(await prepare())) throw new Error('refused');
    await cameraMappingNative.restartCameraService();
    return true;
  } catch {
    cameraMappingApi.abortRestart().catch(() => undefined);
    showToast(tr('diagnostics.toast_camera_settings_restart_failed'), 'error');
    return false;
  }
}
