// Browser: shares the clip on screen: the file where the browser can, else a link to it, else a download.
import type { Segment } from '@api/endpoints/timeline';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { downloadMedia, mediaUrl } from '@platform/media';
import { showToast } from '@platform/toast';

const offer = (data: ShareData) =>
  navigator.share(data).then(
    () => true,
    // Closing the share sheet is an answer too.
    e => (e as Error).name === 'AbortError',
  );

export async function shareClip(clip: Segment | null): Promise<void> {
  if (!clip?.videoUrl || clip.available === false)
    return showToast(tr('tlview.shareUnavailable'), 'warn');
  if (clip.end === null) return showToast(tr('tlview.shareRecording'), 'warn');
  const name = `${String(clip.id).replace(/[^a-f0-9]/gi, '')}.mp4`;
  const type = 'video/mp4';
  try {
    const url = await mediaUrl(clip.videoUrl);
    const link = new URL(url, window.location.href).href;
    if (navigator.canShare?.({ files: [new File([''], name, { type })] })) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const file = new File([await r.blob()], name, { type });
      if (await offer({ files: [file], title: name })) return;
    }
    if ('share' in navigator && (await offer({ title: name, url: link })))
      return;
    if (await copyText(link))
      return showToast(tr('tlview.shareCopied'), 'success');
    await downloadMedia(clip.videoUrl, name);
  } catch {
    showToast(tr('tlview.shareFailed'), 'error');
  }
}
