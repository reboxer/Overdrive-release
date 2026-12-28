// Browser: saves a clip and its windshield recording as one video (shared/dashcam-export.js). The car makes it,
// one at a time; this asks how far it is.
import { useCallback } from 'react';
import { useLatest } from '@hooks/useLatest';
import {
  recordingsApi,
  type Clip,
  type JoinJob,
} from '@api/endpoints/recordings';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';

const EVERY = 1500;

function failure(job: { code?: string } | null, stopped: boolean): string {
  const code = job?.code?.replace(/[^a-z_]/g, '');
  const known = (stopped ? ['stopped', 'err'] : ['err'])
    .map(kind => `events.dv_${kind}_${code}`)
    .find(key => code && i18next.exists(key));
  return tr(known ?? 'events.dv_failed');
}

const JOB = ['recordings', 'join'];

/** How far it is; says so when it ends. */
async function readJob(): Promise<JoinJob | null> {
  const was = queries.getQueryData<JoinJob>(JOB);
  const next = await recordingsApi.joinJob();
  // One may have been started before this page opened; one that had ended by then is no news.
  if (was?.state !== 'running')
    return was || next?.state === 'running' ? next : null;
  if (next?.state === 'running') {
    if (next.paused && !was.paused) showToast(tr('events.dv_export_paused'));
  } else if (next?.state === 'done')
    showToast(
      tr(
        next.note === 'storage_nearly_full'
          ? 'events.dv_export_ready_full'
          : 'events.dv_export_ready',
      ),
      'success',
    );
  else if (next?.state === 'cancelled')
    showToast(tr('events.dv_export_cancelled'));
  else showToast(failure(next, true), 'error');
  return next;
}

/** By clip id: whether there is a windshield recording for it, and whether only the start is saved. */
type Joinable = Record<string, { can: boolean; capped: boolean }>;
const NONE: Joinable = {};

async function readJoinable(ids: string[]): Promise<Joinable> {
  const r = await recordingsApi.joinable(ids);
  return Object.fromEntries(
    ids.map(id => [
      id,
      {
        can: r.ids?.includes(id) === true,
        capped: r.capped?.includes(id) === true,
      },
    ]),
  );
}

export function useJoin(clips: Clip[]) {
  const ids = clips.flatMap(c => (c.id ? [c.id] : []));
  const { data } = useRead(
    ['recordings', 'joinable', ids],
    () => readJoinable(ids),
    { off: !ids.length, keep: true },
  );
  const found = data ?? NONE;
  const { data: job } = useRead(JOB, readJob, {
    every: j => (j?.state === 'running' ? EVERY : false),
  });
  const before = useLatest(job);

  const press = useCallback(
    async (clip: Clip) => {
      const id = clip.id!;
      const mine = before.current?.sourceId === id;
      const now = before.current;
      if (now?.state === 'running') {
        if (mine) await recordingsApi.cancelJoin().catch(() => undefined);
        else showToast(tr('events.dv_err_busy'), 'error');
        return;
      }
      if (mine && now?.state === 'done' && now.videoUrl)
        return downloadMedia(now.videoUrl, '');
      const hint = tr('events.dv_export_hint');
      const yes = await confirm({
        title: tr('events.dv_export'),
        message: found[id]?.capped
          ? `${hint} ${tr('events.dv_export_capped')}`
          : hint,
        confirmLabel: tr('events.dv_export_confirm'),
        cancelLabel: tr('common.cancel'),
      });
      if (!yes) return;
      const r = await recordingsApi.join(id).catch(() => null);
      if (!r?.ok || !r.data?.success || !r.data.job)
        return showToast(failure(r?.data ?? null, false), 'error');
      queries.setQueryData(JOB, r.data.job);
      showToast(tr('events.dv_export_started'));
    },
    [before, found],
  );

  /** What the clip's button says; null without one. */
  const stateOf = (clip: Clip) => {
    if (!clip.id || !found[clip.id]?.can) return null;
    const mine = job?.sourceId === clip.id ? job : null;
    if (mine?.state === 'running')
      return {
        text: mine.paused ? '||' : `${Math.floor((mine.progress ?? 0) * 100)}%`,
        hint: tr(
          mine.paused ? 'events.dv_export_paused' : 'events.dv_export_running',
        ),
      };
    if (mine?.state === 'done' && mine.videoUrl)
      return { ready: true, hint: tr('events.dv_export_download') };
    return { hint: tr('events.dv_export') };
  };
  return { stateOf, press };
}

export type Join = ReturnType<typeof useJoin>;
