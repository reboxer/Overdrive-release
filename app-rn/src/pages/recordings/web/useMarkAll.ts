// Browser: Mark all watched: every clip of the car, not only the listed ones.
import { useState } from 'react';
import { recordingsApi } from '@api/endpoints/recordings';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { readLibrary } from '../useLibraryInfo';
import { readAll } from './readAll';

const AT_ONCE = 4;

export function useMarkAll() {
  /** What it is doing; null when nothing. */
  const [doing, setDoing] = useState<string | null>(null);

  const mark = async () => {
    const { clips, total } = await readAll({});
    if (clips.length !== total) throw new Error('not all of them');
    const left = clips.filter(c => !c.watched);
    if (!left.length) return showToast(tr('events.mark_all_watched_none'));
    const able = left.filter(c => c.id && c.mp4Mtime !== undefined);
    let done = 0;
    for (let i = 0; i < able.length; i += AT_ONCE) {
      setDoing(
        tr('events.mark_all_watched_progress', {
          done: i + left.length - able.length,
          total: left.length,
        }),
      );
      const answers = await Promise.all(
        able
          .slice(i, i + AT_ONCE)
          .map(c => recordingsApi.watched(c).catch(() => null)),
      );
      done += answers.filter(r => r?.success).length;
    }
    if (done) readLibrary();
    if (done < left.length)
      showToast(
        tr('events.mark_all_watched_partial', { done, total: left.length }),
        'warn',
      );
    else
      showToast(tr('events.mark_all_watched_done', { count: done }), 'success');
  };

  const run = async (asks: boolean) => {
    if (doing !== null) return;
    if (
      asks &&
      !(await confirm({
        title: tr('events.mark_all_watched_confirm_title'),
        message: tr('events.mark_all_watched_confirm_body'),
        confirmLabel: tr('events.mark_all_watched'),
        cancelLabel: tr('common.cancel'),
      }))
    )
      return;
    setDoing(tr('events.marking_all_watched'));
    await mark().catch(() =>
      showToast(tr('events.mark_all_watched_failed'), 'error'),
    );
    setDoing(null);
  };
  return { doing, run };
}

export type MarkAll = ReturnType<typeof useMarkAll>;
