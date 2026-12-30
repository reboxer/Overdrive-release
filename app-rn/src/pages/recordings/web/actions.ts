// Browser: deleting clips and making an evidence pack.
import { packPath, recordingsApi, type Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';

/** The car takes this many at a time. */
const AT_ONCE = 100;

/** True when something was deleted. */
export async function remove(
  clips: Clip[],
  /** So many are gone; false stops. */
  goOn: (deleted: number) => boolean = () => true,
): Promise<boolean> {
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
  let deleted = 0;
  let failed = 0;
  for (let i = 0; i < clips.length && goOn(deleted); i += AT_ONCE) {
    const r = await recordingsApi
      .removeMany(clips.slice(i, i + AT_ONCE))
      .catch(() => null);
    if (!r?.success) {
      showToast(
        r?.error
          ? tr('events.batch_delete_failed', { error: r.error })
          : tr('events.batch_delete_failed_generic'),
        'error',
      );
      return deleted > 0;
    }
    deleted += r.deleted ?? 0;
    failed += r.failed ?? 0;
  }
  showToast(
    failed
      ? tr('events.batch_deleted_with_failures', { deleted, failed })
      : tr('events.batch_deleted', { deleted }),
    failed ? 'error' : 'success',
  );
  return deleted > 0;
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
