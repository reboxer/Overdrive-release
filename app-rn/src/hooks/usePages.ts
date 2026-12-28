// Shared: a long list from the car, a page at a time, through TanStack Query (see useRead).
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { SignInRequired } from '@api/client';
import { queries } from '@api/queries';
import { useShown } from './useRead';

export type ListStatus = 'loading' | 'ready' | 'signin' | 'error';

/** What stands in for a list without rows yet. */
export function statusOf(
  ready: boolean,
  reading: boolean,
  error: Error | null,
): ListStatus {
  if (ready) return 'ready';
  if (reading || !error) return 'loading';
  return error instanceof SignInRequired ? 'signin' : 'error';
}

interface Tried {
  /** Tries so far. */
  reads: number;
  error: Error | null;
}
const never = () => false as const;

/** `next`: where the page after these starts, undefined after the last one. The first is read with undefined. */
export function usePages<P, At>(
  key: QueryKey,
  read: (at: At | undefined, signal: AbortSignal) => Promise<P>,
  next: (last: P, all: P[]) => At | undefined,
  /** Read again after this long, in ms. */
  every: (pages: P[] | undefined, s: Tried) => number | false = never,
  /** Also on coming back to the app. */
  again = false,
) {
  const q = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam, signal }) =>
      read(pageParam as At | undefined, signal),
    initialPageParam: undefined as At | undefined,
    getNextPageParam: next,
    subscribed: useShown(),
    refetchInterval: ({ state: s }) =>
      every(s.data?.pages, {
        reads: s.dataUpdateCount + s.errorUpdateCount,
        error: s.error,
      }),
    refetchOnWindowFocus: again,
  });
  const { isFetchingNextPage, fetchNextPage } = q;
  return {
    pages: q.data?.pages,
    status: statusOf(!!q.data, q.isFetching, q.error),
    error: q.error,
    /** The rows on screen are being read again, or couldn't be. */
    refreshing: !!q.data && q.isFetching && !isFetchingNextPage,
    stale: q.isRefetchError,
    moreFailed: q.isFetchNextPageError,
    hasMore: q.hasNextPage,
    loadingMore: isFetchingNextPage,
    /** False when they couldn't be read. */
    loadMore: async () =>
      isFetchingNextPage || !(await fetchNextPage()).isFetchNextPageError,
  };
}

/** Changes the loaded pages of every list under this key. */
export const editPages = <P>(key: QueryKey, edit: (page: P) => P) =>
  queries.setQueriesData<InfiniteData<P>>(
    { queryKey: key },
    d => d && { ...d, pages: d.pages.map(edit) },
  );
