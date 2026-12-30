// Shared: SafeKeep's lock on an event: all of its videos, or none.
import {
  recordingsApi,
  type Clip,
  type SafeKeepState,
} from '@api/endpoints/recordings';
import { showDialog } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { videosOf } from './events';
import type { SafeKeep } from './useClipSafeKeep';

export type Answer = { success?: boolean; error?: string; message?: string };

/** Shows a change of several videos at once; undo puts them back. */
export const expectAll = (
  safeKeep: SafeKeep,
  clips: Clip[],
  c: SafeKeepState,
) => {
  const undo = clips.map(v => safeKeep.expect(v.filename, c));
  return () => undo.forEach(u => u());
};

export async function lockEvent(
  safeKeep: SafeKeep,
  clip: Clip,
  locked: boolean,
  advanced: boolean,
  then: {
    failed: (r: Answer) => void;
    /** Only the 360° video, when that one fits. */
    lockOne: () => void;
  },
) {
  const videos = videosOf(clip);
  const undo = expectAll(safeKeep, videos, { locked });
  const r = await recordingsApi
    .safeKeepLockAll(
      videos.map(v => v.filename),
      locked,
    )
    .catch((): Answer & { needed?: number; fits?: string[] } => ({
      error: 'unreachable',
    }));
  if (r.success) {
    showToast(
      tr(locked ? 'safekeep.event_locked_toast' : 'safekeep.unlocked'),
      'success',
    );
    setTimeout(() => safeKeep.read(), 800);
    return;
  }
  undo();
  const fits = r.fits ?? [];
  const needed = r.needed ?? 0;
  if (r.error !== 'lock_quota' || !fits.length || fits.length >= needed)
    return then.failed(r);
  const pick = await showDialog({
    icon: 'security_lock',
    title: tr('safekeep.event_no_room_title'),
    message: tr('safekeep.event_no_room_body', { needed, fits: fits.length }),
    actions: [
      ...(advanced && fits.includes(clip.filename)
        ? [{ id: 'one', label: tr('safekeep.lock_360_only') }]
        : []),
      { id: 'ok', label: tr('common.ok'), primary: true },
    ],
  });
  if (pick === 'one') then.lockOne();
}
