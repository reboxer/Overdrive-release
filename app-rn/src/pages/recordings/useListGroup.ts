// Shared: whether the list shows videos or events. The car keeps the choice, for the app and the browser alike; a copy here
// makes the first list the right one.
import { useState } from 'react';
import { recordingsApi, type Group } from '@api/endpoints/recordings';
import { change } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';

const KEY = ['recordings', 'listSettings'];
const GROUP = 'byd.events.groupBy';
const DASHCAM = 'byd.events.hasDashcam';
const TOLD = 'byd.events.eventsTold';

export function useListGroup() {
  const simple = useUiMode(isSimple);
  const { data } = useRead(KEY, recordingsApi.listSettings, {
    every: s => (s ? false : 3000),
  });
  const [busy, setBusy] = useState(false);
  /** Events only make sense with windshield clips. */
  const [hasDashcam, setHasDashcam] = useState(
    () => remembered(DASHCAM) === '1',
  );
  const saved: Group =
    data?.group ?? (remembered(GROUP) === 'event' ? 'event' : 'video');

  const choose = async (group: Group) => {
    if (!data || busy || group === saved) return;
    setBusy(true);
    const ok = await change<NonNullable<typeof data>>(
      KEY,
      s => ({ ...s, group }),
      () => recordingsApi.setListGroup(group).then(r => r.success),
    );
    setBusy(false);
    if (!ok) return showToast(tr('events.view_save_failed'), 'error');
    remember(GROUP, group);
    if (group === 'video' || remembered(TOLD)) return;
    remember(TOLD, '1');
    showToast(tr('events.view_events_first'));
  };
  return {
    saved,
    asked: hasDashcam ? saved : ('video' as const),
    hasDashcam,
    /** What the car last said about it. */
    learn: (has: boolean | undefined) => {
      if (has === undefined || has === hasDashcam) return;
      remember(DASHCAM, has ? '1' : '0');
      setHasDashcam(has);
    },
    ready: !!data && !busy,
    choose,
    /** File names, and what can be done with one video of an event. */
    advanced: data?.advanced === true && !simple,
  };
}

export type ListGroup = ReturnType<typeof useListGroup>;
