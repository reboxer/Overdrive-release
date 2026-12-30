// Car: what can be done with a clip: share, evidence pack, SafeKeep, delete.
import {
  recordingsApi,
  type Clip,
  type SafeKeepState,
} from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { deleteFile, shareClips, sharePack } from '@platform/recordingsNative';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import { keyOf } from '@lib/clip';
import { alone, isEvent, keptState, partnersOf, videosOf } from '../events';
import { expectAll, lockEvent, type Answer } from '../lockEvent';
import type { SafeKeep } from '../useClipSafeKeep';
import type { MenuEntry } from './parts';

/** Every video of theirs; true when the share sheet opened. */
export async function share(clips: Clip[]): Promise<boolean> {
  const paths = clips.flatMap(videosOf).flatMap(c => (c.path ? [c.path] : []));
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

function failed(r: Answer) {
  const why = r.error ?? '';
  const text =
    why === 'no_destination'
      ? tr('recordings.toast_safekeep_no_storage')
      : why === 'lock_quota' || why === 'lock_full'
      ? tr('recordings.toast_safekeep_lock_full')
      : tr('recordings.toast_safekeep_action_failed', {
          reason: REASON[why] ? tr(REASON[why]) : why,
        });
  showToast(text, 'error');
}

async function change(
  safeKeep: SafeKeep,
  clips: Clip[],
  expected: SafeKeepState,
  ask: (clip: Clip) => Promise<Answer>,
  done: string,
) {
  const undo = expectAll(safeKeep, clips, expected);
  const all = await Promise.all(
    clips.map(c => ask(c).catch((): Answer => ({ error: 'unreachable' }))),
  );
  const bad = all.find(r => !r.success);
  if (bad) {
    undo();
    failed(bad);
    // Some of them may have gone through.
    if (clips.length === 1) return;
  } else showToast(tr(done), 'success');
  setTimeout(() => safeKeep.read().catch(() => undefined), 800);
}

/** The videos SafeKeep neither has nor sends yet. */
const uploadNow = (safeKeep: SafeKeep, clip: Clip) =>
  change(
    safeKeep,
    videosOf(clip).filter(
      v =>
        !['saved', 'uploading', 'queued'].includes(
          safeKeep.states[v.filename]?.state ?? '',
        ),
    ),
    { state: 'queued' },
    v => recordingsApi.safeKeepUpload(v.filename),
    'recordings.toast_safekeep_upload_queued',
  );

const lockOne = (safeKeep: SafeKeep, clip: Clip, locked: boolean) =>
  change(
    safeKeep,
    [clip],
    { locked },
    v => recordingsApi.safeKeepLock(v.filename, locked),
    locked
      ? 'recordings.toast_safekeep_locked'
      : 'recordings.toast_safekeep_unlocked',
  );

/** The ⋮ menu, in the classic order. */
export function menuFor(
  clip: Clip,
  {
    safeKeep,
    advanced,
    onDelete,
    onDeleteOne,
  }: {
    safeKeep: SafeKeep;
    /** What can be done with one video of an event. */
    advanced: boolean;
    onDelete: (clip: Clip) => void;
    onDeleteOne: (event: Clip, front: boolean) => void;
  },
): MenuEntry[] {
  const { states } = safeKeep;
  const s = keptState(clip, states);
  const event = isEvent(clip);
  const link = s?.link?.startsWith('https://') ? s.link : null;
  const kept = s?.state === 'saved' || s?.state === 'uploading';
  const locked = s?.locked === true || s?.partly === true;
  const lock = (on: boolean) =>
    event
      ? lockEvent(safeKeep, clip, on, advanced, {
          failed,
          lockOne: () => lockOne(safeKeep, clip, true),
        })
      : lockOne(safeKeep, clip, on);
  const item = (id: string, label: string, onPress: () => void) => ({
    id,
    label: tr(label),
    onPress,
  });
  return [
    item('share', 'recordings.action_share', () => share([clip])),
    ...(clip.id
      ? [
          item('pack', 'recordings.action_create_evidence_pack', () =>
            evidencePack(clip),
          ),
        ]
      : []),
    ...(safeKeep.on && link
      ? [
          item('cloud', 'recordings.action_safekeep_open_cloud', () =>
            openUrl(link),
          ),
        ]
      : []),
    ...(safeKeep.on && !kept
      ? [
          item('upload', 'recordings.action_safekeep_upload_now', () =>
            uploadNow(safeKeep, clip),
          ),
        ]
      : []),
    ...(safeKeep.on && s?.partly
      ? [
          item(
            'rest',
            states[clip.filename]?.locked
              ? 'safekeep.lock_front_too'
              : 'safekeep.lock_360_too',
            () => lock(true),
          ),
        ]
      : []),
    ...(safeKeep.on
      ? [
          item(
            'lock',
            event
              ? `safekeep.${locked ? 'unlock' : 'lock'}_event`
              : `recordings.action_safekeep_${locked ? 'unlock' : 'lock'}`,
            () => lock(!locked),
          ),
        ]
      : []),
    ...(event && advanced
      ? [
          {
            id: 'one',
            label: tr('recordings.action_event_one_video'),
            items: [
              item('share360', 'recordings.action_event_share_360', () =>
                share([alone(clip)]),
              ),
              item('shareFront', 'recordings.action_event_share_front', () =>
                share(partnersOf(clip)),
              ),
              item('delete360', 'recordings.action_event_delete_360', () =>
                onDeleteOne(clip, false),
              ),
              item('deleteFront', 'recordings.action_event_delete_front', () =>
                onDeleteOne(clip, true),
              ),
            ],
          },
        ]
      : []),
    item(
      'delete',
      event ? 'events.delete_event_confirm' : 'common.action_delete',
      () => onDelete(clip),
    ),
  ];
}
