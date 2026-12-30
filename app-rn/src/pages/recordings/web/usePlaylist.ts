// Browser: what plays after a clip, and picking up at the first unwatched one (events.js playlist).
import { useRef, useState } from 'react';
import { useLatest } from '@hooks/useLatest';
import {
  recordingsApi,
  type Clip,
  type Query,
} from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';

const KEY = 'byd.events.playlist';

export interface Playlist {
  /** After each clip: -1 the newer one, 1 the older one, 0 nothing. */
  direction: -1 | 0 | 1;
  skipDvrOn: boolean;
  skipDvr: boolean;
  skipEvent: boolean;
  skipCam: boolean;
  unwatchedOnly: boolean;
  /** Of a Sentry clip, only the moments something happened. */
  markedOnly: boolean;
  /** At the end, what was skipped is marked watched too. */
  markAllWatchedOnEnd: boolean;
}
export type Skip = Exclude<keyof Playlist, 'direction'>;

function saved(): Playlist {
  let p: Partial<Playlist> = {};
  try {
    p = JSON.parse(remembered(KEY) ?? '{}') ?? {};
  } catch {
    // Unreadable: start over.
  }
  const direction = Number(p.direction);
  return {
    direction: direction === 1 || direction === -1 ? direction : 0,
    skipDvrOn: p.skipDvrOn === true,
    skipDvr: p.skipDvr === true,
    skipEvent: p.skipEvent === true,
    skipCam: p.skipCam === true,
    unwatchedOnly: p.unwatchedOnly === true,
    markedOnly: p.markedOnly === true,
    markAllWatchedOnEnd: p.markAllWatchedOnEnd === true,
  };
}

export function usePlaylist(
  /** How the list on screen is asked for, with its page size. */
  query: Query,
  onFound: (clip: Clip, page: number) => void,
  /** Marks every clip watched. */
  markAll: () => void,
) {
  const [playlist, setPlaylist] = useState(saved);
  const [busy, setBusy] = useState(false);
  const turn = useRef(0);
  const found = useLatest(onFound);

  const change = (c: Partial<Playlist>) => {
    setPlaylist(p => {
      const next = { ...p, ...c };
      remember(KEY, JSON.stringify(next));
      return next;
    });
  };

  /** Something else was opened or closed meanwhile: the answer is no longer wanted. */
  const cancel = () => {
    turn.current++;
    setBusy(false);
  };

  const seek = async (
    ask: Query,
    ended: string | null,
    onEnd?: () => Promise<void>,
  ) => {
    const mine = ++turn.current;
    setBusy(true);
    try {
      const r = await recordingsApi.adjacent({ ...query, ...ask });
      if (turn.current !== mine) return;
      if (r.status === 'end') {
        if (ended) showToast(tr(ended));
        return await onEnd?.();
      }
      if (r.status !== 'found' || !r.recording || !r.page)
        throw new Error('adjacent');
      found.current(r.recording, r.page);
    } catch {
      if (turn.current === mine)
        showToast(tr('events.playlist_failed'), 'error');
    } finally {
      if (turn.current === mine) setBusy(false);
    }
  };
  const skips = {
    skip_dvr_p: playlist.skipDvr ? 1 : undefined,
    skip_dvr_: playlist.skipDvrOn ? 1 : undefined,
    skip_event_: playlist.skipEvent ? 1 : undefined,
    skip_cam_: playlist.skipCam ? 1 : undefined,
  };
  const wanted = {
    ...skips,
    unwatchedOnly: playlist.unwatchedOnly ? 1 : undefined,
  };
  /** Only once nothing but the skipped kinds is left unwatched, on any day: a clip nobody has seen keeps its mark. */
  const markSkipped = async (saved: Promise<unknown>) => {
    if (!Object.values(skips).some(Boolean)) return;
    await saved;
    const r = await recordingsApi.adjacent({ resume: 1, step: -1, ...skips });
    if (r.status === 'end') markAll();
  };
  return {
    playlist,
    change,
    busy,
    cancel,
    resume: () =>
      seek(
        { step: playlist.direction || -1, resume: 1, ...wanted },
        'events.playlist_no_unwatched',
      ),
    /** The clip played to its end; `saved`: its watched mark is written. */
    after: (clip: Clip, saved: Promise<unknown>) => {
      if (playlist.direction && clip.id && !document.hidden)
        seek(
          { step: playlist.direction, fromId: clip.id, ...wanted },
          'events.playlist_end',
          playlist.markAllWatchedOnEnd ? () => markSkipped(saved) : undefined,
        );
    },
    /** The clip beside this one that isn't on this page. */
    beside: (clip: Clip, step: -1 | 1) =>
      clip.id && seek({ step, fromId: clip.id }, null),
  };
}
