// Shared: opens the clip another page's link names (file or id).
import { useEffect } from 'react';
import { useLatest } from '@hooks/useLatest';
import { recordingsApi, type Clip } from '@api/endpoints/recordings';

const PAGES = 5;
const SIZE = 200;
const TRIES = 3;
const TRY_AGAIN_MS = 1200;

/** The clip with this file name or id; null when the library doesn't have it. */
async function findClip(
  file: string | undefined,
  id: string | undefined,
  signal?: AbortSignal,
  tries = TRIES,
): Promise<Clip | null> {
  const type = /^(event|sentry)_/.test(file ?? '')
    ? 'sentry'
    : /^proximity/.test(file ?? '')
    ? 'proximity'
    : undefined;
  for (let page = 1; page <= PAGES; page++) {
    const p = await recordingsApi.page({ type, page, pageSize: SIZE }, signal);
    const found = p.recordings.find(c =>
      id ? c.id === id : c.filename === file,
    );
    if (found) return found;
    if (page >= p.totalPages) {
      // A library that is still being read may have it a moment later.
      const reading = p.warming || p.reconciling || p.indexUnavailable;
      if (!reading || tries <= 1 || signal?.aborted) return null;
      await new Promise<void>(resolve => setTimeout(resolve, TRY_AGAIN_MS));
      return findClip(file, id, signal, tries - 1);
    }
  }
  return null;
}

export function useLinkedClip(
  params: Record<string, unknown> | undefined,
  onFound: (clip: Clip) => void,
  onMissing?: (file: string) => void,
) {
  const done = useLatest({ onFound, onMissing });
  useEffect(() => {
    const file = typeof params?.file === 'string' ? params.file : undefined;
    const id = typeof params?.id === 'string' ? params.id : undefined;
    if (!file && !id) return;
    const abort = new AbortController();
    findClip(file, id, abort.signal)
      .then(clip => {
        if (abort.signal.aborted) return;
        if (clip) done.current.onFound(clip);
        else if (file) done.current.onMissing?.(file);
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [done, params]);
}
