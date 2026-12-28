// Shared: formats the SD card and follows it.
import { SignInRequired } from '@api/client';
import {
  storageApi as api,
  type FormatTarget,
} from '@api/endpoints/externalStorage';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { formatSize } from '@lib/storageFormat';
import { get, patchSd, rt } from './state';
import { sdReason } from './sdCheck';
import { loadCdr } from './cdr';
import { loadStats, loadSettings, afterVolumes } from './read';

async function pollSdFormat(jobId: string) {
  if (get().sd.polling) return;
  patchSd({ polling: true, retryable: false });
  let failures = 0;
  try {
    // No deadline here: a vold format plus remount can take many minutes.
    while (rt.alive) {
      await new Promise<void>(resolve => {
        rt.sdPollTimer = setTimeout(resolve, 2000);
      });
      rt.sdPollTimer = null;
      if (!rt.alive) return;
      let result: {
        ok: boolean;
        data: {
          success?: boolean;
          jobId?: string;
          state?: string;
          reasonCode?: string;
        } | null;
      } | null;
      try {
        result = await api.formatStatus();
      } catch {
        result = null;
      }
      const job = result?.data;
      if (!result?.ok || !job?.success || job.jobId !== jobId) {
        failures++;
        // A daemon restart loses the job: don't claim an outcome from another job.
        if (result?.ok && job?.success === true && job.jobId !== jobId) {
          patchSd({ status: tr('storage.sd_format_reason_unverified') });
          return;
        }
        if (failures >= 3)
          patchSd({ status: tr('storage.sd_format_poll_retry') });
        continue;
      }
      failures = 0;
      if (job.state === 'running' || job.state === 'recovering') {
        patchSd({ status: tr('storage.sd_format_progress') });
        continue;
      }
      const ok = job.state === 'succeeded';
      const message = ok ? tr('storage.sd_format_success') : sdReason(job);
      patchSd({ status: message });
      showToast(message, ok ? 'success' : 'error');
      if (ok) {
        loadCdr().catch(() => {});
        loadStats().catch(() => {});
        loadSettings().catch(() => {});
      }
      return;
    }
  } finally {
    // A format can change the card's identity: closed until a new check proves it.
    patchSd({ polling: false, eligible: false });
    rt.sdCheckedKey = null;
    afterVolumes();
  }
}

export async function resumeSdFormat() {
  if (get().sd.polling) return;
  try {
    const { ok, data: job } = await api.formatStatus();
    if (ok && job?.success && job.state === 'running' && job.jobId)
      pollSdFormat(job.jobId);
    else if (ok && job?.state === 'recovering')
      patchSd({ status: tr('storage.sd_format_reason_recovery') });
  } catch {
    // Unavailable daemon: infer nothing.
  }
}

export async function formatSd() {
  const s = get();
  if (
    !s.sd.eligible ||
    s.sd.checking ||
    s.sd.polling ||
    !s.volumes.sdCardAvailable
  )
    return;
  patchSd({ checking: true });
  const report = (message: string) => {
    patchSd({ status: message });
    showToast(message, 'error');
  };
  const t = (key: string, vars?: Record<string, unknown>) =>
    tr(`storage.${key}`, vars ?? {});
  try {
    const preview = await api.formatTarget();
    const target: FormatTarget | null = preview.data;
    if (
      !preview.ok ||
      !target?.success ||
      !target.uuid ||
      !target.label ||
      !target.identityToken ||
      !((target.capacityBytes ?? 0) > 0) ||
      !((target.usedBytes ?? -1) >= 0)
    ) {
      report(target ? sdReason(target) : t('sd_format_preview_failed'));
      return;
    }
    if (!target.identityVerifiable) {
      report(t('sd_format_reason_media_identity'));
      return;
    }
    const card = `${target.label} (${formatSize(target.capacityBytes!)} ${t(
      'sd_format_capacity',
    )}, ${formatSize(target.usedBytes!)} ${t('sd_format_used')})`;
    const stopFactoryDvr = get().sd.stopDvr;
    const body =
      t('sd_format_confirm_body', { card }) +
      (stopFactoryDvr ? `\n${t('sd_format_dvr_restore_warning')}` : '');
    const confirmed = await confirmDialog({
      title: t('sd_format_confirm_title'),
      body,
      confirmLabel: t('sd_format_confirm'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!confirmed) return;
    patchSd({ status: t('sd_format_progress') });
    const response = await api.format({
      confirmed: true,
      expectedUuid: target.uuid,
      expectedIdentityToken: target.identityToken,
      stopFactoryDvr,
    });
    const submitted = response.data;
    if (response.status !== 202 || !submitted?.success || !submitted.jobId) {
      report(
        submitted ? sdReason(submitted) : t('sd_format_request_unavailable'),
      );
      return;
    }
    patchSd({ checking: false });
    await pollSdFormat(submitted.jobId);
  } catch (e) {
    if (e instanceof SignInRequired) throw e;
    report(t('sd_format_request_unavailable'));
  } finally {
    patchSd({ checking: false });
  }
}
