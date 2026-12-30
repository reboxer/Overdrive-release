// Shared: what the car answers, through TanStack Query: read when the page is opened, again every so often while it is
// on screen and on coming back to the app. The last answer is kept for the next time the page opens.
import { useContext, useSyncExternalStore } from 'react';
import { NavigationContext } from '@react-navigation/native';
import {
  keepPreviousData,
  useQuery,
  type QueryKey,
} from '@tanstack/react-query';

/** Whether the page this is on is the open one. A dialog is on no page: it always is. */
export function useShown(): boolean {
  const page = useContext(NavigationContext);
  return useSyncExternalStore(
    run => {
      const stops = [
        page?.addListener('focus', run),
        page?.addListener('blur', run),
      ];
      return () => stops.forEach(stop => stop?.());
    },
    () => page?.isFocused() ?? true,
  );
}

interface Seen {
  /** Answers so far. */
  reads: number;
  /** The last read failed. */
  failed: boolean;
}
interface How<T> {
  /** Read again after this long, in ms (or how long, by the answer so far), and on coming back to the app; false: only that. */
  every?: number | false | ((now: T | undefined, s: Seen) => number | false);
  /** Not yet, or not any more. */
  off?: boolean;
  /** Under another key, the answer to the one before stays until the new one is in. */
  keep?: boolean;
  /** An answer younger than this is not asked for again when the page opens. */
  fresh?: number;
}

/** Everything `read` depends on belongs in the key: another key is another answer. */
export function useRead<T>(
  key: QueryKey,
  read: (signal: AbortSignal) => Promise<T>,
  { every, off = false, keep = false, fresh }: How<T> = {},
) {
  const q = useQuery<T>({
    queryKey: key,
    // undefined isn't an answer to TanStack Query.
    queryFn: async ({ signal }) => ((await read(signal)) ?? null) as T,
    subscribed: useShown(),
    enabled: !off,
    refetchInterval:
      typeof every === 'function'
        ? ({ state: s }) =>
            every(s.data, {
              reads: s.dataUpdateCount,
              failed: s.status === 'error',
            })
        : every,
    // Also on coming back to the app, but not what is only read once.
    refetchOnWindowFocus: every !== undefined,
    refetchOnReconnect: every !== undefined,
    staleTime: fresh,
    placeholderData: keep ? keepPreviousData : undefined,
  });
  return {
    /** null: not known yet. */
    data: q.data ?? null,
    /** The last read failed; an older answer may still be there. */
    failed: q.isError || (q.isPending && q.errorUpdateCount > 0),
    again: () => q.refetch(),
    // Only a page that uses these is drawn again for them.
    get at() {
      return q.dataUpdatedAt;
    },
    get error() {
      return q.error;
    },
    /** With `keep`: this is still another key's answer. */
    get old() {
      return q.isPlaceholderData;
    },
    get reading() {
      return q.isFetching;
    },
  };
}
