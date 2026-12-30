// Car: the recordings list, page by page, and what stands in for it while the index is busy or down.
import { useCallback, useMemo } from 'react';
import type { InfiniteData } from '@tanstack/react-query';
import {
  recordingsApi,
  type Clip,
  type ClipPage,
  type Group,
  type Place,
} from '@api/endpoints/recordings';
import { dropReads, queries } from '@api/queries';
import { editPages, usePages } from '@hooks/usePages';
import { useRead } from '@hooks/useRead';
import { keyOf } from '@lib/clip';
import { two, uniqueBy } from '@lib/values';
import { readLibrary, useLibraryInfo } from '../useLibraryInfo';
import { queryOf, type Filters } from './filters';

const PAGE = 50;
/** The largest page the car gives; Select all reads the rest this way. */
const BIG_PAGE = 200;
const RETRY_FIRST = 2000;
const RETRY_CAP = 10000;
const LISTS = ['recordings', 'library', 'car'];

type LibraryStatus =
  /** Nothing on screen yet. */
  | 'loading'
  | 'ready'
  /** The list on screen is being read again. */
  | 'refreshing'
  /** Reading again failed; the list on screen stays. */
  | 'stale'
  | 'failed'
  | 'warming'
  | 'down';

/** The index can't answer now: the rows on screen stay. */
class IndexBusy extends Error {
  constructor(readonly retryAfterMs?: number) {
    super('index busy');
  }
}

const NONE: Clip[] = [];
const NO_PLACES: Place[] = [];

/** What the car says instead of a list. */
const waitOf = (p?: ClipPage) =>
  p?.indexUnavailable
    ? 'down'
    : p?.warming || (p?.reconciling && !p.recordings.length)
    ? 'warming'
    : null;

/** Takes deleted clips off at once; the counts follow with the next read. */
async function drop(keys: string[]) {
  await dropReads(LISTS);
  editPages<ClipPage>(LISTS, p => ({
    ...p,
    recordings: p.recordings.filter(c => !keys.includes(keyOf(c))),
    totalCount: Math.max(0, p.totalCount - keys.length),
  }));
  readLibrary();
}

/** How many moments there are, and today: only the listing itself tells. */
async function countEvents(signal: AbortSignal) {
  const now = new Date();
  const today = [
    now.getFullYear(),
    two(now.getMonth() + 1),
    two(now.getDate()),
  ].join('-');
  const [all, some] = await Promise.all(
    [undefined, today].map(date =>
      recordingsApi.page(
        { group: 'event', date, page: 1, pageSize: 1 },
        signal,
      ),
    ),
  );
  return all.group === 'event' && some.group === 'event'
    ? { total: all.totalCount, today: some.totalCount }
    : null;
}

export function useLibrary(filters: Filters, group: Group) {
  const query = useMemo(
    () => ({ ...queryOf(filters), group }),
    [filters, group],
  );
  const key = useMemo(() => [...LISTS, query], [query]);
  const list = usePages(
    key,
    async (page: number | undefined, signal) => {
      const p = await recordingsApi.page(
        { ...query, page: page ?? 1, pageSize: PAGE },
        signal,
      );
      // A clip recorded while paging pushes others onto the next page.
      const had = queries.getQueryData<InfiniteData<ClipPage>>(key)?.pages[0];
      if ((p.indexUnavailable || p.warming) && (page || had?.recordings.length))
        throw new IndexBusy(p.retryAfterMs);
      // Rows of both kinds don't mix: from the start again.
      if (page && had && !p.reconciling && p.group !== had.group) {
        setTimeout(() => queries.resetQueries({ queryKey: key }));
        throw new Error('listed another way');
      }
      return p;
    },
    (last, all) => {
      const rows = all.reduce((n, p) => n + p.recordings.length, 0);
      return last.recordings.length && rows < last.totalCount
        ? Math.round(rows / PAGE) + 1
        : undefined;
    },
    (pages, { reads, error }) => {
      const first = pages?.[0];
      if (!waitOf(first) && !(error instanceof IndexBusy)) return false;
      return (
        (error instanceof IndexBusy ? error : first)?.retryAfterMs ??
        Math.min(RETRY_CAP, RETRY_FIRST * 1.5 ** reads)
      );
    },
    true,
  );
  const { pages, loadMore: readMore } = list;
  const first = pages?.[0];
  const wait = waitOf(first);
  const rows = useMemo(
    () =>
      pages
        ? uniqueBy(
            pages.flatMap(p => p.recordings),
            keyOf,
          )
        : NONE,
    [pages],
  );
  const { stats, places = NO_PLACES } = useLibraryInfo(
    useMemo(() => queryOf(filters, false), [filters]),
    !!wait,
  );
  // A list still being read doesn't say.
  const grouped = group === 'event' && (first?.group ?? group) === 'event';
  const { data: events } = useRead(
    ['recordings', 'library', 'events'],
    countEvents,
    { off: !grouped || !first, keep: true },
  );
  const status: LibraryStatus = !pages
    ? list.status === 'loading'
      ? 'loading'
      : 'failed'
    : wait ?? (list.refreshing ? 'refreshing' : list.stale ? 'stale' : 'ready');
  const total = pages?.[pages.length - 1].totalCount ?? 0;
  const { hasMore } = list;

  const loadMore = () => {
    if (status === 'ready' && hasMore) readMore();
  };

  /** Every clip the filters find, for Select all; null when they couldn't all be read. */
  const loadAll = useCallback(async (): Promise<Clip[] | null> => {
    if (!hasMore) return rows;
    let all: Clip[] = [];
    try {
      for (let page = 1, last = 1; page <= last; page++) {
        const p = await recordingsApi.page({
          ...query,
          page,
          pageSize: BIG_PAGE,
        });
        if (p.indexUnavailable || p.warming) return null;
        all = uniqueBy([...all, ...p.recordings], keyOf);
        last = p.totalPages;
      }
    } catch {
      return null;
    }
    await dropReads(key);
    queries.setQueryData<InfiniteData<ClipPage>>(
      key,
      d =>
        d && {
          pages: [{ ...d.pages[0], recordings: all, totalCount: all.length }],
          pageParams: [undefined],
        },
    );
    return all;
  }, [hasMore, rows, query, key]);

  return {
    rows,
    total,
    status,
    more: list.loadingMore
      ? ('loading' as const)
      : list.moreFailed
      ? ('failed' as const)
      : ('idle' as const),
    progress: first?.progress,
    stats,
    /** Counts of moments, while they are listed. */
    events: grouped ? events : undefined,
    /** The rows are moments. */
    grouped,
    hasDashcam: stats?.hasDashcamClips ?? first?.hasDashcamClips,
    places,
    loadMore,
    loadAll,
    refresh: readLibrary,
    drop,
  };
}

export type Library = ReturnType<typeof useLibrary>;
