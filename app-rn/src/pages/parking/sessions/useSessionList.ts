// Shared: the parking sessions of the chosen range, a page at a time.
import { useMemo } from 'react';
import {
  getParkingSessions,
  PARKING_PAGE_SIZE,
  type ParkingSession,
} from '@api/endpoints/parking';
import { queries } from '@api/queries';
import { editPages, usePages } from '@hooks/usePages';
import { tr } from '@i18n/useT';
import { uniqueBy } from '@lib/values';
import { showToast } from '@platform/toast';

const DAY = 86400000;
const KEY = ['parking', 'list'];
const NONE: ParkingSession[] = [];

interface Page {
  from: number;
  sessions: ParkingSession[];
  /** Stored sessions, whatever the range. */
  total: number;
}

const retry = () => queries.invalidateQueries({ queryKey: KEY });

/** One session read again, without reading the list. */
const patch = (session: ParkingSession) =>
  editPages<Page>(KEY, p => ({
    ...p,
    sessions: p.sessions.map(x =>
      x.sessionId === session.sessionId ? session : x,
    ),
  }));

/** `days` 0 lists everything. */
export function useSessionList(days: number) {
  const { pages, loadMore, ...list } = usePages(
    [...KEY, days],
    async (at: { from: number; offset: number } | undefined, signal) => {
      // Every page counts from the same moment.
      const from = at?.from ?? (days > 0 ? Date.now() - days * DAY : 0);
      const page = await getParkingSessions(
        { from, limit: PARKING_PAGE_SIZE, offset: at?.offset },
        signal,
      );
      return { ...page, from };
    },
    (last, all) =>
      last.sessions.length === PARKING_PAGE_SIZE
        ? { from: last.from, offset: all.length * PARKING_PAGE_SIZE }
        : undefined,
  );
  // A session that opened meanwhile shifts the pages by one.
  const sessions = useMemo(
    () =>
      pages
        ? uniqueBy(
            pages.flatMap(p => p.sessions),
            x => x.sessionId,
          )
        : NONE,
    [pages],
  );
  return {
    ...list,
    sessions,
    total: pages?.[0].total ?? 0,
    loadMore: async () => {
      if (!(await loadMore())) showToast(tr('errors.load_failed'), 'error');
    },
    retry,
    patch,
  };
}

export type SessionList = ReturnType<typeof useSessionList>;
