// Browser: asks SafeKeep to send the chosen clips, an event with all its videos. One request at a time: they can be from many
// pages.
import { recordingsApi, type Clip } from '@api/endpoints/recordings';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { videosOf } from '../events';
import type { SafeKeep } from '../useClipSafeKeep';
import type { Answer } from '../lockEvent';
import { errorText } from './safeKeepSheet';

/** True when it was asked for. */
export async function queueSafeKeep(clips: Clip[], safeKeep: SafeKeep) {
  const files = [
    ...new Set(clips.flatMap(c => videosOf(c).map(v => v.filename))),
  ];
  const yes = await confirm({
    title: tr('safekeep.queue_selected'),
    message: tr('safekeep.queue_confirm', { n: files.length }),
    confirmLabel: tr('safekeep.queue_selected'),
    cancelLabel: tr('common.cancel'),
  });
  if (!yes) return false;
  void send(files, safeKeep);
  return true;
}

async function send(files: string[], safeKeep: SafeKeep) {
  const setup = await recordingsApi.safeKeepOn().catch(() => null);
  if (!setup?.on) {
    safeKeep.readSetup();
    return showToast(tr('safekeep.queue_unavailable'), 'error');
  }
  let accepted = 0;
  let refused: Answer | null = null;
  for (const file of files) {
    const r = await recordingsApi
      .safeKeepQueue(file)
      .catch((): Answer & { off?: boolean } => ({ success: false }));
    if (r.success) {
      accepted++;
      continue;
    }
    refused ??= r;
    if (!r.off) continue;
    safeKeep.readSetup();
    break;
  }
  const failed = files.length - accepted;
  if (!failed)
    showToast(tr('safekeep.queue_accepted', { n: accepted }), 'success');
  else if (accepted)
    showToast(tr('safekeep.queue_partial', { accepted, failed }), 'warn');
  else showToast(errorText(refused ?? {}), 'error');
  setTimeout(() => safeKeep.read(), 800);
}
