// Browser: downloading a clip; of an event, which of its videos.
import type { Clip } from '@api/endpoints/recordings';
import { wait } from '@api/within';
import { showDialog } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { isEvent, sizeOf, videosOf } from '../events';
import { bytesText } from './text';

/** Browsers drop a download that follows the last one too closely. */
const APART = 700;
const save = (c: Clip) => downloadMedia(c.videoUrl, c.filename);

export async function download(clip: Clip) {
  if (!isEvent(clip)) return save(clip);
  const videos = videosOf(clip);
  const nameOf = (i: number) =>
    i === 0
      ? tr('tlview.sourceMosaic')
      : `${tr('tlview.sourceOem')}${videos.length > 2 ? ` ${i}` : ''}`;
  const pick = await showDialog({
    title: tr('common.download'),
    items: [
      ...videos.map((v, i) => ({
        id: String(i),
        label: `${nameOf(i)} · ${bytesText(v.size)}`,
      })),
      {
        id: 'all',
        label: `${tr('events.clip_whole_event')} · ${bytesText(sizeOf(clip))}`,
      },
    ],
    actions: [{ id: 'cancel', label: tr('common.cancel') }],
  });
  if (pick === null || pick === 'cancel') return;
  if (pick !== 'all') return save(videos[Number(pick)]);
  for (const [i, v] of videos.entries()) {
    if (i) await wait(APART);
    await save(v);
  }
}
