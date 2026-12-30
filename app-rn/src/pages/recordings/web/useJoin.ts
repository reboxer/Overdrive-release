// Browser: saves clips as one video, or a part or one camera of one (shared/dashcam-export.js). The car makes it, one at
// a time; this asks how far it is, and keeps one that had to stop for something that passes.
import { create } from 'zustand';
import {
  recordingsApi,
  TILES,
  versionOf,
  type Clip,
  type JoinJob,
  type SaveLayout,
  type SaveRequest,
} from '@api/endpoints/recordings';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { forget, remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { readLibrary } from '../useLibraryInfo';
import { chooseVideo, type SaveChoice } from './SaveVideoForm';

const EVERY = 1500;
const JOB = ['recordings', 'join'];

/** Not the windshield view: worded as any video. */
const plain = (layout?: SaveLayout) => layout === 'grid' || layout === 'camera';

export function failure(
  job: { code?: string } | null,
  stopped: boolean,
  layout?: SaveLayout,
): string {
  const code = job?.code?.replace(/[^a-z_]/g, '');
  if (plain(layout) && code === 'unavailable')
    return tr('events.dv_grid_unavailable');
  const known = (stopped ? ['stopped', 'err'] : ['err'])
    .map(kind => `events.dv_${kind}_${code}`)
    .find(key => code && i18next.exists(key));
  return tr(
    known ?? (plain(layout) ? 'events.dv_grid_failed' : 'events.dv_failed'),
  );
}

interface Saved {
  req: SaveRequest;
  code?: string;
}
/** Stopped, or refused, for something that passes. */
const KEPT = 'od.dvExport.pending';
/** Being made now, should it stop. */
const ACTIVE = 'od.dvExport.active';
const PASSES = [
  'recording',
  'acc_on',
  'live_view',
  'cameras_busy',
  'camera_busy',
  'codecs_busy',
  'storage_not_ready',
  'index',
  'busy',
];
const passes = (code?: string) => PASSES.includes(code ?? '');
const ID = /^[0-9a-f]{32}$/i;

function load(key: string): Saved | null {
  let s: Saved | null = null;
  try {
    s = JSON.parse(remembered(key) ?? 'null');
  } catch {
    // Unreadable: none.
  }
  const { req } = s ?? {};
  if (!req || !['grid', 'camera', 'dashcam'].includes(req.layout)) return null;
  if (req.layout === 'camera' && !TILES.some(c => c === req.camera))
    return null;
  const ids = req.ids ?? [req.id ?? ''];
  return ids.length && ids.length <= 500 && ids.every(id => ID.test(id))
    ? s
    : null;
}
const save = (key: string, s: Saved | null) =>
  s ? remember(key, JSON.stringify(s)) : forget(key);

const useKept = create<{ kept: Saved | null }>(() => ({ kept: load(KEPT) }));
const keep = (kept: Saved | null) => {
  save(KEPT, kept);
  useKept.setState({ kept });
};

/** How far it is; says so when it ends. */
async function readJob(): Promise<JoinJob | null> {
  const was = queries.getQueryData<JoinJob>(JOB);
  const next = await recordingsApi.joinJob();
  // One may have been started before this page opened; one that had ended by then is no news.
  if (was?.state !== 'running')
    return was || next?.state === 'running' ? next : null;
  if (next?.state === 'running') {
    if (next.paused && !was.paused) showToast(tr('events.dv_export_paused'));
    return next;
  }
  const active = load(ACTIVE);
  save(ACTIVE, null);
  if (next?.state === 'done') {
    showToast(
      tr(
        next.note === 'storage_nearly_full'
          ? 'events.dv_export_ready_full'
          : !next.sourceId || plain(next.layout)
          ? 'events.dv_grid_ready'
          : 'events.dv_export_ready',
      ),
      'success',
    );
    readLibrary();
  } else if (next?.state === 'cancelled')
    showToast(tr('events.dv_export_cancelled'));
  else {
    if (active && passes(next?.code)) keep({ ...active, code: next?.code });
    showToast(failure(next, true, next?.layout), 'error');
  }
  return next;
}

/** By clip id: what can be made of it, and whether only the start is saved. */
interface Can {
  dashcam: boolean;
  camera: boolean;
  capped: boolean;
}
const NONE: Record<string, Can> = {};
/** The car answers for this many at a time. */
const AT_ONCE = 50;

async function readJoinable(ids: string[]): Promise<Record<string, Can>> {
  const out: Record<string, Can> = {};
  for (let i = 0; i < ids.length; i += AT_ONCE) {
    const some = ids.slice(i, i + AT_ONCE);
    const r = await recordingsApi.joinable(some);
    for (const id of some)
      out[id] = {
        dashcam: r.ids?.includes(id) === true,
        camera: r.camera?.includes(id) === true,
        capped: r.capped?.includes(id) === true,
      };
  }
  return out;
}

const request = (
  clips: Pick<SaveRequest, 'id' | 'ids' | 'fp'>,
  { camera, ...choice }: SaveChoice,
): SaveRequest => ({
  ...clips,
  ...choice,
  ...(choice.layout === 'camera' && { camera }),
});

/** `onSaving`: Replays should show, where the video will be. */
export function useJoin(clips: Clip[], onSaving: () => void) {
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
  const kept = useKept(s => s.kept);
  const running = job?.state === 'running' ? job : null;

  /** True, and says so, while one is being made. */
  const busy = () => {
    if (running) showToast(tr('events.dv_err_busy'), 'warn');
    return !!running;
  };
  const start = async (req: SaveRequest) => {
    const r = await recordingsApi.join(req).catch(() => null);
    const code = r?.data?.code;
    if (!r?.ok || !r.data?.success || !r.data.job) {
      if (passes(code)) {
        keep({ req, code });
        onSaving();
      }
      return showToast(failure(r?.data ?? null, false, req.layout), 'error');
    }
    keep(null);
    save(ACTIVE, { req });
    queries.setQueryData(JOB, r.data.job);
    onSaving();
  };
  const cancel = () => recordingsApi.cancelJoin().catch(() => undefined);

  const press = async (clip: Clip) => {
    const id = clip.id!;
    const mine = job?.sourceId === id;
    if (running && mine) return cancel();
    if (busy()) return;
    if (mine && job.state === 'done' && job.videoUrl)
      return downloadMedia(job.videoUrl, '');
    const can = found[id];
    const choice = await chooseVideo(
      [
        ...(can?.camera ? (['camera'] as const) : []),
        ...(can?.dashcam ? (['dashcam'] as const) : []),
      ],
      { capped: can?.capped },
    );
    if (choice) await start(request({ id }, choice));
  };
  /** Several, one after the other. True when it was asked for. */
  const pressAll = async (picked: Clip[]) => {
    const all = picked.flatMap(c => (c.id ? [c.id] : []));
    if (!all.length || busy()) return false;
    // They can be from other pages.
    const known = await readJoinable(all).catch(() => NONE);
    const choice = await chooseVideo(
      all.every(id => known[id]?.camera) ? ['grid', 'camera'] : ['grid'],
    );
    if (choice) void start(request({ ids: all }, choice));
    return !!choice;
  };
  /** Part of one, both in ms. True when it was asked for. */
  const excerpt = async (file: Clip, at: number, length: number) => {
    if (busy()) return false;
    const choice = await chooseVideo(
      found[file.id!]?.camera ? ['grid', 'camera'] : ['grid'],
      {
        range: {
          at: at / 1000,
          length: Math.floor(length / 100) / 10,
          bytes: file.size,
        },
      },
    );
    if (choice)
      void start(request({ id: file.id, fp: versionOf(file)! }, choice));
    return !!choice;
  };

  /** What the clip's button says; null without one. */
  const stateOf = (clip: Clip) => {
    const can = clip.id ? found[clip.id] : undefined;
    if (!can?.dashcam && !can?.camera) return null;
    const mine = job?.sourceId === clip.id ? job : null;
    const kind = plain(mine?.layout) ? 'grid' : 'export';
    if (mine?.state === 'running')
      return {
        text: mine.paused ? '||' : `${Math.floor((mine.progress ?? 0) * 100)}%`,
        hint: tr(
          mine.paused ? 'events.dv_export_paused' : `events.dv_${kind}_running`,
        ),
      };
    if (mine?.state === 'done' && mine.videoUrl)
      return { ready: true, hint: tr(`events.dv_${kind}_download`) };
    return { hint: tr('events.dv_export') };
  };
  return {
    stateOf,
    press,
    pressAll,
    excerpt,
    running,
    /** One that had to stop. */
    kept,
    cancel,
    discard: () => keep(null),
    tryAgain: () => kept && !busy() && start(kept.req),
  };
}

export type Join = ReturnType<typeof useJoin>;
