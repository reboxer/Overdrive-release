// Browser: one numbered page of the library, the counts above it and the places to filter by.
import { useMemo } from 'react';
import {
  recordingsApi,
  type Clip,
  type ClipPage,
} from '@api/endpoints/recordings';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { keyOf } from '@lib/clip';
import { readLibrary, useLibraryInfo } from '../useLibraryInfo';
import { queryOf, type Filters } from './filters';

export const PAGE_SIZE = 12;
const RETRY_FIRST = 2000;
const RETRY_CAP = 10000;
const PAGES = ['recordings', 'library', 'page'];
const NONE: Clip[] = [];

/** The index is still being built. */
const isWarming = (p?: ClipPage | null) =>
  !!p?.warming || (!!p?.reconciling && !p.recordings.length);

const markWatched = (clip: Clip) =>
  queries.setQueriesData<ClipPage>(
    { queryKey: PAGES },
    p =>
      p && {
        ...p,
        recordings: p.recordings.map(c =>
          keyOf(c) === keyOf(clip) ? { ...c, watched: true } : c,
        ),
      },
  );

/** `onPage` sets the state `page` comes from. */
export function useClipPage(
  filters: Filters,
  page: number,
  onPage: (page: number) => void,
) {
  const query = useMemo(() => queryOf(filters), [filters]);
  const { data, old, error, reading } = useRead(
    [...PAGES, query, page],
    signal =>
      recordingsApi.page({ ...query, page, pageSize: PAGE_SIZE }, signal),
    {
      keep: true,
      every: (p, { reads }) =>
        p?.indexUnavailable || isWarming(p)
          ? p?.retryAfterMs ??
            Math.min(RETRY_CAP, RETRY_FIRST * 2 ** (reads - 1))
          : false,
    },
  );
  const down = !!data?.indexUnavailable;
  const warming = !down && isWarming(data);
  // The last clip of the last page went: the page before it has the rest.
  if (data && !old && !down && !warming && page > 1 && page > data.totalPages)
    onPage(Math.max(1, data.totalPages));
  // Meanwhile the number of pages stays, or the buttons would jump.
  const known = data && !old && !down;
  const status = known
    ? 'ready'
    : down && !old
    ? 'down'
    : error && !reading
    ? 'failed'
    : 'loading';
  return {
    rows: known ? data.recordings : NONE,
    total: data?.totalCount ?? 0,
    pages: Math.max(1, data?.totalPages ?? 1),
    status,
    warming:
      known && warming ? data.progress ?? { done: 0, total: 0 } : undefined,
    ...useLibraryInfo(
      useMemo(() => ({ ...query, place: undefined }), [query]),
      down || warming,
    ),
    reload: readLibrary,
    retry: readLibrary,
    markWatched,
  } as const;
}
