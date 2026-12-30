// Shared: opens the clip another page's link names (file or id).
import { useEffect } from 'react';
import { useLatest } from '@hooks/useLatest';
import {
  recordingsApi,
  type Clip,
  type Group,
} from '@api/endpoints/recordings';
import { videosOf } from './events';

const PAGES = 5;
const SIZE = 200;
const TRIES = 3;
const TRY_AGAIN_MS = 1200;

/** The clip with this file name or id, or the event it is part of; null when the library doesn't have it. */
async function findClip(
  file: string | undefined,
  id: string | undefined,
  group: Group | undefined,
  signal?: AbortSignal,
  tries = TRIES,
): Promise<Clip | null> {
  const type = /^(event|sentry)_/.test(file ?? '')
    ? 'sentry'
    : /^proximity/.test(file ?? '')
    ? 'proximity'
    : undefined;
  for (let page = 1; page <= PAGES; page++) {
    const p = await recordingsApi.page(
      { type, group, page, pageSize: SIZE },
      signal,
    );
    const found = p.recordings.find(c =>
      videosOf(c).some(v => (id ? v.id === id : v.filename === file)),
    );
    if (found) return found;
    if (page >= p.totalPages) {
      // A library that is still being read may have it a moment later.
      const reading = p.warming || p.reconciling || p.indexUnavailable;
      if (!reading || tries <= 1 || signal?.aborted) return null;
      await new Promise<void>(resolve => setTimeout(resolve, TRY_AGAIN_MS));
      return findClip(file, id, group, signal, tries - 1);
    }
  }
  return null;
}

export function useLinkedClip(
  params: Record<string, unknown> | undefined,
  onFound: (clip: Clip) => void,
  onMissing?: (file: string) => void,
  /** As the list shows them. */
  group?: Group,
) {
  const done = useLatest({ onFound, onMissing, group });
  useEffect(() => {
    const file = typeof params?.file === 'string' ? params.file : undefined;
    const id = typeof params?.id === 'string' ? params.id : undefined;
    if (!file && !id) return;
    const abort = new AbortController();
    findClip(file, id, done.current.group, abort.signal)
      .then(clip => {
        if (abort.signal.aborted) return;
        if (clip) done.current.onFound(clip);
        else if (file) done.current.onMissing?.(file);
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [done, params]);
}
