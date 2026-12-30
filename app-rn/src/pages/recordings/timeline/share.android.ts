// Car: shares the clip on screen with another app.
import type { Segment } from '@api/endpoints/timeline';
import { tr } from '@i18n/useT';
import { shareClip as send } from '@platform/recordingsNative';
import { showToast } from '@platform/toast';

let busy = false;

export async function shareClip(clip: Segment | null): Promise<void> {
  if (busy) return;
  if (!clip || clip.available === false)
    return showToast(tr('tlview.shareUnavailable'));
  if (clip.end === null) return showToast(tr('tlview.shareRecording'));
  busy = true;
  try {
    const shared = await send(
      String(clip.id),
      clip.sizeBytes ?? 0,
      tr('tlview.share'),
    );
    if (!shared) showToast(tr('tlview.shareFailed'), 'error');
  } finally {
    busy = false;
  }
}
