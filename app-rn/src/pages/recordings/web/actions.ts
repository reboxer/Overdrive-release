// Browser: deleting clips and making an evidence pack.
import { packPath, recordingsApi, type Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';

/** True when something was deleted. */
export async function remove(clips: Clip[]): Promise<boolean> {
  if (!clips.length) return false;
  const one = clips.length === 1 ? clips[0] : null;
  const yes = await confirm({
    title: tr('common.delete'),
    message: one
      ? tr('events.confirm_delete_one', { filename: one.filename })
      : tr('events.confirm_delete_n', { count: clips.length }),
    confirmLabel: tr('common.delete'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!yes) return false;
  if (one) {
    const r = await recordingsApi.remove(one).catch(() => null);
    if (r?.success) showToast(tr('events.toast_deleted'), 'success');
    else
      showToast(
        r?.error
          ? tr('events.alert_delete_failed', { error: r.error })
          : tr('events.alert_delete_failed_generic'),
        'error',
      );
    return r?.success === true;
  }
  const r = await recordingsApi.removeMany(clips).catch(() => null);
  if (!r?.success) {
    showToast(
      r?.error
        ? tr('events.batch_delete_failed', { error: r.error })
        : tr('events.batch_delete_failed_generic'),
      'error',
    );
    return false;
  }
  showToast(
    r.failed
      ? tr('events.batch_deleted_with_failures', {
          deleted: r.deleted,
          failed: r.failed,
        })
      : tr('events.batch_deleted', { deleted: r.deleted }),
    r.failed ? 'error' : 'success',
  );
  return (r.deleted ?? 0) > 0;
}

let packing = false;
/** One at a time: writing a pack keeps the AI provider busy for a while. */
export async function evidencePack(clip: Clip) {
  if (packing || !clip.id) return;
  const yes = await confirm({
    title: tr('events.pack_confirm_title'),
    message: tr('events.pack_confirm_body'),
    confirmLabel: tr('events.pack_create'),
    cancelLabel: tr('common.cancel'),
  });
  if (!yes || packing) return;
  packing = true;
  try {
    const id = await recordingsApi.createPack(clip.id).catch(() => null);
    if (!id) return showToast(tr('events.pack_failed'), 'error');
    await downloadMedia(packPath(id), `incident-${id}.zip`);
    showToast(tr('events.pack_ready'), 'success');
  } finally {
    packing = false;
  }
}
