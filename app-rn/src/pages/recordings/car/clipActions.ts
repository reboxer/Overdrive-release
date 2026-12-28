// Car: what can be done with a clip: share, evidence pack, SafeKeep, delete.
import { recordingsApi, type Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { deleteFile, shareClips, sharePack } from '@platform/recordingsNative';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import { keyOf } from '@lib/clip';
import type { SafeKeep } from '../useClipSafeKeep';

/** True when the share sheet opened. */
export async function share(clips: Clip[]): Promise<boolean> {
  const paths = clips.flatMap(c => (c.path ? [c.path] : []));
  try {
    await shareClips(paths, tr('recordings.action_share'));
    if (clips.length > 1)
      showToast(tr('recordings.toast_share_recordings', { n: clips.length }));
    return true;
  } catch {
    showToast(tr('recordings.toast_share_failed'), 'error');
    return false;
  }
}

/** The keys of the clips that are gone. */
export async function remove(clips: Clip[]): Promise<string[]> {
  if (!clips.length) return [];
  const one = clips.length === 1 ? clips[0] : null;
  const answer = await showDialog({
    icon: 'delete',
    title: one
      ? tr('recordings.dialog_delete_recording_title')
      : tr('recordings.delete_recordings_title', { count: clips.length }),
    message: one
      ? tr('recordings.dialog_delete_recording_message', { name: one.filename })
      : tr('recordings.delete_recordings_message', { count: clips.length }),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      { id: 'delete', label: tr('common.dialog_delete'), danger: true },
    ],
  });
  if (answer !== 'delete') return [];
  const gone: string[] = [];
  for (const clip of clips) {
    const r = await recordingsApi.remove(clip).catch(() => null);
    // The car service couldn't be asked: remove the file itself.
    const done =
      r === null && clip.path
        ? await deleteFile(clip.path).catch(() => false)
        : r?.success === true;
    if (done) gone.push(keyOf(clip));
  }
  const failed = clips.length - gone.length;
  if (one)
    showToast(
      tr(
        failed
          ? 'recordings.toast_recording_delete_failed'
          : 'recordings.toast_recording_deleted',
      ),
      failed ? 'error' : 'success',
    );
  else
    showToast(
      failed
        ? tr('recordings.toast_batch_delete_partial', {
            deleted: gone.length,
            failed,
          })
        : tr('recordings.recordings_deleted_count', { count: gone.length }),
      failed ? 'error' : 'success',
    );
  return gone;
}

let packing = false;
/** One at a time: writing a pack keeps the AI provider busy for a while. */
async function evidencePack(clip: Clip): Promise<void> {
  if (packing) return;
  if (!clip.id)
    return showToast(tr('recordings.toast_evidence_pack_unavailable'), 'error');
  const answer = await showDialog({
    icon: 'smart_toy',
    title: tr('recordings.dialog_create_evidence_pack_title'),
    message: tr('recordings.dialog_create_evidence_pack_message'),
    actions: [
      { id: 'cancel', label: tr('common.action_cancel') },
      {
        id: 'create',
        label: tr('recordings.action_create_evidence_pack'),
        primary: true,
      },
    ],
  });
  if (answer !== 'create' || packing) return;
  packing = true;
  const fail = (why: string) =>
    showToast(
      tr('recordings.toast_evidence_pack_failed', {
        reason: tr(`recordings.evidence_pack_error_${why}`),
      }),
      'error',
    );
  try {
    showToast(tr('recordings.toast_evidence_pack_creating'));
    const id = await recordingsApi.createPack(clip.id).catch(() => null);
    if (!id) return fail('create');
    const why = await sharePack(
      id,
      tr('recordings.action_share_evidence_pack'),
    );
    if (why === 'share')
      return showToast(tr('recordings.toast_share_failed'), 'error');
    if (why) return fail(why);
    showToast(tr('recordings.toast_evidence_pack_ready'), 'success');
  } finally {
    packing = false;
  }
}

/** SafeKeep's refusals the classic library words itself; any other is shown as it came. */
const REASON: Record<string, string> = {
  unreachable: 'recordings.safekeep_error_unreachable',
  not_found: 'recordings.safekeep_error_clip_not_found',
  unsupported: 'recordings.safekeep_error_unsupported',
  save_failed: 'recordings.safekeep_error_save_failed',
};

async function change(
  safeKeep: SafeKeep,
  clip: Clip,
  expected: { state?: string; locked?: boolean },
  ask: () => Promise<{ success: boolean; error?: string }>,
  done: string,
) {
  const undo = safeKeep.expect(clip.filename, expected);
  const r = await ask().catch(() => ({ success: false, error: 'unreachable' }));
  if (r.success) {
    showToast(tr(done), 'success');
    setTimeout(() => safeKeep.read().catch(() => undefined), 800);
    return;
  }
  undo();
  const why = r.error ?? '';
  if (why === 'no_destination')
    showToast(tr('recordings.toast_safekeep_no_storage'), 'error');
  else if (why === 'lock_quota' || why === 'lock_full')
    showToast(tr('recordings.toast_safekeep_lock_full'), 'error');
  else
    showToast(
      tr('recordings.toast_safekeep_action_failed', {
        reason: REASON[why] ? tr(REASON[why]) : why,
      }),
      'error',
    );
}

const uploadNow = (safeKeep: SafeKeep, clip: Clip) =>
  change(
    safeKeep,
    clip,
    { state: 'queued' },
    () => recordingsApi.safeKeepUpload(clip.filename),
    'recordings.toast_safekeep_upload_queued',
  );

const setLocked = (safeKeep: SafeKeep, clip: Clip, locked: boolean) =>
  change(
    safeKeep,
    clip,
    { locked },
    () => recordingsApi.safeKeepLock(clip.filename, locked),
    locked
      ? 'recordings.toast_safekeep_locked'
      : 'recordings.toast_safekeep_unlocked',
  );

/** The ⋮ menu, in the classic order. */
export function menuFor(
  clip: Clip,
  safeKeep: SafeKeep,
  onDelete: () => void,
): { id: string; label: string; onPress: () => void }[] {
  const s = safeKeep.states[clip.filename];
  const link = s?.link?.startsWith('https://') ? s.link : null;
  const kept = s?.state === 'saved' || s?.state === 'uploading';
  return [
    {
      id: 'share',
      label: 'recordings.action_share',
      onPress: () => share([clip]),
    },
    ...(clip.id
      ? [
          {
            id: 'pack',
            label: 'recordings.action_create_evidence_pack',
            onPress: () => evidencePack(clip),
          },
        ]
      : []),
    ...(safeKeep.on && link
      ? [
          {
            id: 'cloud',
            label: 'recordings.action_safekeep_open_cloud',
            onPress: () => openUrl(link),
          },
        ]
      : []),
    ...(safeKeep.on && !kept
      ? [
          {
            id: 'upload',
            label: 'recordings.action_safekeep_upload_now',
            onPress: () => uploadNow(safeKeep, clip),
          },
        ]
      : []),
    ...(safeKeep.on
      ? [
          {
            id: 'lock',
            label: s?.locked
              ? 'recordings.action_safekeep_unlock'
              : 'recordings.action_safekeep_lock',
            onPress: () => setLocked(safeKeep, clip, !s?.locked),
          },
        ]
      : []),
    { id: 'delete', label: 'common.action_delete', onPress: onDelete },
  ].map(i => ({ ...i, label: tr(i.label) }));
}
