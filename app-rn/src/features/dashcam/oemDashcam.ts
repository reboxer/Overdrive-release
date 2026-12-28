// Shared: the car's own dashcam as the Recording and Surveillance pages follow it: its pipeline's
// status, waiting for it to start, and the switch of the native DVR.
import { apiPost } from '@api/client';
import { wait } from '@api/within';
import {
  recordingApi,
  type OemConfigReply,
  type OemMode,
} from '@api/endpoints/recordingSettings';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

export interface OemState {
  /** No camera was chosen for it; null until the first read. */
  idUnset: boolean | null;
  hydrating: boolean;
  badge: { state: 'active' | 'inactive' | 'errored'; text: string } | null;
  status: string;
  hint: string;
  /** A status was read at least once. */
  ever: boolean;
}

export const oemAtFirst = (): OemState => ({
  idUnset: null,
  hydrating: true,
  badge: null,
  status: tr('oem_dashcam.status_idle'),
  hint: tr('oem_dashcam.status_hint_off'),
  ever: false,
});

export const oemMode = (v: unknown): OemMode => {
  const mode = String(v ?? '').toLowerCase();
  return mode === 'continuous' || mode === 'smart' ? mode : 'off';
};

function errorText(d: OemConfigReply, writing: boolean): string {
  if (writing)
    return (
      tr('oem_dashcam.write_error_prefix') + tr('oem_dashcam.write_error_disk')
    );
  const why =
    d.lastStartErrorCode === 'id_panoramic'
      ? tr('oem_dashcam.start_error_id_panoramic')
      : `${tr('oem_dashcam.start_error_internal')} (${d.lastStartError})`;
  return tr('oem_dashcam.start_error_prefix') + why;
}

const DELAYS = [500, 1000, 2000, 3000, 4000, 5000, 5000, 5000];

/** One page's view of it; `use` is what its mode is for. */
export function followOem(
  use: 'recording' | 'surveillance',
  page: { alive: () => boolean; load: () => Promise<void> },
) {
  let lastError: string | null = null;
  let turn = 0;

  /** The badge, status line and hint. An error is also said once in a toast. */
  function status(mode: OemMode, d: OemConfigReply): Partial<OemState> {
    const off = mode === 'off';
    const busy = !!d.pipelineRunning || !!d.recording;
    // Off masks stale errors; a write error can coexist with a running pipeline.
    const writing = !off && !!d.lastWriteError;
    const failed = writing || (!off && !busy && !!d.lastStartError);
    const plain = off
      ? tr('oem_dashcam.status_idle')
      : d.recording
      ? tr('oem_dashcam.status_recording')
      : d.pipelineRunning
      ? tr('oem_dashcam.status_armed')
      : tr('oem_dashcam.status_starting');
    const line = failed ? errorText(d, writing) : plain;
    const error = failed ? d.lastWriteError || d.lastStartError || '' : null;
    if (error !== null && error !== lastError) showToast(line, 'error');
    lastError = error;
    return {
      badge: {
        state: failed ? 'errored' : !off && busy ? 'active' : 'inactive',
        text: failed ? tr('oem_dashcam.status_error') : plain,
      },
      status: line,
      hint: off
        ? tr('oem_dashcam.status_hint_off')
        : tr(`oem_dashcam.status_hint_${mode}_${use}`),
      ever: true,
    };
  }

  /** After turning it on: read with backoff until the pipeline settles. */
  async function settle(): Promise<void> {
    const mine = ++turn;
    let seen: string | null = null;
    for (const delay of DELAYS) {
      await wait(delay);
      if (turn !== mine || !page.alive()) return;
      const d = await recordingApi.oemConfig();
      if (turn !== mine) return;
      if (!d || (!d.success && d.starting !== false)) continue;
      if (!d.success || d.pipelineRunning || d.lastStartError)
        return page.load();
      // Refresh only when the start-up snapshot changes.
      const now = JSON.stringify(d);
      if (now === seen) continue;
      seen = now;
      await page.load();
      if (turn !== mine) return;
    }
    if (turn !== mine || !page.alive()) return;
    await page.load();
    showToast(tr('oem_dashcam.start_timeout'), 'warn');
  }

  return { status, settle, stop: () => void turn++ };
}

/** Turns the car's own recorder on or off; what it is afterwards, or null without an answer. */
export async function switchNativeDvr(on: boolean): Promise<string | null> {
  try {
    const d = await apiPost<{
      success?: boolean;
      state?: string;
      error?: string;
    }>(`/api/oem-dashcam/native-dvr/${on ? 'enable' : 'disable'}`, {});
    if (d?.success)
      showToast(
        on
          ? tr('oem_dashcam.native_dvr_enable_toast')
          : tr('oem_dashcam.native_dvr_disable_toast'),
        'success',
      );
    else showToast(d?.error || tr('common.error'), 'error');
    return d?.state || 'enabled';
  } catch {
    showToast(tr('common.error'), 'error');
    return null;
  }
}
